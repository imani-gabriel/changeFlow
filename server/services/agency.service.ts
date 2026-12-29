import crypto from 'node:crypto';
import Decimal from 'decimal.js';
import db from '../config/database.ts';
import { AgencyModel } from '../models/agency.model.ts';
import { AuditModel } from '../models/audit.model.ts';
import { DeviseModel } from '../models/devise.model.ts';
import { ModuleService } from './module.service.ts';
import { OrganisationService } from './organisation.service.ts';
import type {
  AgenceRecord,
  AgenceZoneSummary,
  ShopUser,
  TransfertInterAgenceRecord,
} from '../../src/types/exchange.ts';
import { AppError } from '../utils/errors.ts';

function buildTransferReference(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `TRF-${y}${m}${d}-${suffix}`;
}

export class AgencyService {
  static listAgencies(idOrganisation = 1): AgenceRecord[] {
    ModuleService.assertModuleEnabled('multi_agences', 'Multi-Agences & Transferts Inter-Sites');
    return AgencyModel.listAll(idOrganisation);
  }

  static listZoneSummaries(idOrganisation = 1): AgenceZoneSummary[] {
    ModuleService.assertModuleEnabled('multi_agences', 'Multi-Agences & Transferts Inter-Sites');
    return AgencyModel.getZoneSummaries(idOrganisation);
  }

  static createAgency(
    input: Record<string, unknown>,
    actor?: ShopUser,
    idOrganisation = 1
  ): AgenceRecord {
    ModuleService.assertModuleEnabled('multi_agences', 'Multi-Agences & Transferts Inter-Sites');
    OrganisationService.assertCanCreateShop(idOrganisation);

    const code = String(input.code_agence ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '');
    const nom = String(input.nom_agence ?? '').trim();

    if (code.length < 3 || code.length > 16) {
      throw new AppError("Le code agence doit contenir entre 3 et 16 caractères (ex: KIN-GOM).", 400);
    }
    if (nom.length < 2) {
      throw new AppError("Le nom de l'agence est obligatoire.", 400);
    }
    if (AgencyModel.findByCode(code, idOrganisation)) {
      throw new AppError(`Le code agence « ${code} » existe déjà.`, 409);
    }

    const created = AgencyModel.create({
      id_organisation: idOrganisation,
      code_agence: code,
      nom_agence: nom,
      ville: String(input.ville ?? '').trim(),
      commune: String(input.commune ?? '').trim(),
      adresse: String(input.adresse ?? '').trim(),
      telephone: String(input.telephone ?? '').trim(),
      responsable: String(input.responsable ?? '').trim(),
      est_siege: Boolean(input.est_siege),
      taux_independant: Boolean(input.taux_independant),
      actif: input.actif === undefined ? true : Boolean(input.actif),
    });

    AuditModel.log({
      id_organisation: idOrganisation,
      id_utilisateur: actor?.id_utilisateur ?? null,
      nom_utilisateur: actor?.nom_complet ?? 'Système',
      action: 'AGENCE_CREEE',
      cible_type: 'AGENCE',
      cible_id: created.code_agence,
      details: `${created.nom_agence} (${created.ville || 'RDC'}) · Taux ${
        created.taux_independant ? 'local' : 'hérité du siège'
      }`,
    });

    return created;
  }

