import {
  Activity,
  ArrowLeft,
  BarChart3,
  Building2,
  CheckCircle2,
  Coins,
  Database,
  Download,
  FileText,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { onAdminSessionReplaced, SuperAdminApiService } from '../services/api';
import type {
  AdminOrganisationSummary,
  AdminOverviewKpis,
  AdminUsageAnalytics,
  AuditAdminEntry,
  BillingCurrencyRdc,
  EmailQuotaStatus,
  PaiementAbonnementRecord,
  SaasPricingCatalog,
  SubscriptionPlan,
  SubscriptionStatus,
  SuperAdminStatus,
} from '../types/exchange';
import { SuperAdminAnalytics } from './SuperAdminAnalytics';
import { SuperAdminEmailQuotaPanel } from './SuperAdminEmailQuotaPanel';

interface SuperAdminConsoleProps {
  onExit: () => void;
}

type AdminTab = 'overview' | 'analytics' | 'subscribers' | 'payments' | 'pricing' | 'emails' | 'audit';

function formatUsd(val: string | number): string {
  const n = Number(val || 0);
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;
}

function formatCdf(val: string | number): string {
  const n = Math.round(Number(val || 0));
  return `${n.toLocaleString('fr-FR')} CDF`;
}

export function SuperAdminConsole({ onExit }: SuperAdminConsoleProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [adminStatus, setAdminStatus] = useState<SuperAdminStatus>({
    passcode_configured: false,
    authenticated: false,
    admin: null,
  });

  const [passcode, setPasscode] = useState('');
  const [email, setEmail] = useState('admin@changeflow.cd');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverviewKpis | null>(null);
  const [analytics, setAnalytics] = useState<AdminUsageAnalytics | null>(null);
  const [periodeDays, setPeriodeDays] = useState<number>(14);
  const [orgs, setOrgs] = useState<AdminOrganisationSummary[]>([]);
  const [payments, setPayments] = useState<PaiementAbonnementRecord[]>([]);
  const [catalog, setCatalog] = useState<SaasPricingCatalog | null>(null);
  const [audits, setAudits] = useState<AuditAdminEntry[]>([]);
  const [backups, setBackups] = useState<
    Array<{ filename: string; size_bytes: number; created_at: string }>
  >([]);
  const [backupBusy, setBackupBusy] = useState(false);
  const [emailQuota, setEmailQuota] = useState<EmailQuotaStatus | null>(null);

  // Search / filter for subscribers
  const [orgSearch, setOrgSearch] = useState('');
  const [orgFilter, setOrgFilter] = useState<'TOUS' | SubscriptionStatus>('TOUS');
  const [editingOrgId, setEditingOrgId] = useState<number | null>(null);
  const [orgDraft, setOrgDraft] = useState<{
    plan_abonnement: SubscriptionPlan;
    statut_abonnement: SubscriptionStatus;
    max_shops: string;
    prolonger_jours: string;
    notes_support: string;
  } | null>(null);

  // Payment note
  const [paymentNotes, setPaymentNotes] = useState<Record<number, string>>({});

  // Pricing drafts
  const [defaultCurrencyDraft, setDefaultCurrencyDraft] = useState<BillingCurrencyRdc>('USD');
  const [rateDraft, setRateDraft] = useState('2800.00');
  const [planDrafts, setPlanDrafts] = useState<
    Record<
      SubscriptionPlan,
      {
        label: string;
        description: string;
        devise_defaut: BillingCurrencyRdc;
        prix_mensuel_usd: string;
        prix_annuel_usd: string;
        prix_mensuel_cdf: string;
        prix_annuel_cdf: string;
        max_shops: string;
        actif: boolean;
      }
    >
  >({
    ESSENTIEL: {
      label: 'Mono-Shop · Essentiel',
      description: '',
      devise_defaut: 'USD',
      prix_mensuel_usd: '29.00',
      prix_annuel_usd: '290.00',
      prix_mensuel_cdf: '81200.00',
      prix_annuel_cdf: '812000.00',
      max_shops: '1',
      actif: true,
    },
    PRO: {
      label: 'Multi-Zones · Pro',
      description: '',
      devise_defaut: 'USD',
      prix_mensuel_usd: '59.00',
      prix_annuel_usd: '590.00',
      prix_mensuel_cdf: '165200.00',
      prix_annuel_cdf: '1652000.00',
      max_shops: '3',
      actif: true,
    },
    ENTREPRISE: {
      label: 'Multi-Zones · Entreprise',
      description: '',
      devise_defaut: 'USD',
      prix_mensuel_usd: '99.00',
      prix_annuel_usd: '990.00',
      prix_mensuel_cdf: '277200.00',
      prix_annuel_cdf: '2772000.00',
      max_shops: '',
      actif: true,
    },
  });

  const syncPricingDrafts = (cat: SaasPricingCatalog) => {
    setCatalog(cat);
    setDefaultCurrencyDraft(cat.devise_facturation_defaut);
    setRateDraft(cat.taux_usd_cdf_saas);
    setPlanDrafts((prev) => {
      const next = { ...prev };
      for (const p of cat.plans) {
        next[p.plan_abonnement] = {
          label: p.label,
          description: p.description,
          devise_defaut: p.devise_defaut,
          prix_mensuel_usd: p.prix_mensuel_usd,
          prix_annuel_usd: p.prix_annuel_usd,
          prix_mensuel_cdf: String(Math.round(Number(p.prix_mensuel_cdf))),
          prix_annuel_cdf: String(Math.round(Number(p.prix_annuel_cdf))),
          max_shops: p.max_shops === null ? '' : String(p.max_shops),
          actif: p.actif,
        };
      }
      return next;
    });
  };

  const loadAll = async (daysOverride?: number) => {
    const days = daysOverride ?? periodeDays;
    setLoading(true);
    setError(null);
    try {
      const [ov, an, orgRows, payRows, cat, auditRows, bakRes, quotaRes] = await Promise.all([
        SuperAdminApiService.getOverview(),
        SuperAdminApiService.getAnalytics(days),
        SuperAdminApiService.listOrganisations(),
        SuperAdminApiService.listPayments(),
        SuperAdminApiService.getPlans(),
        SuperAdminApiService.listAudit(100),
        SuperAdminApiService.listBackups().catch(() => null),
        SuperAdminApiService.getEmailQuota().catch(() => null),
      ]);
      setOverview(ov);
      setAnalytics(an);
      setOrgs(orgRows);
      setPayments(payRows);
      syncPricingDrafts(cat);
      setAudits(auditRows);
      if (bakRes) setBackups(bakRes.files);
      if (quotaRes) setEmailQuota(quotaRes);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleRunBackup = async () => {
    setError(null);
    setFeedback(null);
    setBackupBusy(true);
    try {
      const created = await SuperAdminApiService.runBackup();
      setFeedback(
        `Sauvegarde ${created.filename} créée (${(created.size_bytes / 1024).toFixed(1)} Ko).`
      );
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBackupBusy(false);
    }
  };

  const handleDownloadBackup = async (filename: string) => {
    try {
      const url = await SuperAdminApiService.downloadBackupBlob(filename);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleChangeAnalyticsPeriod = async (days: number) => {
    setPeriodeDays(days);
    try {
      const an = await SuperAdminApiService.getAnalytics(days);
      setAnalytics(an);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  useEffect(() => {
    onAdminSessionReplaced((message) => {
      setAdminStatus((prev) => ({ ...prev, authenticated: false, admin: null }));
      setAuthError(message);
    });
    SuperAdminApiService.getStatus()
      .then((st) => {
        setAdminStatus(st);
        if (st.authenticated) {
          void loadAll();
        }
      })
      .catch(() => {})
      .finally(() => setStatusLoading(false));
    return () => {
      onAdminSessionReplaced(null);
    };
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await SuperAdminApiService.login(passcode, email);
      setAdminStatus({
        passcode_configured: true,
        authenticated: true,
        admin: res.admin,
      });
      setPasscode('');
      await loadAll();
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await SuperAdminApiService.logout();
    setAdminStatus((prev) => ({ ...prev, authenticated: false, admin: null }));
  };

  const startEditOrg = (org: AdminOrganisationSummary) => {
    setEditingOrgId(org.id_organisation);
    setOrgDraft({
      plan_abonnement: org.plan_abonnement,
      statut_abonnement: org.statut_abonnement,
      max_shops: org.max_shops === null ? '' : String(org.max_shops),
      prolonger_jours: '0',
      notes_support: org.notes_support || '',
    });
  };

  const saveOrg = async (id: number) => {
    if (!orgDraft) return;
    setError(null);
    setFeedback(null);
    try {
      await SuperAdminApiService.updateOrganisation(id, {
        plan_abonnement: orgDraft.plan_abonnement,
        statut_abonnement: orgDraft.statut_abonnement,
        max_shops: orgDraft.max_shops.trim() === '' ? null : Number(orgDraft.max_shops),
        prolonger_jours: Number(orgDraft.prolonger_jours || 0),
        notes_support: orgDraft.notes_support,
      });
      setEditingOrgId(null);
      setOrgDraft(null);
      setFeedback('Abonné mis à jour et consigné dans le journal d’audit éditeur.');
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleResolvePayment = async (id: number, action: 'VALIDE' | 'ECHOUE') => {
    setError(null);
    setFeedback(null);
    try {
      await SuperAdminApiService.resolvePayment(id, action, paymentNotes[id] || '');
      setFeedback(
        action === 'VALIDE'
          ? 'Paiement validé : abonnement activé automatiquement (+30j ou +365j).'
          : 'Demande de paiement marquée comme rejetée.'
      );
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSavePricingConfig = async (autoRecalc: boolean) => {
    setError(null);
    setFeedback(null);
    try {
      const cat = await SuperAdminApiService.updatePlansConfig({
        devise_facturation_defaut: defaultCurrencyDraft,
        taux_usd_cdf_saas: Number(rateDraft),
        auto_recalc_cdf: autoRecalc,
      });
      syncPricingDrafts(cat);
      setFeedback(
        autoRecalc
          ? `Devise par défaut (${defaultCurrencyDraft}) et taux (${rateDraft} CDF/USD) enregistrés — prix CDF recalculés.`
          : `Devise par défaut (${defaultCurrencyDraft}) et taux (${rateDraft} CDF/USD) enregistrés.`
      );
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSavePlan = async (planCode: SubscriptionPlan) => {
    const draft = planDrafts[planCode];
    setError(null);
    setFeedback(null);
    try {
      await SuperAdminApiService.updatePlan(planCode, {
        label: draft.label,
        description: draft.description,
        devise_defaut: draft.devise_defaut,
        prix_mensuel_usd: Number(draft.prix_mensuel_usd),
        prix_annuel_usd: Number(draft.prix_annuel_usd),
        prix_mensuel_cdf: Number(draft.prix_mensuel_cdf),
        prix_annuel_cdf: Number(draft.prix_annuel_cdf),
        max_shops: draft.max_shops.trim() === '' ? null : Number(draft.max_shops),
        actif: draft.actif,
      });
      setFeedback(`Tarifs ${planCode} mis à jour et immédiatement visibles sur l’inscription.`);
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (statusLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F9F9F9] dark:bg-[#14171D] text-sm text-slate-500">
        Chargement de l’espace éditeur...
      </div>
    );
  }

  if (!adminStatus.authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F9F9F9] dark:bg-[#14171D] p-4">
        <div className="w-full max-w-md acorn-card bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-6 py-5 bg-slate-900 text-white flex items-center justify-between gap-3">
            <div>
              <p className="font-display text-lg font-bold tracking-tight flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#1EA8E7]" />
                ChangeFlow · Éditeur SaaS
              </p>
              <p className="text-xs text-slate-300 mt-0.5">
                Espace réservé au propriétaire de la plateforme
              </p>
            </div>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Retour
            </button>
          </div>

          <form onSubmit={handleLogin} className="p-6 space-y-4">
            {!adminStatus.passcode_configured && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                <p className="font-semibold">Configuration requise</p>
                <p className="mt-1">
                  Ajoutez la variable secrète <span className="font-mono-tabular font-bold">SUPER_ADMIN_PASSCODE</span> dans{' '}
                  <strong>Settings → Secrets</strong> pour activer l’accès éditeur.
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email éditeur (audit)
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Code secret Super-Admin
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full h-11 pl-9 pr-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                />
              </div>
            </div>

            {authError && (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting || !adminStatus.passcode_configured}
              className="w-full h-10 text-sm font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              {authSubmitting ? 'Vérification...' : 'Ouvrir la console éditeur'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredOrgs = orgs.filter((o) => {
    if (orgFilter !== 'TOUS' && o.statut_effectif !== orgFilter) return false;
    const q = orgSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      o.nom_enseigne.toLowerCase().includes(q) ||
      o.proprietaire_nom.toLowerCase().includes(q) ||
      o.email_proprietaire.toLowerCase().includes(q) ||
      o.code_org.toLowerCase().includes(q)
    );
  });

  const tabs: Array<{ id: AdminTab; label: string; icon: typeof BarChart3; count?: number }> = [
    { id: 'overview', label: 'Revenus & MVP', icon: BarChart3 },
    { id: 'analytics', label: 'Graphiques & Comportement', icon: Activity },
    { id: 'subscribers', label: 'Abonnés & Support', icon: Building2, count: orgs.length },
    {
      id: 'payments',
      label: 'Paiements Mobile Money',
      icon: Smartphone,
      count: overview?.paiements_en_attente ?? 0,
    },
    { id: 'pricing', label: 'Tarifs & Devises (USD / CDF)', icon: Coins },
    { id: 'emails', label: 'Emails & Quotas', icon: Mail },
    { id: 'audit', label: 'Audit Éditeur', icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-[#F9F9F9] dark:bg-[#14171D] text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-20 bg-white dark:bg-[#1E222A] border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-[#1EA8E7] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm sm:text-base font-bold truncate">
              Console Éditeur SaaS · ChangeFlow
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {adminStatus.admin?.nom_complet} ({adminStatus.admin?.email})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Actualiser</span>
          </button>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Application</span>
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Quitter
          </button>
        </div>
      </header>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Navigation par onglets */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setFeedback(null);
                  setError(null);
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1EA8E7] text-white'
                    : 'bg-white dark:bg-[#1E222A] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span
                    className={`font-mono-tabular text-[10px] px-1.5 py-0.5 rounded-md ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
        {feedback && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            {feedback}
          </div>
        )}

        {/* TAB 1 : Revenus & MVP */}
        {activeTab === 'overview' && overview && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                { label: 'MRR estimé', value: formatUsd(overview.mrr_usd), sub: `ARR : ${formatUsd(overview.arr_usd)}` },
                { label: 'ARPU mensuel', value: formatUsd(overview.arpu_usd), sub: `${overview.abonnes_actifs} abonné(s) actif(s)` },
                { label: 'Conversion essai → payant', value: `${overview.taux_conversion_pct} %`, sub: `${overview.essais_actifs} essai(s) en cours` },
                { label: 'Paiements à valider', value: String(overview.paiements_en_attente), sub: `${overview.expires} expiré(s) · ${overview.suspendus} suspendu(s)` },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {kpi.label}
                  </p>
                  <p className="font-mono-tabular text-xl font-bold mt-1.5 text-slate-900 dark:text-white">
                    {kpi.value}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">{kpi.sub}</p>
                </div>
              ))}
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <h3 className="font-display text-sm font-bold mb-3">
                  Revenus encaissés (Mobile Money RDC)
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase">Dollar (USD)</p>
                    <p className="font-mono-tabular text-lg font-bold text-[#1EA8E7] mt-1">
                      {formatUsd(overview.revenus_encaisses_usd)}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase">Franc Congolais (CDF)</p>
                    <p className="font-mono-tabular text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                      {formatCdf(overview.revenus_encaisses_cdf)}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-3">
                  Devise d’affichage par défaut : <strong>{overview.devise_facturation_defaut}</strong> · Taux de référence :{' '}
                  <span className="font-mono-tabular font-semibold">1 USD = {formatCdf(overview.taux_usd_cdf_saas)}</span>
                </p>
              </div>

              <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <h3 className="font-display text-sm font-bold mb-3">Empreinte plateforme (MVP)</h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500">Organisations inscrites</span>
                    <span className="font-mono-tabular font-bold">{overview.total_organisations}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500">Total shops / agences actives</span>
                    <span className="font-mono-tabular font-bold">{overview.total_shops}</span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-500">Comptes utilisateurs hébergés</span>
                    <span className="font-mono-tabular font-bold">{overview.total_utilisateurs}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2 : Graphiques & Comportement */}
        {activeTab === 'analytics' && analytics && (
          <SuperAdminAnalytics
            analytics={analytics}
            periodeDays={periodeDays}
            onChangePeriod={(days) => void handleChangeAnalyticsPeriod(days)}
          />
        )}

        {/* TAB 3 : Abonnés & Support */}
        {activeTab === 'subscribers' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={orgSearch}
                onChange={(e) => setOrgSearch(e.target.value)}
                placeholder="Rechercher une enseigne, un email ou un code..."
                className="flex-1 min-w-[220px] h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E222A]"
              />
              <select
                value={orgFilter}
                onChange={(e) => setOrgFilter(e.target.value as 'TOUS' | SubscriptionStatus)}
                className="h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E222A]"
              >
                <option value="TOUS">Tous les statuts</option>
                <option value="ESSAI">Essai</option>
                <option value="ACTIF">Actif</option>
                <option value="EXPIRE">Expiré</option>
                <option value="SUSPENDU">Suspendu</option>
              </select>
            </div>

            <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Organisation</th>
                    <th className="py-3 px-4">Formule / Shops</th>
                    <th className="py-3 px-4">Statut / Jours</th>
                    <th className="py-3 px-4">Utilisation</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredOrgs.map((org) => (
                    <tr key={org.id_organisation} className="align-top">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900 dark:text-white">{org.nom_enseigne}</p>
                        <p className="text-[11px] text-slate-500">
                          {org.proprietaire_nom} · {org.email_proprietaire}
                        </p>
                        <p className="font-mono-tabular text-[10px] text-slate-400 mt-0.5">
                          {org.code_org} · {org.telephone || 'Sans tél.'}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold">{org.plan_abonnement}</p>
                        <p className="font-mono-tabular text-[11px] text-slate-500">
                          {org.shops_total} / {org.max_shops ?? 'Illimité'} shop(s)
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-semibold uppercase text-[10px] tracking-wide ${
                            org.statut_effectif === 'ACTIF'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : org.statut_effectif === 'ESSAI'
                              ? 'text-[#1EA8E7]'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {org.statut_effectif}
                        </span>
                        <p className="font-mono-tabular text-[11px] text-slate-500">
                          {org.jours_restants} jour(s) restant(s)
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300">
                        {org.nb_utilisateurs} user(s) · {org.nb_transactions} op.
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => startEditOrg(org)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Gérer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {editingOrgId !== null && orgDraft && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
                <div className="w-full max-w-md bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
                  <h3 className="font-display text-base font-bold">
                    Support abonné #{editingOrgId}
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Formule</label>
                      <select
                        value={orgDraft.plan_abonnement}
                        onChange={(e) =>
                          setOrgDraft({ ...orgDraft, plan_abonnement: e.target.value as SubscriptionPlan })
                        }
                        className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="ESSENTIEL">ESSENTIEL</option>
                        <option value="PRO">PRO</option>
                        <option value="ENTREPRISE">ENTREPRISE</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Statut</label>
                      <select
                        value={orgDraft.statut_abonnement}
                        onChange={(e) =>
                          setOrgDraft({ ...orgDraft, statut_abonnement: e.target.value as SubscriptionStatus })
                        }
                        className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="ESSAI">ESSAI</option>
                        <option value="ACTIF">ACTIF</option>
                        <option value="EXPIRE">EXPIRE</option>
                        <option value="SUSPENDU">SUSPENDU</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Max shops (vide = illimité)</label>
                      <input
                        type="number"
                        min={1}
                        value={orgDraft.max_shops}
                        onChange={(e) => setOrgDraft({ ...orgDraft, max_shops: e.target.value })}
                        placeholder="Illimité"
                        className="w-full h-9 px-2.5 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Prolonger (+ jours)</label>
                      <input
                        type="number"
                        min={0}
                        max={730}
                        value={orgDraft.prolonger_jours}
                        onChange={(e) => setOrgDraft({ ...orgDraft, prolonger_jours: e.target.value })}
                        className="w-full h-9 px-2.5 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Notes support internes</label>
                    <textarea
                      rows={3}
                      value={orgDraft.notes_support}
                      onChange={(e) => setOrgDraft({ ...orgDraft, notes_support: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingOrgId(null);
                        setOrgDraft(null);
                      }}
                      className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={() => void saveOrg(editingOrgId)}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] text-white cursor-pointer"
                    >
                      Enregistrer
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3 : Paiements Mobile Money */}
        {activeTab === 'payments' && (
          <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            {payments.length === 0 ? (
              <p className="p-6 text-xs text-slate-500">Aucune demande de paiement pour le moment.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {payments.map((pay) => {
                  const cur: BillingCurrencyRdc = pay.devise_paiement === 'CDF' ? 'CDF' : 'USD';
                  return (
                    <div
                      key={pay.id_paiement}
                      className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {pay.nom_enseigne || `Org #${pay.id_organisation}`} ·{' '}
                          <span className="font-mono-tabular">{pay.reference}</span>
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {pay.plan_abonnement} ({pay.cycle_facturation}) · {pay.operateur} ·{' '}
                          <span className="font-mono-tabular">{pay.numero_source}</span>
                        </p>
                        <p className="text-[11px] font-mono-tabular font-bold text-[#1EA8E7] mt-1">
                          {cur === 'CDF'
                            ? formatCdf(pay.montant_devise ?? 0)
                            : formatUsd(pay.montant_devise ?? pay.montant_usd)}{' '}
                          <span className="text-slate-400 font-normal">
                            (équiv. {formatUsd(pay.montant_usd)})
                          </span>
                        </p>
                      </div>

                      {pay.statut === 'EN_ATTENTE' ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            placeholder="Note admin (optionnel)"
                            value={paymentNotes[pay.id_paiement] || ''}
                            onChange={(e) =>
                              setPaymentNotes((prev) => ({
                                ...prev,
                                [pay.id_paiement]: e.target.value,
                              }))
                            }
                            className="h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                          <button
                            type="button"
                            onClick={() => void handleResolvePayment(pay.id_paiement, 'VALIDE')}
                            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Valider
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleResolvePayment(pay.id_paiement, 'ECHOUE')}
                            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Rejeter
                          </button>
                        </div>
                      ) : (
                        <div className="text-right">
                          <p
                            className={`font-bold uppercase text-[10px] tracking-wide ${
                              pay.statut === 'VALIDE' ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {pay.statut}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {pay.valide_par || '—'} {pay.note_admin ? `· ${pay.note_admin}` : ''}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4 : Tarifs & Devises (USD / CDF uniquement) */}
        {activeTab === 'pricing' && catalog && (
          <div className="space-y-5">
            <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <h3 className="font-display text-sm font-bold">
                Devise de facturation & taux de référence (RDC : USD / CDF uniquement)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Choisissez la devise affichée par défaut à l’inscription et ajustez le taux USD →
                CDF pour mettre à jour vos abonnements à distance depuis votre espace éditeur.
              </p>

              <div className="grid sm:grid-cols-3 gap-4 mt-4 items-end">
                <div>
                  <label className="block text-xs font-medium mb-1">Devise par défaut</label>
                  <select
                    value={defaultCurrencyDraft}
                    onChange={(e) => setDefaultCurrencyDraft(e.target.value as BillingCurrencyRdc)}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="USD">USD — Dollar américain</option>
                    <option value="CDF">CDF — Franc congolais</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Taux de référence (1 USD = ? CDF)</label>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    value={rateDraft}
                    onChange={(e) => setRateDraft(e.target.value)}
                    className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSavePricingConfig(false)}
                    className="flex-1 h-10 px-3 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
                  >
                    Enregistrer
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSavePricingConfig(true)}
                    className="h-10 px-3 text-xs font-semibold rounded-lg border border-[#1EA8E7] text-[#1EA8E7] hover:bg-[#1EA8E7]/5 cursor-pointer"
                  >
                    Recalculer CDF
                  </button>
                </div>
              </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-4">
              {(['ESSENTIEL', 'PRO', 'ENTREPRISE'] as SubscriptionPlan[]).map((planCode) => {
                const draft = planDrafts[planCode];
                const updateField = (field: keyof typeof draft, value: string | boolean) => {
                  setPlanDrafts((prev) => ({
                    ...prev,
                    [planCode]: { ...prev[planCode], [field]: value },
                  }));
                };
                return (
                  <div
                    key={planCode}
                    className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#1EA8E7]">
                        {planCode}
                      </span>
                      <select
                        value={draft.devise_defaut}
                        onChange={(e) => updateField('devise_defaut', e.target.value as BillingCurrencyRdc)}
                        className="h-7 px-2 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      >
                        <option value="USD">USD</option>
                        <option value="CDF">CDF</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">Nom affiché</label>
                      <input
                        type="text"
                        value={draft.label}
                        onChange={(e) => updateField('label', e.target.value)}
                        className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">Description courte</label>
                      <input
                        type="text"
                        value={draft.description}
                        onChange={(e) => updateField('description', e.target.value)}
                        className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">Mensuel (USD)</label>
                        <input
                          type="number"
                          min={1}
                          step="0.01"
                          value={draft.prix_mensuel_usd}
                          onChange={(e) => updateField('prix_mensuel_usd', e.target.value)}
                          className="w-full h-9 px-2.5 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">Annuel (USD)</label>
                        <input
                          type="number"
                          min={1}
                          step="0.01"
                          value={draft.prix_annuel_usd}
                          onChange={(e) => updateField('prix_annuel_usd', e.target.value)}
                          className="w-full h-9 px-2.5 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">Mensuel (CDF)</label>
                        <input
                          type="number"
                          min={1}
                          step="1"
                          value={draft.prix_mensuel_cdf}
                          onChange={(e) => updateField('prix_mensuel_cdf', e.target.value)}
                          className="w-full h-9 px-2.5 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">Annuel (CDF)</label>
                        <input
                          type="number"
                          min={1}
                          step="1"
                          value={draft.prix_annuel_cdf}
                          onChange={(e) => updateField('prix_annuel_cdf', e.target.value)}
                          className="w-full h-9 px-2.5 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Plafond de shops (laisser vide = illimité)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={draft.max_shops}
                        onChange={(e) => updateField('max_shops', e.target.value)}
                        placeholder="Illimité"
                        className="w-full h-9 px-2.5 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleSavePlan(planCode)}
                      className="mt-auto w-full h-9 inline-flex items-center justify-center gap-1.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Enregistrer {planCode}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB : Emails & Quotas (Option 2 Hybride 0 USD) */}
        {activeTab === 'emails' && (
          <SuperAdminEmailQuotaPanel
            quota={emailQuota}
            onUpdated={(next) => setEmailQuota(next)}
            onFeedback={(msg) => setFeedback(msg)}
            onError={(msg) => setError(msg)}
          />
        )}

        {/* TAB 5 : Audit Éditeur & Sauvegardes Automatiques */}
        {activeTab === 'audit' && (
          <div className="space-y-5">
            <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-sm font-bold flex items-center gap-2">
                    <Database className="w-4 h-4 text-[#1EA8E7]" />
                    Sauvegardes automatiques quotidiennes (SQLite)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Copie automatique chaque jour avec rétention des 14 derniers fichiers.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={() => void handleRunBackup()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer disabled:opacity-50"
                >
                  <Database className="w-3.5 h-3.5" />
                  {backupBusy ? 'Sauvegarde...' : 'Créer une sauvegarde'}
                </button>
              </div>

              {backups.length === 0 ? (
                <p className="text-xs text-slate-500">Aucun snapshot archivé pour le moment.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden">
                  {backups.map((b) => (
                    <div
                      key={b.filename}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono-tabular font-semibold truncate">{b.filename}</p>
                        <p className="text-[11px] text-slate-500 font-mono-tabular">
                          {b.created_at} · {(b.size_bytes / 1024).toFixed(1)} Ko
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDownloadBackup(b.filename)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Télécharger
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Admin</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Cible</th>
                  <th className="py-3 px-4">Détails</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {audits.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 px-4 text-slate-500">
                      Aucune action éditeur enregistrée pour le moment.
                    </td>
                  </tr>
                ) : (
                  audits.map((row) => (
                    <tr key={row.id_audit_admin}>
                      <td className="py-2.5 px-4 font-mono-tabular text-[11px] text-slate-500 whitespace-nowrap">
                        {row.created_at}
                      </td>
                      <td className="py-2.5 px-4 font-medium whitespace-nowrap">{row.nom_admin}</td>
                      <td className="py-2.5 px-4 font-mono-tabular text-[11px] font-semibold text-[#1EA8E7]">
                        {row.action}
                      </td>
                      <td className="py-2.5 px-4 font-mono-tabular text-[11px]">
                        {row.cible_type} · {row.cible_id}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{row.details}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
