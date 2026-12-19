import db from '../config/database.ts';
import type {
  AlerteConformiteRecord,
  AlerteSeverite,
  AlerteStatut,
} from '../../src/types/exchange.ts';

interface RawAlerteRow {
  id_alerte: number;
  type_alerte: string;
  severite: AlerteSeverite;
  id_transaction: number | null;
  reference_tx: string;
  id_client: number | null;
  nom_client: string;
  montant_usd_equiv: number | string;
  description: string;
  statut: AlerteStatut;
  traitee_par: string | null;
  note_traitement: string;
  traitee_at: string | null;
  created_at: string;
}

function mapAlerte(row: RawAlerteRow): AlerteConformiteRecord {
  return {
    id_alerte: row.id_alerte,
    type_alerte: row.type_alerte,
    severite: row.severite,
    id_transaction: row.id_transaction ?? null,
    reference_tx: row.reference_tx ?? '',
    id_client: row.id_client ?? null,
    nom_client: row.nom_client ?? '',
    montant_usd_equiv: Number(row.montant_usd_equiv ?? 0).toFixed(2),
    description: row.description,
    statut: row.statut,
    traitee_par: row.traitee_par ?? null,
    note_traitement: row.note_traitement ?? '',
    traitee_at: row.traitee_at ?? null,
    created_at: row.created_at,
  };
}

export class ComplianceModel {
  static create(data: {
    type_alerte: string;
    severite: AlerteSeverite;
    id_transaction: number | null;
    reference_tx: string;
    id_client: number | null;
    nom_client: string;
    montant_usd_equiv: string;
    description: string;
  }): AlerteConformiteRecord {
    const info = db
      .prepare(
        `
        INSERT INTO ALERTE_CONFORMITE (
          type_alerte, severite, id_transaction, reference_tx,
          id_client, nom_client, montant_usd_equiv, description, statut
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OUVERTE')
      `
      )
      .run(
        data.type_alerte,
        data.severite,
        data.id_transaction,
        data.reference_tx,
        data.id_client,
        data.nom_client,
        data.montant_usd_equiv,
        data.description
      );

    return this.findById(Number(info.lastInsertRowid))!;
  }

  static findById(id: number): AlerteConformiteRecord | undefined {
    const row = db
      .prepare('SELECT * FROM ALERTE_CONFORMITE WHERE id_alerte = ?')
      .get(id) as RawAlerteRow | undefined;
    return row ? mapAlerte(row) : undefined;
  }

  static list(filters?: { statut?: string; limit?: number }): AlerteConformiteRecord[] {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (filters?.statut && filters.statut !== 'TOUTES') {
      conditions.push('statut = ?');
      params.push(filters.statut);
    }
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = Math.min(Math.max(filters?.limit ?? 120, 1), 300);

    const rows = db
      .prepare(
        `
        SELECT * FROM ALERTE_CONFORMITE
        ${whereClause}
        ORDER BY CASE WHEN statut = 'OUVERTE' THEN 0 ELSE 1 END,
                 created_at DESC,
                 id_alerte DESC
        LIMIT ?
      `
      )
      .all(...params, limit) as RawAlerteRow[];

    return rows.map(mapAlerte);
  }

  static countOpenToday(dateIso: string): number {
    const row = db
      .prepare(
        `
        SELECT COUNT(*) AS total
        FROM ALERTE_CONFORMITE
        WHERE date(created_at) = date(?) AND statut = 'OUVERTE'
      `
      )
      .get(dateIso) as { total: number };
    return row.total;
  }

  static resolve(
    id: number,
    statut: 'VERIFIEE' | 'CLASSEE',
    traiteePar: string,
    noteTraitement: string
  ): AlerteConformiteRecord {
    db.prepare(
      `
      UPDATE ALERTE_CONFORMITE
      SET statut = ?,
          traitee_par = ?,
          note_traitement = ?,
          traitee_at = datetime('now', 'localtime')
      WHERE id_alerte = ?
    `
    ).run(statut, traiteePar, noteTraitement, id);

    return this.findById(id)!;
  }
}
