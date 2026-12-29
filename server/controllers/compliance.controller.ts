import type { NextFunction, Request, Response } from 'express';
import { ComplianceService } from '../services/compliance.service.ts';

export class ComplianceController {
  static list(req: Request, res: Response, next: NextFunction): void {
    try {
      const statut = typeof req.query.statut === 'string' ? req.query.statut : undefined;
      const limit = req.query.limit ? Number(req.query.limit) : 120;
      const orgId = req.organisationId ?? req.currentUser?.id_organisation ?? 1;
      const data = ComplianceService.listAlerts({ statut, limit }, orgId);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static resolve(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      const data = ComplianceService.resolveAlert(id, req.body ?? {}, req.currentUser!);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }
}
