import type { NextFunction, Request, Response } from 'express';
import { TreasuryService } from '../services/treasury.service.ts';

export class TreasuryController {
  static overview(req: Request, res: Response, next: NextFunction): void {
    try {
      const idSession = req.query.idSession ? Number(req.query.idSession) : undefined;
      const idDevise = req.query.idDevise ? Number(req.query.idDevise) : undefined;
      const rawAgency = req.query.idAgence ? Number(req.query.idAgence) : undefined;
      const idAgence =
        rawAgency && Number.isInteger(rawAgency) && rawAgency > 0 ? rawAgency : undefined;
      const data = TreasuryService.getOverview({ idSession, idDevise, idAgence }, req.currentUser);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static openSession(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = TreasuryService.openSession(req.body ?? {}, req.currentUser!);
      res.status(201).json({ data });
    } catch (error) {
      next(error);
    }
  }

  static addMovement(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = TreasuryService.recordManualMovement(req.body ?? {}, req.currentUser!);
      res.status(201).json({ data });
    } catch (error) {
      next(error);
    }
  }

  static closeSession(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = TreasuryService.closeSession(req.body ?? {}, req.currentUser!);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }
}
