import db from '../config/database.ts';
import type { PermissionCode, ShopUser, UserRole } from '../../src/types/exchange.ts';
import { formatAmount2 } from '../utils/decimal.ts';

interface RawUserRow {
  id_utilisateur: number;
  nom_complet: string;
  identifiant: string;
  telephone: string;
  guichet: string;
  role: UserRole;
  permissions: string;
  plafond_operation: number | string;
  plafond_journalier: number | string;
  client_obligatoire_seuil: number | string;
  peut_imprimer_duplicata: number;
  actif: number;
  premiere_connexion_requise: number;
  pin_hash: string | null;
  qr_token_hash: string | null;
  qr_token_expires_at: string | null;
  qr_generated_at: string | null;
  derniere_connexion: string | null;
  created_at: string;
  operations_aujourd_hui?: number;
  operations_total?: number;
  id_organisation?: number;
  id_agence?: number | null;
  acces_toutes_agences?: number;
}

function parsePermissions(raw: string): PermissionCode[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PermissionCode[]) : [];
  } catch {
    return [];
  }
}

function mapUser(row: RawUserRow): ShopUser {
  return {
    id_utilisateur: row.id_utilisateur,
    nom_complet: row.nom_complet,
    identifiant: row.identifiant,
    telephone: row.telephone,
    guichet: row.guichet,
    role: row.role,
    permissions: parsePermissions(row.permissions),
    plafond_operation: formatAmount2(row.plafond_operation),
    plafond_journalier: formatAmount2(row.plafond_journalier),
    client_obligatoire_seuil: formatAmount2(row.client_obligatoire_seuil),
    peut_imprimer_duplicata: Boolean(row.peut_imprimer_duplicata),
    actif: Boolean(row.actif),
    premiere_connexion_requise: Boolean(row.premiere_connexion_requise),
    has_pin: Boolean(row.pin_hash),
    has_pending_qr: Boolean(row.qr_token_hash),
    qr_token_expires_at: row.qr_token_expires_at,
    qr_generated_at: row.qr_generated_at,
    derniere_connexion: row.derniere_connexion,
    created_at: row.created_at,
    operations_aujourd_hui: row.operations_aujourd_hui ?? 0,
    operations_total: row.operations_total ?? 0,
    id_organisation: row.id_organisation ?? 1,
    id_agence: row.id_agence ?? null,
    acces_toutes_agences:
      row.acces_toutes_agences === undefined ? true : Boolean(row.acces_toutes_agences),
  };
}

const USER_SELECT_WITH_STATS = `
  SELECT u.*,
         (
           SELECT COUNT(*) FROM "TRANSACTION" t
           WHERE (t.id_utilisateur = u.id_utilisateur OR (t.id_utilisateur IS NULL AND t.nom_caissier = u.nom_complet))
             AND date(t.date_transaction) = date('now', 'localtime')
         ) AS operations_aujourd_hui,
         (
           SELECT COUNT(*) FROM "TRANSACTION" t
           WHERE (t.id_utilisateur = u.id_utilisateur OR (t.id_utilisateur IS NULL AND t.nom_caissier = u.nom_complet))
         ) AS operations_total
  FROM UTILISATEUR u
`;

export class UserModel {
  static findAll(idOrganisation = 1): ShopUser[] {
    const rows = db
      .prepare(
        `${USER_SELECT_WITH_STATS}
         WHERE u.id_organisation = ?
         ORDER BY u.actif DESC, u.role ASC, u.nom_complet ASC`
      )
      .all(idOrganisation) as RawUserRow[];
    return rows.map(mapUser);
  }

  static findById(id: number, idOrganisation?: number): ShopUser | undefined {
    const where =
      idOrganisation !== undefined
        ? 'WHERE u.id_utilisateur = ? AND u.id_organisation = ?'
        : 'WHERE u.id_utilisateur = ?';
    const params = idOrganisation !== undefined ? [id, idOrganisation] : [id];
    const row = db
      .prepare(`${USER_SELECT_WITH_STATS} ${where}`)
      .get(...params) as RawUserRow | undefined;
    return row ? mapUser(row) : undefined;
  }

