import type { NextFunction, Request, Response } from 'express';
import { AgencyService } from '../services/agency.service.ts';
import { RegulatoryExportService } from '../services/export.service.ts';
import { PdfService } from '../services/pdf.service.ts';
import { ShopModel } from '../models/shop.model.ts';
import { TvDisplayService } from '../services/tv.service.ts';
import { VaultService } from '../services/vault.service.ts';

export class Lot3Controller {
  // Multi-Agences & Transferts
  static listAgencies(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json({ data: AgencyService.listAgencies(req.organisationId ?? 1) });
    } catch (error) {
      next(error);
    }
  }

  static listZoneSummaries(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json({ data: AgencyService.listZoneSummaries(req.organisationId ?? 1) });
    } catch (error) {
      next(error);
    }
  }

  static createAgency(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = AgencyService.createAgency(
        req.body ?? {},
        req.currentUser,
        req.organisationId ?? 1
      );
      res.status(201).json({ data });
    } catch (error) {
      next(error);
    }
  }

  static updateAgency(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = AgencyService.updateAgency(
        Number(req.params.id),
        req.body ?? {},
        req.currentUser,
        req.organisationId ?? 1
      );
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static listTransfers(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json({ data: AgencyService.listTransfers(req.organisationId ?? 1) });
    } catch (error) {
      next(error);
    }
  }

  static createTransfer(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = AgencyService.createTransfer(
        req.body ?? {},
        req.currentUser,
        req.organisationId ?? 1
      );
      res.status(201).json({ data });
    } catch (error) {
      next(error);
    }
  }

  static resolveTransfer(req: Request, res: Response, next: NextFunction): void {
    try {
      const statut = req.body?.statut === 'ANNULE' ? 'ANNULE' : 'RECU';
      const note = String(req.body?.note_reception ?? '');
      const data = AgencyService.resolveTransfer(
        Number(req.params.id),
        statut,
        note,
        req.currentUser,
        req.organisationId ?? 1
      );
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  // Coffre-Fort & Réserves
  static getVaultOverview(req: Request, res: Response, next: NextFunction): void {
    try {
      const orgId = req.organisationId ?? req.currentUser?.id_organisation ?? 1;
      res.json({ data: VaultService.getOverview(orgId) });
    } catch (error) {
      next(error);
    }
  }

  static addVaultMovement(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = VaultService.addMovement(req.body ?? {}, req.currentUser);
      res.status(201).json({ data });
    } catch (error) {
      next(error);
    }
  }

  static updateVaultThreshold(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = VaultService.updateThreshold(
        Number(req.params.idDevise),
        req.body ?? {},
        req.currentUser
      );
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  // Tableau des Cours Écran TV (lecture publique sans auth)
  static getPublicTvDisplay(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json({ data: TvDisplayService.getPublicPayload() });
    } catch (error) {
      next(error);
    }
  }

  static updateTvDisplaySettings(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = TvDisplayService.updateSettings(req.body ?? {}, req.currentUser);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  // Exports Réglementaires BCC / DGI
  static getBccSummary(req: Request, res: Response, next: NextFunction): void {
    try {
      const dateDebut = typeof req.query.dateDebut === 'string' ? req.query.dateDebut : undefined;
      const dateFin = typeof req.query.dateFin === 'string' ? req.query.dateFin : undefined;
      const data = RegulatoryExportService.getBccSummary(dateDebut, dateFin, req.currentUser);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static downloadBccCsv(req: Request, res: Response, next: NextFunction): void {
    try {
      const dateDebut = typeof req.query.dateDebut === 'string' ? req.query.dateDebut : undefined;
      const dateFin = typeof req.query.dateFin === 'string' ? req.query.dateFin : undefined;
      const { filename, content } = RegulatoryExportService.generateRegistreCsv(
        dateDebut,
        dateFin,
        req.currentUser
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(content);
    } catch (error) {
      next(error);
    }
  }

  static getBccPdf(req: Request, res: Response, next: NextFunction): void {
    try {
      const dateDebut = typeof req.query.dateDebut === 'string' ? req.query.dateDebut : undefined;
      const dateFin = typeof req.query.dateFin === 'string' ? req.query.dateFin : undefined;
      const summary = RegulatoryExportService.getBccSummary(
        dateDebut,
        dateFin,
        req.currentUser,
        'EXPORT_BCC_PDF'
      );
      const shopProfile = ShopModel.getProfile();
      const buffer = PdfService.generateDeclarationBccBuffer(summary, shopProfile);
      const isDownload = req.query.download === '1' || req.query.download === 'true';

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${isDownload ? 'attachment' : 'inline'}; filename="Declaration-BCC-${summary.date_debut}_${summary.date_fin}.pdf"`
      );
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (error) {
      next(error);
    }
  }
}
