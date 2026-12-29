import Decimal from 'decimal.js';
import db from '../config/database.ts';
import { AuditModel } from '../models/audit.model.ts';
import { ComplianceModel } from '../models/compliance.model.ts';
import { DeviseModel } from '../models/devise.model.ts';
import { TauxModel } from '../models/taux.model.ts';
import { TransactionModel } from '../models/transaction.model.ts';
import { ModuleService } from './module.service.ts';
import type {
  CaissierRapportZRow,
  DeviseRapportZRow,
  RapportZSummary,
  ShopUser,
} from '../../src/types/exchange.ts';

function toUsdFactor(deviseId: number, codeDevise: string): Decimal {
  if (codeDevise === 'USD') return new Decimal(1);
  const usd = DeviseModel.findByCode('USD');
  if (!usd) return new Decimal(0);

  const direct = TauxModel.findLatestApplicable(deviseId, usd.id_devise);
  if (direct) return new Decimal(direct.taux_conversion);

  const reverse = TauxModel.findLatestApplicable(usd.id_devise, deviseId);
  if (reverse && new Decimal(reverse.taux_conversion).gt(0)) {
    return new Decimal(1).div(new Decimal(reverse.taux_conversion));
  }
  return new Decimal(0);
}

export class ReportService {
  static getRapportZ(dateInput?: string, actor?: ShopUser, logExport = false): RapportZSummary {
    ModuleService.assertModuleEnabled('comptabilite_rapports_z', 'Rapports Z & Rentabilité');

    const dateRapport =
      dateInput && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())
        ? dateInput.trim()
        : TransactionModel.getSqlTodayDate();

    const devises = DeviseModel.findAll(false);
    const activePairs = TauxModel.findAllActivePairs();
    const rateLookup = new Map<string, Decimal>();
    for (const p of activePairs) {
      rateLookup.set(`${p.id_devise_source}-${p.id_devise_cible}`, new Decimal(p.taux_conversion));
    }

    const idOrganisation = actor?.id_organisation ?? 1;
    const dayTxs = TransactionModel.findAll({
      idOrganisation,
      dateDebut: dateRapport,
      dateFin: dateRapport,
    });

    const validTxs = dayTxs.filter((t) => t.statut === 'VALIDEE');
    const cancelledTxs = dayTxs.filter((t) => t.statut === 'ANNULEE');

    const perDevise = new Map<
      number,
      {
        id_devise: number;
        code_devise: string;
        nom_devise: string;
        symbole: string;
        entrees: Decimal;
        sorties: Decimal;
        frais: Decimal;
        marge: Decimal;
        ops: number;
      }
    >();

    for (const d of devises) {
      perDevise.set(d.id_devise, {
        id_devise: d.id_devise,
        code_devise: d.code_devise,
        nom_devise: d.nom_devise,
        symbole: d.symbole,
        entrees: new Decimal(0),
        sorties: new Decimal(0),
        frais: new Decimal(0),
        marge: new Decimal(0),
        ops: 0,
      });
    }

    const perCaissier = new Map<
      string,
      {
        nom_caissier: string;
        nb_validees: number;
        nb_annulees: number;
        volume_usd: Decimal;
        frais_usd: Decimal;
      }
    >();

    let totalVolumeUsd = new Decimal(0);
    let totalMargeUsd = new Decimal(0);
    let totalFraisUsd = new Decimal(0);
    let nbTauxNegocies = 0;

    for (const tx of cancelledTxs) {
      const c = perCaissier.get(tx.nom_caissier) ?? {
        nom_caissier: tx.nom_caissier,
        nb_validees: 0,
        nb_annulees: 0,
        volume_usd: new Decimal(0),
        frais_usd: new Decimal(0),
      };
      c.nb_annulees += 1;
      perCaissier.set(tx.nom_caissier, c);
    }

