import Decimal from 'decimal.js';
import db from '../config/database.ts';
import type {
  CoffreMouvementRecord,
  CoffreSoldeDevise,
  TypeMouvementCoffre,
  VaultOverview,
} from '../../src/types/exchange.ts';

interface RawSoldeRow {
  id_devise: number;
  code_devise: string;
  nom_devise: string;
  symbole: string;
  total_entrees: number | string;
  total_sorties: number | string;
  seuil_alerte_bas: number | string | null;
  reserve_cible: number | string | null;
}

interface RawMouvementRow {
  id_mouvement_coffre: number;
  id_agence: number | null;
  nom_agence: string | null;
  id_devise: number;
  code_devise: string;
  symbole: string;
  type_mouvement: TypeMouvementCoffre;
  sens: 'ENTREE' | 'SORTIE';
  montant: number | string;
  motif: string;
  reference_piece: string;
  operateur: string;
  created_at: string;
}

export class VaultModel {
  static getOverview(limit = 100, idOrganisation = 1): VaultOverview {
    const soldeRows = db
      .prepare(
        `
        SELECT
          d.id_devise,
          d.code_devise,
          d.nom_devise,
          d.symbole,
          COALESCE(SUM(CASE WHEN cm.sens = 'ENTREE' THEN cm.montant ELSE 0 END), 0) AS total_entrees,
          COALESCE(SUM(CASE WHEN cm.sens = 'SORTIE' THEN cm.montant ELSE 0 END), 0) AS total_sorties,
          s.seuil_alerte_bas,
          s.reserve_cible
        FROM DEVISE d
        LEFT JOIN COFFRE_MOUVEMENT cm
          ON cm.id_devise = d.id_devise AND cm.id_organisation = ?
        LEFT JOIN SEUIL_RESERVE_DEVISE s
          ON s.id_devise = d.id_devise AND s.id_organisation = ?
        WHERE d.actif = 1
        GROUP BY d.id_devise
        ORDER BY d.code_devise ASC
      `
      )
      .all(idOrganisation, idOrganisation) as RawSoldeRow[];

    const soldes: CoffreSoldeDevise[] = soldeRows.map((r) => {
      const entrees = new Decimal(r.total_entrees || 0);
      const sorties = new Decimal(r.total_sorties || 0);
      const solde = entrees.minus(sorties);
      const seuil = new Decimal(r.seuil_alerte_bas || 0);
      const cible = new Decimal(r.reserve_cible || 0);

      let niveau: 'OK' | 'BAS' | 'CRITIQUE' = 'OK';
      if (seuil.gt(0) && solde.lt(seuil.div(2))) {
        niveau = 'CRITIQUE';
      } else if (seuil.gt(0) && solde.lt(seuil)) {
        niveau = 'BAS';
      } else if (solde.lte(0)) {
        niveau = 'CRITIQUE';
      }

      return {
        id_devise: r.id_devise,
        code_devise: r.code_devise,
        nom_devise: r.nom_devise,
        symbole: r.symbole,
        total_entrees: entrees.toFixed(2),
        total_sorties: sorties.toFixed(2),
        solde_coffre: solde.toFixed(2),
        seuil_alerte_bas: seuil.toFixed(2),
        reserve_cible: cible.toFixed(2),
        niveau,
      };
    });

    const mvtRows = db
      .prepare(
        `
        SELECT
          cm.*,
          a.nom_agence,
          d.code_devise,
          d.symbole
        FROM COFFRE_MOUVEMENT cm
        INNER JOIN DEVISE d ON d.id_devise = cm.id_devise
        LEFT JOIN AGENCE a ON a.id_agence = cm.id_agence
        WHERE cm.id_organisation = ?
        ORDER BY cm.id_mouvement_coffre DESC
        LIMIT ?
      `
      )
      .all(idOrganisation, limit) as RawMouvementRow[];

    const mouvements: CoffreMouvementRecord[] = mvtRows.map((m) => ({
      id_mouvement_coffre: m.id_mouvement_coffre,
      id_agence: m.id_agence,
      nom_agence: m.nom_agence || 'Siège principal',
      id_devise: m.id_devise,
      code_devise: m.code_devise,
      symbole: m.symbole,
      type_mouvement: m.type_mouvement,
      sens: m.sens,
      montant: Number(m.montant).toFixed(2),
      motif: m.motif,
      reference_piece: m.reference_piece,
      operateur: m.operateur,
      created_at: m.created_at,
    }));

    return { soldes, mouvements };
  }

