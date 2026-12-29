import db from '../config/database.ts';
import type { AuditLogEntry } from '../../src/types/exchange.ts';

export class AuditModel {
  static log(entry: {
    id_organisation?: number;
    id_utilisateur?: number | null;
    nom_utilisateur: string;
    action: string;
    cible_type: string;
    cible_id?: string | number;
    details?: string;
  }): void {
    const orgId = entry.id_organisation ?? 1;
    db.prepare(
      `
      INSERT INTO AUDIT_LOG (id_organisation, id_utilisateur, nom_utilisateur, action, cible_type, cible_id, details)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      orgId,
      entry.id_utilisateur ?? null,
      entry.nom_utilisateur,
      entry.action,
      entry.cible_type,
      entry.cible_id !== undefined ? String(entry.cible_id) : '',
      entry.details ?? ''
    );
  }

  static listRecent(limit = 100, idOrganisation = 1): AuditLogEntry[] {
    const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
    return db
      .prepare(
        `
        SELECT id_audit, id_utilisateur, nom_utilisateur, action, cible_type, cible_id, details, created_at
        FROM AUDIT_LOG
        WHERE id_organisation = ?
        ORDER BY created_at DESC, id_audit DESC
        LIMIT ?
      `
      )
      .all(idOrganisation, safeLimit) as AuditLogEntry[];
  }
}