    for (const tx of validTxs) {
      const srcEntry = perDevise.get(tx.id_devise_source);
      const dstEntry = perDevise.get(tx.id_devise_cible);
      const mSrc = new Decimal(tx.montant_source);
      const mDst = new Decimal(tx.montant_cible);
      const frais = new Decimal(tx.frais_commission || '0');

      if (!new Decimal(tx.taux_standard).eq(new Decimal(tx.taux_applique))) {
        nbTauxNegocies += 1;
      }

      if (srcEntry) {
        srcEntry.entrees = srcEntry.entrees.plus(mSrc);
        srcEntry.ops += 1;
      }
      if (dstEntry) {
        dstEntry.sorties = dstEntry.sorties.plus(mDst);
        dstEntry.frais = dstEntry.frais.plus(frais);
        if (tx.id_devise_cible !== tx.id_devise_source) {
          dstEntry.ops += 1;
        }
      }

      // Estimation spread réalisé à partir du taux inverse actif (mid-rate ≈ moyenne géométrique / inverse)
      const reverseRate = rateLookup.get(`${tx.id_devise_cible}-${tx.id_devise_source}`);
      const appliedRate = new Decimal(tx.taux_applique);
      let margeDeviseCible = new Decimal(0);

      if (reverseRate && reverseRate.gt(0) && appliedRate.gt(0)) {
        const inverseOfReverse = new Decimal(1).div(reverseRate);
        // Si inverseOfReverse > appliedRate, l'écart (inverseOfReverse - appliedRate) / 2 représente le demi-spread par unité source
        const spreadUnit = inverseOfReverse.minus(appliedRate).div(2);
        if (spreadUnit.gt(0)) {
          margeDeviseCible = mSrc.times(spreadUnit);
        } else {
          // Si taux croisé asymétrique, marge estimative minimale 0.5% + frais
          margeDeviseCible = mDst.times(new Decimal('0.005'));
        }
      } else {
        margeDeviseCible = mDst.times(new Decimal('0.005'));
      }

      const margeTotaleLigneCible = margeDeviseCible.plus(frais);
      if (dstEntry) {
        dstEntry.marge = dstEntry.marge.plus(margeTotaleLigneCible);
      }

      const srcFactorUsd = toUsdFactor(tx.id_devise_source, tx.code_source);
      const dstFactorUsd = toUsdFactor(tx.id_devise_cible, tx.code_cible);

      const txUsdVol = srcFactorUsd.gt(0)
        ? mSrc.times(srcFactorUsd)
        : dstFactorUsd.gt(0)
          ? mDst.times(dstFactorUsd)
          : new Decimal(0);
      const txMargeUsd = dstFactorUsd.gt(0) ? margeTotaleLigneCible.times(dstFactorUsd) : new Decimal(0);
      const txFraisUsd = dstFactorUsd.gt(0) ? frais.times(dstFactorUsd) : new Decimal(0);

      totalVolumeUsd = totalVolumeUsd.plus(txUsdVol);
      totalMargeUsd = totalMargeUsd.plus(txMargeUsd);
      totalFraisUsd = totalFraisUsd.plus(txFraisUsd);

      const c = perCaissier.get(tx.nom_caissier) ?? {
        nom_caissier: tx.nom_caissier,
        nb_validees: 0,
        nb_annulees: 0,
        volume_usd: new Decimal(0),
        frais_usd: new Decimal(0),
      };
      c.nb_validees += 1;
      c.volume_usd = c.volume_usd.plus(txUsdVol);
      c.frais_usd = c.frais_usd.plus(txFraisUsd);
      perCaissier.set(tx.nom_caissier, c);
    }

    // Soldes théoriques de caisse & écarts de billetage pour la date demandée
    const balanceRows = db
      .prepare(
        `
        SELECT m.id_devise,
               COALESCE(SUM(CASE WHEN m.sens = 'ENTREE' THEN m.montant ELSE -m.montant END), 0) AS solde
        FROM MOUVEMENT_CAISSE m
        JOIN CAISSE_SESSION s ON s.id_session = m.id_session
        WHERE s.id_organisation = ? AND s.date_jour = date(?)
        GROUP BY m.id_devise
      `
      )
      .all(idOrganisation, dateRapport) as Array<{ id_devise: number; solde: number | string }>;
    const balanceMap = new Map<number, Decimal>();
    for (const r of balanceRows) {
      balanceMap.set(r.id_devise, new Decimal(r.solde));
    }

