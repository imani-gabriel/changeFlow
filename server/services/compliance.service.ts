import Decimal from 'decimal.js';
import db from '../config/database.ts';
import { AuditModel } from '../models/audit.model.ts';
import { ComplianceModel } from '../models/compliance.model.ts';
import { DeviseModel } from '../models/devise.model.ts';
import { TauxModel } from '../models/taux.model.ts';
import { ModuleService } from './module.service.ts';
import type {
  AlerteConformiteRecord,
  ClientKycRecord,
  ShopUser,
  TransactionRecord,
} from '../../src/types/exchange.ts';
import { AppError } from '../utils/errors.ts';

function estimateUsdValue(
  sourceCode: string,
  sourceId: number,
  targetCode: string,
  targetId: number,
  montantSource: string,
  montantCible: string
): Decimal {
  if (sourceCode === 'USD') return new Decimal(montantSource);
  if (targetCode === 'USD') return new Decimal(montantCible);

  const usd = DeviseModel.findByCode('USD');
  if (!usd) return new Decimal(0);

  const toUsd = TauxModel.findLatestApplicable(sourceId, usd.id_devise);
  if (toUsd) return new Decimal(montantSource).times(new Decimal(toUsd.taux_conversion));

  const fromUsd = TauxModel.findLatestApplicable(usd.id_devise, sourceId);
  if (fromUsd && new Decimal(fromUsd.taux_conversion).gt(0)) {
    return new Decimal(montantSource).div(new Decimal(fromUsd.taux_conversion));
  }

  const targetToUsd = TauxModel.findLatestApplicable(targetId, usd.id_devise);
  if (targetToUsd) return new Decimal(montantCible).times(new Decimal(targetToUsd.taux_conversion));

  return new Decimal(0);
}

export class ComplianceService {
  static listAlerts(
    filters?: { statut?: string; limit?: number },
    idOrganisation = 1
  ): AlerteConformiteRecord[] {
    ModuleService.assertModuleEnabled('alertes_conformite_aml', 'Alertes Conformité LBC/FT');
    return ComplianceModel.list(filters, idOrganisation);
  }

  static resolveAlert(
    id: number,
    input: { statut?: 'VERIFIEE' | 'CLASSEE'; note_traitement?: string },
    actor: ShopUser
  ): AlerteConformiteRecord {
    ModuleService.assertModuleEnabled('alertes_conformite_aml', 'Alertes Conformité LBC/FT');

    const hasPerm =
      actor.role === 'ADMIN' ||
      actor.role === 'SUPERVISEUR' ||
      actor.role === 'AUDITEUR' ||
      actor.permissions.includes('SHOP_GERER') ||
      actor.permissions.includes('TRANSACTIONS_ANNULER');
    if (!hasPerm) {
      throw new AppError(
        'Permission refusée : seul un administrateur, superviseur ou auditeur peut clôturer une alerte LBC/FT.',
        403
      );
    }

    const orgId = actor.id_organisation ?? 1;
    const existing = ComplianceModel.findById(id, orgId);
    if (!existing) {
      throw new AppError('Alerte de conformité introuvable.', 404);
    }

    const nextStatut = input.statut === 'CLASSEE' ? 'CLASSEE' : 'VERIFIEE';
    const note = (input.note_traitement ?? '').trim();
    if (note.length < 4) {
      throw new AppError(
        'Veuillez saisir une note de vérification (minimum 4 caractères) pour la traçabilité LBC/FT.',
        400
      );
    }

    return db.transaction(() => {
      const resolved = ComplianceModel.resolve(
        id,
        nextStatut,
        actor.nom_complet,
        note.slice(0, 300),
        orgId
      );

      AuditModel.log({
        id_organisation: orgId,
        id_utilisateur: actor.id_utilisateur,
        nom_utilisateur: actor.nom_complet,
        action: 'ALERTE_TRAITEE',
        cible_type: 'ALERTE_CONFORMITE',
        cible_id: String(id),
        details: `${existing.type_alerte} (${existing.reference_tx}) marquée ${nextStatut} · ${note.slice(0, 160)}`,
      });

      return resolved;
    })();
  }