  static updateAgency(
    id: number,
    input: Record<string, unknown>,
    actor?: ShopUser,
    idOrganisation = 1
  ): AgenceRecord {
    ModuleService.assertModuleEnabled('multi_agences', 'Multi-Agences & Transferts Inter-Sites');
    OrganisationService.assertActiveSubscription(idOrganisation);

    const existing = AgencyModel.findById(id, idOrganisation);
    if (!existing) {
      throw new AppError('Agence introuvable.', 404);
    }

    const code =
      input.code_agence !== undefined
        ? String(input.code_agence)
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9-]/g, '')
        : existing.code_agence;

    const dup = AgencyModel.findByCode(code, idOrganisation);
    if (dup && dup.id_agence !== id) {
      throw new AppError(`Le code agence « ${code} » est déjà utilisé.`, 409);
    }

    const updated = AgencyModel.update(
      id,
      {
        code_agence: code,
        nom_agence:
          input.nom_agence !== undefined ? String(input.nom_agence).trim() : existing.nom_agence,
        ville: input.ville !== undefined ? String(input.ville).trim() : existing.ville,
        commune: input.commune !== undefined ? String(input.commune).trim() : existing.commune,
        adresse: input.adresse !== undefined ? String(input.adresse).trim() : existing.adresse,
        telephone:
          input.telephone !== undefined ? String(input.telephone).trim() : existing.telephone,
        responsable:
          input.responsable !== undefined
            ? String(input.responsable).trim()
            : existing.responsable,
        est_siege: input.est_siege !== undefined ? Boolean(input.est_siege) : existing.est_siege,
        taux_independant:
          input.taux_independant !== undefined
            ? Boolean(input.taux_independant)
            : Boolean(existing.taux_independant),
        actif: input.actif !== undefined ? Boolean(input.actif) : existing.actif,
      },
      idOrganisation
    );

    AuditModel.log({
      id_organisation: idOrganisation,
      id_utilisateur: actor?.id_utilisateur ?? null,
      nom_utilisateur: actor?.nom_complet ?? 'Système',
      action: 'AGENCE_MODIFIEE',
      cible_type: 'AGENCE',
      cible_id: updated.code_agence,
      details: `${updated.nom_agence} · ${updated.actif ? 'Active' : 'Inactive'} · Taux ${
        updated.taux_independant ? 'local' : 'hérité du siège'
      }`,
    });

    return updated;
  }

  static listTransfers(idOrganisation = 1): TransfertInterAgenceRecord[] {
    ModuleService.assertModuleEnabled('multi_agences', 'Multi-Agences & Transferts Inter-Sites');
    return AgencyModel.listTransfers(idOrganisation, 120);
  }

  static createTransfer(
    input: Record<string, unknown>,
    actor?: ShopUser,
    idOrganisation = 1
  ): TransfertInterAgenceRecord {
    ModuleService.assertModuleEnabled('multi_agences', 'Multi-Agences & Transferts Inter-Sites');
    OrganisationService.assertActiveSubscription(idOrganisation);

    const sourceId = Number(input.id_agence_source);
    const targetId = Number(input.id_agence_cible);
    const deviseId = Number(input.id_devise);

    if (!Number.isInteger(sourceId) || !Number.isInteger(targetId)) {
      throw new AppError("Sélectionnez les agences source et destination.", 400);
    }
    if (sourceId === targetId) {
      throw new AppError("L'agence source et l'agence destination doivent être différentes.", 400);
    }

    const src = AgencyModel.findById(sourceId, idOrganisation);
    const dst = AgencyModel.findById(targetId, idOrganisation);
    if (!src || !dst) {
      throw new AppError("Une des agences sélectionnées est introuvable.", 404);
    }
    if (!src.actif || !dst.actif) {
      throw new AppError("Impossible d'effectuer un transfert impliquant une agence inactive.", 400);
    }

    const devise = DeviseModel.findById(deviseId);
    if (!devise || devise.actif !== 1) {
      throw new AppError('Devise invalide ou inactive.', 400);
    }

    let amount: Decimal;
    try {
      amount = new Decimal(String(input.montant ?? '0'));
    } catch {
      throw new AppError('Montant de transfert invalide.', 400);
    }
    if (!amount.isFinite() || amount.lte(0)) {
      throw new AppError('Le montant du transfert doit être strictement supérieur à zéro.', 400);
    }

    const motif = String(input.motif ?? '').trim() || 'Transfert de liquidités inter-agences';
    const reference = buildTransferReference();

    const created = AgencyModel.createTransfer({
      id_organisation: idOrganisation,
      reference,
      id_agence_source: sourceId,
      id_agence_cible: targetId,
      id_devise: deviseId,
      montant: amount.toFixed(2),
      motif,
      envoye_par: actor?.nom_complet ?? 'Direction',
    });

    AuditModel.log({
      id_organisation: idOrganisation,
      id_utilisateur: actor?.id_utilisateur ?? null,
      nom_utilisateur: actor?.nom_complet ?? 'Système',
      action: 'TRANSFERT_INTER_AGENCE_ENVOYE',
      cible_type: 'TRANSFERT_INTER_AGENCE',
      cible_id: created.reference,
      details: `${src.code_agence} -> ${dst.code_agence} · ${created.montant} ${devise.code_devise} · ${motif}`,
    });

    return created;
  }

  static resolveTransfer(
    id: number,
    statut: 'RECU' | 'ANNULE',
    note: string,
    actor?: ShopUser,
    idOrganisation = 1
  ): TransfertInterAgenceRecord {
    ModuleService.assertModuleEnabled('multi_agences', 'Multi-Agences & Transferts Inter-Sites');
    OrganisationService.assertActiveSubscription(idOrganisation);

    const existing = AgencyModel.findTransferById(id, idOrganisation);
    if (!existing) {
      throw new AppError('Transfert inter-agences introuvable.', 404);
    }
    if (existing.statut !== 'ENVOYE') {
      throw new AppError('Ce transfert a déjà été clôturé.', 400);
    }

    const cleanNote = note.trim();
    if (statut === 'ANNULE' && cleanNote.length < 4) {
      throw new AppError("Un motif d'annulation détaillé est obligatoire.", 400);
    }

    const updated = db.transaction(() => {
      const result = AgencyModel.updateTransferStatus(
        id,
        statut,
        actor?.nom_complet ?? 'Direction',
        cleanNote,
        idOrganisation
      );

      AuditModel.log({
        id_organisation: idOrganisation,
        id_utilisateur: actor?.id_utilisateur ?? null,
        nom_utilisateur: actor?.nom_complet ?? 'Système',
        action: statut === 'RECU' ? 'TRANSFERT_INTER_AGENCE_RECU' : 'TRANSFERT_INTER_AGENCE_ANNULE',
        cible_type: 'TRANSFERT_INTER_AGENCE',
        cible_id: result.reference,
        details: `${result.code_source} -> ${result.code_cible} · ${result.montant} ${result.code_devise}${
          cleanNote ? ` · ${cleanNote}` : ''
        }`,
      });

      return result;
    })();

    return updated;
  }
}