    const billetageRows = db
      .prepare(
        `
        SELECT b.id_devise, COALESCE(SUM(b.ecart), 0) AS ecart_total
        FROM BILLETAGE_CLOTURE b
        JOIN CAISSE_SESSION s ON s.id_session = b.id_session
        WHERE s.id_organisation = ? AND s.date_jour = date(?)
        GROUP BY b.id_devise
      `
      )
      .all(idOrganisation, dateRapport) as Array<{ id_devise: number; ecart_total: number | string }>;
    const ecartMap = new Map<number, Decimal>();
    for (const r of billetageRows) {
      ecartMap.set(r.id_devise, new Decimal(r.ecart_total));
    }

    const closedSessionsRow = db
      .prepare(
        `SELECT COUNT(*) AS total FROM CAISSE_SESSION WHERE id_organisation = ? AND date_jour = date(?) AND statut = 'CLOTUREE'`
      )
      .get(idOrganisation, dateRapport) as { total: number };

    const par_devise: DeviseRapportZRow[] = Array.from(perDevise.values()).map((entry) => {
      const factorUsd = toUsdFactor(entry.id_devise, entry.code_devise);
      const margeUsd = factorUsd.gt(0) ? entry.marge.times(factorUsd) : new Decimal(0);
      return {
        id_devise: entry.id_devise,
        code_devise: entry.code_devise,
        nom_devise: entry.nom_devise,
        symbole: entry.symbole,
        entrees_change: entry.entrees.toFixed(2),
        sorties_change: entry.sorties.toFixed(2),
        frais_percus: entry.frais.toFixed(2),
        marge_estimee_devise: entry.marge.toFixed(2),
        marge_estimee_usd: margeUsd.toFixed(2),
        solde_caisse_theorique: (balanceMap.get(entry.id_devise) ?? new Decimal(0)).toFixed(2),
        ecart_billetage: (ecartMap.get(entry.id_devise) ?? new Decimal(0)).toFixed(2),
        nb_operations: entry.ops,
      };
    });

    const par_caissier: CaissierRapportZRow[] = Array.from(perCaissier.values())
      .map((c) => ({
        nom_caissier: c.nom_caissier,
        nb_validees: c.nb_validees,
        nb_annulees: c.nb_annulees,
        volume_usd_estime: c.volume_usd.toFixed(2),
        frais_usd_estime: c.frais_usd.toFixed(2),
      }))
      .sort((a, b) => Number(b.volume_usd_estime) - Number(a.volume_usd_estime));

    if (logExport && actor) {
      AuditModel.log({
        id_organisation: idOrganisation,
        id_utilisateur: actor.id_utilisateur,
        nom_utilisateur: actor.nom_complet,
        action: 'RAPPORT_Z_EXPORTE',
        cible_type: 'RAPPORT_Z',
        cible_id: dateRapport,
        details: `Export PDF Rapport Z du ${dateRapport} · ${validTxs.length} opérations validées · Volume ${totalVolumeUsd.toFixed(
          2
        )} USD`,
      });
    }

    return {
      date_rapport: dateRapport,
      nb_operations_validees: validTxs.length,
      nb_operations_annulees: cancelledTxs.length,
      nb_taux_negocies: nbTauxNegocies,
      volume_usd_estime: totalVolumeUsd.toFixed(2),
      marge_brute_estimee_usd: totalMargeUsd.toFixed(2),
      total_frais_usd_estime: totalFraisUsd.toFixed(2),
      alertes_ouvertes_jour: ComplianceModel.countOpenToday(dateRapport, idOrganisation),
      sessions_cloturees_jour: closedSessionsRow.total,
      par_devise,
      par_caissier,
    };
  }
}
