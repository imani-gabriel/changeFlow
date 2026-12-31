import {
  ArrowLeft,
  Building2,
  Check,
  Eye,
  EyeOff,
  Mail,
  MessageSquare,
  Network,
  RefreshCw,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import {
  evaluatePasswordStrength,
  type PasswordStrengthLevel,
} from '../utils/passwordStrength';
import type {
  BillingCurrencyRdc,
  BillingCycle,
  SaasPricingCatalog,
  ShopUser,
  SubscriptionPlan,
  TenantContextSummary,
} from '../types/exchange';

interface SaasSignupFlowProps {
  whatsappOtpEnabled?: boolean;
  onClose: () => void;
  onAuthenticated: (user: ShopUser, organisation?: TenantContextSummary | null) => void;
}

const PLANS: Array<{
  id: SubscriptionPlan;
  label: string;
  subtitle: string;
  monthly: number;
  annual: number;
  shopsLabel: string;
  icon: typeof Store;
}> = [
  {
    id: 'ESSENTIEL',
    label: 'Mono-Shop · Essentiel',
    subtitle: 'Idéal bureau indépendant (Kinshasa) · Interface épurée',
    monthly: 29,
    annual: 290,
    shopsLabel: '1 shop inclus',
    icon: Store,
  },
  {
    id: 'PRO',
    label: 'Multi-Zones · Pro',
    subtitle: 'Pour réseaux urbains et équipes multi-caisses',
    monthly: 59,
    annual: 590,
    shopsLabel: 'Jusqu’à 3 shops',
    icon: Building2,
  },
  {
    id: 'ENTREPRISE',
    label: 'Multi-Zones · Entreprise',
    subtitle: 'Réseau national illimité, coffre et exports BCC',
    monthly: 99,
    annual: 990,
    shopsLabel: 'Shops illimités',
    icon: Network,
  },
];

function toCodeSegment(raw: string, length: number): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, length);
}

function suggestAgencyCode(ville: string, commune: string, nomAgence: string): string {
  const citySeg = toCodeSegment(ville, 3);
  const communeSeg = toCodeSegment(commune, 3);
  if (citySeg.length >= 2 && communeSeg.length >= 2) {
    return `${citySeg}-${communeSeg}`;
  }
  const single = toCodeSegment(ville || commune || nomAgence, 6);
  return single.length >= 2 ? single : 'SIEGE';
}

