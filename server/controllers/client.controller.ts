import type { NextFunction, Request, Response } from 'express';
import { ClientService } from '../services/client.service.ts';

export class ClientController {
  static list(req: Request, res: Response, next: NextFunction): void {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const onlyActive = req.query.actif === '1' || req.query.actif === 'true';
      const orgId = req.organisationId ?? req.currentUser?.id_organisation ?? 1;
      const data = ClientService.list({ search, onlyActive }, orgId);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static getById(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      const orgId = req.organisationId ?? req.currentUser?.id_organisation ?? 1;
      const data = ClientService.getById(id, orgId);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static create(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = ClientService.create(req.body ?? {}, req.currentUser!);
      res.status(201).json({ data });
    } catch (error) {
      next(error);
    }
  }

  static update(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      const data = ClientService.update(id, req.body ?? {}, req.currentUser!);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }
}
