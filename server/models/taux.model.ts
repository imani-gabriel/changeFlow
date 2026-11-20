import db from '../config/database.ts';
import type { TauxEchange } from '../../src/types/exchange.ts';
import { formatRate6 } from '../utils/decimal.ts';

interface RawTauxRow {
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
  date_effet: string;
  created_at: string;
}

function mapRow(row: RawTauxRow): TauxEchange {
  return {
    ...row,
    taux_conversion: formatRate6(row.taux_conversion),
  };
}

export class TauxModel {
  static findById(id: number): TauxEchange | undefined {
    const row = db
      .prepare(
        `
        SELECT t.id_taux, t.id_devise_source, t.id_devise_cible,
               ds.code_devise AS code_source, ds.nom_devise AS nom_source, ds.symbole AS symbole_source,
               dc.code_devise AS code_cible, dc.nom_devise AS nom_cible, dc.symbole AS symbole_cible,
               t.taux_conversion, t.date_effet, t.created_at
        FROM TAUX_ECHANGE t
        JOIN DEVISE ds ON ds.id_devise = t.id_devise_source
        JOIN DEVISE dc ON dc.id_devise = t.id_devise_cible
        WHERE t.id_taux = ?
      `
      )
      .get(id) as RawTauxRow | undefined;

    return row ? mapRow(row) : undefined;
  }

  static findLatestApplicable(idSource: number, idCible: number): TauxEchange | undefined {
    const row = db
      .prepare(
        `
        SELECT t.id_taux, t.id_devise_source, t.id_devise_cible,
               ds.code_devise AS code_source, ds.nom_devise AS nom_source, ds.symbole AS symbole_source,
               dc.code_devise AS code_cible, dc.nom_devise AS nom_cible, dc.symbole AS symbole_cible,
               t.taux_conversion, t.date_effet, t.created_at
        FROM TAUX_ECHANGE t
        JOIN DEVISE ds ON ds.id_devise = t.id_devise_source
        JOIN DEVISE dc ON dc.id_devise = t.id_devise_cible
        WHERE t.id_devise_source = ?
          AND t.id_devise_cible = ?
          AND t.date_effet <= datetime('now', 'localtime')
        ORDER BY t.date_effet DESC, t.id_taux DESC
        LIMIT 1
      `
      )
      .get(idSource, idCible) as RawTauxRow | undefined;

    return row ? mapRow(row) : undefined;
  }

  static findAllActivePairs(): TauxEchange[] {
    const rows = db
      .prepare(
        `
        SELECT t.id_taux, t.id_devise_source, t.id_devise_cible,
               ds.code_devise AS code_source, ds.nom_devise AS nom_source, ds.symbole AS symbole_source,
               dc.code_devise AS code_cible, dc.nom_devise AS nom_cible, dc.symbole AS symbole_cible,
               t.taux_conversion, t.date_effet, t.created_at
        FROM TAUX_ECHANGE t
        JOIN DEVISE ds ON ds.id_devise = t.id_devise_source
        JOIN DEVISE dc ON dc.id_devise = t.id_devise_cible
        WHERE ds.actif = 1
          AND dc.actif = 1
          AND t.id_taux = (
            SELECT t2.id_taux
            FROM TAUX_ECHANGE t2
            WHERE t2.id_devise_source = t.id_devise_source
              AND t2.id_devise_cible = t.id_devise_cible
              AND t2.date_effet <= datetime('now', 'localtime')
            ORDER BY t2.date_effet DESC, t2.id_taux DESC
            LIMIT 1
          )
        ORDER BY ds.code_devise ASC, dc.code_devise ASC
      `
      )
      .all() as RawTauxRow[];

    return rows.map((r) => ({ ...mapRow(r), est_actif_actuellement: true }));
  }

  static findHistory(filters?: { idSource?: number; idCible?: number }): TauxEchange[] {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters?.idSource) {
      conditions.push('t.id_devise_source = ?');
      params.push(filters.idSource);
    }
    if (filters?.idCible) {
      conditions.push('t.id_devise_cible = ?');
      params.push(filters.idCible);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const activeIds = new Set(this.findAllActivePairs().map((t) => t.id_taux));

    const rows = db
      .prepare(
        `
        SELECT t.id_taux, t.id_devise_source, t.id_devise_cible,
               ds.code_devise AS code_source, ds.nom_devise AS nom_source, ds.symbole AS symbole_source,
               dc.code_devise AS code_cible, dc.nom_devise AS nom_cible, dc.symbole AS symbole_cible,
               t.taux_conversion, t.date_effet, t.created_at
        FROM TAUX_ECHANGE t
        JOIN DEVISE ds ON ds.id_devise = t.id_devise_source
        JOIN DEVISE dc ON dc.id_devise = t.id_devise_cible
        ${whereClause}
        ORDER BY t.date_effet DESC, t.id_taux DESC
      `
      )
      .all(...params) as RawTauxRow[];

    return rows.map((r) => ({
      ...mapRow(r),
      est_actif_actuellement: activeIds.has(r.id_taux),
    }));
  }

  static create(data: {
    id_devise_source: number;
    id_devise_cible: number;
    taux_conversion: string;
    date_effet?: string | null;
  }): TauxEchange {
    if (data.date_effet) {
      const info = db
        .prepare(
          `
          INSERT INTO TAUX_ECHANGE (id_devise_source, id_devise_cible, taux_conversion, date_effet)
          VALUES (?, ?, ?, ?)
        `
        )
        .run(data.id_devise_source, data.id_devise_cible, data.taux_conversion, data.date_effet);
      return this.findById(Number(info.lastInsertRowid))!;
    }

    const info = db
      .prepare(
        `
        INSERT INTO TAUX_ECHANGE (id_devise_source, id_devise_cible, taux_conversion, date_effet)
        VALUES (?, ?, ?, datetime('now', 'localtime'))
      `
      )
      .run(data.id_devise_source, data.id_devise_cible, data.taux_conversion);
    return this.findById(Number(info.lastInsertRowid))!;
  }
}
