import type { NextFunction, Request, Response } from 'express';
import { ShopService } from '../services/shop.service.ts';

export class ShopController {
  static publicShowcase(_req: Request, res: Response, next: NextFunction): void {
    try {
      const data = ShopService.getPublicShowcase();
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static getProfile(_req: Request, res: Response, next: NextFunction): void {
    try {
      const data = ShopService.getProfile();
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static updateProfile(req: Request, res: Response, next: NextFunction): void {
    try {
      const data = ShopService.updateProfile(req.body ?? {});
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  static async getPublicQr(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
      const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
      const cleanProto = proto.split(',')[0].trim() === 'https' ? 'https' : 'http';
      const cleanHost = host.split(',')[0].trim();
      const publicUrl = `${cleanProto}://${cleanHost}/?vitrine=1`;
      const data = await ShopService.generatePublicQr(publicUrl);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }
}
