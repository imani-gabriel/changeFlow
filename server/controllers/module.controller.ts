import type { NextFunction, Request, Response } from 'express';
import { AuditModel } from '../models/audit.model.ts';
import { ModuleService } from '../services/module.service.ts';

export class ModuleController {
  static getConfig(_req: Request, res: Response, next: NextFunction): void {
    try {
      const data = ModuleService.getConfig();
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static updateConfig(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = ModuleService.updateConfig(req.body ?? {}, req.currentUser);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static listAudit(req: Request, res: Response, next: NextFunction): void {
    try {
      const limit = req.query.limit ? Number(req.query.limit) : 120;
      const orgId = req.organisationId ?? req.currentUser?.id_organisation ?? 1;
      const data = AuditModel.listRecent(limit, orgId);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }
}
