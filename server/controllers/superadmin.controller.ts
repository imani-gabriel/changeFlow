import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import { extractBearerToken } from '../middleware/auth.middleware.ts';
import { OrganisationModel } from '../models/organisation.model.ts';
import { BackupService } from '../services/backup.service.ts';
import { EmailService } from '../services/email.service.ts';
import { SuperAdminService } from '../services/superadmin.service.ts';
import type { SuperAdminUser } from '../../src/types/exchange.ts';
import { AppError } from '../utils/errors.ts';

declare global {
  namespace Express {
    interface Request {
      superAdmin?: SuperAdminUser;
      superAdminToken?: string;
    }
  }
}

export function requireSuperAdmin(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next(new AppError('Authentification éditeur SaaS requise.', 401));
    return;
  }
  const admin = SuperAdminService.resolveSessionAdmin(token);
  if (!admin) {
    const reason = SuperAdminService.resolveSessionRevocationReason(token);
    if (reason === 'SESSION_REPLACED') {
      next(
        new AppError(
          'La console éditeur a été ouverte sur un autre appareil. Cette session a été fermée.',
          401,
          'SESSION_REPLACED'
        )
      );
      return;
    }
    next(new AppError('Session Super-Admin expirée ou invalide.', 401));
    return;
  }
  req.superAdmin = admin;
  req.superAdminToken = token;
  next();
}

export class SuperAdminController {
  // Public catalog synced live to signup & subscriber payment modal
  static publicPlans(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json({ success: true, data: SuperAdminService.getPricingCatalog(true) });
    } catch (error) {
      next(error);
    }
  }

  static status(req: Request, res: Response, next: NextFunction): void {
    try {
      const token = extractBearerToken(req);
      res.json({ success: true, data: SuperAdminService.getStatus(token) });
    } catch (error) {
      next(error);
    }
  }

  static login(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = SuperAdminService.login({
        passcode: req.body?.passcode,
        email: req.body?.email,
        nom_complet: req.body?.nom_complet,
      });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static logout(req: Request, res: Response, next: NextFunction): void {
    try {
      const token = extractBearerToken(req);
      SuperAdminService.logout(token);
      res.json({ success: true, data: { success: true } });
    } catch (error) {
      next(error);
    }
  }

  static overview(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json({ success: true, data: SuperAdminService.getOverview() });
    } catch (error) {
      next(error);
    }
  }

  static analytics(req: Request, res: Response, next: NextFunction): void {
    try {
      const days = Number(req.query.days || 14);
      res.json({
        success: true,
        data: SuperAdminService.getUsageAnalytics(Number.isFinite(days) ? days : 14),
      });
    } catch (error) {
      next(error);
    }
  }

  static listOrganisations(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json({ success: true, data: SuperAdminService.listOrganisations() });
    } catch (error) {
      next(error);
    }
  }

  static updateOrganisation(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) {
        throw new AppError('Identifiant organisation invalide.', 400);
      }
      const updated = SuperAdminService.updateOrganisation(req.superAdmin!, id, req.body ?? {});
      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }

  static listPayments(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json({ success: true, data: SuperAdminService.listPayments() });
    } catch (error) {
      next(error);
    }
  }

  static resolvePayment(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) {
        throw new AppError('Identifiant paiement invalide.', 400);
      }
      const updated = SuperAdminService.resolvePayment(req.superAdmin!, id, req.body ?? {});
      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }

  static getPlans(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json({ success: true, data: SuperAdminService.getPricingCatalog(false) });
    } catch (error) {
      next(error);
    }
  }

  static updatePlansConfig(req: Request, res: Response, next: NextFunction): void {
    try {
      const catalog = SuperAdminService.updatePricingConfig(req.superAdmin!, req.body ?? {});
      res.json({ success: true, data: catalog });
    } catch (error) {
      next(error);
    }
  }

  static updatePlan(req: Request, res: Response, next: NextFunction): void {
    try {
      const updated = SuperAdminService.updatePlanPricing(
        req.superAdmin!,
        String(req.params.plan || ''),
        req.body ?? {}
      );
      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }

  static listAudit(req: Request, res: Response, next: NextFunction): void {
    try {
      const limit = Number(req.query.limit || 100);
      res.json({ success: true, data: SuperAdminService.listAudit(Number.isFinite(limit) ? limit : 100) });
    } catch (error) {
      next(error);
    }
  }

  static listBackups(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json({
        success: true,
        data: {
          info: BackupService.getInfo(),
          files: BackupService.listStoredBackups(),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  static async runBackup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const admin = req.superAdmin!;
      const created = await BackupService.createDailyBackup(true, admin.nom_complet);
      OrganisationModel.logAdminAudit({
        id_super_admin: admin.id_super_admin,
        nom_admin: admin.nom_complet,
        action: 'SAUVEGARDE_MANUELLE',
        cible_type: 'DATABASE',
        cible_id: created.filename,
        details: `Snapshot SQLite (${(created.size_bytes / 1024).toFixed(1)} Ko)`,
      });
      res.status(201).json({ success: true, data: created });
    } catch (error) {
      next(error);
    }
  }

  static downloadBackup(req: Request, res: Response, next: NextFunction): void {
    try {
      const filename = String(req.params.filename || '');
      const filePath = BackupService.resolveStoredBackupFile(filename);
      if (!filePath) {
        throw new AppError('Fichier de sauvegarde introuvable ou invalide.', 404);
      }
      const buffer = fs.readFileSync(filePath);
      res.setHeader('Content-Type', 'application/x-sqlite3');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (error) {
      next(error);
    }
  }

  static getEmailQuota(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json({ success: true, data: EmailService.getQuotaStatus() });
    } catch (error) {
      next(error);
    }
  }

  static updateEmailQuota(req: Request, res: Response, next: NextFunction): void {
    try {
      const admin = req.superAdmin!;
      const updated = EmailService.updateSettings(req.body ?? {});
      OrganisationModel.logAdminAudit({
        id_super_admin: admin.id_super_admin,
        nom_admin: admin.nom_complet,
        action: 'CONFIG_QUOTA_EMAIL',
        cible_type: 'SAAS_CONFIG',
        cible_id: 'EMAIL_OPTION2',
        details: `Mode=${updated.mode_option2}, Quota=${updated.quota_mensuel}/mois (${updated.quota_journalier}/jour), Seuil=${updated.seuil_alerte_pct}%, RéserveOTP=${updated.seuil_reserve_otp_pct}%, WhatsAppOTP=${updated.whatsapp_otp_actif ? 'ACTIF' : 'RESERVE'}`,
      });
      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  }
}
