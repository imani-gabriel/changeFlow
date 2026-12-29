import crypto from 'node:crypto';
import QRCode from 'qrcode';
import db from '../config/database.ts';
import { AgencyModel } from '../models/agency.model.ts';
import { AuditModel } from '../models/audit.model.ts';
import { UserModel } from '../models/user.model.ts';
import { OrganisationService } from './organisation.service.ts';
import type {
  GeneratedQrKeyPayload,
  PermissionCode,
  ShopUser,
  UserRole,
} from '../../src/types/exchange.ts';
import { formatAmount2 } from '../utils/decimal.ts';
import { AppError } from '../utils/errors.ts';

const VALID_ROLES: UserRole[] = ['ADMIN', 'SUPERVISEUR', 'CAISSIER', 'AUDITEUR'];

const VALID_PERMISSIONS: PermissionCode[] = [
  'DASHBOARD_VOIR',
  'CAISSE_OPERER',
  'CAISSE_TRESORERIE',
  'JOURNAL_VOIR',
  'JOURNAL_EXPORTER',
  'TRANSACTIONS_ANNULER',
  'TAUX_VOIR',
  'TAUX_MODIFIER',
  'DEVISES_GERER',
  'UTILISATEURS_GERER',
  'SHOP_GERER',
];

export const ROLE_DEFAULT_PERMISSIONS: Record<UserRole, PermissionCode[]> = {
  ADMIN: [...VALID_PERMISSIONS],
  SUPERVISEUR: [
    'DASHBOARD_VOIR',
    'CAISSE_OPERER',
    'CAISSE_TRESORERIE',
    'JOURNAL_VOIR',
    'JOURNAL_EXPORTER',
    'TRANSACTIONS_ANNULER',
    'TAUX_VOIR',
    'TAUX_MODIFIER',
  ],
  CAISSIER: ['DASHBOARD_VOIR', 'CAISSE_OPERER', 'JOURNAL_VOIR', 'TAUX_VOIR'],
  AUDITEUR: ['DASHBOARD_VOIR', 'JOURNAL_VOIR', 'JOURNAL_EXPORTER', 'TAUX_VOIR'],
};

function sanitizePermissions(perms: unknown, role: UserRole): PermissionCode[] {
  if (!Array.isArray(perms)) {
    return ROLE_DEFAULT_PERMISSIONS[role];
  }
  const filtered = Array.from(
    new Set(perms.filter((p): p is PermissionCode => VALID_PERMISSIONS.includes(p as PermissionCode)))
  );
  if (role === 'ADMIN' && !filtered.includes('UTILISATEURS_GERER')) {
    filtered.push('UTILISATEURS_GERER');
  }
  return filtered;
}

function parseNonNegativeMoney(value: unknown, fieldName: string, fallback: string): string {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }
  const num = Number(String(value).trim().replace(',', '.'));
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError(`Le champ "${fieldName}" doit être un montant positif ou nul.`, 400);
  }
  return formatAmount2(num);
}

function resolveAgencyAssignment(
  rawAgencyId: unknown,
  rawAllAgencies: unknown,
  role: UserRole,
  idOrganisation: number
): { id_agence: number | null; acces_toutes_agences: boolean } {
  const parsedId =
    rawAgencyId !== undefined && rawAgencyId !== null && String(rawAgencyId).trim() !== ''
      ? Number(rawAgencyId)
      : null;

  if (parsedId !== null) {
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      throw new AppError('Agence sélectionnée invalide.', 400);
    }
    const agency = AgencyModel.findById(parsedId, idOrganisation);
    if (!agency) {
      throw new AppError('Agence introuvable dans votre organisation.', 404);
    }
  }

  const allAgencies =
    rawAllAgencies !== undefined
      ? Boolean(rawAllAgencies)
      : role === 'ADMIN' || parsedId === null;

  return {
    id_agence: parsedId,
    acces_toutes_agences: allAgencies,
  };
}

export class UserService {
  static listUsers(idOrganisation = 1): ShopUser[] {
    return UserModel.findAll(idOrganisation);
  }

