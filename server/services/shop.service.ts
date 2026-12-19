import QRCode from 'qrcode';
import { ShopModel } from '../models/shop.model.ts';
import { TauxModel } from '../models/taux.model.ts';
import type {
  FormeJuridiqueRdc,
  PublicShopShowcase,
  ShopProfile,
} from '../../src/types/exchange.ts';
import { AppError } from '../utils/errors.ts';

const VALID_FORMES_JURIDIQUES: FormeJuridiqueRdc[] = [
  'ETS',
  'SARL',
  'SARLU',
  'SA',
  'SAS',
  'SNC',
  'SCS',
];

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function validateWebsiteUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Protocole invalide');
    }
    return parsed.toString().replace(/\/$/, '') === parsed.origin
      ? parsed.origin
      : parsed.toString();
  } catch {
    throw new AppError(
      'L’URL du site web doit être une adresse http:// ou https:// valide.',
      400
    );
  }
}

function validateEmail(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    throw new AppError('L’adresse email professionnelle est invalide.', 400);
  }
  return trimmed.slice(0, 120);
}

export class ShopService {
  static getProfile(): ShopProfile {
    const profile = ShopModel.getProfile();
    if (!profile) {
      throw new AppError('Profil du shop non initialisé.', 404);
    }
    return profile;
  }

  static getPublicShowcase(): PublicShopShowcase {
    const profile = ShopModel.getProfile();
    if (!profile || !profile.vitrine_publique_active) {
      return {
        vitrine_publique_active: false,
        shop: profile
          ? {
              ...profile,
              description: '',
              rccm: '',
              id_nat: '',
              nif: '',
              agrement_bcc: '',
              adresse_physique: '',
              commune: '',
              telephone: '',
              whatsapp: '',
              email: '',
              site_web: '',
              horaires: '',
              services_proposes: '',
            }
          : null,
        taux_indicatifs: [],
      };
    }

    const taux = profile.afficher_taux_public ? TauxModel.findAllActivePairs() : [];

    return {
      vitrine_publique_active: true,
      shop: profile,
      taux_indicatifs: taux,
    };
  }

  static updateProfile(input: Record<string, unknown>): ShopProfile {
    const nomCommercial = cleanText(input.nom_commercial, 120);
    if (!nomCommercial) {
      throw new AppError('La dénomination commerciale du shop est obligatoire.', 400);
    }

    const formeRaw = cleanText(input.forme_juridique, 12).toUpperCase() as FormeJuridiqueRdc;
    const formeJuridique: FormeJuridiqueRdc = VALID_FORMES_JURIDIQUES.includes(formeRaw)
      ? formeRaw
      : 'SARL';

    const email = validateEmail(cleanText(input.email, 120));
    const siteWeb = validateWebsiteUrl(cleanText(input.site_web, 200));

    return ShopModel.upsertProfile({
      nom_commercial: nomCommercial,
      slogan: cleanText(input.slogan, 160),
      description: cleanText(input.description, 1200),
      forme_juridique: formeJuridique,
      rccm: cleanText(input.rccm, 80),
      id_nat: cleanText(input.id_nat, 80),
      nif: cleanText(input.nif, 80),
      agrement_bcc: cleanText(input.agrement_bcc, 100),
      adresse_physique: cleanText(input.adresse_physique, 240),
      commune: cleanText(input.commune, 80),
      ville: cleanText(input.ville, 80),
      province: cleanText(input.province, 80),
      telephone: cleanText(input.telephone, 60),
      whatsapp: cleanText(input.whatsapp, 60),
      email,
      site_web: siteWeb,
      horaires: cleanText(input.horaires, 160),
      devises_acceptees: cleanText(input.devises_acceptees, 160),
      services_proposes: cleanText(input.services_proposes, 400),
      vitrine_publique_active:
        input.vitrine_publique_active !== undefined
          ? Boolean(input.vitrine_publique_active)
          : true,
      afficher_taux_public:
        input.afficher_taux_public !== undefined ? Boolean(input.afficher_taux_public) : true,
    });
  }

  static async generatePublicQr(publicUrl: string): Promise<{ qr_data_url: string; url: string }> {
    const parsed = new URL(publicUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new AppError('URL de vitrine invalide.', 400);
    }
    const qrDataUrl = await QRCode.toDataURL(parsed.toString(), {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 280,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    });
    return { qr_data_url: qrDataUrl, url: parsed.toString() };
  }
}
