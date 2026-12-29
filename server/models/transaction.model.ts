import db from '../config/database.ts';
import type { TransactionRecord, TransactionStatut } from '../../src/types/exchange.ts';
import { formatAmount2, formatRate6 } from '../utils/decimal.ts';

interface RawTransactionRow {
  id_transaction: number;
  reference: string;
  id_taux: number;
  id_utilisateur: number | null;
  id_client: number | null;
  id_devise_source: number;
  id_devise_cible: number;
  code_source: string;
  nom_source: string;
  symbole_source: string;
  code_cible: string;
  nom_cible: string;
  symbole_cible: string;
  taux_conversion: number | string;
  taux_standard: number | string | null;
  taux_applique: number | string | null;
  frais_commission: number | string | null;
  motif_taux_negocie: string | null;
  date_effet_taux: string;
  montant_source: number | string;
  montant_cible: number | string;
  date_transaction: string;
  nom_caissier: string;
  nom_client: string;
  statut: TransactionStatut | null;
  annulee_at: string | null;
  motif_annulation: string | null;
  id_agence?: number | null;
  code_agence?: string | null;
  nom_agence?: string | null;
}

function mapRow(row: RawTransactionRow): TransactionRecord {
  const stdRate = formatRate6(row.taux_standard ?? row.taux_conversion);
  const appRate = formatRate6(row.taux_applique ?? row.taux_conversion);
  return {
    id_transaction: row.id_transaction,
    reference: row.reference,
    id_taux: row.id_taux,
    id_utilisateur: row.id_utilisateur,
    id_client: row.id_client ?? null,
    id_devise_source: row.id_devise_source,
    id_devise_cible: row.id_devise_cible,
    code_source: row.code_source,
    nom_source: row.nom_source,
    symbole_source: row.symbole_source,
    code_cible: row.code_cible,
    nom_cible: row.nom_cible,
    symbole_cible: row.symbole_cible,
    taux_conversion: appRate,
    taux_standard: stdRate,
    taux_applique: appRate,
    frais_commission: formatAmount2(row.frais_commission ?? 0),
    motif_taux_negocie: row.motif_taux_negocie ?? '',
    date_effet_taux: row.date_effet_taux,
    montant_source: formatAmount2(row.montant_source),
    montant_cible: formatAmount2(row.montant_cible),
    date_transaction: row.date_transaction,
    nom_caissier: row.nom_caissier,
    nom_client: row.nom_client,
    statut: row.statut === 'ANNULEE' ? 'ANNULEE' : 'VALIDEE',
    annulee_at: row.annulee_at ?? null,
    motif_annulation: row.motif_annulation ?? null,
    id_agence: row.id_agence ?? null,
    code_agence: row.code_agence ?? null,
    nom_agence: row.nom_agence ?? null,
  };
}

const BASE_SELECT = `
  SELECT tr.id_transaction,
         tr.reference,
         tr.id_taux,
         tr.id_utilisateur,
         tr.id_client,
         te.id_devise_source,
         te.id_devise_cible,
         ds.code_devise AS code_source,
         ds.nom_devise  AS nom_source,
         ds.symbole     AS symbole_source,
         dc.code_devise AS code_cible,
         dc.nom_devise  AS nom_cible,
         dc.symbole     AS symbole_cible,
         te.taux_conversion,
         tr.taux_standard,
         tr.taux_applique,
         tr.frais_commission,
         tr.motif_taux_negocie,
         te.date_effet  AS date_effet_taux,
         tr.montant_source,
         tr.montant_cible,
         tr.date_transaction,
         tr.nom_caissier,
         tr.nom_client,
         COALESCE(tr.statut, 'VALIDEE') AS statut,
         tr.annulee_at,
         tr.motif_annulation,
         tr.id_agence,
         ag.code_agence,
         ag.nom_agence
  FROM "TRANSACTION" tr
  JOIN TAUX_ECHANGE te ON te.id_taux = tr.id_taux
  JOIN DEVISE ds ON ds.id_devise = te.id_devise_source
  JOIN DEVISE dc ON dc.id_devise = te.id_devise_cible
  LEFT JOIN AGENCE ag ON ag.id_agence = tr.id_agence
`;

export interface TransactionFilters {
  idOrganisation?: number;
  idAgence?: number;
  dateDebut?: string;
  dateFin?: string;
  codeDevise?: string;
  caissier?: string;
  search?: string;
  statut?: TransactionStatut;
  onlyValid?: boolean;
  limit?: number;
}

