import db from '../config/database.ts';
import type {
  BillingCurrencyRdc,
  SaasPlanRecord,
  SaasPricingCatalog,
  SubscriptionPlan,
} from '../../src/types/exchange.ts';
import { formatAmount2 } from '../utils/decimal.ts';

interface RawPlanRow {
  plan_abonnement: SubscriptionPlan;
  label: string;
  description: string;
  devise_defaut: BillingCurrencyRdc;
  prix_mensuel_usd: number | string;
  prix_annuel_usd: number | string;
  prix_mensuel_cdf: number | string;
  prix_annuel_cdf: number | string;
  max_shops: number | null;
  actif: number;
  updated_at: string;
}

const PLAN_ORDER: Record<SubscriptionPlan, number> = {
  ESSENTIEL: 1,
  PRO: 2,
  ENTREPRISE: 3,
};

function mapPlan(row: RawPlanRow): SaasPlanRecord {
  return {
    plan_abonnement: row.plan_abonnement,
    label: row.label,
    description: row.description,
    devise_defaut: row.devise_defaut === 'CDF' ? 'CDF' : 'USD',
    prix_mensuel_usd: formatAmount2(row.prix_mensuel_usd),
    prix_annuel_usd: formatAmount2(row.prix_annuel_usd),
    prix_mensuel_cdf: formatAmount2(row.prix_mensuel_cdf),
    prix_annuel_cdf: formatAmount2(row.prix_annuel_cdf),
    max_shops: row.max_shops === null ? null : Number(row.max_shops),
    actif: Boolean(row.actif),
    updated_at: row.updated_at,
  };
}

export class PlanModel {
  static getConfig(cle: string): string | null {
    const row = db
      .prepare('SELECT valeur FROM SAAS_CONFIG WHERE cle = ?')
      .get(cle) as { valeur: string } | undefined;
    return row ? row.valeur : null;
  }

  static setConfig(cle: string, valeur: string): void {
    db.prepare(
      `INSERT INTO SAAS_CONFIG (cle, valeur, updated_at)
       VALUES (?, ?, datetime('now', 'localtime'))
       ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur, updated_at = datetime('now', 'localtime')`
    ).run(cle, valeur);
  }

  static getDefaultCurrency(): BillingCurrencyRdc {
    return this.getConfig('devise_facturation_defaut') === 'CDF' ? 'CDF' : 'USD';
  }

  static getUsdCdfRate(): string {
    const raw = Number(this.getConfig('taux_usd_cdf_saas') || '2800');
    return Number.isFinite(raw) && raw > 0 ? raw.toFixed(2) : '2800.00';
  }

  static listAll(onlyActive = false): SaasPlanRecord[] {
    const sql = onlyActive
      ? 'SELECT * FROM PLAN_TARIF_SAAS WHERE actif = 1'
      : 'SELECT * FROM PLAN_TARIF_SAAS';
    const rows = db.prepare(sql).all() as RawPlanRow[];
    return rows
      .map(mapPlan)
      .sort((a, b) => (PLAN_ORDER[a.plan_abonnement] ?? 99) - (PLAN_ORDER[b.plan_abonnement] ?? 99));
  }

  static findByCode(plan: SubscriptionPlan): SaasPlanRecord | undefined {
    const row = db
      .prepare('SELECT * FROM PLAN_TARIF_SAAS WHERE plan_abonnement = ?')
      .get(plan) as RawPlanRow | undefined;
    return row ? mapPlan(row) : undefined;
  }

  static getCatalog(onlyActive = true): SaasPricingCatalog {
    return {
      devise_facturation_defaut: this.getDefaultCurrency(),
      taux_usd_cdf_saas: this.getUsdCdfRate(),
      plans: this.listAll(onlyActive),
    };
  }

  static updatePlan(
    plan: SubscriptionPlan,
    data: {
      label: string;
      description: string;
      devise_defaut: BillingCurrencyRdc;
      prix_mensuel_usd: string;
      prix_annuel_usd: string;
      prix_mensuel_cdf: string;
      prix_annuel_cdf: string;
      max_shops: number | null;
      actif: boolean;
    }
  ): SaasPlanRecord | undefined {
    db.prepare(
      `
      UPDATE PLAN_TARIF_SAAS SET
        label = ?,
        description = ?,
        devise_defaut = ?,
        prix_mensuel_usd = ?,
        prix_annuel_usd = ?,
        prix_mensuel_cdf = ?,
        prix_annuel_cdf = ?,
        max_shops = ?,
        actif = ?,
        updated_at = datetime('now', 'localtime')
      WHERE plan_abonnement = ?
    `
    ).run(
      data.label,
      data.description,
      data.devise_defaut,
      data.prix_mensuel_usd,
      data.prix_annuel_usd,
      data.prix_mensuel_cdf,
      data.prix_annuel_cdf,
      data.max_shops,
      data.actif ? 1 : 0,
      plan
    );
    return this.findByCode(plan);
  }

  static recalculateAllCdfFromRate(rate: number): void {
    const plans = this.listAll(false);
    const upd = db.prepare(
      `UPDATE PLAN_TARIF_SAAS
       SET prix_mensuel_cdf = ?, prix_annuel_cdf = ?, updated_at = datetime('now', 'localtime')
       WHERE plan_abonnement = ?`
    );
    const tx = db.transaction(() => {
      for (const p of plans) {
        const mCdf = Math.round(Number(p.prix_mensuel_usd) * rate);
        const aCdf = Math.round(Number(p.prix_annuel_usd) * rate);
        upd.run(mCdf.toFixed(2), aCdf.toFixed(2), p.plan_abonnement);
      }
    });
    tx();
  }
}
