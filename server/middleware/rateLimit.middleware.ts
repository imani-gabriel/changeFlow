import type { NextFunction, Request, Response } from 'express';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  message: string;
  keyGenerator?: (req: Request) => string;
}

const stores = new Set<Map<string, RateLimitBucket>>();

// Nettoyage périodique des fenêtres expirées pour éviter toute fuite mémoire
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const store of stores) {
    for (const [key, bucket] of store.entries()) {
      if (bucket.resetAt <= now) {
        store.delete(key);
      }
    }
  }
}, 5 * 60 * 1000);
if (typeof cleanupTimer.unref === 'function') {
  cleanupTimer.unref();
}

function getClientIp(req: Request): string {
  const raw = req.ip || req.socket?.remoteAddress || 'unknown';
  return String(raw).trim();
}

export function createRateLimiter(options: RateLimitOptions) {
  const store = new Map<string, RateLimitBucket>();
  stores.add(store);

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = options.keyGenerator ? options.keyGenerator(req) : getClientIp(req);
    const now = Date.now();
    const existing = store.get(key);

    if (!existing || existing.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.max) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: options.message });
      return;
    }

    existing.count += 1;
    next();
  };
}

export const authLoginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message:
    'Trop de tentatives de connexion. Veuillez patienter 15 minutes avant de réessayer.',
  keyGenerator: (req) => {
    const ip = getClientIp(req);
    const hint = String(req.body?.identifiant || req.body?.email || '').trim().toLowerCase().slice(0, 64);
    return `${ip}:${hint}`;
  },
});

export const superAdminLoginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message:
    'Trop de tentatives sur la console éditeur. Accès temporairement bloqué pendant 15 minutes.',
});

export const otpRequestLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message:
    'Trop de demandes de code OTP. Veuillez patienter 15 minutes avant un nouvel envoi.',
});

export const otpCompleteLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message:
    'Trop de tentatives de vérification OTP. Veuillez patienter 15 minutes avant de réessayer.',
});
