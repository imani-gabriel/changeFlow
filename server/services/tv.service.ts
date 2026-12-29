import Decimal from 'decimal.js';
import { AuditModel } from '../models/audit.model.ts';
import { ModuleModel } from '../models/module.model.ts';
import { ShopModel } from '../models/shop.model.ts';
import { TauxModel } from '../models/taux.model.ts';
import { UserModel } from '../models/user.model.ts';
import type { ShopUser, TvDisplayPayload, TvDisplayRateItem } from '../../src/types/exchange.ts';
import { AppError } from '../utils/errors.ts';

export class TvDisplayService {
  static getPublicPayload(): TvDisplayPayload {
    const modules = ModuleModel.getConfig();
    if (!modules.affichage_ecran_tv) {
      return {
        actif: false,
        shop: null,
        message_defilant: '',
        spread_pct: '0.00',
        taux: [],
        updated_at: new Date().toISOString(),
      };
    }

    const shop = ShopModel.getProfile();
    const message =
      UserModel.getShopConfig('tv_message') ||
      'Bienvenue — Vérifiez vos espèces et exigez votre reçu officiel horodaté.';
    const spreadRaw = UserModel.getShopConfig('tv_spread_pct') || '1.20';
    let spreadPct = new Decimal('1.20');
    try {
      const parsed = new Decimal(spreadRaw);
      if (parsed.isFinite() && parsed.gte(0) && parsed.lte(20)) {
        spreadPct = parsed;
      }
    } catch {
      spreadPct = new Decimal('1.20');
    }

    const halfSpread = spreadPct.div(200); // ex: 1.2% => ±0.6%
    const activeRates = TauxModel.findAllActivePairs();

    const taux: TvDisplayRateItem[] = activeRates.map((r) => {
      const mid = new Decimal(r.taux_conversion);
      const buy = mid.mul(new Decimal(1).minus(halfSpread));
      const sell = mid.mul(new Decimal(1).plus(halfSpread));
      const decimals = mid.gte(100) ? 2 : 4;
      return {
        id_taux: r.id_taux,
        code_source: r.code_source,
        code_cible: r.code_cible,
        nom_source: r.nom_source,
        nom_cible: r.nom_cible,
        symbole_source: r.symbole_source,
        symbole_cible: r.symbole_cible,
        taux_indicatif: mid.toFixed(decimals),
        taux_achat: buy.toFixed(decimals),
        taux_vente: sell.toFixed(decimals),
        date_effet: r.date_effet,
      };
    });

    return {
      actif: true,
      shop: shop ?? null,
      message_defilant: message,
      spread_pct: spreadPct.toFixed(2),
      taux,
      updated_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    };
  }

  static updateSettings(
    input: { message_defilant?: string; spread_pct?: string | number },
    actor?: ShopUser
  ): TvDisplayPayload {
    const modules = ModuleModel.getConfig();
    if (!modules.affichage_ecran_tv) {
      throw new AppError("Le module « Tableau des Cours Écran TV » est désactivé.", 403);
    }

    if (input.message_defilant !== undefined) {
      const clean = String(input.message_defilant).trim().slice(0, 260);
      UserModel.setShopConfig('tv_message', clean);
    }
    if (input.spread_pct !== undefined) {
      let parsed: Decimal;
      try {
        parsed = new Decimal(String(input.spread_pct));
      } catch {
        throw new AppError("L'écart achat/vente (%) est invalide.", 400);
      }
      if (!parsed.isFinite() || parsed.lt(0) || parsed.gt(15)) {
        throw new AppError("L'écart achat/vente doit être compris entre 0 % et 15 %.", 400);
      }
      UserModel.setShopConfig('tv_spread_pct', parsed.toFixed(2));
    }

    AuditModel.log({
      id_organisation: actor?.id_organisation ?? 1,
      id_utilisateur: actor?.id_utilisateur ?? null,
      nom_utilisateur: actor?.nom_complet ?? 'Direction',
      action: 'ECRAN_TV_CONFIGURE',
      cible_type: 'SHOP_CONFIG',
      cible_id: 'tv_display',
      details: `Écart affiché: ${UserModel.getShopConfig('tv_spread_pct')}%`,
    });

    return this.getPublicPayload();
  }
}
