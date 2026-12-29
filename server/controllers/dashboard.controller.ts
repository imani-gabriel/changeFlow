import type { NextFunction, Request, Response } from 'express';
import { DashboardService } from '../services/dashboard.service.ts';

export class DashboardController {
  static summary(req: Request, res: Response, next: NextFunction): void {
    try {
      const orgId = req.organisationId ?? req.currentUser?.id_organisation ?? 1;
      const data = DashboardService.getSummary(orgId);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }
}
