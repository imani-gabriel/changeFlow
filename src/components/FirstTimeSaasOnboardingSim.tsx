import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Clock,
  Globe,
  Lock,
  MailCheck,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { SubscriptionPlan } from '../types/exchange';

export interface FirstTimeSignupPayload {
  organisation: string;
  proprietaire: string;
  email: string;
  telephone: string;
  plan: SubscriptionPlan;
  billingCycle: 'mensuel' | 'annuel';
  firstShop: {
    nom: string;
    zone: string;
    ville: string;
    commune: string;
    rccm: string;
    taux_usd_cdf: string;
  };
  openAddSecondShopAfter: boolean;
}

interface FirstTimeSaasOnboardingSimProps {
  onComplete: (payload: FirstTimeSignupPayload) => void;
  onAlreadyHaveAccount: () => void;
}

export const SAAS_PLANS: Array<{
  id: SubscriptionPlan;
  nom: string;
  cible: string;
  prixMensuel: number;
  prixAnnuel: number;
  maxShops: number | null;
  quotaLabel: string;
  inclusions: string[];
  recommande?: boolean;
}> = [
  {
    id: 'ESSENTIEL',
    nom: 'Essentiel',
    cible: 'Pour un bureau indépendant',
    prixMensuel: 29,
    prixAnnuel: 290,
    maxShops: 1,
    quotaLabel: '1 shop inclus',
    inclusions: [
      'Guichet de change, taux et reçus PDF A5',
      'Accès caissiers par QR puis code PIN',
      'Vitrine publique des taux du jour',
      'Journal des opérations et audit',
    ],
  },
  {
    id: 'PRO',
    nom: 'Pro',
    cible: 'Pour développer 2 à 3 zones',
    prixMensuel: 59,
    prixAnnuel: 590,
    maxShops: 3,
    quotaLabel: 'Jusqu’à 3 shops',
    recommande: true,
    inclusions: [
      'Tout le pack Essentiel',
      'Vue consolidée multi-zones + taux locaux',
      'KYC clients, billetage et Rapport Z PDF',
      'Affichage Écran TV pour vos guichets',
    ],
  },
  {
    id: 'ENTREPRISE',
    nom: 'Entreprise',
    cible: 'Pour un réseau multi-villes RDC',
    prixMensuel: 99,
    prixAnnuel: 990,
    maxShops: null,
    quotaLabel: 'Shops illimités',
    inclusions: [
      'Tout le pack Pro sans plafond de zones',
      'Taux VIP, alertes LBC/FT et extournes',
      'Coffre de réserve et transferts inter-agences',
      'Exports réglementaires BCC (CSV & PDF)',
    ],
  },
];

const DEMO_OTP = '482910';

type OnboardingStep = 'landing' | 1 | 2 | 3 | 4 | 'provisioning';

