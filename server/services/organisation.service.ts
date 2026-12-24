import crypto from 'node:crypto';
import type {
  BillingCurrencyRdc,
  BillingCycle,
  DeploymentMode,
  PaiementAbonnementRecord,
  PaymentOperatorRdc,
  SubscriptionPlan,
  TenantContextSummary,
} from '../../src/types/exchange.ts';
import { OrganisationModel, SAAS_PLAN_QUOTAS } from '../models/organisation.model.ts';
import { PlanModel } from '../models/plan.model.ts';
import { AppError } from '../utils/errors.ts';

const VALID_OPERATORS: PaymentOperatorRdc[] = [
  'M-Pesa',
  'Airtel Money',
  'Orange Money',
  'Virement',
];
const VALID_PLANS: SubscriptionPlan[] = ['ESSENTIEL', 'PRO', 'ENTREPRISE'];

export class OrganisationService {
  static getDeploymentMode(): DeploymentMode {
    const raw = (process.env.APP_MODE || 'SAAS').trim().toUpperCase();
    return raw === 'MONO_SHOP' || raw === 'SINGLE' ? 'MONO_SHOP' : 'SAAS';
  }

  static getContext(idOrganisation = 1): TenantContextSummary | null {
    const org = OrganisationModel.findById(idOrganisation);
    if (!org) return null;

    const effectiveEnd =
      org.statut_abonnement === 'ACTIF' && org.abonnement_fin_at
        ? org.abonnement_fin_at
        : org.essai_fin_at;

    const remainingDays =
      org.statut_abonnement === 'SUSPENDU' || org.statut_abonnement === 'EXPIRE'
        ? 0
        : OrganisationModel.computeRemainingDays(effectiveEnd);

    const effectiveStatus =
      org.statut_abonnement === 'SUSPENDU'
        ? 'SUSPENDU'
        : org.statut_abonnement === 'EXPIRE' || remainingDays === 0
        ? 'EXPIRE'
        : org.statut_abonnement;

    const shops = OrganisationModel.countShops(org.id_organisation);
    const quotaReached =
      org.max_shops !== null && shops.total >= org.max_shops;

    return {
      id_organisation: org.id_organisation,
      code_org: org.code_org,
      nom_enseigne: org.nom_enseigne,
      proprietaire_nom: org.proprietaire_nom,
      email_proprietaire: org.email_proprietaire,
      plan_abonnement: org.plan_abonnement,
      cycle_facturation: org.cycle_facturation,
      statut_abonnement: effectiveStatus,
      mode_deploiement: this.getDeploymentMode(),
      jours_restants: remainingDays,
      est_lecture_seule: effectiveStatus === 'EXPIRE' || effectiveStatus === 'SUSPENDU',
      essai_fin_at: org.essai_fin_at,
      abonnement_fin_at: org.abonnement_fin_at,
      shops_actifs: shops.actifs,
      shops_total: shops.total,
      max_shops: org.max_shops,
      quota_atteint: quotaReached,
      otp_verifie: org.otp_verifie,
    };
  }

  static listPayments(idOrganisation = 1): PaiementAbonnementRecord[] {
    return OrganisationModel.listPayments(idOrganisation);
  }

  static requestPaymentActivation(
    idOrganisation: number,
    input: {
      plan_abonnement?: string;
      cycle_facturation?: string;
      devise_paiement?: string;
      operateur?: string;
      numero_source?: string;
    }
  ): PaiementAbonnementRecord {
    const org = OrganisationModel.findById(idOrganisation);
    if (!org) {
      throw new AppError('Organisation introuvable.', 404);
    }

    const plan = String(input.plan_abonnement || org.plan_abonnement).toUpperCase() as SubscriptionPlan;
    if (!VALID_PLANS.includes(plan)) {
      throw new AppError('Formule sélectionnée invalide.', 400);
    }

    const cycle: BillingCycle = input.cycle_facturation === 'annuel' ? 'annuel' : 'mensuel';
    const rawDevise = String(input.devise_paiement || PlanModel.getDefaultCurrency()).toUpperCase();
    if (rawDevise !== 'USD' && rawDevise !== 'CDF') {
      throw new AppError(
        'Devise de paiement non prise en charge. En RDC, seuls USD (Dollar) et CDF (Franc Congolais) sont acceptés.',
        400
      );
    }
    const devisePaiement: BillingCurrencyRdc = rawDevise;

    const operateur = String(input.operateur || '').trim() as PaymentOperatorRdc;
    if (!VALID_OPERATORS.includes(operateur)) {
      throw new AppError('Choisissez un opérateur valide (M-Pesa, Airtel Money, Orange Money ou Virement).', 400);
    }

    const numeroSource = String(input.numero_source || '').trim();
    if (numeroSource.length < 6 || numeroSource.length > 64) {
      throw new AppError(
        'Indiquez le numéro Mobile Money ou la référence de virement (6 caractères min.).',
        400
      );
    }

    // Tarifs toujours calculés côté serveur à partir du catalogue officiel éditable par l'admin
    const livePlan = PlanModel.findByCode(plan);
    const fallbackDef = SAAS_PLAN_QUOTAS[plan];
    const amountUsdNum = livePlan
      ? Number(cycle === 'annuel' ? livePlan.prix_annuel_usd : livePlan.prix_mensuel_usd)
      : cycle === 'annuel'
      ? fallbackDef.prix_annuel
      : fallbackDef.prix_mensuel;
    const amountCdfNum = livePlan
      ? Number(cycle === 'annuel' ? livePlan.prix_annuel_cdf : livePlan.prix_mensuel_cdf)
      : Math.round(amountUsdNum * Number(PlanModel.getUsdCdfRate()));

    const amountUsd = amountUsdNum.toFixed(2);
    const amountDevise = (devisePaiement === 'CDF' ? amountCdfNum : amountUsdNum).toFixed(2);

    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const reference = `PAY-${ymd}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    return OrganisationModel.createPaymentRequest({
      reference,
      id_organisation: idOrganisation,
      plan_abonnement: plan,
      cycle_facturation: cycle,
      montant_usd: amountUsd,
      devise_paiement: devisePaiement,
      montant_devise: amountDevise,
      operateur,
      numero_source: numeroSource,
    });
  }

  static assertActiveSubscription(idOrganisation = 1): void {
    const ctx = this.getContext(idOrganisation);
    if (!ctx) {
      throw new AppError('Organisation introuvable pour cette session.', 404);
    }
    if (ctx.statut_abonnement === 'SUSPENDU') {
      throw new AppError(
        'Votre espace est temporairement suspendu. Contactez le support pour réactivation.',
        403
      );
    }
    if (ctx.est_lecture_seule) {
      throw new AppError(
        'Essai gratuit de 14 jours expiré : mode lecture seule actif. Vos données sont conservées jusqu’à activation de votre abonnement.',
        403
      );
    }
  }

  static assertCanCreateShop(idOrganisation = 1): void {
    this.assertActiveSubscription(idOrganisation);
    const ctx = this.getContext(idOrganisation);
    if (!ctx) return;
    if (ctx.quota_atteint && ctx.max_shops !== null) {
      throw new AppError(
        `Quota atteint : la formule ${ctx.plan_abonnement} inclut ${ctx.max_shops} shop(s). Passez à la formule supérieure pour ouvrir une nouvelle zone.`,
        403
      );
    }
  }
}