  /**
   * Évalue automatiquement une transaction validée selon les règles LBC/FT :
   * 1. Montant élevé (>= 5 000 USD : ATTENTION, >= 10 000 USD : CRITIQUE)
   * 2. Fractionnement 24h (cumul client du jour >= 8 000 USD sur >= 2 opérations)
   * 3. Dérogation de taux (>= 2% d'écart par rapport au taux officiel)
   * 4. Pièce d'identité expirée sur fiche client KYC
   */
  static evaluateTransaction(
    tx: TransactionRecord,
    client?: ClientKycRecord,
    idOrganisation = 1
  ): AlerteConformiteRecord[] {
    const created: AlerteConformiteRecord[] = [];
    const usdEq = estimateUsdValue(
      tx.code_source,
      tx.id_devise_source,
      tx.code_cible,
      tx.id_devise_cible,
      tx.montant_source,
      tx.montant_cible
    );
    const usdStr = usdEq.toFixed(2);

    // 1. Seuil montant élevé
    if (usdEq.gte(10000)) {
      created.push(
        ComplianceModel.create({
          id_organisation: idOrganisation,
          type_alerte: 'SEUIL_MONTANT_ELEVE',
          severite: 'CRITIQUE',
          id_transaction: tx.id_transaction,
          reference_tx: tx.reference,
          id_client: tx.id_client,
          nom_client: tx.nom_client,
          montant_usd_equiv: usdStr,
          description: `Opération supérieure au seuil LBC/FT de 10 000 USD (${usdStr} USD équiv.). Déclaration & justificatif d'origine des fonds recommandés.`,
        })
      );
    } else if (usdEq.gte(5000)) {
      created.push(
        ComplianceModel.create({
          id_organisation: idOrganisation,
          type_alerte: 'SEUIL_MONTANT_ELEVE',
          severite: 'ATTENTION',
          id_transaction: tx.id_transaction,
          reference_tx: tx.reference,
          id_client: tx.id_client,
          nom_client: tx.nom_client,
          montant_usd_equiv: usdStr,
          description: `Opération importante (${usdStr} USD équiv.) : vérification d'identité client et cohérence de guichet requise.`,
        })
      );
    }

    // 2. Fractionnement sur 24h pour un client identifié
    if (tx.nom_client.toLowerCase() !== 'client comptoir') {
      const sameDayRows = db
        .prepare(
          `
          SELECT tr.montant_source, tr.montant_cible, ds.code_devise AS code_source, dc.code_devise AS code_cible,
                 te.id_devise_source, te.id_devise_cible
          FROM "TRANSACTION" tr
          JOIN TAUX_ECHANGE te ON te.id_taux = tr.id_taux
          JOIN DEVISE ds ON ds.id_devise = te.id_devise_source
          JOIN DEVISE dc ON dc.id_devise = te.id_devise_cible
          WHERE tr.id_organisation = ?
            AND date(tr.date_transaction) = date('now', 'localtime')
            AND COALESCE(tr.statut, 'VALIDEE') = 'VALIDEE'
            AND (
              (? IS NOT NULL AND tr.id_client = ?)
              OR LOWER(tr.nom_client) = LOWER(?)
            )
        `
        )
        .all(idOrganisation, tx.id_client, tx.id_client, tx.nom_client) as Array<{
        montant_source: number | string;
        montant_cible: number | string;
        code_source: string;
        code_cible: string;
        id_devise_source: number;
        id_devise_cible: number;
      }>;

      if (sameDayRows.length >= 2) {
        let cumul = new Decimal(0);
        for (const r of sameDayRows) {
          cumul = cumul.plus(
            estimateUsdValue(
              r.code_source,
              r.id_devise_source,
              r.code_cible,
              r.id_devise_cible,
              String(r.montant_source),
              String(r.montant_cible)
            )
          );
        }
        if (cumul.gte(8000)) {
          created.push(
            ComplianceModel.create({
              id_organisation: idOrganisation,
              type_alerte: 'FRACTIONNEMENT_24H',
              severite: cumul.gte(10000) ? 'CRITIQUE' : 'ATTENTION',
              id_transaction: tx.id_transaction,
              reference_tx: tx.reference,
              id_client: tx.id_client,
              nom_client: tx.nom_client,
              montant_usd_equiv: cumul.toFixed(2),
              description: `Fractionnement potentiel détecté : ${sameDayRows.length} opérations aujourd'hui pour « ${tx.nom_client} » totalisant ${cumul.toFixed(
                2
              )} USD équiv.`,
            })
          );
        }
      }
    }

    // 3. Taux dérogatoire (>= 2% d'écart vs taux standard)
    const std = new Decimal(tx.taux_standard);
    const app = new Decimal(tx.taux_applique);
    if (std.gt(0) && !std.eq(app)) {
      const diffPct = app.minus(std).abs().div(std).times(100);
      if (diffPct.gte(2)) {
        created.push(
          ComplianceModel.create({
            id_organisation: idOrganisation,
            type_alerte: 'TAUX_DEROGATOIRE',
            severite: diffPct.gte(5) ? 'CRITIQUE' : 'ATTENTION',
            id_transaction: tx.id_transaction,
            reference_tx: tx.reference,
            id_client: tx.id_client,
            nom_client: tx.nom_client,
            montant_usd_equiv: usdStr,
            description: `Écart de taux de ${diffPct.toFixed(
              2
            )}% par rapport au taux officiel (${tx.taux_standard} → ${tx.taux_applique}). Motif : ${
              tx.motif_taux_negocie || 'Non précisé'
            }.`,
          })
        );
      }
    }

    // 4. Pièce d'identité expirée sur client KYC
    if (client?.date_expiration_piece) {
      const todayIso = new Date().toISOString().slice(0, 10);
      if (client.date_expiration_piece < todayIso) {
        created.push(
          ComplianceModel.create({
            id_organisation: idOrganisation,
            type_alerte: 'PIECE_EXPIREE',
            severite: 'ATTENTION',
            id_transaction: tx.id_transaction,
            reference_tx: tx.reference,
            id_client: client.id_client,
            nom_client: client.nom_complet,
            montant_usd_equiv: usdStr,
            description: `Pièce d'identité (${client.type_piece || 'Document'} ${
              client.numero_piece
            }) expirée depuis le ${client.date_expiration_piece}. Renouvellement KYC requis.`,
          })
        );
      }
    }

    return created;
  }
}