export class TransactionModel {
  static findById(id: number, idOrganisation?: number): TransactionRecord | undefined {
    const where =
      idOrganisation !== undefined
        ? 'WHERE tr.id_transaction = ? AND tr.id_organisation = ?'
        : 'WHERE tr.id_transaction = ?';
    const params = idOrganisation !== undefined ? [id, idOrganisation] : [id];
    const row = db
      .prepare(`${BASE_SELECT} ${where}`)
      .get(...params) as RawTransactionRow | undefined;
    return row ? mapRow(row) : undefined;
  }

  static findAll(filters: TransactionFilters = {}): TransactionRecord[] {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.idOrganisation !== undefined) {
      conditions.push('tr.id_organisation = ?');
      params.push(filters.idOrganisation);
    }
    if (filters.idAgence !== undefined) {
      conditions.push('tr.id_agence = ?');
      params.push(filters.idAgence);
    }
    if (filters.onlyValid) {
      conditions.push("COALESCE(tr.statut, 'VALIDEE') = 'VALIDEE'");
    } else if (filters.statut) {
      conditions.push("COALESCE(tr.statut, 'VALIDEE') = ?");
      params.push(filters.statut);
    }
    if (filters.dateDebut) {
      conditions.push('date(tr.date_transaction) >= date(?)');
      params.push(filters.dateDebut);
    }
    if (filters.dateFin) {
      conditions.push('date(tr.date_transaction) <= date(?)');
      params.push(filters.dateFin);
    }
    if (filters.codeDevise) {
      conditions.push('(UPPER(ds.code_devise) = UPPER(?) OR UPPER(dc.code_devise) = UPPER(?))');
      params.push(filters.codeDevise, filters.codeDevise);
    }
    if (filters.caissier) {
      conditions.push('LOWER(tr.nom_caissier) LIKE LOWER(?)');
      params.push(`%${filters.caissier.trim()}%`);
    }
    if (filters.search) {
      const q = `%${filters.search.trim()}%`;
      conditions.push(
        '(LOWER(tr.reference) LIKE LOWER(?) OR LOWER(tr.nom_client) LIKE LOWER(?) OR LOWER(tr.nom_caissier) LIKE LOWER(?))'
      );
      params.push(q, q, q);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    let limitClause = '';
    if (filters.limit && Number.isFinite(filters.limit) && filters.limit > 0) {
      limitClause = 'LIMIT ?';
      params.push(Math.min(Math.max(1, Math.floor(filters.limit)), 1000));
    }

    const rows = db
      .prepare(
        `${BASE_SELECT} ${whereClause} ORDER BY tr.date_transaction DESC, tr.id_transaction DESC ${limitClause}`
      )
      .all(...params) as RawTransactionRow[];

    return rows.map(mapRow);
  }

  static findTodayTransactions(idOrganisation = 1): TransactionRecord[] {
    const rows = db
      .prepare(
        `${BASE_SELECT}
         WHERE tr.id_organisation = ?
           AND date(tr.date_transaction) = date('now', 'localtime')
           AND COALESCE(tr.statut, 'VALIDEE') = 'VALIDEE'
         ORDER BY tr.date_transaction DESC, tr.id_transaction DESC`
      )
      .all(idOrganisation) as RawTransactionRow[];

    return rows.map(mapRow);
  }

  static findTodayByUser(
    idUtilisateur: number,
    nomComplet: string,
    idOrganisation = 1
  ): TransactionRecord[] {
    const rows = db
      .prepare(
        `${BASE_SELECT}
         WHERE tr.id_organisation = ?
           AND (tr.id_utilisateur = ? OR (tr.id_utilisateur IS NULL AND tr.nom_caissier = ?))
           AND date(tr.date_transaction) = date('now', 'localtime')
           AND COALESCE(tr.statut, 'VALIDEE') = 'VALIDEE'
         ORDER BY tr.date_transaction DESC`
      )
      .all(idOrganisation, idUtilisateur, nomComplet) as RawTransactionRow[];

    return rows.map(mapRow);
  }

  static findLastDaysTransactions(days = 7, idOrganisation = 1): TransactionRecord[] {
    const safeDays = Math.min(Math.max(1, Math.floor(days)), 365);
    const rows = db
      .prepare(
        `${BASE_SELECT}
         WHERE tr.id_organisation = ?
           AND date(tr.date_transaction) >= date('now', 'localtime', ?)
           AND COALESCE(tr.statut, 'VALIDEE') = 'VALIDEE'
         ORDER BY tr.date_transaction ASC, tr.id_transaction ASC`
      )
      .all(idOrganisation, `-${safeDays - 1} days`) as RawTransactionRow[];

    return rows.map(mapRow);
  }