  static createUser(
    input: {
      nom_complet: string;
      identifiant: string;
      telephone?: string;
      guichet?: string;
      role: UserRole;
      permissions?: PermissionCode[];
      plafond_operation?: string | number;
      plafond_journalier?: string | number;
      client_obligatoire_seuil?: string | number;
      peut_imprimer_duplicata?: boolean;
      actif?: boolean;
      id_agence?: number | string | null;
      acces_toutes_agences?: boolean;
    },
    idOrganisation = 1
  ): ShopUser {
    OrganisationService.assertActiveSubscription(idOrganisation);

    const nom = (input.nom_complet || '').trim();
    const identifiant = (input.identifiant || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');
    const telephone = (input.telephone || '').trim();
    const guichet = (input.guichet || 'Guichet 01').trim() || 'Guichet 01';
    const role = input.role;

    if (!nom) {
      throw new AppError('Le nom complet de l’utilisateur est requis.', 400);
    }
    if (!identifiant || identifiant.length < 3) {
      throw new AppError(
        'L’identifiant doit contenir au moins 3 caractères (lettres, chiffres, points).',
        400
      );
    }
    if (!VALID_ROLES.includes(role)) {
      throw new AppError('Rôle utilisateur invalide.', 400);
    }
    if (UserModel.findByIdentifiant(identifiant)) {
      throw new AppError(`L’identifiant "${identifiant}" est déjà utilisé.`, 409);
    }

    const agencyScope = resolveAgencyAssignment(
      input.id_agence,
      input.acces_toutes_agences,
      role,
      idOrganisation
    );
    const defaultSiegeId = agencyScope.id_agence ?? AgencyModel.findSiegeId(idOrganisation);

    const permissions = sanitizePermissions(input.permissions, role);
    const plafondOp = parseNonNegativeMoney(input.plafond_operation, 'plafond_operation', '2000.00');
    const plafondJour = parseNonNegativeMoney(input.plafond_journalier, 'plafond_journalier', '10000.00');
    const clientSeuil = parseNonNegativeMoney(
      input.client_obligatoire_seuil,
      'client_obligatoire_seuil',
      '500.00'
    );

    return UserModel.create({
      id_organisation: idOrganisation,
      id_agence: defaultSiegeId,
      acces_toutes_agences: agencyScope.acces_toutes_agences,
      nom_complet: nom,
      identifiant,
      telephone,
      guichet,
      role,
      permissions,
      plafond_operation: plafondOp,
      plafond_journalier: plafondJour,
      client_obligatoire_seuil: clientSeuil,
      peut_imprimer_duplicata:
        input.peut_imprimer_duplicata !== undefined ? Boolean(input.peut_imprimer_duplicata) : true,
      actif: input.actif !== undefined ? Boolean(input.actif) : true,
    });
  }

  static updateUser(
    id: number,
    input: {
      nom_complet?: string;
      identifiant?: string;
      telephone?: string;
      guichet?: string;
      role?: UserRole;
      permissions?: PermissionCode[];
      plafond_operation?: string | number;
      plafond_journalier?: string | number;
      client_obligatoire_seuil?: string | number;
      peut_imprimer_duplicata?: boolean;
      actif?: boolean;
      id_agence?: number | string | null;
      acces_toutes_agences?: boolean;
    },
    idOrganisation = 1
  ): ShopUser {
    OrganisationService.assertActiveSubscription(idOrganisation);

    const existing = UserModel.findById(id, idOrganisation);
    if (!existing) {
      throw new AppError('Utilisateur introuvable.', 404);
    }

    const nextRole = input.role ?? existing.role;
    if (!VALID_ROLES.includes(nextRole)) {
      throw new AppError('Rôle utilisateur invalide.', 400);
    }

    const nextActif = input.actif !== undefined ? Boolean(input.actif) : existing.actif;
    if (existing.role === 'ADMIN' && existing.actif && (nextRole !== 'ADMIN' || !nextActif)) {
      if (UserModel.countActiveAdmins(idOrganisation) <= 1) {
        throw new AppError(
          'Impossible de désactiver ou rétrograder le dernier administrateur actif du shop.',
          400
        );
      }
    }

    const nextNom =
      input.nom_complet !== undefined ? input.nom_complet.trim() : existing.nom_complet;
    if (!nextNom) {
      throw new AppError('Le nom complet ne peut pas être vide.', 400);
    }

    const nextIdentifiant =
      input.identifiant !== undefined
        ? input.identifiant
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9._-]/g, '')
        : existing.identifiant;

    if (!nextIdentifiant || nextIdentifiant.length < 3) {
      throw new AppError('Identifiant invalide.', 400);
    }

    const duplicate = UserModel.findByIdentifiant(nextIdentifiant);
    if (duplicate && duplicate.id_utilisateur !== id) {
      throw new AppError(`L’identifiant "${nextIdentifiant}" est déjà attribué.`, 409);
    }

