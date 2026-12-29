import Decimal from 'decimal.js';
import { AgencyModel } from '../models/agency.model.ts';
import { AuditModel } from '../models/audit.model.ts';
import { DeviseModel } from '../models/devise.model.ts';
import { VaultModel } from '../models/vault.model.ts';
import { ModuleService } from './module.service.ts';
import type {
  CoffreMouvementRecord,
  ShopUser,
  TypeMouvementCoffre,
  VaultOverview,
} from '../../src/types/exchange.ts';
import { AppError } from '../utils/errors.ts';

const VALID_TYPES: TypeMouvementCoffre[] = [
  'ENTREE_COFFRE',
  'SORTIE_VERS_GUICHET',
  'RETOUR_GUICHET',
  'DEPOT_BANQUE',
  'RETRAIT_BANQUE',
  'INVENTAIRE',
];

function inferSens(type: TypeMouvementCoffre, requested?: string): 'ENTREE' | 'SORTIE' {
  if (type === 'ENTREE_COFFRE' || type === 'RETOUR_GUICHET' || type === 'RETRAIT_BANQUE') {
    return 'ENTREE';
  }
  if (type === 'SORTIE_VERS_GUICHET' || type === 'DEPOT_BANQUE') {
    return 'SORTIE';
  }
  return requested === 'SORTIE' ? 'SORTIE' : 'ENTREE';
}

export class VaultService {
  static getOverview(idOrganisation = 1): VaultOverview {
    ModuleService.assertModuleEnabled('coffre_reserve', 'Coffre-Fort & Réserves de Devises');
    return VaultModel.getOverview(120, idOrganisation);
  }

  static addMovement(input: Record<string, unknown>, actor?: ShopUser): CoffreMouvementRecord {
    ModuleService.assertModuleEnabled('coffre_reserve', 'Coffre-Fort & Réserves de Devises');
    const orgId = actor?.id_organisation ?? 1;

    const deviseId = Number(input.id_devise);
    const devise = DeviseModel.findById(deviseId);
    if (!devise || devise.actif !== 1) {
      throw new AppError('Devise invalide ou inactive.', 400);
    }

    const type = String(input.type_mouvement ?? '') as TypeMouvementCoffre;
    if (!VALID_TYPES.includes(type)) {
      throw new AppError('Type de mouvement coffre non reconnu.', 400);
    }

    let amount: Decimal;
    try {
      amount = new Decimal(String(input.montant ?? '0'));
    } catch {
      throw new AppError('Montant invalide.', 400);
    }
    if (!amount.isFinite() || amount.lte(0)) {
      throw new AppError('Le montant doit être strictement supérieur à zéro.', 400);
    }

    const sens = inferSens(type, typeof input.sens === 'string' ? input.sens : undefined);
    if (sens === 'SORTIE') {
      const currentBalance = VaultModel.getSoldeDevise(deviseId, orgId);
      if (currentBalance.lt(amount)) {
        throw new AppError(
          `Réserve coffre insuffisante en ${devise.code_devise}. Disponible : ${currentBalance.toFixed(
            2
          )} ${devise.code_devise}.`,
          400
        );
      }
    }

    const motif = String(input.motif ?? '').trim();
    if (motif.length < 3) {
      throw new AppError('Veuillez indiquer le motif du mouvement de coffre.', 400);
    }

    let idAgence: number | null = null;
    if (input.id_agence !== undefined && input.id_agence !== null && input.id_agence !== '') {
      const parsedId = Number(input.id_agence);
      if (Number.isInteger(parsedId) && AgencyModel.findById(parsedId, orgId)) {
        idAgence = parsedId;
      }
    }

    const created = VaultModel.addMovement({
      id_organisation: orgId,
      id_agence: idAgence,
      id_devise: deviseId,
      type_mouvement: type,
      sens,
      montant: amount.toFixed(2),
      motif,
      reference_piece: String(input.reference_piece ?? '').trim(),
      operateur: actor?.nom_complet ?? 'Direction',
    });

    AuditModel.log({
      id_organisation: orgId,
      id_utilisateur: actor?.id_utilisateur ?? null,
      nom_utilisateur: actor?.nom_complet ?? 'Système',
      action: 'COFFRE_MOUVEMENT',
      cible_type: 'COFFRE_MOUVEMENT',
      cible_id: String(created.id_mouvement_coffre),
      details: `${type} (${sens}) · ${created.montant} ${devise.code_devise} · ${motif}`,
    });

    return created;
  }

  static updateThreshold(
    idDevise: number,
    input: Record<string, unknown>,
    actor?: ShopUser
  ): VaultOverview {
    ModuleService.assertModuleEnabled('coffre_reserve', 'Coffre-Fort & Réserves de Devises');
    const orgId = actor?.id_organisation ?? 1;
    const devise = DeviseModel.findById(idDevise);
    if (!devise) {
      throw new AppError('Devise introuvable.', 404);
    }

    let seuilBas: Decimal;
    let reserveCible: Decimal;
    try {
      seuilBas = new Decimal(String(input.seuil_alerte_bas ?? '0'));
      reserveCible = new Decimal(String(input.reserve_cible ?? '0'));
    } catch {
      throw new AppError('Valeurs de seuils invalides.', 400);
    }

    if (seuilBas.lt(0) || reserveCible.lt(0)) {
      throw new AppError('Les seuils doivent être positifs ou nuls.', 400);
    }

    VaultModel.upsertThreshold(idDevise, seuilBas.toFixed(2), reserveCible.toFixed(2), orgId);

    AuditModel.log({
      id_organisation: orgId,
      id_utilisateur: actor?.id_utilisateur ?? null,
      nom_utilisateur: actor?.nom_complet ?? 'Système',
      action: 'COFFRE_SEUIL_MODIFIE',
      cible_type: 'SEUIL_RESERVE_DEVISE',
      cible_id: devise.code_devise,
      details: `Seuil alerte bas: ${seuilBas.toFixed(2)} · Réserve cible: ${reserveCible.toFixed(2)}`,
    });

    return VaultModel.getOverview(120, orgId);
  }
}
