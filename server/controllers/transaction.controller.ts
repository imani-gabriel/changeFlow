import type { NextFunction, Request, Response } from 'express';
import { PdfService } from '../services/pdf.service.ts';
import { TransactionService } from '../services/transaction.service.ts';

export class TransactionController {
  static list(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = TransactionService.listTransactions({
        dateDebut: typeof req.query.dateDebut === 'string' ? req.query.dateDebut : undefined,
        dateFin: typeof req.query.dateFin === 'string' ? req.query.dateFin : undefined,
        codeDevise: typeof req.query.devise === 'string' ? req.query.devise : undefined,
        caissier: typeof req.query.caissier === 'string' ? req.query.caissier : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      });
      const caissiers = TransactionService.listCaissiers();
      res.json({ data, caissiers });
    } catch (error) {
      next(error);
    }
  }

  static getById(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      const data = TransactionService.getTransactionById(id);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static getPdf(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      const tx = TransactionService.getTransactionById(id);
      const buffer = PdfService.generateReceiptBuffer(tx);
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
      const created = TransactionService.createTransaction(req.body);
      res.status(201).json({ data: created });
    } catch (error) {
      next(error);
    }
  }
}
