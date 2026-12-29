import Decimal from 'decimal.js';
import db from '../config/database.ts';
import type {
  BilletageCloture,
  BilletageLigne,
  CaisseSession,
  MouvementCaisse,
  SoldeDeviseCaisse,
  TypeMouvementCaisse,
} from '../../src/types/exchange.ts';
import { formatAmount2 } from '../utils/decimal.ts';

interface RawMouvementRow {
  id_mouvement: number;
  id_session: number;
  id_devise: number;
  code_devise: string;
  symbole: string;
  type_mouvement: TypeMouvementCaisse;
  sens: 'ENTREE' | 'SORTIE';
  montant: number | string;
  motif: string;
  reference_liee: string;
  id_utilisateur: number | null;
  nom_operateur: string;
  created_at: string;
}

interface RawBilletageRow {
  id_billetage: number;
  id_session: number;
  id_devise: number;
  code_devise: string;
  symbole: string;
  details_coupures: string;
  total_compte: number | string;
  solde_theorique: number | string;
  ecart: number | string;
  created_at: string;
}

function mapMouvement(row: RawMouvementRow): MouvementCaisse {
  return {
    ...row,
    montant: formatAmount2(row.montant),
  };
}

function mapBilletage(row: RawBilletageRow): BilletageCloture {
  let details: BilletageLigne[] = [];
  try {
    const parsed = JSON.parse(row.details_coupures);
    if (Array.isArray(parsed)) details = parsed as BilletageLigne[];
  } catch {
    details = [];
  }
  return {
    id_billetage: row.id_billetage,
    id_session: row.id_session,
    id_devise: row.id_devise,
    code_devise: row.code_devise,
    symbole: row.symbole,
    details_coupures: details,
    total_compte: formatAmount2(row.total_compte),
    solde_theorique: formatAmount2(row.solde_theorique),
    ecart: formatAmount2(row.ecart),
    created_at: row.created_at,
  };
}

export class TreasuryModel {
  static findOpenSession(idOrganisation = 1, idAgence?: number | null): CaisseSession | undefined {
    const conds = ["id_organisation = ?", "statut = 'OUVERTE'"];
    const params: unknown[] = [idOrganisation];
    if (idAgence !== undefined && idAgence !== null) {
      conds.push('id_agence = ?');
      params.push(idAgence);
    }
    return db
      .prepare(
        `SELECT * FROM CAISSE_SESSION WHERE ${conds.join(' AND ')} ORDER BY id_session DESC LIMIT 1`
      )
      .get(...params) as CaisseSession | undefined;
  }

  static findLatestSession(
    idOrganisation = 1,
    idAgence?: number | null
  ): CaisseSession | undefined {
    const conds = ['id_organisation = ?'];
    const params: unknown[] = [idOrganisation];
    if (idAgence !== undefined && idAgence !== null) {
      conds.push('id_agence = ?');
      params.push(idAgence);
    }
    return db
      .prepare(
        `SELECT * FROM CAISSE_SESSION WHERE ${conds.join(' AND ')} ORDER BY id_session DESC LIMIT 1`
      )
      .get(...params) as CaisseSession | undefined;
  }

  static listSessions(limit = 15, idOrganisation = 1, idAgence?: number | null): CaisseSession[] {
    const conds = ['id_organisation = ?'];
    const params: unknown[] = [idOrganisation];
    if (idAgence !== undefined && idAgence !== null) {
      conds.push('id_agence = ?');
      params.push(idAgence);
    }
    params.push(limit);
    return db
      .prepare(
        `SELECT * FROM CAISSE_SESSION WHERE ${conds.join(' AND ')} ORDER BY id_session DESC LIMIT ?`
      )
      .all(...params) as CaisseSession[];
  }

  static createSession(data: {
    id_organisation?: number;
    id_agence?: number | null;
    id_utilisateur_ouverture: number | null;
    nom_ouverture: string;
    notes_ouverture: string;
  }): CaisseSession {
    const orgId = data.id_organisation ?? 1;
    const info = db
      .prepare(
        `
        INSERT INTO CAISSE_SESSION (
          id_organisation, id_agence,
          date_jour, statut, id_utilisateur_ouverture, nom_ouverture, notes_ouverture
        ) VALUES (?, ?, date('now', 'localtime'), 'OUVERTE', ?, ?, ?)
      `
      )
      .run(
        orgId,
        data.id_agence ?? null,
        data.id_utilisateur_ouverture,
        data.nom_ouverture,
        data.notes_ouverture
      );

    return db
      .prepare('SELECT * FROM CAISSE_SESSION WHERE id_session = ?')
      .get(Number(info.lastInsertRowid)) as CaisseSession;
  }

  static closeSession(
    idSession: number,
    data: {
      id_utilisateur_cloture: number | null;
      nom_cloture: string;
      notes_cloture: string;
    }
  ): CaisseSession {
    db.prepare(
      `
      UPDATE CAISSE_SESSION
      SET statut = 'CLOTUREE',
          id_utilisateur_cloture = ?,
          nom_cloture = ?,
          notes_cloture = ?,
          closed_at = datetime('now', 'localtime')
      WHERE id_session = ?
    `
    ).run(data.id_utilisateur_cloture, data.nom_cloture, data.notes_cloture, idSession);

    return db
      .prepare('SELECT * FROM CAISSE_SESSION WHERE id_session = ?')
      .get(idSession) as CaisseSession;
  }