  static findByIdentifiant(identifiant: string, idOrganisation?: number): ShopUser | undefined {
    const where =
      idOrganisation !== undefined
        ? 'WHERE LOWER(u.identifiant) = LOWER(?) AND u.id_organisation = ?'
        : 'WHERE LOWER(u.identifiant) = LOWER(?)';
    const params =
      idOrganisation !== undefined ? [identifiant.trim(), idOrganisation] : [identifiant.trim()];
    const row = db
      .prepare(`${USER_SELECT_WITH_STATS} ${where}`)
      .get(...params) as RawUserRow | undefined;
    return row ? mapUser(row) : undefined;
  }

  static findByQrTokenHash(hash: string): ShopUser | undefined {
    const row = db
      .prepare(`${USER_SELECT_WITH_STATS} WHERE u.qr_token_hash = ?`)
      .get(hash) as RawUserRow | undefined;
    return row ? mapUser(row) : undefined;
  }

  static findRawByIdentifiantWithPinHash(
    identifiant: string
  ): { user: ShopUser; pin_hash: string | null } | undefined {
    const row = db
      .prepare(`${USER_SELECT_WITH_STATS} WHERE LOWER(u.identifiant) = LOWER(?)`)
      .get(identifiant.trim()) as RawUserRow | undefined;
    if (!row) return undefined;
    return {
      user: mapUser(row),
      pin_hash: row.pin_hash ?? null,
    };
  }

  static setPinHash(id: number, pinHash: string): ShopUser | undefined {
    db.prepare(
      `UPDATE UTILISATEUR SET pin_hash = ?, premiere_connexion_requise = 0 WHERE id_utilisateur = ?`
    ).run(pinHash, id);
    return this.findById(id);
  }

  static clearPinHash(id: number): ShopUser | undefined {
    db.prepare('UPDATE UTILISATEUR SET pin_hash = NULL WHERE id_utilisateur = ?').run(id);
    return this.findById(id);
  }

  static findFirstActiveAdmin(idOrganisation?: number): ShopUser | undefined {
    const row =
      idOrganisation !== undefined
        ? (db
            .prepare(
              `${USER_SELECT_WITH_STATS} WHERE u.id_organisation = ? AND u.role = 'ADMIN' AND u.actif = 1 ORDER BY u.id_utilisateur ASC LIMIT 1`
            )
            .get(idOrganisation) as RawUserRow | undefined)
        : (db
            .prepare(
              `${USER_SELECT_WITH_STATS} WHERE u.role = 'ADMIN' AND u.actif = 1 ORDER BY u.id_utilisateur ASC LIMIT 1`
            )
            .get() as RawUserRow | undefined);
    return row ? mapUser(row) : undefined;
  }

  static countActiveAdmins(idOrganisation = 1): number {
    const row = db
      .prepare(
        "SELECT COUNT(*) AS count FROM UTILISATEUR WHERE id_organisation = ? AND role = 'ADMIN' AND actif = 1"
      )
      .get(idOrganisation) as { count: number };
    return row.count;
  }

