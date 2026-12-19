import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import db from '../config/database.ts';
import { AuditModel } from '../models/audit.model.ts';
import { UserModel } from '../models/user.model.ts';
import { ModuleService } from './module.service.ts';
import type { BackupInfo, ShopUser } from '../../src/types/exchange.ts';

const DB_FILE_PATH = path.resolve(process.cwd(), 'database', 'bureau_change.sqlite');

export class BackupService {
  static getInfo(): BackupInfo {
    let dbSizeBytes = 0;
    try {
      const stat = fs.statSync(DB_FILE_PATH);
      dbSizeBytes = stat.size;
    } catch {
      dbSizeBytes = 0;
    }

    const txCount = (
      db.prepare('SELECT COUNT(*) AS c FROM "TRANSACTION"').get() as { c: number }
    ).c;
    const usersCount = (
      db.prepare('SELECT COUNT(*) AS c FROM UTILISATEUR').get() as { c: number }
    ).c;
    const mvtsCount = (
      db.prepare('SELECT COUNT(*) AS c FROM MOUVEMENT_CAISSE').get() as { c: number }
    ).c;

    return {
      db_size_bytes: dbSizeBytes,
      transactions_count: txCount,
      users_count: usersCount,
      mouvements_count: mvtsCount,
      last_backup_at: UserModel.getShopConfig('last_backup_at') ?? null,
      last_backup_by: UserModel.getShopConfig('last_backup_by') ?? null,
    };
  }

  static async createSafeSnapshot(actor: ShopUser): Promise<{ filename: string; buffer: Buffer }> {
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
}
