import type { NextFunction, Request, Response } from 'express';
import { ROLE_DEFAULT_PERMISSIONS, UserService } from '../services/user.service.ts';

export class UserController {
  static list(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = UserService.listUsers(req.organisationId ?? 1);
      res.json({ data, role_defaults: ROLE_DEFAULT_PERMISSIONS });
    } catch (error) {
      next(error);
    }
  }

  static create(req: Request, res: Response, next: NextFunction): void {
    try {
      const created = UserService.createUser(req.body, req.organisationId ?? 1);
      res.status(201).json({ data: created });
    } catch (error) {
      next(error);
    }
  }

  static update(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      const updated = UserService.updateUser(id, req.body, req.organisationId ?? 1);
      res.json({ data: updated });
    } catch (error) {
      next(error);
    }
  }

  static async generateQr(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = Number(req.params.id);
      const payload = await UserService.generateOnboardingQr(id, req.organisationId ?? 1);
      res.json({ data: payload });
    } catch (error) {
      next(error);
    }
  }

  static resetPin(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      const user = UserService.resetUserPin(id, req.currentUser, req.organisationId ?? 1);
      res.json({ data: user });
    } catch (error) {
      next(error);
    }
  }
}