  static create(data: {
    id_organisation?: number;
    id_agence?: number | null;
    acces_toutes_agences?: boolean;
    nom_complet: string;
    identifiant: string;
    telephone: string;
    guichet: string;
    role: UserRole;
    permissions: PermissionCode[];
    plafond_operation: string;
    plafond_journalier: string;
    client_obligatoire_seuil: string;
    peut_imprimer_duplicata: boolean;
    actif: boolean;
  }): ShopUser {
    const orgId = data.id_organisation ?? 1;
    const accesToutes = data.acces_toutes_agences === undefined ? 1 : data.acces_toutes_agences ? 1 : 0;
    const info = db
      .prepare(
        `
        INSERT INTO UTILISATEUR (
          id_organisation, id_agence, acces_toutes_agences,
          nom_complet, identifiant, telephone, guichet, role, permissions,
          plafond_operation, plafond_journalier, client_obligatoire_seuil,
          peut_imprimer_duplicata, actif, premiere_connexion_requise
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `
      )
      .run(
        orgId,
        data.id_agence ?? null,
        accesToutes,
        data.nom_complet,
        data.identifiant,
        data.telephone,
        data.guichet,
        data.role,
        JSON.stringify(data.permissions),
        data.plafond_operation,
        data.plafond_journalier,
        data.client_obligatoire_seuil,
        data.peut_imprimer_duplicata ? 1 : 0,
        data.actif ? 1 : 0
      );

    return this.findById(Number(info.lastInsertRowid), orgId)!;
  }

  static update(
    id: number,
    data: {
      id_agence?: number | null;
      acces_toutes_agences?: boolean;
      nom_complet: string;
      identifiant: string;
      telephone: string;
      guichet: string;
      role: UserRole;
      permissions: PermissionCode[];
      plafond_operation: string;
      plafond_journalier: string;
      client_obligatoire_seuil: string;
      peut_imprimer_duplicata: boolean;
      actif: boolean;
    },
    idOrganisation = 1
  ): ShopUser | undefined {
    const accesToutes = data.acces_toutes_agences === undefined ? 1 : data.acces_toutes_agences ? 1 : 0;
    db.prepare(
      `
      UPDATE UTILISATEUR
      SET id_agence = ?,
          acces_toutes_agences = ?,
          nom_complet = ?,
          identifiant = ?,
          telephone = ?,
          guichet = ?,
          role = ?,
          permissions = ?,
          plafond_operation = ?,
          plafond_journalier = ?,
          client_obligatoire_seuil = ?,
          peut_imprimer_duplicata = ?,
          actif = ?
      WHERE id_utilisateur = ? AND id_organisation = ?
    `
    ).run(
      data.id_agence ?? null,
      accesToutes,
      data.nom_complet,
      data.identifiant,
      data.telephone,
      data.guichet,
      data.role,
      JSON.stringify(data.permissions),
      data.plafond_operation,
      data.plafond_journalier,
      data.client_obligatoire_seuil,
      data.peut_imprimer_duplicata ? 1 : 0,
      data.actif ? 1 : 0,
      id,
      idOrganisation
    );

    return this.findById(id, idOrganisation);
  }

  static setQrToken(id: number, tokenHash: string, expiresAt: string): ShopUser | undefined {
    db.prepare(
      `
      UPDATE UTILISATEUR
      SET qr_token_hash = ?,
          qr_token_expires_at = ?,
          qr_generated_at = datetime('now', 'localtime'),
          premiere_connexion_requise = 1
      WHERE id_utilisateur = ?
    `
    ).run(tokenHash, expiresAt, id);

    return this.findById(id);
  }

  static completeQrLogin(id: number): ShopUser | undefined {
    db.prepare(
      `
      UPDATE UTILISATEUR
      SET premiere_connexion_requise = 0,
          qr_token_hash = NULL,
          qr_token_expires_at = NULL,
          derniere_connexion = datetime('now', 'localtime')
      WHERE id_utilisateur = ?
    `
    ).run(id);

    return this.findById(id);
  }

  static touchLastLogin(id: number): void {
    db.prepare(
      `UPDATE UTILISATEUR SET derniere_connexion = datetime('now', 'localtime') WHERE id_utilisateur = ?`
    ).run(id);
  }

  static createSession(tokenHash: string, idUtilisateur: number, expiresAt: string): void {
    db.prepare(
      `INSERT INTO SESSION_UTILISATEUR (token_hash, id_utilisateur, expires_at) VALUES (?, ?, ?)`
    ).run(tokenHash, idUtilisateur, expiresAt);
  }