  static countAll(idOrganisation?: number): number {
    const row =
      idOrganisation !== undefined
        ? (db
            .prepare('SELECT COUNT(*) AS total FROM "TRANSACTION" WHERE id_organisation = ?')
            .get(idOrganisation) as { total: number })
        : (db.prepare('SELECT COUNT(*) AS total FROM "TRANSACTION"').get() as { total: number });
    return row.total;
  }

  static countValid(idOrganisation = 1): number {
    const row = db
      .prepare(
        `SELECT COUNT(*) AS total FROM "TRANSACTION" WHERE id_organisation = ? AND COALESCE(statut, 'VALIDEE') = 'VALIDEE'`
      )
      .get(idOrganisation) as { total: number };
    return row.total;
  }

  static getSqlTodayDate(): string {
    const row = db.prepare("SELECT date('now', 'localtime') AS today").get() as { today: string };
    return row.today;
  }

  static getSqlDateSequencePrefix(): string {
    const row = db
      .prepare("SELECT strftime('%Y%m%d', 'now', 'localtime') AS ymd")
      .get() as { ymd: string };
    return row.ymd;
  }

  static listDistinctCaissiers(idOrganisation = 1, idAgence?: number): string[] {
    const conds = ['id_organisation = ?'];
    const params: unknown[] = [idOrganisation];
    if (idAgence !== undefined) {
      conds.push('id_agence = ?');
      params.push(idAgence);
    }
    const rows = db
      .prepare(
        `SELECT DISTINCT nom_caissier FROM "TRANSACTION" WHERE ${conds.join(' AND ')} ORDER BY nom_caissier ASC`
      )
      .all(...params) as { nom_caissier: string }[];
    return rows.map((r) => r.nom_caissier);
  }

  static create(data: {
    id_organisation?: number;
    id_agence?: number | null;
    reference: string;
    id_taux: number;
    id_utilisateur: number | null;
    id_client?: number | null;
    montant_source: string;
    montant_cible: string;
    taux_standard?: string;
    taux_applique?: string;
    frais_commission?: string;
    motif_taux_negocie?: string;
    nom_caissier: string;
    nom_client: string;
  }): TransactionRecord {
    const orgId = data.id_organisation ?? 1;
    const info = db
      .prepare(
        `
        INSERT INTO "TRANSACTION" (
          id_organisation, id_agence,
          reference, id_taux, id_utilisateur, id_client,
          montant_source, montant_cible,
          taux_standard, taux_applique, frais_commission, motif_taux_negocie,
          date_transaction, nom_caissier, nom_client, statut
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'), ?, ?, 'VALIDEE')
      `
      )
      .run(
        orgId,
        data.id_agence ?? null,
        data.reference,
        data.id_taux,
        data.id_utilisateur,
        data.id_client ?? null,
        data.montant_source,
        data.montant_cible,
        data.taux_standard ?? null,
        data.taux_applique ?? null,
        data.frais_commission ?? '0.00',
        (data.motif_taux_negocie ?? '').trim(),
        data.nom_caissier.trim(),
        data.nom_client.trim() || 'Client Comptoir'
      );

    return this.findById(Number(info.lastInsertRowid), orgId)!;
  }

  static markCancelled(
    idTransaction: number,
    idUtilisateur: number,
    motif: string,
    idOrganisation?: number
  ): TransactionRecord {
    if (idOrganisation !== undefined) {
      db.prepare(
        `
        UPDATE "TRANSACTION"
        SET statut = 'ANNULEE',
            annulee_at = datetime('now', 'localtime'),
            annulee_par = ?,
            motif_annulation = ?
        WHERE id_transaction = ? AND id_organisation = ?
      `
      ).run(idUtilisateur, motif, idTransaction, idOrganisation);
    } else {
      db.prepare(
        `
        UPDATE "TRANSACTION"
        SET statut = 'ANNULEE',
            annulee_at = datetime('now', 'localtime'),
            annulee_par = ?,
            motif_annulation = ?
        WHERE id_transaction = ?
      `
      ).run(idUtilisateur, motif, idTransaction);
    }

    return this.findById(idTransaction, idOrganisation)!;
  }
}
