import type { NextFunction, Request, Response } from 'express';
import { ShopModel } from '../models/shop.model.ts';
import { PdfService } from '../services/pdf.service.ts';
import { TransactionService } from '../services/transaction.service.ts';

export class TransactionController {
  static list(req: Request, res: Response, next: NextFunction): void {
    try {
      const rawAgency = req.query.idAgence ? Number(req.query.idAgence) : undefined;
      const idAgence = rawAgency && Number.isInteger(rawAgency) && rawAgency > 0 ? rawAgency : undefined;
      const orgId = req.organisationId ?? 1;
      const data = TransactionService.listTransactions(
        {
          idOrganisation: orgId,
          idAgence,
          dateDebut: typeof req.query.dateDebut === 'string' ? req.query.dateDebut : undefined,
          dateFin: typeof req.query.dateFin === 'string' ? req.query.dateFin : undefined,
          codeDevise: typeof req.query.devise === 'string' ? req.query.devise : undefined,
          caissier: typeof req.query.caissier === 'string' ? req.query.caissier : undefined,
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
          limit: req.query.limit ? Number(req.query.limit) : undefined,
        },
        req.currentUser
      );
      const caissiers = TransactionService.listCaissiers(orgId, req.currentUser);
      res.json({ data, caissiers });
    } catch (error) {
      next(error);
    }
  }

  static getById(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      const data = TransactionService.getTransactionById(id, req.currentUser);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static getPdf(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      const tx = TransactionService.getTransactionById(id, req.currentUser);

      const user = req.currentUser;
      if (user && user.role !== 'ADMIN' && !user.peut_imprimer_duplicata) {
        const txDate = new Date(tx.date_transaction.replace(' ', 'T')).getTime();
        const ageMinutes = Number.isNaN(txDate) ? 999 : (Date.now() - txDate) / 60000;
        if (ageMinutes > 5) {
          res.status(403).json({
            error: "Règle du shop : votre profil n'est pas autorisé à réimprimer des duplicatas anciens.",
          });
          return;
        }
      }

      const shopProfile = ShopModel.getProfile();
      const buffer = PdfService.generateReceiptBuffer(tx, shopProfile);
      const safeRef = tx.reference.replace(/[^A-Za-z0-9_-]/g, '_');
      const isDownload = req.query.download === '1' || req.query.download === 'true';

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${isDownload ? 'attachment' : 'inline'}; filename="Recu-${safeRef}.pdf"`
      );
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (error) {
      next(error);
    }
  }

  static create(req: Request, res: Response, next: NextFunction): void {
    try {
      const created = TransactionService.createTransaction(req.body, req.currentUser);
      res.status(201).json({ data: created });
    } catch (error) {
      next(error);
    }
  }

  static cancel(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      const cancelled = TransactionService.cancelTransaction(
        id,
        req.body?.motif,
        req.currentUser!
      );
      res.json({ data: cancelled });
    } catch (error) {
      next(error);
    }
  }
}
