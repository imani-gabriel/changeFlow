import type { NextFunction, Request, Response } from 'express';
import { ShopModel } from '../models/shop.model.ts';
import { PdfService } from '../services/pdf.service.ts';
import { ReportService } from '../services/report.service.ts';

export class ReportController {
  static getRapportZ(req: Request, res: Response, next: NextFunction): void {
    try {
      const date = typeof req.query.date === 'string' ? req.query.date : undefined;
      const data = ReportService.getRapportZ(date, req.currentUser, false);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static getRapportZPdf(req: Request, res: Response, next: NextFunction): void {
    try {
      const date = typeof req.query.date === 'string' ? req.query.date : undefined;
      const report = ReportService.getRapportZ(date, req.currentUser, true);
      const shopProfile = ShopModel.getProfile();
      const buffer = PdfService.generateRapportZBuffer(report, shopProfile);
      const isDownload = req.query.download === '1' || req.query.download === 'true';

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${isDownload ? 'attachment' : 'inline'}; filename="Rapport-Z-${report.date_rapport}.pdf"`
      );
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (error) {
      next(error);
    }
  }
}
