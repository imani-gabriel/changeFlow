import type { NextFunction, Request, Response } from 'express';
import { TauxService } from '../services/taux.service.ts';

export class TauxController {
  static listActive(_req: Request, res: Response, next: NextFunction): void {
    try {
      const data = TauxService.listActiveRates();
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static listHistory(req: Request, res: Response, next: NextFunction): void {
    try {
      const idSource = req.query.source ? Number(req.query.source) : undefined;
      const idCible = req.query.cible ? Number(req.query.cible) : undefined;
      const data = TauxService.listRateHistory({ idSource, idCible });
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static calculate(req: Request, res: Response, next: NextFunction): void {
    try {
      const idSource = Number(req.query.source);
      const idCible = Number(req.query.cible);
      const montant = req.query.montant;
      const data = TauxService.calculatePreview(idSource, idCible, montant);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static create(req: Request, res: Response, next: NextFunction): void {
    try {
      const created = TauxService.addRate(req.body);
      res.status(201).json({ data: created });
    } catch (error) {
      next(error);
    }
  }
}
