import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import db from '../config/database.ts';
import { AuditModel } from '../models/audit.model.ts';
import { UserModel } from '../models/user.model.ts';
import { ModuleService } from './module.service.ts';
import { OrganisationService } from './organisation.service.ts';
import type { BackupInfo, ShopUser } from '../../src/types/exchange.ts';
import { AppError } from '../utils/errors.ts';

const DB_FILE_PATH = path.resolve(process.cwd(), 'database', 'bureau_change.sqlite');

export class BackupService {
  static getInfo(idOrganisation?: number): BackupInfo {
    let dbSizeBytes = 0;
    try {
      const stat = fs.statSync(DB_FILE_PATH);
      dbSizeBytes = stat.size;
    } catch {
      dbSizeBytes = 0;
    }

    const isTenantScoped = idOrganisation !== undefined;
    const isSaasMode = OrganisationService.getDeploymentMode() === 'SAAS';

    const txCount = isTenantScoped
      ? (
          db
            .prepare('SELECT COUNT(*) AS c FROM "TRANSACTION" WHERE id_organisation = ?')
            .get(idOrganisation) as { c: number }
        ).c
      : (db.prepare('SELECT COUNT(*) AS c FROM "TRANSACTION"').get() as { c: number }).c;

    const usersCount = isTenantScoped
      ? (
          db
            .prepare('SELECT COUNT(*) AS c FROM UTILISATEUR WHERE id_organisation = ?')
            .get(idOrganisation) as { c: number }
        ).c
      : (db.prepare('SELECT COUNT(*) AS c FROM UTILISATEUR').get() as { c: number }).c;

    const mvtsCount = isTenantScoped
      ? (
          db
            .prepare(
              `SELECT COUNT(*) AS c
               FROM MOUVEMENT_CAISSE m
               JOIN CAISSE_SESSION s ON s.id_session = m.id_session
               WHERE s.id_organisation = ?`
            )
            .get(idOrganisation) as { c: number }
        ).c
      : (db.prepare('SELECT COUNT(*) AS c FROM MOUVEMENT_CAISSE').get() as { c: number }).c;

    return {
      db_size_bytes: isTenantScoped && isSaasMode ? 0 : dbSizeBytes,
      transactions_count: txCount,
      users_count: usersCount,
      mouvements_count: mvtsCount,
      last_backup_at: UserModel.getShopConfig('last_backup_at') ?? null,
      last_backup_by: UserModel.getShopConfig('last_backup_by') ?? null,
    };
  }

  static async createSafeSnapshot(actor: ShopUser): Promise<{ filename: string; buffer: Buffer }> {
    if (OrganisationService.getDeploymentMode() === 'SAAS') {
      throw new AppError(
        'Export SQLite complet réservé à la console éditeur en mode SaaS multi-entreprises. Utilisez les exports CSV/PDF pour récupérer les données de votre bureau.',
        403
      );
    }

    ModuleService.assertModuleEnabled('sauvegarde_bdd', 'Sauvegarde Base de Données');

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(
      now.getHours()
    )}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const filename = `changeflow-backup-${stamp}.sqlite`;

    const baseTmpDir = path.resolve(os.tmpdir());
    const uniqueTmpName = `cf-bak-${crypto.randomBytes(8).toString('hex')}.sqlite`;
    const tmpPath = path.resolve(baseTmpDir, uniqueTmpName);

    if (!tmpPath.startsWith(baseTmpDir + path.sep)) {
      throw new Error('Chemin temporaire invalide pour la sauvegarde.');
    }