  static getSoldeDevise(idDevise: number, idOrganisation = 1): Decimal {
    const row = db
      .prepare(
        `
        SELECT
          COALESCE(SUM(CASE WHEN sens = 'ENTREE' THEN montant ELSE 0 END), 0) AS entrees,
          COALESCE(SUM(CASE WHEN sens = 'SORTIE' THEN montant ELSE 0 END), 0) AS sorties
        FROM COFFRE_MOUVEMENT
        WHERE id_devise = ? AND id_organisation = ?
      `
      )
      .get(idDevise, idOrganisation) as { entrees: number; sorties: number };
    return new Decimal(row.entrees || 0).minus(new Decimal(row.sorties || 0));
  }

  static addMovement(data: {
    id_organisation?: number;
    id_agence: number | null;
    id_devise: number;
    type_mouvement: TypeMouvementCoffre;
    sens: 'ENTREE' | 'SORTIE';
    montant: string;
    motif: string;
    reference_piece: string;
    operateur: string;
  }): CoffreMouvementRecord {
    const orgId = data.id_organisation ?? 1;
    const res = db
      .prepare(
        `
        INSERT INTO COFFRE_MOUVEMENT (
          id_organisation, id_agence, id_devise, type_mouvement, sens, montant, motif, reference_piece, operateur
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        orgId,
        data.id_agence,
        data.id_devise,
        data.type_mouvement,
        data.sens,
        data.montant,
        data.motif,
        data.reference_piece,
        data.operateur
      );

    const row = db
      .prepare(
        `
        SELECT cm.*, a.nom_agence, d.code_devise, d.symbole
        FROM COFFRE_MOUVEMENT cm
        INNER JOIN DEVISE d ON d.id_devise = cm.id_devise
        LEFT JOIN AGENCE a ON a.id_agence = cm.id_agence
        WHERE cm.id_mouvement_coffre = ? AND cm.id_organisation = ?
      `
      )
      .get(Number(res.lastInsertRowid), orgId) as RawMouvementRow;

    return {
      id_mouvement_coffre: row.id_mouvement_coffre,
      id_agence: row.id_agence,
      nom_agence: row.nom_agence || 'Siège principal',
      id_devise: row.id_devise,
      code_devise: row.code_devise,
      symbole: row.symbole,
      type_mouvement: row.type_mouvement,
      sens: row.sens,
      montant: Number(row.montant).toFixed(2),
      motif: row.motif,
      reference_piece: row.reference_piece,
      operateur: row.operateur,
      created_at: row.created_at,
    };
  }

  static upsertThreshold(
    idDevise: number,
    seuilBas: string,
    reserveCible: string,
    idOrganisation = 1
  ): void {
    db.prepare(
      `
      INSERT INTO SEUIL_RESERVE_DEVISE (id_organisation, id_devise, seuil_alerte_bas, reserve_cible, updated_at)
      VALUES (?, ?, ?, ?, datetime('now', 'localtime'))
      ON CONFLICT(id_devise) DO UPDATE SET
        seuil_alerte_bas = excluded.seuil_alerte_bas,
        reserve_cible = excluded.reserve_cible,
        updated_at = datetime('now', 'localtime')
      WHERE SEUIL_RESERVE_DEVISE.id_organisation = excluded.id_organisation
    `
    ).run(idOrganisation, idDevise, seuilBas, reserveCible);
  }
}
