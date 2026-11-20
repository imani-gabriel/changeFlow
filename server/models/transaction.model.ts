import db from '../config/database.ts';
import type { TransactionRecord } from '../../src/types/exchange.ts';
import { formatAmount2, formatRate6 } from '../utils/decimal.ts';

interface RawTransactionRow {
  id_transaction: number;
  reference: string;
  id_taux: number;
  id_devise_source: number;
  id_devise_cible: number;
  code_source: string;
  nom_source: string;
  symbole_source: string;
  code_cible: string;
  nom_cible: string;
  symbole_cible: string;
  taux_conversion: number | string;
  date_effet_taux: string;
  montant_source: number | string;
  montant_cible: number | string;
  date_transaction: string;
  nom_caissier: string;
  nom_client: string;
}

function mapRow(row: RawTransactionRow): TransactionRecord {
  return {
    ...row,
    taux_conversion: formatRate6(row.taux_conversion),
    montant_source: formatAmount2(row.montant_source),
    montant_cible: formatAmount2(row.montant_cible),
  };
}

const BASE_SELECT = `
  SELECT tr.id_transaction,
         tr.reference,
         tr.id_taux,
         te.id_devise_source,
         te.id_devise_cible,
         ds.code_devise AS code_source,
         ds.nom_devise  AS nom_source,
         ds.symbole     AS symbole_source,
         dc.code_devise AS code_cible,
         dc.nom_devise  AS nom_cible,
         dc.symbole     AS symbole_cible,
         te.taux_conversion,
         te.date_effet  AS date_effet_taux,
         tr.montant_source,
         tr.montant_cible,
         tr.date_transaction,
         tr.nom_caissier,
         tr.nom_client
  FROM "TRANSACTION" tr
  JOIN TAUX_ECHANGE te ON te.id_taux = tr.id_taux
  JOIN DEVISE ds ON ds.id_devise = te.id_devise_source
  JOIN DEVISE dc ON dc.id_devise = te.id_devise_cible
`;

export interface TransactionFilters {
  dateDebut?: string;
  dateFin?: string;
  codeDevise?: string;
  caissier?: string;
  search?: string;
  limit?: number;
}

export class TransactionModel {
  static findById(id: number): TransactionRecord | undefined {
    const row = db
      .prepare(`${BASE_SELECT} WHERE tr.id_transaction = ?`)
      .get(id) as RawTransactionRow | undefined;
    return row ? mapRow(row) : undefined;
  }

  static findAll(filters: TransactionFilters = {}): TransactionRecord[] {
    const conditions: string[] = [];
    const params: unknown[] = [];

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
    const limitClause = filters.limit && filters.limit > 0 ? `LIMIT ${Math.floor(filters.limit)}` : '';

    const rows = db
      .prepare(
        `${BASE_SELECT} ${whereClause} ORDER BY tr.date_transaction DESC, tr.id_transaction DESC ${limitClause}`
      )
      .all(...params) as RawTransactionRow[];

    return rows.map(mapRow);
  }

  static findTodayTransactions(): TransactionRecord[] {
    const rows = db
      .prepare(
        `${BASE_SELECT}
         WHERE date(tr.date_transaction) = date('now', 'localtime')
         ORDER BY tr.date_transaction DESC, tr.id_transaction DESC`
      )
      .all() as RawTransactionRow[];

    return rows.map(mapRow);
  }

  static findLastDaysTransactions(days = 7): TransactionRecord[] {
    const rows = db
      .prepare(
        `${BASE_SELECT}
         WHERE date(tr.date_transaction) >= date('now', 'localtime', ?)
         ORDER BY tr.date_transaction ASC, tr.id_transaction ASC`
      )
      .all(`-${days - 1} days`) as RawTransactionRow[];

    return rows.map(mapRow);
  }

  static countAll(): number {
    const row = db.prepare('SELECT COUNT(*) AS total FROM "TRANSACTION"').get() as { total: number };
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

  static listDistinctCaissiers(): string[] {
    const rows = db
      .prepare('SELECT DISTINCT nom_caissier FROM "TRANSACTION" ORDER BY nom_caissier ASC')
      .all() as { nom_caissier: string }[];
    return rows.map((r) => r.nom_caissier);
  }

  static create(data: {
    reference: string;
    id_taux: number;
    montant_source: string;
    montant_cible: string;
    nom_caissier: string;
    nom_client: string;
  }): TransactionRecord {
    const info = db
      .prepare(
        `
        INSERT INTO "TRANSACTION" (reference, id_taux, montant_source, montant_cible, date_transaction, nom_caissier, nom_client)
        VALUES (?, ?, ?, ?, datetime('now', 'localtime'), ?, ?)
      `
      )
      .run(
        data.reference,
        data.id_taux,
        data.montant_source,
        data.montant_cible,
        data.nom_caissier.trim(),
        data.nom_client.trim() || 'Client Comptoir'
      );

    return this.findById(Number(info.lastInsertRowid))!;
  }
}
