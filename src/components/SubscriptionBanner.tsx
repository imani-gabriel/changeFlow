import { AlertTriangle, CheckCircle2, Clock, Lock, Smartphone, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type {
  BillingCurrencyRdc,
  BillingCycle,
  PaiementAbonnementRecord,
  PaymentOperatorRdc,
  SaasPricingCatalog,
  SubscriptionPlan,
  TenantContextSummary,
} from '../types/exchange';

interface SubscriptionBannerProps {
  organisation: TenantContextSummary | null;
}

const FALLBACK_PRICES: Record<
  SubscriptionPlan,
  {
    label: string;
    mensuel_usd: number;
    annuel_usd: number;
    mensuel_cdf: number;
    annuel_cdf: number;
    shops: string;
  }
> = {
  ESSENTIEL: { label: 'Essentiel', mensuel_usd: 29, annuel_usd: 290, mensuel_cdf: 81200, annuel_cdf: 812000, shops: '1 shop' },
  PRO: { label: 'Pro', mensuel_usd: 59, annuel_usd: 590, mensuel_cdf: 165200, annuel_cdf: 1652000, shops: '3 shops' },
  ENTREPRISE: { label: 'Entreprise', mensuel_usd: 99, annuel_usd: 990, mensuel_cdf: 277200, annuel_cdf: 2772000, shops: 'Illimité' },
};

const OPERATORS: PaymentOperatorRdc[] = ['M-Pesa', 'Airtel Money', 'Orange Money', 'Virement'];

function formatMoney(amount: number, currency: BillingCurrencyRdc): string {
  if (currency === 'CDF') {
    return `${Math.round(amount).toLocaleString('fr-FR')} CDF`;
  }
  return `${amount.toLocaleString('fr-FR', { minimumFractionDigits: amount % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })} USD`;
}

export function SubscriptionBanner({ organisation }: SubscriptionBannerProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [catalog, setCatalog] = useState<SaasPricingCatalog | null>(null);
  const [plan, setPlan] = useState<SubscriptionPlan>('ESSENTIEL');
  const [cycle, setCycle] = useState<BillingCycle>('mensuel');
  const [devisePaiement, setDevisePaiement] = useState<BillingCurrencyRdc>('USD');
  const [operateur, setOperateur] = useState<PaymentOperatorRdc>('M-Pesa');
  const [numeroSource, setNumeroSource] = useState('');
  const [payments, setPayments] = useState<PaiementAbonnementRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!organisation) return;
    setPlan(organisation.plan_abonnement);
    setCycle(organisation.cycle_facturation);
  }, [organisation]);

  useEffect(() => {
    if (!modalOpen) return;
    setLoading(true);
    setError(null);
    Promise.all([ApiService.getOrganisationPayments(), ApiService.getPublicPlans()])
      .then(([rows, cat]) => {
        setPayments(rows);
        setCatalog(cat);
        setDevisePaiement(cat.devise_facturation_defaut);
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [modalOpen]);

  if (!organisation) return null;

  const isLocked = organisation.est_lecture_seule;
  const isTrialWarning =
    organisation.statut_abonnement === 'ESSAI' && organisation.jours_restants <= 3;

  if (!isLocked && !isTrialWarning) {
    return null;
  }

  const getPlanPrice = (p: SubscriptionPlan, cy: BillingCycle, cur: BillingCurrencyRdc): number => {
    const live = catalog?.plans.find((row) => row.plan_abonnement === p);
    if (live) {
      if (cur === 'CDF') return Number(cy === 'annuel' ? live.prix_annuel_cdf : live.prix_mensuel_cdf);
      return Number(cy === 'annuel' ? live.prix_annuel_usd : live.prix_mensuel_usd);
    }
    const fb = FALLBACK_PRICES[p];
    if (cur === 'CDF') return cy === 'annuel' ? fb.annuel_cdf : fb.mensuel_cdf;
    return cy === 'annuel' ? fb.annuel_usd : fb.mensuel_usd;
  };

  const getPlanLabel = (p: SubscriptionPlan): string => {
    const live = catalog?.plans.find((row) => row.plan_abonnement === p);
    return live ? live.label : FALLBACK_PRICES[p].label;
  };

  const getPlanShops = (p: SubscriptionPlan): string => {
    const live = catalog?.plans.find((row) => row.plan_abonnement === p);
    if (live) {
      return live.max_shops === null ? 'Illimité' : live.max_shops === 1 ? '1 shop' : `${live.max_shops} shops`;
    }
    return FALLBACK_PRICES[p].shops;
  };

  const selectedPrice = getPlanPrice(plan, cycle, devisePaiement);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const created = await ApiService.requestPaymentActivation({
        plan_abonnement: plan,
        cycle_facturation: cycle,
        devise_paiement: devisePaiement,
        operateur,
        numero_source: numeroSource.trim(),
      });
      setPayments((prev) => [created, ...prev]);
      setNumeroSource('');
      setSuccessMsg(
        `Demande ${created.reference} enregistrée (${formatMoney(
          Number(created.montant_devise ?? created.montant_usd),
          created.devise_paiement ?? 'USD'
        )} via ${created.operateur}). Elle sera validée par l’équipe ChangeFlow.`
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div
        className={`mb-5 rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
          isLocked
            ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/70 text-rose-900 dark:text-rose-200'
            : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/70 text-amber-900 dark:text-amber-200'
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          {isLocked ? (
            <Lock className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          )}
          <div className="text-xs leading-relaxed">
            {isLocked ? (
              <>
                <span className="font-bold">Mode lecture seule actif.</span>{' '}
                {organisation.statut_abonnement === 'SUSPENDU'
                  ? 'Votre espace est suspendu.'
                  : 'Votre essai gratuit de 14 jours est terminé.'}{' '}
                Toutes vos données restent consultables et intactes. Activez votre formule pour
                reprendre la saisie.
              </>
            ) : (
              <>
                <span className="font-bold">
                  Essai gratuit :{' '}
                  <span className="font-mono-tabular">{organisation.jours_restants}</span> jour(s)
                  restant(s).
                </span>{' '}
                Préparez votre activation Mobile Money (USD ou CDF) pour éviter le passage
                automatique en lecture seule.
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setSuccessMsg(null);
            setModalOpen(true);
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isLocked
              ? 'bg-rose-600 hover:bg-rose-700 text-white'
              : 'bg-amber-600 hover:bg-amber-700 text-white'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          Activer via Mobile Money
        </button>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Activation par Mobile Money
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {organisation.nom_enseigne} · Paiement en USD ou CDF uniquement
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  {(['ESSENTIEL', 'PRO', 'ENTREPRISE'] as SubscriptionPlan[]).map((p) => {
                    const active = plan === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPlan(p)}
                        className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                          active
                            ? 'border-[#1EA8E7] bg-[#1EA8E7]/5 dark:bg-[#1EA8E7]/10'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {getPlanLabel(p)}
                        </p>
                        <p className="text-[11px] text-slate-500">{getPlanShops(p)}</p>
                        <p className="font-mono-tabular text-xs font-bold text-[#1EA8E7] mt-1">
                          {formatMoney(getPlanPrice(p, cycle, devisePaiement), devisePaiement)}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Devise (RDC)
                    </label>
                    <select
                      value={devisePaiement}
                      onChange={(e) => setDevisePaiement(e.target.value as BillingCurrencyRdc)}
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    >
                      <option value="USD">USD (Dollar)</option>
                      <option value="CDF">CDF (Franc Congolais)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Cycle
                    </label>
                    <select
                      value={cycle}
                      onChange={(e) => setCycle(e.target.value as BillingCycle)}
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    >
                      <option value="mensuel">Mensuel</option>
                      <option value="annuel">Annuel</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Opérateur
                    </label>
                    <select
                      value={operateur}
                      onChange={(e) => setOperateur(e.target.value as PaymentOperatorRdc)}
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    >
                      {OPERATORS.map((op) => (
                        <option key={op} value={op}>
                          {op}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {operateur === 'Virement'
                      ? 'Référence du virement bancaire'
                      : `Numéro ${operateur} ayant effectué l’envoi`}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={numeroSource}
                    onChange={(e) => setNumeroSource(e.target.value)}
                    placeholder={operateur === 'Virement' ? 'Ex: VIR-RAW-88421' : '+243 81 000 0000'}
                    className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {error}
                  </p>
                )}

                {successMsg && (
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-10 text-sm font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? 'Envoi de la demande...'
                    : `Soumettre ma demande (${formatMoney(selectedPrice, devisePaiement)})`}
                </button>
              </form>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Historique de vos demandes
                </p>
                {loading ? (
                  <p className="text-xs text-slate-500">Chargement...</p>
                ) : payments.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucune demande soumise pour le moment.</p>
                ) : (
                  <div className="space-y-2">
                    {payments.map((pay) => {
                      const cur: BillingCurrencyRdc = pay.devise_paiement === 'CDF' ? 'CDF' : 'USD';
                      const amt = Number(pay.montant_devise ?? pay.montant_usd);
                      return (
                        <div
                          key={pay.id_paiement}
                          className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                              {pay.reference} · {pay.plan_abonnement} ({pay.cycle_facturation})
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {pay.operateur} · {pay.numero_source}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                              {formatMoney(amt, cur)}
                            </p>
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide ${
                                pay.statut === 'VALIDE'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : pay.statut === 'ECHOUE'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {pay.statut === 'EN_ATTENTE' && <Clock className="w-3 h-3" />}
                              {pay.statut}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
