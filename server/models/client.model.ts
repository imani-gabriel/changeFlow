import db from '../config/database.ts';
import type { ClientKycRecord, ClientTypeRdc, PieceIdentiteType } from '../../src/types/exchange.ts';

interface RawClientRow {
  id_client: number;
  nom_complet: string;
  type_client: ClientTypeRdc;
  telephone: string;
  email: string;
  adresse: string;
  type_piece: PieceIdentiteType;
  numero_piece: string;
  date_expiration_piece: string;
  statut_vip: number;
  bonus_taux_pct: number | string;
  notes: string;
  actif: number;
  created_at: string;
  updated_at: string;
  nb_operations?: number;
  derniere_operation_at?: string | null;
}

function mapClient(row: RawClientRow): ClientKycRecord {
  return {
    id_client: row.id_client,
    nom_complet: row.nom_complet,
    type_client: row.type_client === 'ENTREPRISE' ? 'ENTREPRISE' : 'PARTICULIER',
    telephone: row.telephone ?? '',
    email: row.email ?? '',
    adresse: row.adresse ?? '',
    type_piece: (row.type_piece ?? '') as PieceIdentiteType,
    numero_piece: row.numero_piece ?? '',
    date_expiration_piece: row.date_expiration_piece ?? '',
    statut_vip: Boolean(row.statut_vip),
    bonus_taux_pct: Number(row.bonus_taux_pct ?? 0).toFixed(2),
    notes: row.notes ?? '',
    actif: Boolean(row.actif),
    created_at: row.created_at,
    updated_at: row.updated_at,
    nb_operations: row.nb_operations ?? 0,
    derniere_operation_at: row.derniere_operation_at ?? null,
  };
}

export class ClientModel {
  static findAll(
    filters?: { search?: string; onlyActive?: boolean },
    idOrganisation = 1
  ): ClientKycRecord[] {
    const conditions: string[] = ['c.id_organisation = ?'];
    const params: unknown[] = [idOrganisation];

    if (filters?.onlyActive) {
      conditions.push('c.actif = 1');
    }
    if (filters?.search?.trim()) {
      const q = `%${filters.search.trim()}%`;
      conditions.push(
        '(LOWER(c.nom_complet) LIKE LOWER(?) OR LOWER(c.telephone) LIKE LOWER(?) OR LOWER(c.numero_piece) LIKE LOWER(?))'
      );
      params.push(q, q, q);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const rows = db
      .prepare(
        `
        SELECT c.*,
               (
                 SELECT COUNT(*)
                 FROM "TRANSACTION" t
                 WHERE t.id_client = c.id_client AND t.id_organisation = c.id_organisation AND COALESCE(t.statut, 'VALIDEE') = 'VALIDEE'
               ) AS nb_operations,
               (
                 SELECT MAX(t.date_transaction)
                 FROM "TRANSACTION" t
                 WHERE t.id_client = c.id_client AND t.id_organisation = c.id_organisation AND COALESCE(t.statut, 'VALIDEE') = 'VALIDEE'
               ) AS derniere_operation_at
        FROM CLIENT_KYC c
        ${whereClause}
        ORDER BY c.statut_vip DESC, c.nom_complet ASC
      `
      )
      .all(...params) as RawClientRow[];

    return rows.map(mapClient);
  }

  static findById(id: number, idOrganisation?: number): ClientKycRecord | undefined {
    const where =
      idOrganisation !== undefined
        ? 'WHERE c.id_client = ? AND c.id_organisation = ?'
        : 'WHERE c.id_client = ?';
    const params = idOrganisation !== undefined ? [id, idOrganisation] : [id];
    const row = db
      .prepare(
        `
        SELECT c.*,
               (
                 SELECT COUNT(*)
                 FROM "TRANSACTION" t
                 WHERE t.id_client = c.id_client AND t.id_organisation = c.id_organisation AND COALESCE(t.statut, 'VALIDEE') = 'VALIDEE'
               ) AS nb_operations,
               (
                 SELECT MAX(t.date_transaction)
                 FROM "TRANSACTION" t
                 WHERE t.id_client = c.id_client AND t.id_organisation = c.id_organisation AND COALESCE(t.statut, 'VALIDEE') = 'VALIDEE'
               ) AS derniere_operation_at
        FROM CLIENT_KYC c
        ${where}
      `
      )
      .get(...params) as RawClientRow | undefined;

    return row ? mapClient(row) : undefined;
  }

  static create(data: {
    id_organisation?: number;
    nom_complet: string;
    type_client: ClientTypeRdc;
    telephone: string;
    email: string;
    adresse: string;
    type_piece: PieceIdentiteType;
    numero_piece: string;
    date_expiration_piece: string;
    statut_vip: boolean;
    bonus_taux_pct: string;
    notes: string;
    actif: boolean;
  }): ClientKycRecord {
    const orgId = data.id_organisation ?? 1;
    const info = db
      .prepare(
        `
        INSERT INTO CLIENT_KYC (
          id_organisation, nom_complet, type_client, telephone, email, adresse,
          type_piece, numero_piece, date_expiration_piece,
          statut_vip, bonus_taux_pct, notes, actif
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        orgId,
        data.nom_complet,
        data.type_client,
        data.telephone,
        data.email,
        data.adresse,
        data.type_piece,
        data.numero_piece,
        data.date_expiration_piece,
        data.statut_vip ? 1 : 0,
        data.bonus_taux_pct,
        data.notes,
        data.actif ? 1 : 0
      );

    return this.findById(Number(info.lastInsertRowid), orgId)!;
  }

  static update(
    id: number,
    data: {
      nom_complet: string;
      type_client: ClientTypeRdc;
      telephone: string;
      email: string;
      adresse: string;
      type_piece: PieceIdentiteType;
      numero_piece: string;
      date_expiration_piece: string;
      statut_vip: boolean;
      bonus_taux_pct: string;
      notes: string;
      actif: boolean;
    },
    idOrganisation = 1
  ): ClientKycRecord {
    db.prepare(
      `
      UPDATE CLIENT_KYC
      SET nom_complet = ?,
          type_client = ?,
          telephone = ?,
          email = ?,
          adresse = ?,
          type_piece = ?,
          numero_piece = ?,
          date_expiration_piece = ?,
          statut_vip = ?,
          bonus_taux_pct = ?,
          notes = ?,
          actif = ?,
          updated_at = datetime('now', 'localtime')
      WHERE id_client = ? AND id_organisation = ?
    `
    ).run(
      data.nom_complet,
      data.type_client,
      data.telephone,
      data.email,
      data.adresse,
      data.type_piece,
      data.numero_piece,
      data.date_expiration_piece,
      data.statut_vip ? 1 : 0,
      data.bonus_taux_pct,
      data.notes,
      data.actif ? 1 : 0,
      id,
      idOrganisation
    );

    return this.findById(id, idOrganisation)!;
  }
}