  static addMouvement(data: {
    id_session: number;
    id_devise: number;
    type_mouvement: TypeMouvementCaisse;
    sens: 'ENTREE' | 'SORTIE';
    montant: string;
    motif: string;
    reference_liee?: string;
    id_utilisateur?: number | null;
    nom_operateur: string;
  }): MouvementCaisse {
    const info = db
      .prepare(
        `
        INSERT INTO MOUVEMENT_CAISSE (
          id_session, id_devise, type_mouvement, sens, montant, motif, reference_liee, id_utilisateur, nom_operateur
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        data.id_session,
        data.id_devise,
        data.type_mouvement,
        data.sens,
        data.montant,
        data.motif,
        data.reference_liee ?? '',
        data.id_utilisateur ?? null,
        data.nom_operateur
      );

    const row = db
      .prepare(
        `
        SELECT m.*, d.code_devise, d.symbole
        FROM MOUVEMENT_CAISSE m
        JOIN DEVISE d ON d.id_devise = m.id_devise
        WHERE m.id_mouvement = ?
      `
      )
      .get(Number(info.lastInsertRowid)) as RawMouvementRow;

    return mapMouvement(row);
  }

  static computeSessionBalances(idSession: number): SoldeDeviseCaisse[] {
    const devises = db
      .prepare('SELECT id_devise, code_devise, nom_devise, symbole FROM DEVISE WHERE actif = 1 ORDER BY code_devise ASC')
      .all() as Array<{ id_devise: number; code_devise: string; nom_devise: string; symbole: string }>;

    const mouvements = db
      .prepare('SELECT id_devise, sens, montant FROM MOUVEMENT_CAISSE WHERE id_session = ?')
      .all(idSession) as Array<{ id_devise: number; sens: 'ENTREE' | 'SORTIE'; montant: number | string }>;

    const map = new Map<number, { entrees: Decimal; sorties: Decimal }>();
    for (const d of devises) {
      map.set(d.id_devise, { entrees: new Decimal(0), sorties: new Decimal(0) });
    }

    for (const m of mouvements) {
      const entry = map.get(m.id_devise);
      if (!entry) continue;
      const amt = new Decimal(m.montant);
      if (m.sens === 'ENTREE') {
        entry.entrees = entry.entrees.plus(amt);
      } else {
        entry.sorties = entry.sorties.plus(amt);
      }
    }

    return devises.map((d) => {
      const agg = map.get(d.id_devise)!;
      const solde = agg.entrees.minus(agg.sorties);
      return {
        id_devise: d.id_devise,
        code_devise: d.code_devise,
        nom_devise: d.nom_devise,
        symbole: d.symbole,
        total_entrees: agg.entrees.toFixed(2),
        total_sorties: agg.sorties.toFixed(2),
        solde_actuel: solde.toFixed(2),
      };
    });
  }

  static getDeviceBalanceInSession(idSession: number, idDevise: number): Decimal {
    const rows = db
      .prepare('SELECT sens, montant FROM MOUVEMENT_CAISSE WHERE id_session = ? AND id_devise = ?')
      .all(idSession, idDevise) as Array<{ sens: 'ENTREE' | 'SORTIE'; montant: number | string }>;

    let bal = new Decimal(0);
    for (const r of rows) {
      const amt = new Decimal(r.montant);
      bal = r.sens === 'ENTREE' ? bal.plus(amt) : bal.minus(amt);
    }
    return bal.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  }

  static listMouvements(filters?: { idSession?: number; idDevise?: number; limit?: number }): MouvementCaisse[] {
    const conds: string[] = [];
    const params: unknown[] = [];
    if (filters?.idSession) {
      conds.push('m.id_session = ?');
      params.push(filters.idSession);
    }
    if (filters?.idDevise) {
      conds.push('m.id_devise = ?');
      params.push(filters.idDevise);
    }
    const where = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
    const limit = Math.max(1, Math.min(300, Math.floor(filters?.limit ?? 100)));
    params.push(limit);

    const rows = db
      .prepare(
        `
        SELECT m.*, d.code_devise, d.symbole
        FROM MOUVEMENT_CAISSE m
        JOIN DEVISE d ON d.id_devise = m.id_devise
        ${where}
        ORDER BY m.created_at DESC, m.id_mouvement DESC
        LIMIT ?
      `
      )
      .all(...params) as RawMouvementRow[];

    return rows.map(mapMouvement);
  }

  static insertBilletage(data: {
    id_session: number;
    id_devise: number;
    details_coupures: BilletageLigne[];
    total_compte: string;
    solde_theorique: string;
    ecart: string;
    id_utilisateur: number | null;
  }): void {
    db.prepare(
      `
      INSERT INTO BILLETAGE_CLOTURE (
        id_session, id_devise, details_coupures, total_compte, solde_theorique, ecart, id_utilisateur
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      data.id_session,
      data.id_devise,
      JSON.stringify(data.details_coupures),
      data.total_compte,
      data.solde_theorique,
      data.ecart,
      data.id_utilisateur
    );
  }

  static listRecentBilletages(limit = 20, idOrganisation = 1): BilletageCloture[] {
    const rows = db
      .prepare(
        `
        SELECT b.*, d.code_devise, d.symbole
        FROM BILLETAGE_CLOTURE b
        JOIN CAISSE_SESSION s ON s.id_session = b.id_session
        JOIN DEVISE d ON d.id_devise = b.id_devise
        WHERE s.id_organisation = ?
        ORDER BY b.created_at DESC, b.id_billetage DESC
        LIMIT ?
      `
      )
      .all(idOrganisation, limit) as RawBilletageRow[];

    return rows.map(mapBilletage);
  }
}
