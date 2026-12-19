import { AlertTriangle, CheckCircle2, Clock, Lock, Smartphone, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type {
  BillingCycle,
  PaiementAbonnementRecord,
  PaymentOperatorRdc,
  SubscriptionPlan,
  TenantContextSummary,
} from '../types/exchange';

interface SubscriptionBannerProps {
  organisation: TenantContextSummary | null;
}

const PLAN_PRICES: Record<SubscriptionPlan, { label: string; mensuel: number; annuel: number; shops: string }> = {
  ESSENTIEL: { label: 'Essentiel', mensuel: 29, annuel: 290, shops: '1 shop' },
  PRO: { label: 'Pro', mensuel: 59, annuel: 590, shops: '3 shops' },
  ENTREPRISE: { label: 'Entreprise', mensuel: 99, annuel: 990, shops: 'Illimité' },
};

const OPERATORS: PaymentOperatorRdc[] = ['M-Pesa', 'Airtel Money', 'Orange Money', 'Virement'];

export function SubscriptionBanner({ organisation }: SubscriptionBannerProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [plan, setPlan] = useState<SubscriptionPlan>('ESSENTIEL');
  const [cycle, setCycle] = useState<BillingCycle>('mensuel');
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
    ApiService.getOrganisationPayments()
      .then((rows) => setPayments(rows))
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

  const selectedPrice = PLAN_PRICES[plan][cycle];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const created = await ApiService.requestPaymentActivation({
        plan_abonnement: plan,
        cycle_facturation: cycle,
        operateur,
        numero_source: numeroSource.trim(),
      });
      setPayments((prev) => [created, ...prev]);
      setNumeroSource('');
      setSuccessMsg(
        `Demande ${created.reference} enregistrée (${created.montant_usd} USD via ${created.operateur}). Elle sera validée par l’équipe ChangeFlow.`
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
                Préparez votre activation Mobile Money pour éviter le passage automatique en lecture
                seule.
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
                  {organisation.nom_enseigne} · Validation manuelle sous délai rapide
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
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {PLAN_PRICES[p].label}
                        </p>
                        <p className="text-[11px] text-slate-500">{PLAN_PRICES[p].shops}</p>
                        <p className="font-mono-tabular text-xs font-bold text-[#1EA8E7] mt-1">
                          {PLAN_PRICES[p][cycle]} USD
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Cycle de facturation
                    </label>
                    <select
                      value={cycle}
                      onChange={(e) => setCycle(e.target.value as BillingCycle)}
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    >
                      <option value="mensuel">Mensuel ({PLAN_PRICES[plan].mensuel} USD)</option>
                      <option value="annuel">Annuel ({PLAN_PRICES[plan].annuel} USD)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Opérateur de paiement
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
                    : `Soumettre ma demande (${selectedPrice} USD)`}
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
                    {payments.map((pay) => (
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
                            {pay.montant_usd} USD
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
                    ))}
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
