import type { NextFunction, Request, Response } from 'express';
import { OrganisationService } from '../services/organisation.service.ts';
import { AppError } from '../utils/errors.ts';

export class OrganisationController {
  static getContext(req: Request, res: Response, next: NextFunction): void {
    try {
      const orgId = req.organisationId ?? req.currentUser?.id_organisation ?? 1;
      const context = OrganisationService.getContext(orgId);
      if (!context) {
        throw new AppError('Organisation introuvable.', 404);
      }
      res.json({ success: true, data: context });
    } catch (error) {
      next(error);
    }
  }

  static listPayments(req: Request, res: Response, next: NextFunction): void {
    try {
      const orgId = req.organisationId ?? req.currentUser?.id_organisation ?? 1;
      const payments = OrganisationService.listPayments(orgId);
      res.json({ success: true, data: payments });
    } catch (error) {
      next(error);
    }
  }

  static requestPayment(req: Request, res: Response, next: NextFunction): void {
    try {
      const orgId = req.organisationId ?? req.currentUser?.id_organisation ?? 1;
      const payment = OrganisationService.requestPaymentActivation(orgId, {
        plan_abonnement: req.body?.plan_abonnement,
        cycle_facturation: req.body?.cycle_facturation,
        devise_paiement: req.body?.devise_paiement,
        operateur: req.body?.operateur,
        numero_source: req.body?.numero_source,
      });
      res.status(201).json({ success: true, data: payment });
    } catch (error) {
      next(error);
    }
  }
}
