import db from '../config/database.ts';
import { AuditModel } from '../models/audit.model.ts';
import { ClientModel } from '../models/client.model.ts';
import { TransactionModel } from '../models/transaction.model.ts';
import { ModuleService } from './module.service.ts';
import type {
  ClientKycRecord,
  ClientTypeRdc,
  PieceIdentiteType,
  ShopUser,
  TransactionRecord,
} from '../../src/types/exchange.ts';
import { AppError } from '../utils/errors.ts';

const VALID_TYPES_CLIENT: ClientTypeRdc[] = ['PARTICULIER', 'ENTREPRISE'];
const VALID_PIECES: PieceIdentiteType[] = [
  '',
  'CARTE_ELECTEUR',
  'PASSEPORT',
  'PERMIS',
  'CARTE_IDENTITE',
  'RCCM',
];

export class ClientService {
  static list(
    filters?: { search?: string; onlyActive?: boolean },
    idOrganisation = 1
  ): ClientKycRecord[] {
    ModuleService.assertModuleEnabled('repertoire_clients_kyc', 'Répertoire Clients & KYC');
    return ClientModel.findAll(filters, idOrganisation);
  }

  static getById(
    id: number,
    idOrganisation = 1
  ): { client: ClientKycRecord; transactions: TransactionRecord[] } {
    ModuleService.assertModuleEnabled('repertoire_clients_kyc', 'Répertoire Clients & KYC');
    const client = ClientModel.findById(id, idOrganisation);
    if (!client) {
      throw new AppError('Client introuvable.', 404);
    }
    const transactions = TransactionModel.findAll({
      idOrganisation,
      search: client.nom_complet,
      limit: 30,
    }).filter(
      (tx) => tx.id_client === client.id_client || tx.nom_client.toLowerCase() === client.nom_complet.toLowerCase()
    );
    return { client, transactions };
  }

  static create(
    input: {
      nom_complet?: string;
      type_client?: ClientTypeRdc;
      telephone?: string;
      email?: string;
      adresse?: string;
      type_piece?: PieceIdentiteType;
      numero_piece?: string;
      date_expiration_piece?: string;
      statut_vip?: boolean;
      bonus_taux_pct?: number | string;
      notes?: string;
      actif?: boolean;
    },
    actor: ShopUser
  ): ClientKycRecord {
    ModuleService.assertModuleEnabled('repertoire_clients_kyc', 'Répertoire Clients & KYC');

    const nom = (input.nom_complet ?? '').trim();
    if (nom.length < 2) {
      throw new AppError('Le nom complet ou la raison sociale du client est requis.', 400);
    }
    const typeClient: ClientTypeRdc =
      input.type_client && VALID_TYPES_CLIENT.includes(input.type_client)
        ? input.type_client
        : 'PARTICULIER';
    const typePiece: PieceIdentiteType =
      input.type_piece && VALID_PIECES.includes(input.type_piece) ? input.type_piece : '';
    const bonusNum = Math.min(Math.max(Number(input.bonus_taux_pct ?? 0) || 0, 0), 5);

    const orgId = actor.id_organisation ?? 1;
    const created = db.transaction(() => {
      const client = ClientModel.create({
        id_organisation: orgId,
        nom_complet: nom,
        type_client: typeClient,
        telephone: (input.telephone ?? '').trim(),
        email: (input.email ?? '').trim(),
        adresse: (input.adresse ?? '').trim(),
        type_piece: typePiece,
        numero_piece: (input.numero_piece ?? '').trim(),
        date_expiration_piece: (input.date_expiration_piece ?? '').trim(),
        statut_vip: Boolean(input.statut_vip),
        bonus_taux_pct: bonusNum.toFixed(2),
        notes: (input.notes ?? '').trim(),
        actif: input.actif !== false,
      });

      AuditModel.log({
        id_organisation: orgId,
        id_utilisateur: actor.id_utilisateur,
        nom_utilisateur: actor.nom_complet,
        action: 'CLIENT_KYC_CREE',
        cible_type: 'CLIENT_KYC',
        cible_id: String(client.id_client),
        details: `${client.nom_complet} (${client.type_client})${
          client.numero_piece ? ` · Pièce: ${client.type_piece} ${client.numero_piece}` : ''
        }`,
      });

      return client;
    })();

    return created;
  }

  static update(
    id: number,
    input: Partial<{
      nom_complet: string;
      type_client: ClientTypeRdc;
      telephone: string;
      email: string;
      adresse: string;
      type_piece: PieceIdentiteType;
      numero_piece: string;
      date_expiration_piece: string;
      statut_vip: boolean;
      bonus_taux_pct: number | string;
      notes: string;
      actif: boolean;
    }>,
    actor: ShopUser
  ): ClientKycRecord {
    ModuleService.assertModuleEnabled('repertoire_clients_kyc', 'Répertoire Clients & KYC');
    const orgId = actor.id_organisation ?? 1;
    const existing = ClientModel.findById(id, orgId);
    if (!existing) {
      throw new AppError('Client introuvable.', 404);
    }

    const nom = input.nom_complet !== undefined ? input.nom_complet.trim() : existing.nom_complet;
    if (nom.length < 2) {
      throw new AppError('Le nom du client doit contenir au moins 2 caractères.', 400);
    }

    const typeClient: ClientTypeRdc =
      input.type_client && VALID_TYPES_CLIENT.includes(input.type_client)
        ? input.type_client
        : existing.type_client;
    const typePiece: PieceIdentiteType =
      input.type_piece !== undefined && VALID_PIECES.includes(input.type_piece)
        ? input.type_piece
        : existing.type_piece;
    const bonusNum =
      input.bonus_taux_pct !== undefined
        ? Math.min(Math.max(Number(input.bonus_taux_pct) || 0, 0), 5)
        : Number(existing.bonus_taux_pct);

    return db.transaction(() => {
      const updated = ClientModel.update(
        id,
        {
          nom_complet: nom,
          type_client: typeClient,
          telephone: input.telephone !== undefined ? input.telephone.trim() : existing.telephone,
          email: input.email !== undefined ? input.email.trim() : existing.email,
          adresse: input.adresse !== undefined ? input.adresse.trim() : existing.adresse,
          type_piece: typePiece,
          numero_piece: input.numero_piece !== undefined ? input.numero_piece.trim() : existing.numero_piece,
          date_expiration_piece:
            input.date_expiration_piece !== undefined
              ? input.date_expiration_piece.trim()
              : existing.date_expiration_piece,
          statut_vip: input.statut_vip !== undefined ? Boolean(input.statut_vip) : existing.statut_vip,
          bonus_taux_pct: bonusNum.toFixed(2),
          notes: input.notes !== undefined ? input.notes.trim() : existing.notes,
          actif: input.actif !== undefined ? Boolean(input.actif) : existing.actif,
        },
        orgId
      );

      AuditModel.log({
        id_organisation: orgId,
        id_utilisateur: actor.id_utilisateur,
        nom_utilisateur: actor.nom_complet,
        action: 'CLIENT_KYC_MODIFIE',
        cible_type: 'CLIENT_KYC',
        cible_id: String(updated.id_client),
        details: `${updated.nom_complet} · VIP: ${updated.statut_vip ? 'Oui' : 'Non'} · Actif: ${
          updated.actif ? 'Oui' : 'Non'
        }`,
      });

      return updated;
    })();
  }
}
