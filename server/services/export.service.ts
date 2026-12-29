import Decimal from 'decimal.js';
import { AuditModel } from '../models/audit.model.ts';
import { ComplianceModel } from '../models/compliance.model.ts';
import { DeviseModel } from '../models/devise.model.ts';
import { TauxModel } from '../models/taux.model.ts';
import { TransactionModel } from '../models/transaction.model.ts';
import { ModuleService } from './module.service.ts';
import type { DeclarationBccSummary, ShopUser } from '../../src/types/exchange.ts';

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

function csvCell(value: unknown): string {
  const raw = String(value ?? '');
  const isPlainNumber = /^-?\d+(\.\d+)?$/.test(raw.trim());
  const neutralized = !isPlainNumber && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export class RegulatoryExportService {
  static normalizeDateRange(dateDebut?: string, dateFin?: string): { debut: string; fin: string } {
    const today = TransactionModel.getSqlTodayDate();
    const defaultStart = `${today.slice(0, 7)}-01`;
    const debut =
      dateDebut && /^\d{4}-\d{2}-\d{2}$/.test(dateDebut.trim()) ? dateDebut.trim() : defaultStart;
    const fin =
      dateFin && /^\d{4}-\d{2}-\d{2}$/.test(dateFin.trim()) ? dateFin.trim() : today;
    return debut <= fin ? { debut, fin } : { debut: fin, fin: debut };
  }

  static getBccSummary(
    dateDebutInput?: string,
    dateFinInput?: string,
    actor?: ShopUser,
    logAction?: 'EXPORT_BCC_PDF'
  ): DeclarationBccSummary {
    ModuleService.assertModuleEnabled(
      'exports_reglementaires_bcc',
      'Exports Réglementaires BCC & DGI'
    );

    const idOrganisation = actor?.id_organisation ?? 1;
    const { debut, fin } = this.normalizeDateRange(dateDebutInput, dateFinInput);
    const txs = TransactionModel.findAll({
      idOrganisation,
      dateDebut: debut,
      dateFin: fin,
    });
    const validees = txs.filter((t) => t.statut === 'VALIDEE');
    const annulees = txs.filter((t) => t.statut === 'ANNULEE');

    const perDevise = new Map<
      string,
      { entrees: Decimal; sorties: Decimal; frais: Decimal; nb_operations: number }
    >();

    let volumeUsd = new Decimal(0);
    let commissionsUsd = new Decimal(0);
    const grossesOperations: DeclarationBccSummary['grosses_operations'] = [];

    for (const tx of validees) {
      const srcAmt = new Decimal(tx.montant_source);
      const dstAmt = new Decimal(tx.montant_cible);
      const frais = new Decimal(tx.frais_commission || '0');

      const srcEntry = perDevise.get(tx.code_source) ?? {
        entrees: new Decimal(0),
        sorties: new Decimal(0),
        frais: new Decimal(0),
        nb_operations: 0,
      };
      srcEntry.entrees = srcEntry.entrees.plus(srcAmt);
      srcEntry.nb_operations += 1;
      perDevise.set(tx.code_source, srcEntry);

      const dstEntry = perDevise.get(tx.code_cible) ?? {
        entrees: new Decimal(0),
        sorties: new Decimal(0),
        frais: new Decimal(0),
        nb_operations: 0,
      };
      dstEntry.sorties = dstEntry.sorties.plus(dstAmt);
      dstEntry.frais = dstEntry.frais.plus(frais);
      perDevise.set(tx.code_cible, dstEntry);

      const srcUsd = srcAmt.mul(toUsdFactor(tx.id_devise_source, tx.code_source));
      const dstUsd = frais.mul(toUsdFactor(tx.id_devise_cible, tx.code_cible));
      volumeUsd = volumeUsd.plus(srcUsd);
      commissionsUsd = commissionsUsd.plus(dstUsd);

      if (srcUsd.gte(10000)) {
        grossesOperations.push({
          reference: tx.reference,
          date_transaction: tx.date_transaction,
          nom_client: tx.nom_client,
          paire: `${tx.code_source} -> ${tx.code_cible}`,
          montant_source: srcAmt.toFixed(2),
          montant_cible: dstAmt.toFixed(2),
          usd_equiv: srcUsd.toFixed(2),
        });
      }
    }

    const alerts = ComplianceModel.list({ statut: 'TOUTES', limit: 300 }, idOrganisation).filter((a) => {
      const d = a.created_at.slice(0, 10);
      return d >= debut && d <= fin;
    });

    if (logAction) {
      AuditModel.log({
        id_organisation: idOrganisation,
        id_utilisateur: actor?.id_utilisateur ?? null,
        nom_utilisateur: actor?.nom_complet ?? 'Direction',
        action: logAction,
        cible_type: 'EXPORT_REGLEMENTAIRE',
        cible_id: `${debut}_${fin}`,
        details: `${validees.length} opérations · Volume ${volumeUsd.toFixed(2)} USD`,
      });
    }

    return {
      date_debut: debut,
      date_fin: fin,
      nb_operations_validees: validees.length,
      nb_operations_annulees: annulees.length,
      nb_operations_seuil_10k: grossesOperations.length,
      volume_total_usd_estime: volumeUsd.toFixed(2),
      commissions_usd_estime: commissionsUsd.toFixed(2),
      nb_alertes_ouvertes: alerts.filter((a) => a.statut === 'OUVERTE').length,
      nb_alertes_verifiees: alerts.filter((a) => a.statut !== 'OUVERTE').length,
      par_devise: Array.from(perDevise.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([code_devise, stats]) => ({
          code_devise,
          entrees: stats.entrees.toFixed(2),
          sorties: stats.sorties.toFixed(2),
          frais: stats.frais.toFixed(2),
          nb_operations: stats.nb_operations,
        })),
      grosses_operations: grossesOperations,
    };
  }

  static generateRegistreCsv(
    dateDebutInput?: string,
    dateFinInput?: string,
    actor?: ShopUser
  ): { filename: string; content: string } {
    ModuleService.assertModuleEnabled(
      'exports_reglementaires_bcc',
      'Exports Réglementaires BCC & DGI'
    );

    const idOrganisation = actor?.id_organisation ?? 1;
    const { debut, fin } = this.normalizeDateRange(dateDebutInput, dateFinInput);
    const txs = TransactionModel.findAll({
      idOrganisation,
      dateDebut: debut,
      dateFin: fin,
    });

    const headers = [
      'Reference',
      'Date_Heure',
      'Statut',
      'Client',
      'Devise_Source',
      'Montant_Source',
      'Devise_Cible',
      'Montant_Cible',
      'Taux_Standard',
      'Taux_Applique',
      'Frais_Commission',
      'Motif_Derogation',
      'Caissier',
      'Motif_Annulation',
    ];

    const lines = [
      headers.map(csvCell).join(';'),
      ...txs.map((t) =>
        [
          t.reference,
          t.date_transaction,
          t.statut,
          t.nom_client,
          t.code_source,
          t.montant_source,
          t.code_cible,
          t.montant_cible,
          t.taux_standard,
          t.taux_applique,
          t.frais_commission,
          t.motif_taux_negocie,
          t.nom_caissier,
          t.motif_annulation || '',
        ]
          .map(csvCell)
          .join(';')
      ),
    ];

    AuditModel.log({
      id_organisation: idOrganisation,
      id_utilisateur: actor?.id_utilisateur ?? null,
      nom_utilisateur: actor?.nom_complet ?? 'Direction',
      action: 'EXPORT_BCC_CSV',
      cible_type: 'EXPORT_REGLEMENTAIRE',
      cible_id: `${debut}_${fin}`,
      details: `${txs.length} lignes exportées (Registre des Changes CSV)`,
    });

    return {
      filename: `Registre-Changes-BCC-${debut}_${fin}.csv`,
      content: `\uFEFF${lines.join('\r\n')}`,
    };
  }
}