export function FirstTimeSaasOnboardingSim({
  onComplete,
  onAlreadyHaveAccount,
}: FirstTimeSaasOnboardingSimProps) {
  const [step, setStep] = useState<OnboardingStep>('landing');
  const [billingCycle, setBillingCycle] = useState<'mensuel' | 'annuel'>('mensuel');
  const [plan, setPlan] = useState<SubscriptionPlan>('PRO');

  const [account, setAccount] = useState({
    organisation: 'Horizon Finance RDC',
    proprietaire: 'Jean-Luc Ntumba',
    email: 'direction@horizon-rdc.cd',
    telephone: '+243 81 334 9020',
    motDePasse: 'ChangeFlow2026!',
  });

  const [otpChannel, setOtpChannel] = useState<'email' | 'whatsapp'>('whatsapp');
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);

  const [firstShop, setFirstShop] = useState({
    nom: 'Horizon Finance — Gombe',
    zone: 'Zone Ouest (Capitale)',
    ville: 'Kinshasa',
    commune: 'Gombe',
    rccm: 'CD/KIN/RCCM/26-B-04120',
    taux_usd_cdf: '2800.00',
  });
  const [openAddSecondShopAfter, setOpenAddSecondShopAfter] = useState(true);

  const [provProgress, setProvProgress] = useState(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (step !== 'provisioning') return;
    setProvProgress(1);
    const t1 = window.setTimeout(() => setProvProgress(2), 450);
    const t2 = window.setTimeout(() => setProvProgress(3), 900);
    const t3 = window.setTimeout(() => {
      onCompleteRef.current({
        organisation: account.organisation.trim() || 'Mon Groupe Change',
        proprietaire: account.proprietaire.trim() || 'Propriétaire',
        email: account.email.trim() || 'direction@monshop.cd',
        telephone: account.telephone.trim(),
        plan,
        billingCycle,
        firstShop: {
          nom: firstShop.nom.trim() || `${account.organisation.trim() || 'Mon Shop'} — Principal`,
          zone: firstShop.zone.trim() || 'Zone Principale',
          ville: firstShop.ville.trim() || 'Kinshasa',
          commune: firstShop.commune.trim() || 'Centre',
          rccm: firstShop.rccm.trim(),
          taux_usd_cdf: firstShop.taux_usd_cdf.trim() || '2800.00',
        },
        openAddSecondShopAfter,
      });
    }, 1450);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [step, account, plan, billingCycle, firstShop, openAddSecondShopAfter]);

  const startWithPlan = (selectedPlan: SubscriptionPlan) => {
    setPlan(selectedPlan);
    setStep(1);
  };

  const handleOtpSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = otpInput.replace(/\s+/g, '');
    if (cleaned !== DEMO_OTP) {
      setOtpError(`Code incorrect en simulation. Saisissez « ${DEMO_OTP} » ou cliquez sur Remplir.`);
      return;
    }
    setOtpError(null);
    setStep(3);
  };

  const selectedPlanObj = SAAS_PLANS.find((p) => p.id === plan) ?? SAAS_PLANS[1];

  // --- ÉCRAN 0 : PAGE D'ARRIVÉE SAAS (1re visite) ---
  if (step === 'landing') {
    return (
      <div className="space-y-8">
        {/* Hero SaaS épuré */}
        <section className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-6 sm:p-10">
          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Première visite sur ChangeFlow SaaS · Inscription libre sans carte bancaire
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              Un seul compte propriétaire pour piloter tous vos bureaux de change
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Voici ce que voit un nouveau client qui découvre l’application pour la première fois :
              il crée son espace en 4 étapes courtes, démarre un essai complet de{' '}
              <strong className="text-slate-900 dark:text-white">14 jours exacts</strong>, ouvre son
              premier shop puis ajoute d’autres zones quand son réseau grandit.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Démarrer mon essai gratuit (14 jours)
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onAlreadyHaveAccount}
                className="px-4 py-2.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                J’ai déjà un compte (ouvrir la démo 3 shops)
              </button>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs">
            <div className="space-y-1">
              <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#1EA8E7]" />
                Espace isolé par abonné
              </p>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                Vos données, caisses, taux et clients ne sont jamais visibles par d’autres bureaux.
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#1EA8E7]" />
                14 jours complets, zéro blocage brutal
              </p>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                Rappel à J-3. Au 15e jour sans paiement, passage en lecture seule : rien n’est
                supprimé.
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#1EA8E7]" />
                Paiement adapté à la RDC
              </p>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                Activation rapide après l’essai via M-Pesa, Airtel Money, Orange Money ou virement.
              </p>
            </div>
          </div>
        </section>

        {/* Aperçu des formules avec quotas de shops */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Formules SaaS avec quota de shops
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Cliquez sur une formule pour tester le parcours d’inscription avec ce choix.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setBillingCycle('mensuel')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  billingCycle === 'mensuel'
                    ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Mensuel
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annuel')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  billingCycle === 'annuel'
                    ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Annuel (2 mois offerts)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {SAAS_PLANS.map((p) => {
              const price = billingCycle === 'mensuel' ? p.prixMensuel : p.prixAnnuel;
              const unit = billingCycle === 'mensuel' ? '/ mois' : '/ an';
              return (
                <div
                  key={p.id}
                  className={`acorn-card bg-white dark:bg-[#1E222A] rounded-2xl p-6 flex flex-col justify-between gap-6 border ${
                    p.recommande
                      ? 'border-[#1EA8E7]'
                      : 'border-slate-200/70 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {p.cible}
                        {p.recommande ? ' · Recommandé' : ''}
                      </p>
                      <h4 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                        {p.nom}
                      </h4>
                      <p className="mt-2 font-mono-tabular">
                        <span className="text-2xl font-bold text-slate-900 dark:text-white">
                          {price} USD
                        </span>{' '}
                        <span className="text-xs text-slate-500 dark:text-slate-400">{unit}</span>
                      </p>
                      <p className="text-xs font-semibold text-[#1EA8E7] mt-1">{p.quotaLabel}</p>
                    </div>

                    <ul className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                      {p.inclusions.map((inc) => (
                        <li key={inc} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-[#1EA8E7] shrink-0 mt-0.5" />
                          <span>{inc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => startWithPlan(p.id)}
                    className={`w-full py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      p.recommande
                        ? 'bg-[#1EA8E7] hover:bg-[#1793CE] text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    Essayer {p.nom} gratuitement (14j)
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // --- ÉTAPE FINALE TRANSITOIRE : PROVISIONING ---
  if (step === 'provisioning') {
    const tasks = [
      { id: 1, label: `Création de l’espace privé « ${account.organisation} »` },
      { id: 2, label: `Activation de l’essai strict 14 jours (formule ${selectedPlanObj.nom})` },
      { id: 3, label: `Préparation du 1er shop « ${firstShop.nom} » et de la caisse locale` },
    ];
    return (
      <div className="max-w-lg mx-auto acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-8 space-y-6 text-center">
        <div className="w-12 h-12 rounded-xl bg-[#EBF6FD] dark:bg-sky-950/50 text-[#1EA8E7] mx-auto flex items-center justify-center">
          <Globe className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Préparation de votre espace…
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Provisionnement simulé en mémoire (aucune donnée réelle créée).
          </p>
        </div>
        <ul className="text-left space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          {tasks.map((t) => {
            const done = provProgress >= t.id;
            return (
              <li
                key={t.id}
                className={`flex items-center gap-2.5 transition-opacity ${
                  done
                    ? 'text-slate-900 dark:text-white font-medium opacity-100'
                    : 'text-slate-400 opacity-60'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0 ${
                    done
                      ? 'bg-[#1EA8E7] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                  }`}
                >
                  <Check className="w-3 h-3" />
                </span>
                <span>{t.label}</span>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  // --- ASSISTANT 4 ÉTAPES ---
  const stepMeta = [
    { n: 1, label: 'Compte' },
    { n: 2, label: 'Vérification' },
    { n: 3, label: 'Formule 14j' },
    { n: 4, label: '1er Shop' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setStep('landing')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Retour à la page d’arrivée
        </button>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Parcours d’abonnement initial · Étape {step} sur 4
        </span>
      </div>

      <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-r from-[#1EA8E7] to-[#1662D4] text-white">
          <p className="text-xs text-white/85">
            {step === 1
              ? 'Étape 1 sur 4 · Identité de l’abonné'
              : step === 2
              ? 'Étape 2 sur 4 · Sécurité & anti-doublon d’essai'
              : step === 3
              ? 'Étape 3 sur 4 · Choix du plan & conditions d’essai'
              : 'Étape 4 sur 4 · Ouverture du premier bureau de change'}
          </p>
          <h2 className="font-display text-lg font-bold mt-0.5">
            {step === 1
              ? 'Créer votre compte propriétaire unique'
              : step === 2
              ? 'Confirmer votre adresse ou numéro WhatsApp'
              : step === 3
              ? 'Sélectionner la formule pour vos 14 jours gratuits'
              : 'Configurer votre 1er shop (vous pourrez en ajouter d’autres)'}
          </h2>
        </div>

        {/* Barre de progression */}
        <div className="px-6 pt-5 flex items-center gap-2 sm:gap-3 text-xs">
          {stepMeta.map((s, idx) => (
            <div key={s.n} className="flex items-center gap-2 flex-1 min-w-0">
              <span
                className={`w-6 h-6 rounded-full inline-flex items-center justify-center font-mono-tabular text-[11px] font-bold shrink-0 ${
                  step >= s.n
                    ? 'bg-[#1EA8E7] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                }`}
              >
                {step > s.n ? <Check className="w-3.5 h-3.5" /> : s.n}
              </span>
              <span
                className={`truncate hidden sm:inline ${
                  step >= s.n ? 'text-slate-900 dark:text-white font-semibold' : 'text-slate-400'
                }`}
              >
                {s.label}
              </span>
              {idx < stepMeta.length - 1 && (
                <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
              )}
            </div>
          ))}
        </div>

        {/* Étape 1 : Compte */}
        {step === 1 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setFirstShop((prev) => ({
                ...prev,
                nom: `${account.organisation.trim() || 'Mon Shop'} — ${prev.commune || prev.ville}`,
              }));
              setStep(2);
            }}
            className="p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nom du groupe ou enseigne *
                </label>
                <input
                  type="text"
                  required
                  value={account.organisation}
                  onChange={(e) => setAccount({ ...account, organisation: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nom complet du propriétaire *
                </label>
                <input
                  type="text"
                  required
                  value={account.proprietaire}
                  onChange={(e) => setAccount({ ...account, proprietaire: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email professionnel *
                </label>
                <input
                  type="email"
                  required
                  value={account.email}
                  onChange={(e) => setAccount({ ...account, email: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Numéro WhatsApp / Mobile *
                </label>
                <input
                  type="text"
                  required
                  value={account.telephone}
                  onChange={(e) => setAccount({ ...account, telephone: e.target.value })}
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Mot de passe propriétaire *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={account.motDePasse}
                  onChange={(e) => setAccount({ ...account, motDePasse: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 rounded-xl p-3.5 flex items-start gap-2.5">
              <Users className="w-4 h-4 text-[#1EA8E7] shrink-0 mt-0.5" />
              <span>
                Ce compte unique vous donne le contrôle de l’abonnement et de tous vos futurs shops.
                Vos caissiers et superviseurs recevront des clés QR/PIN propres à leur zone.
              </span>
            </p>

            <div className="flex items-center justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
              >
                Continuer vers la vérification
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        {/* Étape 2 : Vérification OTP */}
        {step === 2 && (
          <form onSubmit={handleOtpSubmit} className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <MailCheck className="w-4 h-4 text-[#1EA8E7] shrink-0" />
                <span>
                  Envoi du code à 6 chiffres par{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {otpChannel === 'whatsapp' ? account.telephone : account.email}
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setOtpChannel('whatsapp')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    otpChannel === 'whatsapp'
                      ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7]'
                      : 'text-slate-500'
                  }`}
                >
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => setOtpChannel('email')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    otpChannel === 'email'
                      ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7]'
                      : 'text-slate-500'
                  }`}
                >
                  Email
                </button>
              </div>
            </div>

            <div className="space-y-2 max-w-sm">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Code de vérification (simulation : {DEMO_OTP})
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setOtpInput(DEMO_OTP);
                    setOtpError(null);
                  }}
                  className="text-[11px] font-semibold text-[#1EA8E7] hover:underline cursor-pointer"
                >
                  Remplir le code test
                </button>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="482910"
                className="w-full h-11 px-4 font-mono-tabular text-lg tracking-widest rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
              {otpError && <p className="text-xs text-rose-600 dark:text-rose-400">{otpError}</p>}
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pourquoi cette étape ? En SaaS, vérifier l’email ou le numéro WhatsApp empêche la
              création répétée de faux comptes pour prolonger indéfiniment l’essai gratuit de 14
              jours.
            </p>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Précédent
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
              >
                Vérifier et continuer
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        {/* Étape 3 : Choix du plan & calendrier 14 jours */}
        {step === 3 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setStep(4);
            }}
            className="p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Facturation prévue <strong>uniquement après les 14 jours</strong> si vous décidez de
                continuer.
              </p>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setBillingCycle('mensuel')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    billingCycle === 'mensuel'
                      ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7]'
                      : 'text-slate-500'
                  }`}
                >
                  Mensuel
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annuel')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    billingCycle === 'annuel'
                      ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7]'
                      : 'text-slate-500'
                  }`}
                >
                  Annuel (-17%)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SAAS_PLANS.map((p) => {
                const active = plan === p.id;
                const price = billingCycle === 'mensuel' ? p.prixMensuel : p.prixAnnuel;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlan(p.id)}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#1EA8E7] bg-[#EBF6FD]/60 dark:bg-sky-950/35'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {p.nom}
                    </p>
                    <p className="font-mono-tabular text-sm font-bold text-[#1EA8E7] mt-0.5">
                      {price} USD{' '}
                      <span className="text-[11px] font-normal text-slate-500">
                        {billingCycle === 'mensuel' ? '/ mois' : '/ an'}
                      </span>
                    </p>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
                      {p.quotaLabel}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {p.cible}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Frise claire de l'essai strict 14j */}
            <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="space-y-0.5">
                <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Aujourd’hui (Jour 1)
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  Accès complet à {selectedPlanObj.nom} ({selectedPlanObj.quotaLabel}).
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  Jour 12 (Rappel J-3)
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  Alerte dans l’application, email et WhatsApp pour régler par Mobile Money.
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                  Jour 15 (si non réglé)
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  Lecture seule sur tous les shops. Données conservées jusqu’au paiement.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Précédent
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
              >
                Configurer mon 1er shop
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        {/* Étape 4 : Premier shop */}
        {step === 4 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setStep('provisioning');
            }}
            className="p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nom de votre premier shop (siège / point principal) *
                </label>
                <input
                  type="text"
                  required
                  value={firstShop.nom}
                  onChange={(e) => setFirstShop({ ...firstShop, nom: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Zone / Région *
                </label>
                <input
                  type="text"
                  required
                  value={firstShop.zone}
                  onChange={(e) => setFirstShop({ ...firstShop, zone: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ville *
                </label>
                <input
                  type="text"
                  required
                  value={firstShop.ville}
                  onChange={(e) => setFirstShop({ ...firstShop, ville: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Commune / Quartier
                </label>
                <input
                  type="text"
                  value={firstShop.commune}
                  onChange={(e) => setFirstShop({ ...firstShop, commune: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Taux initial 1 USD → CDF *
                </label>
                <input
                  type="number"
                  step="1"
                  required
                  value={firstShop.taux_usd_cdf}
                  onChange={(e) => setFirstShop({ ...firstShop, taux_usd_cdf: e.target.value })}
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  RCCM (optionnel pendant les 14 jours d’essai)
                </label>
                <input
                  type="text"
                  value={firstShop.rccm}
                  onChange={(e) => setFirstShop({ ...firstShop, rccm: e.target.value })}
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {selectedPlanObj.maxShops !== 1 && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={openAddSecondShopAfter}
                  onChange={(e) => setOpenAddSecondShopAfter(e.target.checked)}
                />
                Ouvrir directement la fenêtre pour ajouter un 2e shop juste après
              </label>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Précédent
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
              >
                Ouvrir mon espace (essai 14j)
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
