import db from '../config/database.ts';
import type {
  AgenceRecord,
  AgenceZoneSummary,
  TransfertInterAgenceRecord,
  TransfertStatut,
} from '../../src/types/exchange.ts';

interface RawAgenceRow {
  id_agence: number;
  id_organisation?: number;
  code_agence: string;
  nom_agence: string;
  ville: string;
  commune: string;
  adresse: string;
  telephone: string;
  responsable: string;
  est_siege: number;
  taux_independant?: number;
  actif: number;
  created_at: string;
  updated_at: string;
}

interface RawTransfertRow {
  id_transfert: number;
  reference: string;
  id_agence_source: number;
  id_agence_cible: number;
  code_source: string;
  nom_source: string;
  code_cible: string;
  nom_cible: string;
  id_devise: number;
  code_devise: string;
  symbole: string;
  montant: number | string;
  motif: string;
  statut: TransfertStatut;
  envoye_par: string;
  recu_par: string | null;
  note_reception: string;
  created_at: string;
  received_at: string | null;
}

function mapAgence(row: RawAgenceRow): AgenceRecord {
  return {
    id_agence: row.id_agence,
    code_agence: row.code_agence,
    nom_agence: row.nom_agence,
    ville: row.ville,
    commune: row.commune,
    adresse: row.adresse,
    telephone: row.telephone,
    responsable: row.responsable,
    est_siege: Boolean(row.est_siege),
    taux_independant: Boolean(row.taux_independant),
    actif: Boolean(row.actif),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapTransfert(row: RawTransfertRow): TransfertInterAgenceRecord {
  return {
    ...row,
    montant: Number(row.montant).toFixed(2),
  };
}

export class AgencyModel {
  static listAll(idOrganisation = 1): AgenceRecord[] {
    const rows = db
      .prepare(
        `SELECT * FROM AGENCE
         WHERE id_organisation = ?
         ORDER BY est_siege DESC, actif DESC, nom_agence ASC`
      )
      .all(idOrganisation) as RawAgenceRow[];
    return rows.map(mapAgence);
  }

  static findById(id: number, idOrganisation?: number): AgenceRecord | undefined {
    const row =
      idOrganisation !== undefined
        ? (db
            .prepare('SELECT * FROM AGENCE WHERE id_agence = ? AND id_organisation = ?')
            .get(id, idOrganisation) as RawAgenceRow | undefined)
        : (db.prepare('SELECT * FROM AGENCE WHERE id_agence = ?').get(id) as
            | RawAgenceRow
            | undefined);
    return row ? mapAgence(row) : undefined;
  }

  static findByCode(code: string, idOrganisation = 1): AgenceRecord | undefined {
    const row = db
      .prepare(
        'SELECT * FROM AGENCE WHERE id_organisation = ? AND UPPER(code_agence) = UPPER(?)'
      )
      .get(idOrganisation, code) as RawAgenceRow | undefined;
    return row ? mapAgence(row) : undefined;
  }

  static findSiegeId(idOrganisation = 1): number | null {
    const row = db
      .prepare(
        `SELECT id_agence FROM AGENCE
         WHERE id_organisation = ?
         ORDER BY est_siege DESC, actif DESC, id_agence ASC
         LIMIT 1`
      )
      .get(idOrganisation) as { id_agence: number } | undefined;
    return row?.id_agence ?? null;
  }

  static getZoneSummaries(idOrganisation = 1): AgenceZoneSummary[] {
    const agencies = this.listAll(idOrganisation);
    if (agencies.length === 0) return [];

    const userCounts = new Map<number, number>();
    const userRows = db
      .prepare(
        `SELECT id_agence, COUNT(*) AS cnt
         FROM UTILISATEUR
         WHERE id_organisation = ? AND actif = 1 AND id_agence IS NOT NULL
         GROUP BY id_agence`
      )
      .all(idOrganisation) as Array<{ id_agence: number; cnt: number }>;
    for (const r of userRows) userCounts.set(r.id_agence, r.cnt);

    const openSessions = new Set<number>();
    const sessionRows = db
      .prepare(
        `SELECT DISTINCT id_agence
         FROM CAISSE_SESSION
         WHERE id_organisation = ? AND statut = 'OUVERTE' AND id_agence IS NOT NULL`
      )
      .all(idOrganisation) as Array<{ id_agence: number }>;
    for (const r of sessionRows) openSessions.add(r.id_agence);

    const txRows = db
      .prepare(
        `SELECT
           tr.id_agence,
           COUNT(*) AS ops,
           SUM(
             CASE
               WHEN UPPER(ds.code_devise) = 'USD' THEN tr.montant_source
               WHEN UPPER(dc.code_devise) = 'USD' THEN tr.montant_cible
               ELSE 0
             END
           ) AS vol_usd
         FROM "TRANSACTION" tr
         JOIN TAUX_ECHANGE te ON te.id_taux = tr.id_taux
         JOIN DEVISE ds ON ds.id_devise = te.id_devise_source
         JOIN DEVISE dc ON dc.id_devise = te.id_devise_cible
         WHERE tr.id_organisation = ?
           AND tr.id_agence IS NOT NULL
           AND date(tr.date_transaction) = date('now', 'localtime')
           AND COALESCE(tr.statut, 'VALIDEE') = 'VALIDEE'
         GROUP BY tr.id_agence`
      )
      .all(idOrganisation) as Array<{ id_agence: number; ops: number; vol_usd: number | null }>;

    const txMap = new Map<number, { ops: number; volUsd: number }>();
    for (const r of txRows) {
      txMap.set(r.id_agence, { ops: r.ops, volUsd: Number(r.vol_usd ?? 0) });
    }

    return agencies.map((ag) => {
      const tx = txMap.get(ag.id_agence);
      return {
        id_agence: ag.id_agence,
        code_agence: ag.code_agence,
        nom_agence: ag.nom_agence,
        ville: ag.ville,
        est_siege: ag.est_siege,
        actif: ag.actif,
        taux_independant: Boolean(ag.taux_independant),
        nb_utilisateurs: userCounts.get(ag.id_agence) ?? 0,
        operations_jour: tx?.ops ?? 0,
        volume_usd_estime: (tx?.volUsd ?? 0).toFixed(2),
        caisse_ouverte: openSessions.has(ag.id_agence),
      };
    });
  }

  static create(data: {
    id_organisation?: number;
    code_agence: string;
    nom_agence: string;
    ville: string;
    commune: string;
    adresse: string;
    telephone: string;
    responsable: string;
    est_siege: boolean;
    taux_independant?: boolean;
    actif: boolean;
  }): AgenceRecord {
    const orgId = data.id_organisation ?? 1;
    const tx = db.transaction(() => {
      if (data.est_siege) {
        db.prepare('UPDATE AGENCE SET est_siege = 0 WHERE id_organisation = ?').run(orgId);
      }
      const res = db
        .prepare(
          `
          INSERT INTO AGENCE (
            id_organisation, code_agence, nom_agence, ville, commune, adresse,
            telephone, responsable, est_siege, taux_independant, actif
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
        )
        .run(
          orgId,
          data.code_agence.toUpperCase(),
          data.nom_agence,
          data.ville,
          data.commune,
          data.adresse,
          data.telephone,
          data.responsable,
          data.est_siege ? 1 : 0,
          data.taux_independant ? 1 : 0,
          data.actif ? 1 : 0
        );
      return Number(res.lastInsertRowid);
    });
    return this.findById(tx(), orgId)!;
  }

  static update(
    id: number,
    data: {
      code_agence: string;
      nom_agence: string;
      ville: string;
      commune: string;
      adresse: string;
      telephone: string;
      responsable: string;
      est_siege: boolean;
      taux_independant?: boolean;
      actif: boolean;
    },
    idOrganisation = 1
  ): AgenceRecord {
    const tx = db.transaction(() => {
      if (data.est_siege) {
        db.prepare(
          'UPDATE AGENCE SET est_siege = 0 WHERE id_organisation = ? AND id_agence != ?'
        ).run(idOrganisation, id);
      }
      db.prepare(
        `
        UPDATE AGENCE SET
          code_agence = ?,
          nom_agence = ?,
          ville = ?,
          commune = ?,
          adresse = ?,
          telephone = ?,
          responsable = ?,
          est_siege = ?,
          taux_independant = ?,
          actif = ?,
          updated_at = datetime('now', 'localtime')
        WHERE id_agence = ? AND id_organisation = ?
      `
      ).run(
        data.code_agence.toUpperCase(),
        data.nom_agence,
        data.ville,
        data.commune,
        data.adresse,
        data.telephone,
        data.responsable,
        data.est_siege ? 1 : 0,
        data.taux_independant ? 1 : 0,
        data.actif ? 1 : 0,
        id,
        idOrganisation
      );
    });
    tx();
    return this.findById(id, idOrganisation)!;
  }

  static listTransfers(idOrganisation = 1, limit = 100): TransfertInterAgenceRecord[] {
    const rows = db
      .prepare(
        `
        SELECT
          t.*,
          src.code_agence AS code_source,
          src.nom_agence AS nom_source,
          dst.code_agence AS code_cible,
          dst.nom_agence AS nom_cible,
          d.code_devise,
          d.symbole
        FROM TRANSFERT_INTER_AGENCE t
        INNER JOIN AGENCE src ON src.id_agence = t.id_agence_source
        INNER JOIN AGENCE dst ON dst.id_agence = t.id_agence_cible
        INNER JOIN DEVISE d ON d.id_devise = t.id_devise
        WHERE t.id_organisation = ?
        ORDER BY t.id_transfert DESC
        LIMIT ?
      `
      )
      .all(idOrganisation, limit) as RawTransfertRow[];
    return rows.map(mapTransfert);
  }

  static findTransferById(
    id: number,
    idOrganisation?: number
  ): TransfertInterAgenceRecord | undefined {
    const where =
      idOrganisation !== undefined
        ? 'WHERE t.id_transfert = ? AND t.id_organisation = ?'
        : 'WHERE t.id_transfert = ?';
    const params = idOrganisation !== undefined ? [id, idOrganisation] : [id];
    const row = db
      .prepare(
        `
        SELECT
          t.*,
          src.code_agence AS code_source,
          src.nom_agence AS nom_source,
          dst.code_agence AS code_cible,
          dst.nom_agence AS nom_cible,
          d.code_devise,
          d.symbole
        FROM TRANSFERT_INTER_AGENCE t
        INNER JOIN AGENCE src ON src.id_agence = t.id_agence_source
        INNER JOIN AGENCE dst ON dst.id_agence = t.id_agence_cible
        INNER JOIN DEVISE d ON d.id_devise = t.id_devise
        ${where}
      `
      )
      .get(...params) as RawTransfertRow | undefined;
    return row ? mapTransfert(row) : undefined;
  }

  static createTransfer(data: {
    id_organisation?: number;
    reference: string;
    id_agence_source: number;
    id_agence_cible: number;
    id_devise: number;
    montant: string;
    motif: string;
    envoye_par: string;
  }): TransfertInterAgenceRecord {
    const orgId = data.id_organisation ?? 1;
    const res = db
      .prepare(
        `
        INSERT INTO TRANSFERT_INTER_AGENCE (
          id_organisation, reference, id_agence_source, id_agence_cible, id_devise, montant, motif, statut, envoye_par
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'ENVOYE', ?)
      `
      )
      .run(
        orgId,
        data.reference,
        data.id_agence_source,
        data.id_agence_cible,
        data.id_devise,
        data.montant,
        data.motif,
        data.envoye_par
      );
    return this.findTransferById(Number(res.lastInsertRowid), orgId)!;
  }

  static updateTransferStatus(
    id: number,
    statut: 'RECU' | 'ANNULE',
    recuPar: string,
    noteReception: string,
    idOrganisation = 1
  ): TransfertInterAgenceRecord {
    db.prepare(
      `
      UPDATE TRANSFERT_INTER_AGENCE
      SET statut = ?, recu_par = ?, note_reception = ?, received_at = datetime('now', 'localtime')
      WHERE id_transfert = ? AND id_organisation = ?
    `
    ).run(statut, recuPar, noteReception, id, idOrganisation);
    return this.findTransferById(id, idOrganisation)!;
  }
}
