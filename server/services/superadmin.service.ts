import crypto from 'node:crypto';
import db from '../config/database.ts';
import { OrganisationModel } from '../models/organisation.model.ts';
import { PlanModel } from '../models/plan.model.ts';
import { SuperAdminModel } from '../models/superadmin.model.ts';
import { hashPinScrypt } from './auth.service.ts';
import type {
  AdminOrganisationSummary,
  AdminOverviewKpis,
  AdminUsageAnalytics,
  AuditAdminEntry,
  BillingCurrencyRdc,
  PaiementAbonnementRecord,
  SaasPlanRecord,
  SaasPricingCatalog,
  SubscriptionPlan,
  SubscriptionStatus,
  SuperAdminStatus,
  SuperAdminUser,
} from '../../src/types/exchange.ts';
import { AppError } from '../utils/errors.ts';

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function safeComparePasscode(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function formatSqlDateOffsetHours(hours: number): string {
  const row = db
    .prepare("SELECT datetime('now', 'localtime', ?) AS dt")
    .get(`+${hours} hours`) as { dt: string };
  return row.dt;
}

const VALID_PLANS: SubscriptionPlan[] = ['ESSENTIEL', 'PRO', 'ENTREPRISE'];
const VALID_STATUSES: SubscriptionStatus[] = ['ESSAI', 'ACTIF', 'EXPIRE', 'SUSPENDU'];
const VALID_CURRENCIES: BillingCurrencyRdc[] = ['USD', 'CDF'];

export class SuperAdminService {
  static getStatus(bearerToken?: string | null): SuperAdminStatus {
    const passcodeConfigured = Boolean((process.env.SUPER_ADMIN_PASSCODE || '').trim());
    const admin = bearerToken
      ? SuperAdminModel.findSessionAdmin(sha256Hex(bearerToken)) ?? null
      : null;

    return {
      passcode_configured: passcodeConfigured,
      authenticated: Boolean(admin),
      admin,
    };
  }

  static resolveSessionAdmin(bearerToken?: string | null): SuperAdminUser | undefined {
    if (!bearerToken) return undefined;
    return SuperAdminModel.findSessionAdmin(sha256Hex(bearerToken));
  }

  static resolveSessionRevocationReason(bearerToken?: string | null): string | null {
    if (!bearerToken) return null;
    return SuperAdminModel.findSessionRevocationReason(sha256Hex(bearerToken));
  }

  static login(input: {
    passcode?: string;
    email?: string;
    nom_complet?: string;
  }): { token: string; admin: SuperAdminUser } {
    const envPasscode = (process.env.SUPER_ADMIN_PASSCODE || '').trim();
    if (!envPasscode) {
      throw new AppError(
        'SUPER_ADMIN_PASSCODE non configuré. Définissez cette variable dans Settings → Secrets avant de vous connecter à la console éditeur.',
        503
      );
    }

    const passcode = String(input.passcode || '').trim();
    if (!passcode || !safeComparePasscode(passcode, envPasscode)) {
      throw new AppError('Code d’accès Super-Admin invalide.', 401);
    }

    const admin = SuperAdminModel.ensureDefaultAdmin({
      email: String(input.email || 'admin@changeflow.cd').trim(),
      nom_complet: String(input.nom_complet || 'Éditeur ChangeFlow').trim(),
      password_hash: hashPinScrypt(crypto.randomBytes(24).toString('hex')),
    });

    SuperAdminModel.touchLastLogin(admin.id_super_admin);
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const expiresAt = formatSqlDateOffsetHours(8);

    // Console éditeur : 1 seule session active à la fois
    const replacedCount = db.transaction(() => {
      const replaced = SuperAdminModel.enforceAdminSessionLimit(admin.id_super_admin, 1);
      SuperAdminModel.createSession(sha256Hex(rawToken), admin.id_super_admin, expiresAt);
      return replaced;
    })();

    if (replacedCount > 0) {
      OrganisationModel.logAdminAudit({
        id_super_admin: admin.id_super_admin,
        nom_admin: admin.nom_complet,
        action: 'SESSION_SUPER_ADMIN_REMPLACEE',
        cible_type: 'SESSION',
        cible_id: admin.email,
        details: `${replacedCount} session(s) éditeur précédente(s) fermée(s) suite à une nouvelle connexion`,
      });
    }

    OrganisationModel.logAdminAudit({
      id_super_admin: admin.id_super_admin,
      nom_admin: admin.nom_complet,
      action: 'CONNEXION_SUPER_ADMIN',
      cible_type: 'SESSION',
      cible_id: admin.email,
      details: 'Ouverture session console éditeur SaaS',
    });

    return { token: rawToken, admin };
  }

  static logout(bearerToken?: string | null): void {
    if (!bearerToken) return;
    SuperAdminModel.deleteSession(sha256Hex(bearerToken));
  }

  static getOverview(): AdminOverviewKpis {
    const orgs = SuperAdminModel.listOrganisationSummaries();
    const payments = SuperAdminModel.listEnrichedPayments();
    const catalog = PlanModel.getCatalog(false);
    const planMap = new Map(catalog.plans.map((p) => [p.plan_abonnement, p]));

    let essaisActifs = 0;
    let abonnesActifs = 0;
    let expires = 0;
    let suspendus = 0;
    let mrrUsd = 0;
    let totalShops = 0;
    let totalUsers = 0;

    for (const o of orgs) {
      totalShops += o.shops_total;
      totalUsers += o.nb_utilisateurs;
      if (o.statut_effectif === 'ESSAI') essaisActifs += 1;
      else if (o.statut_effectif === 'ACTIF') {
        abonnesActifs += 1;
        const planDef = planMap.get(o.plan_abonnement);
        if (planDef) {
          mrrUsd +=
            o.cycle_facturation === 'annuel'
              ? Number(planDef.prix_annuel_usd) / 12
              : Number(planDef.prix_mensuel_usd);
        }
      } else if (o.statut_effectif === 'EXPIRE') expires += 1;
      else if (o.statut_effectif === 'SUSPENDU') suspendus += 1;
    }

    let pendingCount = 0;
    let collectedUsd = 0;
    let collectedCdf = 0;
    for (const p of payments) {
      if (p.statut === 'EN_ATTENTE') pendingCount += 1;
      if (p.statut === 'VALIDE') {
        if (p.devise_paiement === 'CDF') {
          collectedCdf += Number(p.montant_devise ?? 0);
        } else {
          collectedUsd += Number(p.montant_devise ?? p.montant_usd);
        }
      }
    }

    const totalOrgs = orgs.length;
    const arpuUsd = abonnesActifs > 0 ? mrrUsd / abonnesActifs : 0;
    const convPct = totalOrgs > 0 ? (abonnesActifs / totalOrgs) * 100 : 0;

    return {
      total_organisations: totalOrgs,
      essais_actifs: essaisActifs,
      abonnes_actifs: abonnesActifs,
      expires,
      suspendus,
      paiements_en_attente: pendingCount,
      mrr_usd: mrrUsd.toFixed(2),
      arr_usd: (mrrUsd * 12).toFixed(2),
      arpu_usd: arpuUsd.toFixed(2),
      revenus_encaisses_usd: collectedUsd.toFixed(2),
      revenus_encaisses_cdf: collectedCdf.toFixed(2),
      taux_conversion_pct: convPct.toFixed(1),
      total_shops: totalShops,
      total_utilisateurs: totalUsers,
      devise_facturation_defaut: catalog.devise_facturation_defaut,
      taux_usd_cdf_saas: catalog.taux_usd_cdf_saas,
    };
  }

  static getUsageAnalytics(days = 14): AdminUsageAnalytics {
    return SuperAdminModel.getUsageAnalytics(days);
  }

  static listOrganisations(): AdminOrganisationSummary[] {
    return SuperAdminModel.listOrganisationSummaries();
  }

  static updateOrganisation(
    admin: SuperAdminUser,
    idOrganisation: number,
    input: {
      plan_abonnement?: string;
      statut_abonnement?: string;
      max_shops?: number | null | '';
      prolonger_jours?: number;
      notes_support?: string;
    }
  ): AdminOrganisationSummary {
    const existing = OrganisationModel.findById(idOrganisation);
    if (!existing) {
      throw new AppError('Organisation introuvable.', 404);
    }

    const nextPlan = (
      input.plan_abonnement ? String(input.plan_abonnement).toUpperCase() : existing.plan_abonnement
    ) as SubscriptionPlan;
    if (!VALID_PLANS.includes(nextPlan)) {
      throw new AppError('Formule invalide.', 400);
    }

    const nextStatus = (
      input.statut_abonnement
        ? String(input.statut_abonnement).toUpperCase()
        : existing.statut_abonnement
    ) as SubscriptionStatus;
    if (!VALID_STATUSES.includes(nextStatus)) {
      throw new AppError('Statut d’abonnement invalide.', 400);
    }

    let nextMaxShops: number | null = existing.max_shops;
    if (input.max_shops !== undefined) {
      if (input.max_shops === null || input.max_shops === '') {
        nextMaxShops = null;
      } else {
        const parsed = Number(input.max_shops);
        if (!Number.isInteger(parsed) || parsed < 1) {
          throw new AppError('Le plafond de shops doit être un entier positif ou vide (illimité).', 400);
        }
        nextMaxShops = parsed;
      }
    } else if (nextPlan !== existing.plan_abonnement) {
      nextMaxShops = PlanModel.findByCode(nextPlan)?.max_shops ?? existing.max_shops;
    }

    const notesSupport =
      input.notes_support !== undefined ? String(input.notes_support).trim() : existing.notes_support;

    const addDays = Number(input.prolonger_jours || 0);
    if (!Number.isFinite(addDays) || addDays < 0 || addDays > 730) {
      throw new AppError('Prolongation invalide (0 à 730 jours).', 400);
    }

    const tx = db.transaction(() => {
      db.prepare(
        `
        UPDATE ORGANISATION SET
          plan_abonnement = ?,
          statut_abonnement = ?,
          max_shops = ?,
          notes_support = ?,
          updated_at = datetime('now', 'localtime')
        WHERE id_organisation = ?
      `
      ).run(nextPlan, nextStatus, nextMaxShops, notesSupport, idOrganisation);

      if (addDays > 0) {
        const modifier = `+${Math.round(addDays)} days`;
        if (nextStatus === 'ACTIF') {
          db.prepare(
            `UPDATE ORGANISATION SET
               abonnement_fin_at = datetime(
                 CASE WHEN abonnement_fin_at IS NOT NULL AND abonnement_fin_at > datetime('now', 'localtime')
                      THEN abonnement_fin_at ELSE datetime('now', 'localtime') END,
                 ?
               )
             WHERE id_organisation = ?`
          ).run(modifier, idOrganisation);
        } else {
          db.prepare(
            `UPDATE ORGANISATION SET
               essai_fin_at = datetime(
                 CASE WHEN essai_fin_at > datetime('now', 'localtime')
                      THEN essai_fin_at ELSE datetime('now', 'localtime') END,
                 ?
               )
             WHERE id_organisation = ?`
          ).run(modifier, idOrganisation);
        }
      }
    });
    tx();

    OrganisationModel.logAdminAudit({
      id_super_admin: admin.id_super_admin,
      nom_admin: admin.nom_complet,
      action: 'MODIFICATION_ABONNE',
      cible_type: 'ORGANISATION',
      cible_id: existing.code_org,
      details: `Plan=${nextPlan}, Statut=${nextStatus}, MaxShops=${nextMaxShops ?? 'ILLIMITE'}${
        addDays > 0 ? `, Prolongation=+${Math.round(addDays)}j` : ''
      }`,
    });

    const updated = SuperAdminModel.listOrganisationSummaries().find(
      (o) => o.id_organisation === idOrganisation
    );
    return updated!;
  }

  static listPayments(): PaiementAbonnementRecord[] {
    return SuperAdminModel.listEnrichedPayments();
  }

  static resolvePayment(
    admin: SuperAdminUser,
    idPaiement: number,
    input: { action?: string; note_admin?: string }
  ): PaiementAbonnementRecord {
    const payment = SuperAdminModel.findPaymentById(idPaiement);
    if (!payment) {
      throw new AppError('Demande de paiement introuvable.', 404);
    }
    if (payment.statut !== 'EN_ATTENTE') {
      throw new AppError('Ce paiement a déjà été traité.', 409);
    }

    const action = String(input.action || '').toUpperCase();
    if (action !== 'VALIDE' && action !== 'ECHOUE') {
      throw new AppError('Action invalide (VALIDE ou ECHOUE requis).', 400);
    }

    const noteAdmin = String(input.note_admin || '').trim();
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE PAIEMENT_ABONNEMENT
         SET statut = ?, valide_par = ?, note_admin = ?, validated_at = datetime('now', 'localtime')
         WHERE id_paiement = ?`
      ).run(action, admin.nom_complet, noteAdmin, idPaiement);

      if (action === 'VALIDE') {
        const planDef = PlanModel.findByCode(payment.plan_abonnement);
        const days = payment.cycle_facturation === 'annuel' ? 365 : 30;
        const maxShops = planDef ? planDef.max_shops : null;

        db.prepare(
          `UPDATE ORGANISATION SET
             plan_abonnement = ?,
             cycle_facturation = ?,
             statut_abonnement = 'ACTIF',
             max_shops = ?,
             abonnement_fin_at = datetime(
               CASE WHEN abonnement_fin_at IS NOT NULL AND abonnement_fin_at > datetime('now', 'localtime')
                    THEN abonnement_fin_at ELSE datetime('now', 'localtime') END,
               ?
             ),
             updated_at = datetime('now', 'localtime')
           WHERE id_organisation = ?`
        ).run(
          payment.plan_abonnement,
          payment.cycle_facturation,
          maxShops,
          `+${days} days`,
          payment.id_organisation
        );
      }
    });
    tx();

    OrganisationModel.logAdminAudit({
      id_super_admin: admin.id_super_admin,
      nom_admin: admin.nom_complet,
      action: action === 'VALIDE' ? 'VALIDATION_PAIEMENT' : 'REJET_PAIEMENT',
      cible_type: 'PAIEMENT',
      cible_id: payment.reference,
      details: `${payment.nom_enseigne ?? payment.id_organisation} — ${payment.montant_devise} ${
        payment.devise_paiement
      } (${payment.operateur}) ${noteAdmin ? `· ${noteAdmin}` : ''}`,
    });

    return SuperAdminModel.findPaymentById(idPaiement)!;
  }

  static getPricingCatalog(onlyActive = false): SaasPricingCatalog {
    return PlanModel.getCatalog(onlyActive);
  }

  static updatePricingConfig(
    admin: SuperAdminUser,
    input: {
      devise_facturation_defaut?: string;
      taux_usd_cdf_saas?: string | number;
      auto_recalc_cdf?: boolean;
    }
  ): SaasPricingCatalog {
    const dev = String(
      input.devise_facturation_defaut || PlanModel.getDefaultCurrency()
    ).toUpperCase() as BillingCurrencyRdc;
    if (!VALID_CURRENCIES.includes(dev)) {
      throw new AppError(
        'Seules les devises USD (Dollar) et CDF (Franc Congolais) sont autorisées pour les abonnements RDC.',
        400
      );
    }

    const rateNum = Number(input.taux_usd_cdf_saas ?? PlanModel.getUsdCdfRate());
    if (!Number.isFinite(rateNum) || rateNum <= 0 || rateNum > 100000) {
      throw new AppError('Taux USD → CDF invalide.', 400);
    }

    PlanModel.setConfig('devise_facturation_defaut', dev);
    PlanModel.setConfig('taux_usd_cdf_saas', rateNum.toFixed(2));
    if (input.auto_recalc_cdf) {
      PlanModel.recalculateAllCdfFromRate(rateNum);
    }

    OrganisationModel.logAdminAudit({
      id_super_admin: admin.id_super_admin,
      nom_admin: admin.nom_complet,
      action: 'CONFIG_DEVISE_SAAS',
      cible_type: 'SAAS_CONFIG',
      cible_id: dev,
      details: `Devise par défaut=${dev}, Taux USD/CDF=${rateNum.toFixed(2)}${
        input.auto_recalc_cdf ? ' (tarifs CDF recalculés)' : ''
      }`,
    });

    return PlanModel.getCatalog(false);
  }

  static updatePlanPricing(
    admin: SuperAdminUser,
    planCodeRaw: string,
    input: {
      label?: string;
      description?: string;
      devise_defaut?: string;
      prix_mensuel_usd?: string | number;
      prix_annuel_usd?: string | number;
      prix_mensuel_cdf?: string | number;
      prix_annuel_cdf?: string | number;
      max_shops?: number | null | '';
      actif?: boolean;
    }
  ): SaasPlanRecord {
    const planCode = String(planCodeRaw || '').toUpperCase() as SubscriptionPlan;
    if (!VALID_PLANS.includes(planCode)) {
      throw new AppError('Formule inconnue.', 404);
    }
    const existing = PlanModel.findByCode(planCode);
    if (!existing) {
      throw new AppError('Formule introuvable.', 404);
    }

    const deviseDefaut = String(
      input.devise_defaut || existing.devise_defaut
    ).toUpperCase() as BillingCurrencyRdc;
    if (!VALID_CURRENCIES.includes(deviseDefaut)) {
      throw new AppError('Devise invalide. Seuls USD et CDF sont acceptés.', 400);
    }

    const pmUsd = Number(input.prix_mensuel_usd ?? existing.prix_mensuel_usd);
    const paUsd = Number(input.prix_annuel_usd ?? existing.prix_annuel_usd);
    const pmCdf = Number(input.prix_mensuel_cdf ?? existing.prix_mensuel_cdf);
    const paCdf = Number(input.prix_annuel_cdf ?? existing.prix_annuel_cdf);

    if (
      !Number.isFinite(pmUsd) ||
      pmUsd <= 0 ||
      !Number.isFinite(paUsd) ||
      paUsd <= 0 ||
      !Number.isFinite(pmCdf) ||
      pmCdf <= 0 ||
      !Number.isFinite(paCdf) ||
      paCdf <= 0
    ) {
      throw new AppError('Tous les prix mensuels et annuels (USD et CDF) doivent être strictement positifs.', 400);
    }

    let maxShops: number | null = existing.max_shops;
    if (input.max_shops !== undefined) {
      if (input.max_shops === null || input.max_shops === '') {
        maxShops = null;
      } else {
        const parsed = Number(input.max_shops);
        if (!Number.isInteger(parsed) || parsed < 1) {
          throw new AppError('Le plafond de shops doit être un entier >= 1 ou vide (illimité).', 400);
        }
        maxShops = parsed;
      }
    }

    const label = String(input.label ?? existing.label).trim() || existing.label;
    const description = String(input.description ?? existing.description).trim();
    const actif = input.actif === undefined ? existing.actif : Boolean(input.actif);

    const updated = PlanModel.updatePlan(planCode, {
      label,
      description,
      devise_defaut: deviseDefaut,
      prix_mensuel_usd: pmUsd.toFixed(2),
      prix_annuel_usd: paUsd.toFixed(2),
      prix_mensuel_cdf: Math.round(pmCdf).toFixed(2),
      prix_annuel_cdf: Math.round(paCdf).toFixed(2),
      max_shops: maxShops,
      actif,
    });

    OrganisationModel.logAdminAudit({
      id_super_admin: admin.id_super_admin,
      nom_admin: admin.nom_complet,
      action: 'MODIFICATION_TARIF',
      cible_type: 'PLAN_TARIF_SAAS',
      cible_id: planCode,
      details: `Devise=${deviseDefaut}, USD=${pmUsd.toFixed(2)}/${paUsd.toFixed(2)}, CDF=${Math.round(
        pmCdf
      )}/${Math.round(paCdf)}, Shops=${maxShops ?? 'ILLIMITE'}`,
    });

    return updated!;
  }

  static listAudit(limit = 100): AuditAdminEntry[] {
    return OrganisationModel.listAdminAudit(Math.min(Math.max(limit, 10), 250));
  }
}