    const agencyScope =
      input.id_agence !== undefined || input.acces_toutes_agences !== undefined
        ? resolveAgencyAssignment(
            input.id_agence !== undefined ? input.id_agence : existing.id_agence,
            input.acces_toutes_agences !== undefined
              ? input.acces_toutes_agences
              : existing.acces_toutes_agences,
            nextRole,
            idOrganisation
          )
        : {
            id_agence: existing.id_agence ?? null,
            acces_toutes_agences: existing.acces_toutes_agences ?? true,
          };

    const nextPermissions =
      input.permissions !== undefined
        ? sanitizePermissions(input.permissions, nextRole)
        : existing.permissions;

    const updated = UserModel.update(
      id,
      {
        id_agence: agencyScope.id_agence,
        acces_toutes_agences: agencyScope.acces_toutes_agences,
        nom_complet: nextNom,
        identifiant: nextIdentifiant,
        telephone: input.telephone !== undefined ? input.telephone.trim() : existing.telephone,
        guichet:
          input.guichet !== undefined
            ? input.guichet.trim() || 'Guichet 01'
            : existing.guichet,
        role: nextRole,
        permissions: nextPermissions,
        plafond_operation: parseNonNegativeMoney(
          input.plafond_operation,
          'plafond_operation',
          existing.plafond_operation
        ),
        plafond_journalier: parseNonNegativeMoney(
          input.plafond_journalier,
          'plafond_journalier',
          existing.plafond_journalier
        ),
        client_obligatoire_seuil: parseNonNegativeMoney(
          input.client_obligatoire_seuil,
          'client_obligatoire_seuil',
          existing.client_obligatoire_seuil
        ),
        peut_imprimer_duplicata:
          input.peut_imprimer_duplicata !== undefined
            ? Boolean(input.peut_imprimer_duplicata)
            : existing.peut_imprimer_duplicata,
        actif: nextActif,
      },
      idOrganisation
    );

    if (!updated) {
      throw new AppError('Erreur lors de la mise à jour de l’utilisateur.', 500);
    }

    if (!nextActif) {
      UserModel.deleteUserSessions(id);
    }

    return updated;
  }

  static async generateOnboardingQr(
    id: number,
    idOrganisation = 1
  ): Promise<GeneratedQrKeyPayload> {
    OrganisationService.assertActiveSubscription(idOrganisation);

    const existing = UserModel.findById(id, idOrganisation);
    if (!existing) {
      throw new AppError('Utilisateur introuvable.', 404);
    }
    if (!existing.actif) {
      throw new AppError('Activez cet utilisateur avant de lui générer une clé QR.', 400);
    }

    const rawSecret = crypto.randomBytes(24).toString('base64url');
    const qrKey = `CFKEY-${existing.identifiant.toUpperCase()}-${rawSecret}`;
    const tokenHash = crypto.createHash('sha256').update(qrKey).digest('hex');

    const row = db
      .prepare("SELECT datetime('now', 'localtime', '+48 hours') AS exp")
      .get() as { exp: string };

    // Révoque les éventuelles sessions actives pour imposer la nouvelle clé d'accès
    UserModel.deleteUserSessions(id);
    const updatedUser = UserModel.setQrToken(id, tokenHash, row.exp)!;

    const qrDataUrl = await QRCode.toDataURL(qrKey, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 320,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    });

    return {
      user: updatedUser,
      qr_key: qrKey,
      qr_data_url: qrDataUrl,
      expires_at: row.exp,
    };
  }

  static resetUserPin(id: number, actor?: ShopUser, idOrganisation = 1): ShopUser {
    OrganisationService.assertActiveSubscription(idOrganisation);

    const existing = UserModel.findById(id, idOrganisation);
    if (!existing) {
      throw new AppError('Utilisateur introuvable.', 404);
    }

    UserModel.deleteUserSessions(id);
    const updated = UserModel.clearPinHash(id)!;

    AuditModel.log({
      id_organisation: idOrganisation,
      id_utilisateur: actor?.id_utilisateur ?? null,
      nom_utilisateur: actor?.nom_complet ?? 'Direction',
      action: 'PIN_REINITIALISE',
      cible_type: 'UTILISATEUR',
      cible_id: existing.identifiant,
      details: `Réinitialisation du PIN personnel de ${existing.nom_complet}`,
    });

    return updated;
  }
}
