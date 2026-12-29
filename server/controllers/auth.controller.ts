import type { NextFunction, Request, Response } from 'express';
import { extractBearerToken } from '../middleware/auth.middleware.ts';
import { AuthService } from '../services/auth.service.ts';

export class AuthController {
  static status(req: Request, res: Response, next: NextFunction): void {
    try {
      const token = extractBearerToken(req);
      const data = AuthService.getStatus(token);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static adminLogin(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = AuthService.adminLoginOrClaim(req.body?.pin);
      res.json({ data: result });
    } catch (error) {
      next(error);
    }
  }

  static qrLogin(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = AuthService.loginWithQrKey(req.body?.qr_key);
      res.json({ data: result });
    } catch (error) {
      next(error);
    }
  }

  static userLogin(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = AuthService.loginWithUserPin(req.body?.identifiant, req.body?.pin);
      res.json({ data: result });
    } catch (error) {
      next(error);
    }
  }

  static setPin(req: Request, res: Response, next: NextFunction): void {
    try {
      const user = AuthService.setOwnPin(req.currentUser!, req.body?.pin);
      res.json({ data: user });
    } catch (error) {
      next(error);
    }
  }

  static logout(req: Request, res: Response, next: NextFunction): void {
    try {
      const token = extractBearerToken(req);
      AuthService.logout(token);
      res.json({ data: { success: true } });
    } catch (error) {
      next(error);
    }
  }

  static ownerLogin(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = AuthService.loginOwnerByEmail(req.body?.email, req.body?.password);
      res.json({ data: result });
    } catch (error) {
      next(error);
    }
  }

  static async requestSignupOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await AuthService.requestSignupOtp({
        canal: req.body?.canal,
        destinataire: req.body?.destinataire,
        email: req.body?.email,
      });
      res.json({ data: result });
    } catch (error) {
      next(error);
    }
  }

  static completeSaasSignup(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = AuthService.completeSaasSignup(req.body ?? {});
      res.status(201).json({ data: result });
    } catch (error) {
      next(error);
    }
  }
}
