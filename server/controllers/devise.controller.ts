import type { NextFunction, Request, Response } from 'express';
import { DeviseService } from '../services/devise.service.ts';

export class DeviseController {
  static list(req: Request, res: Response, next: NextFunction): void {
    try {
      const onlyActive = req.query.actif === '1' || req.query.actif === 'true';
      const devises = DeviseService.listDevises(onlyActive);
      res.json({ data: devises });
    } catch (error) {
      next(error);
    }
  }

  static create(req: Request, res: Response, next: NextFunction): void {
    try {
      const created = DeviseService.createDevise(req.body);
      res.status(201).json({ data: created });
    } catch (error) {
      next(error);
    }
  }

  static update(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      const updated = DeviseService.updateDevise(id, req.body);
      res.json({ data: updated });
    } catch (error) {
      next(error);
    }
  }
}
