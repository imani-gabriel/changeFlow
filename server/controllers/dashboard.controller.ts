import type { NextFunction, Request, Response } from 'express';
import { DashboardService } from '../services/dashboard.service.ts';

export class DashboardController {
  static summary(_req: Request, res: Response, next: NextFunction): void {
    try {
      const data = DashboardService.getSummary();
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }
}