  static findSessionUser(tokenHash: string): ShopUser | undefined {
    const row = db
      .prepare(
        `
        SELECT u.*,
               0 AS operations_aujourd_hui,
               0 AS operations_total
        FROM SESSION_UTILISATEUR s
        JOIN UTILISATEUR u ON u.id_utilisateur = s.id_utilisateur
        WHERE s.token_hash = ?
          AND s.revoked_reason IS NULL
          AND s.expires_at > datetime('now', 'localtime')
          AND u.actif = 1
      `
      )
      .get(tokenHash) as RawUserRow | undefined;

    return row ? mapUser(row) : undefined;
  }

  static findSessionRevocationReason(tokenHash: string): string | null {
    const row = db
      .prepare(
        `
        SELECT revoked_reason
        FROM SESSION_UTILISATEUR
        WHERE token_hash = ?
          AND revoked_reason IS NOT NULL
          AND (revoked_at IS NULL OR revoked_at > datetime('now', 'localtime', '-24 hours'))
      `
      )
      .get(tokenHash) as { revoked_reason: string } | undefined;
    return row?.revoked_reason ?? null;
  }

  static enforceUserSessionLimit(idUtilisateur: number, maxActiveSessions: number): number {
    // Nettoie les sessions expirées ou révoquées depuis plus de 24h
    db.prepare(
      `
      DELETE FROM SESSION_UTILISATEUR
      WHERE id_utilisateur = ?
        AND (
          expires_at <= datetime('now', 'localtime')
          OR (revoked_reason IS NOT NULL AND revoked_at <= datetime('now', 'localtime', '-24 hours'))
        )
    `
    ).run(idUtilisateur);

    const keepExisting = Math.max(0, maxActiveSessions - 1);
    const activeRows = db
      .prepare(
        `
        SELECT token_hash
        FROM SESSION_UTILISATEUR
        WHERE id_utilisateur = ?
          AND revoked_reason IS NULL
          AND expires_at > datetime('now', 'localtime')
        ORDER BY created_at DESC, rowid DESC
      `
      )
      .all(idUtilisateur) as Array<{ token_hash: string }>;

    const toRevoke = activeRows.slice(keepExisting);
    if (toRevoke.length === 0) return 0;

    const stmt = db.prepare(
      `
      UPDATE SESSION_UTILISATEUR
      SET revoked_reason = 'SESSION_REPLACED',
          revoked_at = datetime('now', 'localtime')
      WHERE token_hash = ?
    `
    );
    for (const row of toRevoke) {
      stmt.run(row.token_hash);
    }
    return toRevoke.length;
  }

  static deleteSession(tokenHash: string): void {
    db.prepare('DELETE FROM SESSION_UTILISATEUR WHERE token_hash = ?').run(tokenHash);
  }

  static deleteUserSessions(idUtilisateur: number): void {
    db.prepare('DELETE FROM SESSION_UTILISATEUR WHERE id_utilisateur = ?').run(idUtilisateur);
  }

  static getShopConfig(cle: string): string | undefined {
    const row = db.prepare('SELECT valeur FROM SHOP_CONFIG WHERE cle = ?').get(cle) as
      | { valeur: string }
      | undefined;
    return row?.valeur;
  }

  static setShopConfigIfAbsent(cle: string, valeur: string): boolean {
    const info = db
      .prepare('INSERT OR IGNORE INTO SHOP_CONFIG (cle, valeur) VALUES (?, ?)')
      .run(cle, valeur);
    return info.changes > 0;
  }

  static setShopConfig(cle: string, valeur: string): void {
    db.prepare(
      `INSERT INTO SHOP_CONFIG (cle, valeur, updated_at)
       VALUES (?, ?, datetime('now', 'localtime'))
       ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur, updated_at = datetime('now', 'localtime')`
    ).run(cle, valeur);
  }
}
