import type { NextFunction, Request, Response } from 'express';
import { AuthService } from '../services/auth.service.ts';
import { OrganisationService } from '../services/organisation.service.ts';
import type { PermissionCode, ShopUser } from '../../src/types/exchange.ts';
import { AppError } from '../utils/errors.ts';

declare global {
  namespace Express {
    interface Request {
      currentUser?: ShopUser;
      authToken?: string;
      organisationId?: number;
    }
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next(new AppError('Authentification requise. Veuillez scanner votre clé QR ou ouvrir une session.', 401));
    return;
  }

  const user = AuthService.resolveSessionUser(token);
  if (!user) {
    const reason = AuthService.resolveSessionRevocationReason(token);
    if (reason === 'SESSION_REPLACED') {
      next(
        new AppError(
          'Votre compte a été ouvert sur un autre appareil. Cette session a été fermée.',
          401,
          'SESSION_REPLACED'
        )
      );
      return;
    }
    next(new AppError('Session expirée ou invalide. Veuillez vous reconnecter.', 401));
    return;
  }

  req.currentUser = user;
  req.authToken = token;
  // Source unique de vérité : toujours déduit de la session serveur (jamais du client)
  req.organisationId = user.id_organisation ?? 1;
  next();
}

export function requireActiveSubscription(req: Request, _res: Response, next: NextFunction): void {
  try {
    const orgId = req.organisationId ?? req.currentUser?.id_organisation ?? 1;
    OrganisationService.assertActiveSubscription(orgId);
    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(permission: PermissionCode) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.currentUser;
    if (!user) {
      next(new AppError('Authentification requise.', 401));
      return;
    }
    if (user.role === 'ADMIN' || user.permissions.includes(permission)) {
      next();
      return;
    }
    next(new AppError(`Permission refusée (${permission}). Contactez le gérant du shop.`, 403));
  };
}

export function requireAnyPermission(permissions: PermissionCode[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.currentUser;
    if (!user) {
      next(new AppError('Authentification requise.', 401));
      return;
    }
    if (user.role === 'ADMIN' || permissions.some((p) => user.permissions.includes(p))) {
      next();
      return;
    }
    next(new AppError('Permission refusée. Contactez le gérant du shop.', 403));
  };
}