const STRENGTH_BAR_STYLES: Record<PasswordStrengthLevel, { bar: string; text: string }> = {
  EMPTY: { bar: 'bg-slate-200 dark:bg-slate-700', text: 'text-slate-400' },
  WEAK: { bar: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' },
  MEDIUM: { bar: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
  GOOD: { bar: 'bg-sky-500', text: 'text-sky-600 dark:text-sky-400' },
  STRONG: { bar: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' },
};

export function SaasSignupFlow({
  whatsappOtpEnabled = false,
  onClose,
  onAuthenticated,
}: SaasSignupFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [catalog, setCatalog] = useState<SaasPricingCatalog | null>(null);
  const [displayCurrency, setDisplayCurrency] = useState<BillingCurrencyRdc>('USD');
  const [plan, setPlan] = useState<SubscriptionPlan>('ESSENTIEL');
  const [cycle, setCycle] = useState<BillingCycle>('mensuel');
  const [nomEnseigne, setNomEnseigne] = useState('');
  const [proprietaireNom, setProprietaireNom] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('+243 ');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);

  const [canal, setCanal] = useState<'email' | 'whatsapp'>('email');
  const [otpSent, setOtpSent] = useState(false);
  const [otpPreviewCode, setOtpPreviewCode] = useState<string | null>(null);
  const [otpDeliveryMode, setOtpDeliveryMode] = useState<'PREVIEW' | 'PROVIDER'>('PREVIEW');
  const [otpReason, setOtpReason] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');

  const [nomAgence, setNomAgence] = useState('');
  const [ville, setVille] = useState('Kinshasa');
  const [commune, setCommune] = useState('Gombe');
  const [codeAgence, setCodeAgence] = useState(() => suggestAgencyCode('Kinshasa', 'Gombe', ''));
  const [codeEditedManually, setCodeEditedManually] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ApiService.getPublicPlans()
      .then((data) => {
        setCatalog(data);
        setDisplayCurrency(data.devise_facturation_defaut);
      })
      .catch(() => {});
  }, []);

  const planCards = PLANS.map((fallback) => {
    const live = catalog?.plans.find((p) => p.plan_abonnement === fallback.id);
    if (!live) return fallback;
    return {
      ...fallback,
      label: live.label,
      subtitle: live.description,
      monthly:
        displayCurrency === 'CDF' ? Number(live.prix_mensuel_cdf) : Number(live.prix_mensuel_usd),
      annual:
        displayCurrency === 'CDF' ? Number(live.prix_annuel_cdf) : Number(live.prix_annuel_usd),
      shopsLabel:
        live.max_shops === null
          ? 'Shops illimités'
          : live.max_shops === 1
          ? '1 shop inclus'
          : `Jusqu’à ${live.max_shops} shops`,
    };
  });

  const formatPlanPrice = (amount: number) =>
    displayCurrency === 'CDF'
      ? `${Math.round(amount).toLocaleString('fr-FR')} CDF`
      : `${amount.toLocaleString('fr-FR', { minimumFractionDigits: amount % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })} USD`;

  const selectedPlanDef = planCards.find((p) => p.id === plan) ?? planCards[0];
  const destinataire = canal === 'whatsapp' ? telephone.trim() : email.trim().toLowerCase();

  const passwordStrength = evaluatePasswordStrength(password);
  const passwordsMatch =
    passwordConfirmation.length > 0 && password === passwordConfirmation;
  const passwordsMismatch =
    passwordConfirmation.length > 0 && password !== passwordConfirmation;

  const handleGoToStep2 = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (nomEnseigne.trim().length < 2) {
      setError('Indiquez le nom commercial de votre bureau.');
      return;
    }
    if (proprietaireNom.trim().length < 2) {
      setError('Indiquez votre nom complet.');
      return;
    }
    if (!email.includes('@')) {
      setError('Indiquez une adresse email valide.');
      return;
    }
    if (telephone.replace(/\D/g, '').length < 9) {
      setError('Indiquez un numéro RDC valide.');
      return;
    }
    if (!passwordStrength.isValid) {
      setError(
        'Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule, un chiffre et un caractère spécial.'
      );
      return;
    }
    if (password !== passwordConfirmation) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    if (!nomAgence.trim()) {
      setNomAgence(nomEnseigne.trim());
    }
    setStep(2);
  };

  const handleSendOtp = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await ApiService.requestSignupOtp({
        canal,
        destinataire,
        email: email.trim().toLowerCase(),
      });
      setOtpSent(true);
      setOtpDeliveryMode(res.delivery_mode);
      setOtpReason(res.reason ?? null);
      setOtpPreviewCode(res.preview_code ?? null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoToStep3 = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError('Saisissez le code à 6 chiffres reçu pour continuer.');
      return;
    }
    setStep(3);
  };

  const handleComplete = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await ApiService.completeSaasSignup({
        nom_enseigne: nomEnseigne.trim(),
        proprietaire_nom: proprietaireNom.trim(),
        email: email.trim().toLowerCase(),
        telephone: telephone.trim(),
        password,
        password_confirmation: passwordConfirmation,
        plan_abonnement: plan,
        cycle_facturation: cycle,
        canal,
        destinataire,
        otp_code: otpCode.trim(),
        nom_agence: (nomAgence || nomEnseigne).trim(),
        code_agence: codeAgence.trim().toUpperCase(),
        ville: ville.trim() || 'Kinshasa',
        commune: commune.trim() || 'Gombe',
      });
      onAuthenticated(res.user, res.organisation);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F9F9F9] dark:bg-[#14171D] p-4">
      <div className="w-full max-w-2xl acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-r from-[#1EA8E7] to-[#1662D4] text-white flex items-center justify-between gap-4">
          <div>
            <p className="font-display text-lg font-bold tracking-tight">
              Ouvrir un espace ChangeFlow
            </p>
            <p className="text-xs text-white/85 mt-0.5">
              Essai gratuit de 14 jours · Aucune carte bancaire requise · Vos données isolées
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Retour
          </button>
        </div>

        {/* Indicateur d'étapes sobre */}
        <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2 text-xs">
          {[
            { num: 1 as const, title: '1. Formule & Compte' },
            { num: 2 as const, title: '2. Vérification OTP' },
            { num: 3 as const, title: '3. Premier Shop' },
          ].map((s) => (
            <div
              key={s.num}
              className={`py-1.5 text-center font-semibold border-b-2 transition-colors ${
                step === s.num
                  ? 'border-[#1EA8E7] text-[#1EA8E7]'
                  : step > s.num
                  ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                  : 'border-transparent text-slate-400'
              }`}
            >
              {s.title}
            </div>
          ))}
        </div>

        <div className="p-6">
          {step === 1 && (
            <form onSubmit={handleGoToStep2} className="space-y-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                    Choisissez votre mode de travail
                  </p>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-[11px]">
                      {(['USD', 'CDF'] as BillingCurrencyRdc[]).map((cur) => (
                        <button
                          key={cur}
                          type="button"
                          onClick={() => setDisplayCurrency(cur)}
                          className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                            displayCurrency === cur
                              ? 'bg-white dark:bg-[#1E222A] text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-500'
                          }`}
                        >
                          {cur}
                        </button>
                      ))}
                    </div>
                    <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-[11px]">
                      <button
                        type="button"
                        onClick={() => setCycle('mensuel')}
                        className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                          cycle === 'mensuel'
                            ? 'bg-white dark:bg-[#1E222A] text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-500'
                        }`}
                      >
                        Mensuel
                      </button>
                      <button
                        type="button"
                        onClick={() => setCycle('annuel')}
                        className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                          cycle === 'annuel'
                            ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                            : 'text-slate-500'
                        }`}
                      >
                        Annuel (-17%)
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-2.5">
                  {planCards.map((item) => {
                    const Icon = item.icon;
                    const active = plan === item.id;
                    const price = cycle === 'annuel' ? item.annual : item.monthly;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setPlan(item.id)}
                        className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'border-[#1EA8E7] bg-[#1EA8E7]/5 dark:bg-[#1EA8E7]/10'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <Icon
                            className={`w-4 h-4 ${active ? 'text-[#1EA8E7]' : 'text-slate-400'}`}
                          />
                          {active && <Check className="w-4 h-4 text-[#1EA8E7]" />}
                        </div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          {item.subtitle}
                        </p>
                        <p className="font-mono-tabular text-sm font-bold text-[#1EA8E7] mt-2">
                          {formatPlanPrice(price)}
                          <span className="text-[11px] font-normal text-slate-500">
                            /{cycle === 'annuel' ? 'an' : 'mois'}
                          </span>
                        </p>
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mt-0.5">
                          {item.shopsLabel}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nom commercial du bureau
                  </label>
                  <input
                    type="text"
                    required
                    value={nomEnseigne}
                    onChange={(e) => setNomEnseigne(e.target.value)}
                    placeholder="Ex: Bureau Kasai Express"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nom complet du propriétaire
                  </label>
                  <input
                    type="text"
                    required
                    value={proprietaireNom}
                    onChange={(e) => setProprietaireNom(e.target.value)}
                    placeholder="Ex: Patrick Kabongo"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Email propriétaire
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="contact@monbureau.cd"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Téléphone / WhatsApp RDC
                  </label>
                  <input
                    type="tel"
                    required
                    value={telephone}
                    onChange={(e) => setTelephone(e.target.value)}
                    placeholder="+243 81 000 0000"
                    className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Mot de passe propriétaire
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Ex: Change@2026"
                      className="w-full h-10 pl-3 pr-9 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                      className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Confirmer le mot de passe
                  </label>
                  <div className="relative">
                    <input
                      type={showPasswordConfirmation ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={passwordConfirmation}
                      onChange={(e) => setPasswordConfirmation(e.target.value)}
                      placeholder="Ressaisissez le mot de passe"
                      className={`w-full h-10 pl-3 pr-9 text-sm rounded-lg border bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                        passwordsMismatch
                          ? 'border-rose-400 dark:border-rose-500 focus:ring-rose-500/30 focus:border-rose-500'
                          : passwordsMatch
                          ? 'border-emerald-400 dark:border-emerald-500 focus:ring-emerald-500/30 focus:border-emerald-500'
                          : 'border-slate-200 dark:border-slate-700 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswordConfirmation((prev) => !prev)}
                      aria-label={
                        showPasswordConfirmation
                          ? 'Masquer la confirmation'
                          : 'Afficher la confirmation'
                      }
                      className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPasswordConfirmation ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {passwordsMismatch && (
                    <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 mt-1">
                      Les mots de passe ne correspondent pas.
                    </p>
                  )}
                  {passwordsMatch && (
                    <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      Mots de passe identiques
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      Robustesse du mot de passe
                    </span>
                    <span
                      className={`font-semibold ${STRENGTH_BAR_STYLES[passwordStrength.level].text}`}
                    >
                      {passwordStrength.label || 'Saisissez un mot de passe'}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={passwordStrength.percent}
                    aria-label="Robustesse du mot de passe"
                    className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        STRENGTH_BAR_STYLES[passwordStrength.level].bar
                      }`}
                      style={{ width: `${passwordStrength.percent}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 pt-0.5">
                    {passwordStrength.rules.map((rule) => (
                      <div
                        key={rule.id}
                        className={`flex items-center gap-1.5 text-[11px] ${
                          rule.passed
                            ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <Check
                          className={`w-3 h-3 shrink-0 ${
                            rule.passed ? 'opacity-100' : 'opacity-25'
                          }`}
                        />
                        <span>{rule.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="w-full h-10 text-sm font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors cursor-pointer"
              >
                Continuer vers la vérification OTP
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleGoToStep3} className="space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Vérifiez votre contact
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Nous envoyons un code unique à 6 chiffres pour sécuriser votre essai gratuit de 14
                  jours.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setCanal('email');
                    setOtpSent(false);
                    setOtpPreviewCode(null);
                    setOtpReason(null);
                  }}
                  className={`p-3 rounded-xl border flex items-center gap-2.5 text-left cursor-pointer ${
                    canal === 'email'
                      ? 'border-[#1EA8E7] bg-[#1EA8E7]/5 dark:bg-[#1EA8E7]/10'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Mail className="w-4 h-4 text-[#1EA8E7] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Email · Gratuit
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{email}</p>
                  </div>
                </button>
                <button
                  type="button"
                  disabled={!whatsappOtpEnabled}
                  onClick={() => {
                    if (!whatsappOtpEnabled) return;
                    setCanal('whatsapp');
                    setOtpSent(false);
                    setOtpPreviewCode(null);
                    setOtpReason(null);
                  }}
                  className={`p-3 rounded-xl border flex items-center gap-2.5 text-left ${
                    !whatsappOtpEnabled
                      ? 'border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 opacity-75 cursor-not-allowed'
                      : canal === 'whatsapp'
                      ? 'border-[#1EA8E7] bg-[#1EA8E7]/5 dark:bg-[#1EA8E7]/10 cursor-pointer'
                      : 'border-slate-200 dark:border-slate-700 cursor-pointer'
                  }`}
                  title={
                    whatsappOtpEnabled
                      ? 'Recevoir le code OTP par WhatsApp officiel'
                      : 'Réservé pour une activation ultérieure (API Meta payante dès le 1er OTP)'
                  }
                >
                  <MessageSquare className="w-4 h-4 text-emerald-600/70 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      WhatsApp · {whatsappOtpEnabled ? 'Actif' : 'Réservé'}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate font-mono-tabular">
                      {whatsappOtpEnabled ? telephone : 'Option payante plus tard'}
                    </p>
                  </div>
                </button>
              </div>

              {!whatsappOtpEnabled && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Par sécurité et pour démarrer à 0 USD, le code OTP est envoyé par{' '}
                  <strong>e-mail</strong>. WhatsApp reste disponible gratuitement dans l’application
                  pour les reçus et le suivi client.
                </p>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={handleSendOtp}
                className="w-full h-10 text-sm font-semibold rounded-lg border border-[#1EA8E7] text-[#1EA8E7] hover:bg-[#1EA8E7]/5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading
                  ? 'Envoi en cours...'
                  : otpSent
                  ? 'Renvoyer un nouveau code OTP'
                  : `Envoyer le code par ${canal === 'email' ? 'Email' : 'WhatsApp'}`}
              </button>

              {otpSent && otpDeliveryMode === 'PROVIDER' && (
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200">
                  <p className="font-semibold">
                    Code envoyé à {destinataire}
                  </p>
                  <p className="mt-0.5">
                    Vérifiez votre boîte de réception (et vos courriers indésirables). Le code expire
                    dans 10 minutes.
                  </p>
                </div>
              )}

              {otpSent && otpDeliveryMode === 'PREVIEW' && otpPreviewCode && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                  <p className="font-semibold">
                    Mode prévisualisation OTP
                    {otpReason === 'OPTION2_RESERVE'
                      ? ' — Option 2 en réserve'
                      : otpReason === 'OPTION2_INDISPONIBLE'
                      ? ' — Service e-mail momentanément désactivé'
                      : otpReason === 'QUOTA_REACHED'
                      ? ' — Quota gratuit atteint (100%)'
                      : ' (en attente de RESEND_API_KEY / EMAIL_FROM)'}
                  </p>
                  <p className="mt-1">
                    Code généré et haché côté serveur :{' '}
                    <span className="font-mono-tabular font-bold text-sm tracking-widest ml-1">
                      {otpPreviewCode}
                    </span>
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Code OTP à 6 chiffres
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full h-11 px-3 font-mono-tabular text-center text-lg tracking-[0.4em] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 h-10 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Précédent
                </button>
                <button
                  type="submit"
                  className="flex-1 h-10 text-sm font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors cursor-pointer"
                >
                  Valider le code & configurer le shop
                </button>
              </div>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleComplete} className="space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Configurez votre premier shop (Siège)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Formule choisie : <strong>{selectedPlanDef.label}</strong> ({selectedPlanDef.shopsLabel}).
                  Aucun paiement aujourd’hui : 14 jours complets offerts.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nom de votre agence principale
                  </label>
                  <input
                    type="text"
                    required
                    value={nomAgence}
                    onChange={(e) => {
                      const next = e.target.value;
                      setNomAgence(next);
                      if (!codeEditedManually && !ville.trim() && !commune.trim()) {
                        setCodeAgence(suggestAgencyCode(ville, commune, next));
                      }
                    }}
                    placeholder="Ex: Bureau Gombe Centre"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Ville
                  </label>
                  <input
                    type="text"
                    required
                    value={ville}
                    onChange={(e) => {
                      const next = e.target.value;
                      setVille(next);
                      if (!codeEditedManually) {
                        setCodeAgence(suggestAgencyCode(next, commune, nomAgence));
                      }
                    }}
                    placeholder="Kinshasa"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Commune / Quartier
                  </label>
                  <input
                    type="text"
                    required
                    value={commune}
                    onChange={(e) => {
                      const next = e.target.value;
                      setCommune(next);
                      if (!codeEditedManually) {
                        setCodeAgence(suggestAgencyCode(ville, next, nomAgence));
                      }
                    }}
                    placeholder="Gombe"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Code agence (généré automatiquement)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCodeEditedManually(false);
                        setCodeAgence(suggestAgencyCode(ville, commune, nomAgence));
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1EA8E7] hover:text-[#1793CE] cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Auto
                    </button>
                  </div>
                  <input
                    type="text"
                    maxLength={12}
                    value={codeAgence}
                    onChange={(e) => {
                      setCodeEditedManually(true);
                      setCodeAgence(e.target.value.toUpperCase());
                    }}
                    placeholder="Ex: KIN-GOM"
                    className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Créé à partir de la ville et la commune (3 lettres + 3 lettres, modifiable). Si déjà attribué, un suffixe unique (-2, -3…) est ajouté automatiquement.
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <ShieldCheck className="w-4 h-4 text-[#1EA8E7] shrink-0 mt-0.5" />
                <span>
                  À l’expiration du jour 14, votre espace passe simplement en lecture seule sans
                  aucune suppression de données. L’activation s’effectue ensuite par Mobile Money.
                </span>
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 h-10 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Précédent
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 h-10 text-sm font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Création de votre espace...' : 'Démarrer mon essai gratuit (14 jours)'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
