import type { NextFunction, Request, Response } from 'express';
import { BackupService } from '../services/backup.service.ts';

export class BackupController {
  static info(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = BackupService.getInfo(req.organisationId ?? req.currentUser?.id_organisation ?? 1);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static async download(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { filename, buffer } = await BackupService.createSafeSnapshot(req.currentUser!);
      res.setHeader('Content-Type', 'application/x-sqlite3');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (error) {
      next(error);
    }
  }
}
