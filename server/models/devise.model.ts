import db from '../config/database.ts';
import type { Devise } from '../../src/types/exchange.ts';

export class DeviseModel {
  static findAll(onlyActive = false): Devise[] {
    const sql = onlyActive
      ? 'SELECT * FROM DEVISE WHERE actif = 1 ORDER BY code_devise ASC'
      : 'SELECT * FROM DEVISE ORDER BY actif DESC, code_devise ASC';
    return db.prepare(sql).all() as Devise[];
  }

  static findById(id: number): Devise | undefined {
    return db.prepare('SELECT * FROM DEVISE WHERE id_devise = ?').get(id) as Devise | undefined;
  }

  static findByCode(code: string): Devise | undefined {
    return db
      .prepare('SELECT * FROM DEVISE WHERE UPPER(code_devise) = UPPER(?)')
      .get(code.trim()) as Devise | undefined;
  }

  static create(data: { code_devise: string; nom_devise: string; symbole: string; actif?: number }): Devise {
    const stmt = db.prepare(`
      INSERT INTO DEVISE (code_devise, nom_devise, symbole, actif)
      VALUES (?, ?, ?, ?)
    `);
    const info = stmt.run(
      data.code_devise.trim().toUpperCase(),
      data.nom_devise.trim(),
      data.symbole.trim(),
      data.actif !== undefined ? (data.actif ? 1 : 0) : 1
    );
    return this.findById(Number(info.lastInsertRowid))!;
  }

  static update(
    id: number,
    data: { code_devise?: string; nom_devise?: string; symbole?: string; actif?: number }
  ): Devise | undefined {
    const existing = this.findById(id);
    if (!existing) return undefined;

    const nextCode = data.code_devise !== undefined ? data.code_devise.trim().toUpperCase() : existing.code_devise;
    const nextNom = data.nom_devise !== undefined ? data.nom_devise.trim() : existing.nom_devise;
    const nextSymbole = data.symbole !== undefined ? data.symbole.trim() : existing.symbole;
    const nextActif = data.actif !== undefined ? (data.actif ? 1 : 0) : existing.actif;

    db.prepare(`
      UPDATE DEVISE
      SET code_devise = ?, nom_devise = ?, symbole = ?, actif = ?
      WHERE id_devise = ?
    `).run(nextCode, nextNom, nextSymbole, nextActif, id);

    return this.findById(id);
  }
}