    try {
      await db.backup(tmpPath);
      const buffer = fs.readFileSync(tmpPath);

      const nowSqlRow = db
        .prepare("SELECT datetime('now', 'localtime') AS dt")
        .get() as { dt: string };
      UserModel.setShopConfig('last_backup_at', nowSqlRow.dt);
      UserModel.setShopConfig('last_backup_by', actor.nom_complet);

      AuditModel.log({
        id_organisation: actor.id_organisation ?? 1,
        id_utilisateur: actor.id_utilisateur,
        nom_utilisateur: actor.nom_complet,
        action: 'SAUVEGARDE_BDD',
        cible_type: 'DATABASE',
        cible_id: filename,
        details: `Export complet SQLite (${(buffer.length / 1024).toFixed(1)} Ko)`,
      });

      return { filename, buffer };
    } finally {
      try {
        if (fs.existsSync(tmpPath)) {
          fs.unlinkSync(tmpPath);
        }
      } catch {
        // Ignore cleanup failure
      }
    }
  }

  private static getBackupDir(): string {
    const dir = path.resolve(process.cwd(), 'database', 'backups');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  }

  private static pruneOldBackups(dir: string, keep = 14): void {
    const files = fs
      .readdirSync(dir)
      .filter((f) => /^changeflow-(daily|manual)-[a-z0-9-]+\.sqlite$/i.test(f))
      .map((f) => {
        const full = path.join(dir, f);
        return { name: f, mtimeMs: fs.statSync(full).mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);

    for (const old of files.slice(keep)) {
      try {
        fs.unlinkSync(path.join(dir, old.name));
      } catch {
        // ignore
      }
    }
  }

  static async createDailyBackup(
    force = false,
    actorLabel = 'Système (Auto)'
  ): Promise<{ filename: string; size_bytes: number; created_at: string; skipped?: boolean }> {
    const dir = this.getBackupDir();
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const ymd = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const filename = force
      ? `changeflow-manual-${ymd}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(
          now.getSeconds()
        )}.sqlite`
      : `changeflow-daily-${ymd}.sqlite`;

    const targetPath = path.resolve(dir, filename);
    if (!targetPath.startsWith(dir + path.sep)) {
      throw new Error('Chemin de sauvegarde invalide.');
    }

    if (!force && fs.existsSync(targetPath)) {
      const st = fs.statSync(targetPath);
      return {
        filename,
        size_bytes: st.size,
        created_at: st.mtime.toISOString(),
        skipped: true,
      };
    }

    await db.backup(targetPath);
    const stat = fs.statSync(targetPath);
    this.pruneOldBackups(dir, 14);

    const nowSqlRow = db
      .prepare("SELECT datetime('now', 'localtime') AS dt")
      .get() as { dt: string };
    UserModel.setShopConfig('last_backup_at', nowSqlRow.dt);
    UserModel.setShopConfig('last_backup_by', actorLabel);

    return {
      filename,
      size_bytes: stat.size,
      created_at: nowSqlRow.dt,
    };
  }

  static listStoredBackups(): Array<{ filename: string; size_bytes: number; created_at: string }> {
    const dir = this.getBackupDir();
    return fs
      .readdirSync(dir)
      .filter((f) => /^changeflow-(daily|manual)-[a-z0-9-]+\.sqlite$/i.test(f))
      .map((f) => {
        const stat = fs.statSync(path.join(dir, f));
        return {
          filename: f,
          size_bytes: stat.size,
          created_at: stat.mtime.toISOString().slice(0, 19).replace('T', ' '),
        };
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  static resolveStoredBackupFile(filename: string): string | null {
    const clean = String(filename || '').trim();
    if (!/^changeflow-(daily|manual)-[a-z0-9-]+\.sqlite$/i.test(clean)) {
      return null;
    }
    const dir = this.getBackupDir();
    const resolved = path.resolve(dir, clean);
    if (!resolved.startsWith(dir + path.sep) || !fs.existsSync(resolved)) {
      return null;
    }
    return resolved;
  }

  static startDailyBackupScheduler(): void {
    void this.createDailyBackup(false, 'Système (Auto)').catch((err) => {
      console.error('Sauvegarde quotidienne initiale échouée:', err);
    });

    const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
    const timer = setInterval(() => {
      void this.createDailyBackup(false, 'Système (Auto)').catch((err) => {
        console.error('Sauvegarde quotidienne planifiée échouée:', err);
      });
    }, SIX_HOURS_MS);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
  }
}
