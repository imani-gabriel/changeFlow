import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  Check,
  Lock,
  Monitor,
  Network,
  ReceiptText,
  ShieldCheck,
  Smartphone,
  Tablet,
  Vault,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import heroKinshasaImg from '../assets/images/hero_kinshasa_exchange_1798130967129.jpg';
import shotCoffreImg from '../assets/images/shot_coffre_billetage_1798131229117.jpg';
import shotDashboardImg from '../assets/images/shot_dashboard_pilotage_1798131228017.jpg';
import shotGuichetImg from '../assets/images/shot_guichet_conversion_1798131229662.jpg';
import shotMultizonesImg from '../assets/images/shot_multizones_tv_1798131228766.jpg';
import shotSecuriteQrImg from '../assets/images/shot_securite_qr_1798131228896.jpg';
import { ChangeFlowLogo } from './ChangeFlowLogo';

type ViewportFormat = 'desktop' | 'tablet' | 'mobile' | 'poster';
type SubMode = 'vitrine' | 'guide';
type ModuleShotId = 'caisse' | 'dashboard' | 'coffre' | 'multizones' | 'bcc';

interface CaptureGuideItem {
  order: string;
  screenName: string;
  whereInApp: string;
  sellingPoint: string;
  formats: string;
  audience: string;
  imageSrc: string;
}

const MODULE_SHOTS: Array<{
  id: ModuleShotId;
  num: string;
  label: string;
  title: string;
  description: string;
  highlight: string;
  imageSrc: string;
  imageAlt: string;
}> = [
  {
    id: 'caisse',
    num: '01',
    label: 'Guichet',
    title: 'Conversion instantanée & reçu PDF A5',
    description:
      'Calcul automatique USD / CDF / EUR selon les taux actifs, contrôle strict de caisse et impression immédiate du reçu officiel numéroté.',
    highlight: 'Gain moyen : opération validée en moins de 30 secondes au guichet.',
    imageSrc: shotGuichetImg,
    imageAlt: 'Caissier remettant un reçu de change au guichet à Kinshasa',
  },
  {
    id: 'dashboard',
    num: '02',
    label: 'Analytique',
    title: 'Pilotage en temps réel du volume et des marges',
    description:
      'Visualisez les montants échangés par devise, le nombre de transactions, les heures de pointe et l’activité de chaque opérateur depuis un écran unique.',
    highlight: 'Décisions quotidiennes basées sur vos chiffres réels, sans tableur manuel.',
    imageSrc: shotDashboardImg,
    imageAlt: 'Directeur de bureau de change consultant ses graphiques sur ordinateur',
  },
  {
    id: 'coffre',
    num: '03',
    label: 'Trésorerie',
    title: 'Sessions de caisse, coffre central & billetage',
    description:
      'Ouverture et clôture contrôlées par caissier, comptage précis par coupure (100 $, 50 $, 20 $, 20 000 FC…) et écarts automatiquement tracés.',
    highlight: 'Réduction immédiate des erreurs de comptage en fin de journée.',
    imageSrc: shotCoffreImg,
    imageAlt: 'Comptage sécurisé des billets et billetage en salle de caisse',
  },
  {
    id: 'multizones',
    num: '04',
    label: 'Multi-Zones',
    title: 'Un seul compte pour piloter toutes vos agences',
    description:
      'Gérez Gombe, Matonge, Lubumbashi ou Goma sous une même organisation : taux local indépendant ou hérité du siège, et tableau des cours Écran TV.',
    highlight: 'Passez librement d’un Mono-Shop à un réseau multi-agences sans migration.',
    imageSrc: shotMultizonesImg,
    imageAlt: 'Espace d’agence multi-zones moderne avec écran mural des cours',
  },
  {
    id: 'bcc',
    num: '05',
    label: 'Conformité',
    title: 'Accès QR/PIN, KYC, alertes LBC/FT & Rapports Z',
    description:
      'Connexion rapide des caissiers par QR puis PIN personnel, fiches clients KYC, alertes seuils, Rapports Z PDF, exports BCC et sauvegardes quotidiennes.',
    highlight: 'Données étanches par organisation et journal d’audit complet.',
    imageSrc: shotSecuriteQrImg,
    imageAlt: 'Opérateur scannant son badge d’accès QR avec son téléphone',
  },
];

const PLANS_RDC = [
  {
    id: 'ESSENTIEL',
    name: 'Essentiel',
    audience: 'Pour un bureau Mono-Shop',
    usdMonthly: 29,
    cdfMonthly: 81200,
    quota: '1 shop inclus',
    features: [
      'Guichet de change USD, CDF, EUR',
      'Reçus PDF A5 & taux historisés',
      'Accès sécurisé QR & PIN opérateur',
      'Vitrine publique & sauvegarde quotidienne',
    ],
  },
  {
    id: 'PRO',
    name: 'Pro',
    audience: 'Pour un réseau en croissance',
    usdMonthly: 59,
    cdfMonthly: 165200,
    quota: 'Jusqu’à 3 shops',
    featured: true,
    features: [
      'Tout le plan Essentiel inclus',
      'Clients KYC, billetage & extourne',
      'Rapport Z PDF & tableau Écran TV',
      'Taux local ou hérité du siège',
    ],
  },
  {
    id: 'ENTREPRISE',
    name: 'Entreprise',
    audience: 'Pour les réseaux multi-zones',
    usdMonthly: 99,
    cdfMonthly: 277200,
    quota: 'Shops illimités',
    features: [
      'Tout le plan Pro inclus',
      'Alertes conformité LBC/FT & audit',
      'Coffre de réserve inter-agences',
      'Exports réglementaires BCC & support prioritaire',
    ],
  },
];

const CAPTURE_GUIDE: CaptureGuideItem[] = [
  {
    order: '01',
    screenName: 'Écran de lancement & Connexion (Logo + QR/PIN)',
    whereInApp: 'Ouverture de l’app → Page d’authentification',
    sellingPoint: 'Montre immédiatement le sérieux, la marque ChangeFlow et la sécurité d’accès.',
    formats: '16:9 (Deck) · 9:16 (WhatsApp / Reels)',
    audience: 'Clients Kinshasa & Investisseurs',
    imageSrc: shotSecuriteQrImg,
  },
  {
    order: '02',
    screenName: 'Tableau de bord analytique',
    whereInApp: 'Menu principal → Tableau de bord',
    sellingPoint: 'Preuve visuelle forte : chiffres du jour, courbes de volume et devises phares.',
    formats: '16:9 (Site web & Pitch) · 4:5 (LinkedIn)',
    audience: 'Gérants & Décideurs',
    imageSrc: shotDashboardImg,
  },
  {
    order: '03',
    screenName: 'Guichet de conversion + Reçu PDF A5',
    whereInApp: 'Menu principal → Guichet / Caisse',
    sellingPoint: 'Cœur métier tangible : rapidité d’exécution USD ↔ CDF et reçu professionnel.',
    formats: '16:9 (Démo) · 1:1 (Carrousel réseaux)',
    audience: 'Propriétaires de bureaux de change',
    imageSrc: shotGuichetImg,
  },
  {
    order: '04',
    screenName: 'Trésorerie, Coffre & Billetage',
    whereInApp: 'Menu principal → Trésorerie & Coffre',
    sellingPoint: 'Répond à la peur n°1 d’un patron : éviter les écarts et contrôler le cash réel.',
    formats: '16:9 (Présentation commerciale)',
    audience: 'Propriétaires & Comptables',
    imageSrc: shotCoffreImg,
  },
  {
    order: '05',
    screenName: 'Tableau des cours grand format (Écran TV)',
    whereInApp: 'En-tête → Écran TV (?ecran=1)',
    sellingPoint: 'Effet « vitrine physique » très vendeur pour les agences en centre-ville.',
    formats: '16:9 (Affichage showroom & vidéo)',
    audience: 'Prospection terrain Kinshasa',
    imageSrc: shotMultizonesImg,
  },
  {
    order: '06',
    screenName: 'Inscription SaaS & Tarifs USD / CDF + Mobile Money',
    whereInApp: 'Page connexion → Essai gratuit 14 jours',
    sellingPoint: 'Prouve la simplicité d’adoption locale (M-Pesa, Airtel Money, Orange Money).',
    formats: '9:16 (Flyer WhatsApp) · 1:1 (Post sponsorisé)',
    audience: 'Nouveaux abonnés RDC',
    imageSrc: heroKinshasaImg,
  },
];

const FORMAT_SPECS = [
  {
    support: 'Site web / Landing page',
    ratio: '16:9 (1440 × 900 px)',
    useCase: 'Bandeau principal, visite des modules, démonstration en ligne.',
  },
  {
    support: 'Deck investisseurs / Partenaires',
    ratio: '16:9 (1920 × 1080 px)',
    useCase: 'Diapositives produit, architecture multi-zones et modèle économique USD/CDF.',
  },
  {
    support: 'WhatsApp Statut / Story / Flyer',
    ratio: '9:16 (1080 × 1920 px)',
    useCase: 'Diffusion terrain rapide auprès des changeurs à Kinshasa, Goma et Lubumbashi.',
  },
  {
    support: 'LinkedIn / Facebook / Carrousel',
    ratio: '1:1 (1080 × 1080 px) ou 4:5',
    useCase: 'Série de 4 à 6 visuels : Problème → Guichet → Contrôle → Tarifs → Essai 14j.',
  },
];

export function MvpLandingShowcaseSim() {
  const [subMode, setSubMode] = useState<SubMode>('vitrine');
  const [viewport, setViewport] = useState<ViewportFormat>('desktop');
  const [activeShot, setActiveShot] = useState<ModuleShotId>('caisse');
  const [currency, setCurrency] = useState<'USD' | 'CDF'>('USD');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [leadName, setLeadName] = useState('');
  const [leadContact, setLeadContact] = useState('');
  const [leadType, setLeadType] = useState<'MONO' | 'MULTI'>('MONO');
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSent, setLeadSent] = useState(false);

  const isMobileFrame = viewport === 'mobile';
  const isTabletFrame = viewport === 'tablet';
  const isCompact = isMobileFrame || isTabletFrame;

  const activeShotMeta =
    MODULE_SHOTS.find((s) => s.id === activeShot) ?? MODULE_SHOTS[0];

  const handleLeadSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = leadName.trim();
    const cleanContact = leadContact.trim();
    if (cleanName.length < 2) {
      setLeadError('Indiquez votre nom ou celui de votre bureau de change.');
      return;
    }
    if (!cleanContact.includes('@') && cleanContact.replace(/\D/g, '').length < 8) {
      setLeadError('Saisissez un email valide ou un numéro WhatsApp RDC (+243…).');
      return;
    }
    setLeadError(null);
    setLeadSent(true);
  };

  const formatPrice = (usd: number, cdf: number) =>
    currency === 'USD'
      ? `${usd} USD`
      : `${cdf.toLocaleString('fr-FR')} CDF`;

  const renderModulePreview = (shot: ModuleShotId) => {
    if (shot === 'caisse') {
      return (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#191D24] p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              <ArrowLeftRight className="w-4 h-4 brand-text" />
              Guichet Express · USD → CDF
            </span>
            <span className="font-mono-tabular">Taux : 2 800,00</span>
          </div>
          <div className={`grid gap-3 ${isMobileFrame ? 'grid-cols-1' : 'grid-cols-2'}`}>
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 bg-slate-50/70 dark:bg-slate-900/60">
              <p className="text-[11px] text-slate-500">Client remet</p>
              <p className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                500,00 USD
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 bg-slate-50/70 dark:bg-slate-900/60">
              <p className="text-[11px] text-slate-500">Guichet remet</p>
              <p className="font-mono-tabular text-lg font-bold brand-text mt-0.5">
                1 400 000,00 CDF
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <ReceiptText className="w-3.5 h-3.5" />
              Reçu PDF A5 n° CF-2026-0148 prêt
            </span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Solde caisse vérifié
            </span>
          </div>
        </div>
      );
    }

    if (shot === 'dashboard') {
      return (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#191D24] p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 brand-text" />
              Synthèse journalière
            </span>
            <span className="text-slate-500">Kinshasa · 14 derniers jours</span>
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3">
              <p className="text-[10px] text-slate-500">Volume</p>
              <p className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                42 800 $
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3">
              <p className="text-[10px] text-slate-500">Opérations</p>
              <p className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                128
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3">
              <p className="text-[10px] text-slate-500">Paire n°1</p>
              <p className="font-mono-tabular text-sm font-bold brand-text mt-0.5">USD/CDF</p>
            </div>
          </div>
          <div className="h-24 flex items-end gap-1.5 pt-2 px-1" aria-hidden="true">
            {[38, 52, 46, 68, 61, 79, 72, 91, 84, 96, 88, 100].map((val, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-sm brand-bg-banner opacity-85"
                style={{ height: `${val}%` }}
              />
            ))}
          </div>
        </div>
      );
    }

    if (shot === 'coffre') {
      return (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#191D24] p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              <Vault className="w-4 h-4 brand-text" />
              Clôture & Billetage caisse
            </span>
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              Écart : 0,00 USD
            </span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {[
              { coupure: 'Billets 100 USD', qty: '124', total: '12 400 USD' },
              { coupure: 'Billets 50 USD', qty: '62', total: '3 100 USD' },
              { coupure: 'Billets 20 000 CDF', qty: '215', total: '4 300 000 CDF' },
            ].map((row) => (
              <div key={row.coupure} className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">{row.coupure}</span>
                <span className="font-mono-tabular text-slate-500">× {row.qty}</span>
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  {row.total}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (shot === 'multizones') {
      return (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#191D24] p-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              <Network className="w-4 h-4 brand-text" />
              Réseau d’agences actif
            </span>
            <span className="text-slate-500">3 zones</span>
          </div>
          {[
            { city: 'Kinshasa — Gombe (Siège)', rate: '2 800,00 CDF', mode: 'Taux siège' },
            { city: 'Kinshasa — Matonge', rate: '2 810,00 CDF', mode: 'Taux local' },
            { city: 'Lubumbashi — Makutano', rate: '2 795,00 CDF', mode: 'Taux local' },
          ].map((agency) => (
            <div
              key={agency.city}
              className="rounded-lg border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {agency.city}
              </span>
              <div className="flex items-center gap-2 font-mono-tabular">
                <span className="text-[11px] text-slate-500">{agency.mode}</span>
                <span className="font-semibold brand-text">{agency.rate}</span>
              </div>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#191D24] p-5 space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 brand-text" />
            Sécurité, KYC & Conformité BCC
          </span>
          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
            Journal actif
          </span>
        </div>
        <div className="space-y-2">
          {[
            'Accès employés par badge QR + PIN personnel',
            'Vérification identité KYC & seuils LBC/FT automatiques',
            'Rapport Z PDF quotidien et exports réglementaires BCC',
            'Sauvegarde automatique quotidienne avec contrôle d’intégrité',
          ].map((line) => (
            <div
              key={line}
              className="flex items-start gap-2.5 py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
            >
              <Lock className="w-3.5 h-3.5 brand-text shrink-0 mt-0.5" />
              <span className="text-slate-700 dark:text-slate-300">{line}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* En-tête de contrôle de la simulation */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Vitrine MVP & Exposition (Tous supports)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Prévisualisez la page d’accueil commerciale prête pour exposer ChangeFlow sur
            ordinateur, tablette, téléphone ou en affiche verticale WhatsApp (9:16), avec votre
            thème et votre logo officiel actifs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setSubMode('vitrine')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subMode === 'vitrine'
                  ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Aperçu Vitrine
            </button>
            <button
              type="button"
              onClick={() => setSubMode('guide')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subMode === 'guide'
                  ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Guide Captures & Formats
            </button>
          </div>
        </div>
      </div>

      {subMode === 'vitrine' && (
        <>
          {/* Barre de sélection du format d'écran */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Format de prévisualisation :
            </span>
            <div
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
              role="group"
              aria-label="Choisir le format d'affichage"
            >
              {[
                { id: 'desktop' as const, label: 'Ordinateur', icon: Monitor },
                { id: 'tablet' as const, label: 'Tablette (768px)', icon: Tablet },
                { id: 'mobile' as const, label: 'Mobile (390px)', icon: Smartphone },
                { id: 'poster' as const, label: 'Flyer / Statut (9:16)', icon: Building2 },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = viewport === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setViewport(opt.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conteneur simulant fidèlement le support choisi */}
          <div
            className={`mx-auto transition-all duration-200 ${
              viewport === 'desktop'
                ? 'w-full'
                : viewport === 'tablet'
                ? 'w-full max-w-[768px]'
                : viewport === 'mobile'
                ? 'w-full max-w-[390px]'
                : 'w-full max-w-[400px]'
            }`}
          >
            {viewport === 'poster' ? (
              /* ======= FORMAT FLYER / STATUT WHATSAPP 9:16 ======= */
              <div className="rounded-[28px] overflow-hidden border-[6px] border-slate-900 dark:border-slate-700 shadow-xl bg-white dark:bg-[#0F1318] aspect-[9/16] flex flex-col justify-between">
                <div className="relative h-[42%] overflow-hidden">
                  {!heroImgFailed ? (
                    <img
                      src={heroKinshasaImg}
                      alt="Bureau de change moderne à Kinshasa"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover object-left"
                    />
                  ) : (
                    <div className="w-full h-full brand-bg-banner" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent" />
                  <div className="absolute top-5 left-5 flex items-center gap-2.5 text-white">
                    <ChangeFlowLogo
                      sizeClassName="w-10 h-10"
                      variant="surface"
                      className="rounded-xl p-0.5"
                    />
                    <span className="font-display text-lg font-bold tracking-tight">
                      ChangeFlow
                    </span>
                  </div>
                  <div className="absolute bottom-5 left-5 right-5 text-white">
                    <p className="text-[11px] font-medium text-white/80">
                      Logiciel pour bureaux de change · RDC
                    </p>
                    <h2 className="font-display text-2xl font-bold leading-tight mt-1">
                      Maîtrisez votre caisse, vos taux et vos agences.
                    </h2>
                  </div>
                </div>

                <div className="flex-1 p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
                    {[
                      'Conversion rapide USD, CDF, EUR & reçus PDF A5',
                      'Contrôle caisse, billetage & clôture sans erreur',
                      'Mono-Shop (Kinshasa) ou réseau Multi-Zones',
                      'Accès sécurisé QR + PIN · Alertes LBC/FT & BCC',
                    ].map((point) => (
                      <div key={point} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 brand-text shrink-0 mt-0.5" />
                        <span className="leading-snug">{point}</span>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-slate-500">À partir de</p>
                      <p className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-white">
                        29 USD / mois
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Paiement M-Pesa · Airtel · Orange Money
                      </p>
                    </div>
                    <span className="brand-btn px-3.5 py-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0">
                      Essai 14j gratuit
                    </span>
                  </div>

                  <p className="text-center text-[11px] text-slate-400">
                    Kinshasa · Goma · Lubumbashi — ChangeFlow RDC
                  </p>
                </div>
              </div>
            ) : (
              /* ======= LANDING PAGE COMPLÈTE (DESKTOP / TABLETTE / MOBILE) ======= */
              <div
                className={`bg-white dark:bg-[#191D24] border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm ${
                  viewport === 'desktop'
                    ? 'rounded-2xl'
                    : viewport === 'tablet'
                    ? 'rounded-[24px] border-[6px] border-slate-900/90 dark:border-slate-700'
                    : 'rounded-[28px] border-[6px] border-slate-900 dark:border-slate-700'
                }`}
              >
                {/* 1. Top bar (3 zones strictes) */}
                <header
                  className={`h-16 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-4 ${
                    isMobileFrame ? 'px-4' : 'px-6 lg:px-10'
                  }`}
                >
                  <div className="inline-flex items-center gap-2.5 shrink-0">
                    <ChangeFlowLogo
                      sizeClassName="w-8 h-8"
                      variant="surface"
                      className="rounded-lg p-0.5 shadow-none"
                    />
                    <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                      ChangeFlow
                    </span>
                  </div>

                  {!isCompact && (
                    <nav
                      className="flex items-center gap-6 text-xs font-medium text-slate-600 dark:text-slate-300"
                      aria-label="Navigation vitrine"
                    >
                      <a
                        href="#mvp-modules"
                        className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
                      >
                        Modules
                      </a>
                      <a
                        href="#mvp-tarifs"
                        className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
                      >
                        Tarifs RDC
                      </a>
                      <a
                        href="#mvp-securite"
                        className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
                      >
                        Sécurité
                      </a>
                      <a
                        href="#mvp-demo"
                        className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
                      >
                        Démo
                      </a>
                    </nav>
                  )}

                  <a
                    href="#mvp-demo"
                    className="brand-btn px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Essai 14 jours
                  </a>
                </header>

                {/* 2. Hero section */}
                <section
                  className={`${
                    isMobileFrame ? 'px-4 py-8' : 'px-6 lg:px-10 py-12'
                  } border-b border-slate-100 dark:border-slate-800`}
                >
                  <div
                    className={`grid gap-8 items-stretch ${
                      isCompact ? 'grid-cols-1' : 'grid-cols-12'
                    }`}
                  >
                    <div
                      className={`${
                        isCompact ? '' : 'col-span-6'
                      } flex flex-col justify-center gap-5`}
                    >
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Kinshasa · Lubumbashi · Goma — Mono-Shop & Multi-Zones
                      </p>
                      <h2
                        className={`font-display font-bold tracking-tight text-slate-900 dark:text-white text-balance leading-[1.12] ${
                          isMobileFrame
                            ? 'text-[28px]'
                            : isTabletFrame
                            ? 'text-[34px]'
                            : 'text-[40px]'
                        }`}
                      >
                        La gestion complète de votre bureau de change, du guichet à la BCC.
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-[54ch]">
                        ChangeFlow centralise vos conversions USD / CDF, le contrôle de caisse et
                        de billetage, les reçus PDF A5 et la supervision de vos agences dans une
                        seule application sécurisée.
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <a
                          href="#mvp-demo"
                          className="brand-btn px-5 py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          Démarrer l’essai gratuit 14 jours
                        </a>
                        <a
                          href="#mvp-modules"
                          className="px-4 py-2.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          Explorer les écrans
                        </a>
                      </div>
                    </div>

                    <div className={`${isCompact ? '' : 'col-span-6'}`}>
                      <div className="relative h-full min-h-[240px] rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                        {!heroImgFailed ? (
                          <img
                            src={heroKinshasaImg}
                            alt="Guichet moderne de bureau de change à Kinshasa"
                            referrerPolicy="no-referrer"
                            onError={() => setHeroImgFailed(true)}
                            className="w-full h-full object-cover object-left"
                          />
                        ) : (
                          <div className="w-full h-full brand-bg-banner flex items-center justify-center text-white font-display font-bold text-xl">
                            ChangeFlow RDC
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                        <div className="absolute bottom-4 left-4 right-4 text-white flex flex-wrap items-end justify-between gap-2">
                          <div>
                            <p className="text-[11px] text-white/80">
                              Conçu pour la réalité terrain en RDC
                            </p>
                            <p className="font-display text-sm font-bold">
                              USD · CDF · Mobile Money · Rapports Z
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4 indicateurs sobres sous le Hero */}
                  <div
                    className={`mt-10 pt-8 border-t border-slate-100 dark:border-slate-800 grid gap-6 ${
                      isMobileFrame ? 'grid-cols-2' : 'grid-cols-4'
                    }`}
                  >
                    {[
                      { val: '14 jours', label: 'Essai gratuit sans carte bancaire' },
                      { val: 'USD & CDF', label: 'Tarification locale native' },
                      { val: 'QR · PIN · Email', label: 'Accès séparés par rôle' },
                      { val: '100 % isolé', label: 'Données étanches par bureau' },
                    ].map((kpi) => (
                      <div key={kpi.val}>
                        <p className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                          {kpi.val}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {kpi.label}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* 3. Visite interactive des modules MVP */}
                <section
                  id="mvp-modules"
                  className={`${
                    isMobileFrame ? 'px-4 py-8' : 'px-6 lg:px-10 py-12'
                  } bg-[#F9F9F9] dark:bg-[#14171D] border-b border-slate-100 dark:border-slate-800 space-y-6`}
                >
                  <div className="max-w-2xl">
                    <h3 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                      Les 5 écrans clés à présenter dans votre MVP
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Cliquez sur un module pour afficher son aperçu produit prêt à être capturé
                      ou montré en démonstration.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-xl w-fit max-w-full overflow-x-auto">
                    {MODULE_SHOTS.map((shot) => {
                      const active = shot.id === activeShot;
                      return (
                        <button
                          key={shot.id}
                          type="button"
                          onClick={() => setActiveShot(shot.id)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'brand-btn'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {shot.num}. {shot.label}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className={`grid gap-6 items-stretch ${
                      isCompact ? 'grid-cols-1' : 'grid-cols-12'
                    }`}
                  >
                    <div className={`${isCompact ? '' : 'col-span-5'} flex flex-col gap-4`}>
                      <div className="space-y-2.5">
                        <p className="text-xs font-semibold brand-text">
                          Module {activeShotMeta.num} · {activeShotMeta.label}
                        </p>
                        <h4 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                          {activeShotMeta.title}
                        </h4>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {activeShotMeta.description}
                        </p>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                          {activeShotMeta.highlight}
                        </p>
                      </div>
                      {renderModulePreview(activeShot)}
                    </div>

                    <div className={`${isCompact ? '' : 'col-span-7'}`}>
                      <div className="relative h-full min-h-[260px] rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                        <img
                          src={activeShotMeta.imageSrc}
                          alt={activeShotMeta.imageAlt}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
                        <div className="absolute bottom-4 left-4 right-4 text-white flex flex-wrap items-end justify-between gap-2">
                          <p className="text-xs font-medium text-white/90">
                            {activeShotMeta.imageAlt}
                          </p>
                          <span className="text-[11px] font-mono-tabular text-white/75">
                            {activeShotMeta.num} / 05
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Galerie photo Bento des 5 situations terrain */}
                  <div className="pt-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        Galerie photo de la vitrine (cliquez pour ouvrir le module)
                      </h4>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        5 visuels haute résolution intégrés
                      </span>
                    </div>
                    <div
                      className={`grid gap-3 ${
                        isMobileFrame
                          ? 'grid-cols-1'
                          : isTabletFrame
                          ? 'grid-cols-2'
                          : 'grid-cols-5'
                      }`}
                    >
                      {MODULE_SHOTS.map((shot) => {
                        const isSelected = shot.id === activeShot;
                        return (
                          <button
                            key={shot.id}
                            type="button"
                            onClick={() => setActiveShot(shot.id)}
                            className={`group text-left rounded-xl overflow-hidden border transition-all cursor-pointer bg-white dark:bg-[#191D24] ${
                              isSelected
                                ? 'border-slate-900 dark:border-white ring-2 ring-slate-900/10 dark:ring-white/15'
                                : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                            }`}
                          >
                            <div className="aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-900">
                              <img
                                src={shot.imageSrc}
                                alt={shot.imageAlt}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.04]"
                              />
                            </div>
                            <div className="px-3 py-2">
                              <p className="text-[10px] font-mono-tabular text-slate-500">
                                {shot.num}
                              </p>
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {shot.label}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* 4. Tarifs RDC USD / CDF */}
                <section
                  id="mvp-tarifs"
                  className={`${
                    isMobileFrame ? 'px-4 py-8' : 'px-6 lg:px-10 py-12'
                  } border-b border-slate-100 dark:border-slate-800 space-y-6`}
                >
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <h3 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                        Formules adaptées à la RDC
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Démarrez en Mono-Shop ou en réseau Multi-Zones. Activation par M-Pesa,
                        Airtel Money, Orange Money ou virement.
                      </p>
                    </div>

                    <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                      {(['USD', 'CDF'] as const).map((cur) => (
                        <button
                          key={cur}
                          type="button"
                          onClick={() => setCurrency(cur)}
                          className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                            currency === cur
                              ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                              : 'text-slate-500'
                          }`}
                        >
                          {cur}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    className={`grid gap-4 ${
                      isCompact ? 'grid-cols-1' : 'grid-cols-3'
                    }`}
                  >
                    {PLANS_RDC.map((plan) => (
                      <div
                        key={plan.id}
                        className={`rounded-2xl border p-5 flex flex-col gap-4 ${
                          plan.featured
                            ? 'border-slate-900 dark:border-white bg-slate-50/70 dark:bg-slate-900/50'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#191D24]'
                        }`}
                      >
                        <div>
                          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {plan.audience}
                          </p>
                          <h4 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                            {plan.name}
                          </h4>
                          <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-2">
                            {formatPrice(plan.usdMonthly, plan.cdfMonthly)}
                            <span className="text-xs font-sans font-normal text-slate-500">
                              {' '}
                              / mois
                            </span>
                          </p>
                          <p className="text-xs font-semibold brand-text mt-1">{plan.quota}</p>
                        </div>

                        <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 flex-1">
                          {plan.features.map((feat) => (
                            <li key={feat} className="flex items-start gap-2">
                              <Check className="w-3.5 h-3.5 brand-text shrink-0 mt-0.5" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>

                        <a
                          href="#mvp-demo"
                          className={`h-9 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors ${
                            plan.featured
                              ? 'brand-btn'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          Choisir {plan.name}
                        </a>
                      </div>
                    ))}
                  </div>
                </section>

                {/* 5. Sécurité & Déploiement */}
                <section
                  id="mvp-securite"
                  className={`${
                    isMobileFrame ? 'px-4 py-8' : 'px-6 lg:px-10 py-10'
                  } bg-[#F9F9F9] dark:bg-[#14171D] border-b border-slate-100 dark:border-slate-800`}
                >
                  <div
                    className={`grid gap-6 ${
                      isCompact ? 'grid-cols-1' : 'grid-cols-3'
                    }`}
                  >
                    {[
                      {
                        num: '01.',
                        title: 'Données strictement cloisonnées',
                        text: 'Chaque organisation dispose de ses propres caisses, taux, clients et rapports, totalement isolés des autres bureaux.',
                      },
                      {
                        num: '02.',
                        title: 'Sauvegardes automatiques',
                        text: 'Copie quotidienne vérifiée avec rétention de 14 sauvegardes téléchargeables depuis l’espace d’administration.',
                      },
                      {
                        num: '03.',
                        title: 'SaaS ou Mono-Shop autonome',
                        text: 'Déployez en mode multi-abonnés ouvert ou en installation dédiée à un seul bureau à Kinshasa sans changer de code.',
                      },
                    ].map((pillar) => (
                      <div key={pillar.num} className="space-y-1.5">
                        <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {pillar.num} {pillar.title}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {pillar.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* 6. Capture de contact / Demande de démo */}
                <section
                  id="mvp-demo"
                  className={`${
                    isMobileFrame ? 'px-4 py-8' : 'px-6 lg:px-10 py-12'
                  }`}
                >
                  <div
                    className={`grid gap-8 items-start ${
                      isCompact ? 'grid-cols-1' : 'grid-cols-12'
                    }`}
                  >
                    <div className={`${isCompact ? '' : 'col-span-5'} space-y-2`}>
                      <h3 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                        Planifier une démonstration
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        Formulaire d’aperçu pour votre future vitrine commerciale (validation
                        locale incluse, aucun envoi réel dans cette simulation).
                      </p>
                    </div>

                    <div className={`${isCompact ? '' : 'col-span-7'}`}>
                      {leadSent ? (
                        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 space-y-2">
                          <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                            Demande enregistrée (aperçu)
                          </p>
                          <p className="text-xs text-emerald-700 dark:text-emerald-400">
                            Merci {leadName}. Nous vous recontacterons sur {leadContact} pour
                            configurer votre espace{' '}
                            {leadType === 'MONO' ? 'Mono-Shop' : 'Multi-Zones'}.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setLeadSent(false);
                              setLeadName('');
                              setLeadContact('');
                            }}
                            className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 underline cursor-pointer pt-1"
                          >
                            Tester avec une autre demande
                          </button>
                        </div>
                      ) : (
                        <form onSubmit={handleLeadSubmit} className="space-y-3">
                          <div
                            className={`grid gap-3 ${
                              isMobileFrame ? 'grid-cols-1' : 'grid-cols-2'
                            }`}
                          >
                            <input
                              type="text"
                              value={leadName}
                              onChange={(e) => setLeadName(e.target.value)}
                              placeholder="Nom ou bureau de change"
                              className="h-10 px-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                            />
                            <input
                              type="text"
                              value={leadContact}
                              onChange={(e) => setLeadContact(e.target.value)}
                              placeholder="Email ou WhatsApp (+243…)"
                              className="h-10 px-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
                              <button
                                type="button"
                                onClick={() => setLeadType('MONO')}
                                className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                                  leadType === 'MONO'
                                    ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                                    : 'text-slate-500'
                                }`}
                              >
                                Mono-Shop (1 agence)
                              </button>
                              <button
                                type="button"
                                onClick={() => setLeadType('MULTI')}
                                className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                                  leadType === 'MULTI'
                                    ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                                    : 'text-slate-500'
                                }`}
                              >
                                Multi-Zones (réseau)
                              </button>
                            </div>
                            <button
                              type="submit"
                              className="brand-btn px-5 py-2.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Demander une démo
                            </button>
                          </div>
                          {leadError && (
                            <p role="alert" className="text-xs font-medium text-rose-600">
                              {leadError}
                            </p>
                          )}
                        </form>
                      )}
                    </div>
                  </div>
                </section>

                {/* 7. Pied de page sobre */}
                <footer
                  className={`${
                    isMobileFrame ? 'px-4 py-5' : 'px-6 lg:px-10 py-6'
                  } border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400`}
                >
                  <div className="inline-flex items-center gap-2">
                    <ChangeFlowLogo
                      sizeClassName="w-6 h-6"
                      variant="surface"
                      className="rounded-md p-0.5 shadow-none"
                    />
                    <span className="font-display font-bold text-slate-800 dark:text-slate-200">
                      ChangeFlow
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Kinshasa, RDC</span>
                  </div>
                  <span>Plateforme SaaS & Mono-Shop pour bureaux de change</span>
                </footer>
              </div>
            )}
          </div>
        </>
      )}

      {subMode === 'guide' && (
        <div className="space-y-6">
          {/* Formats par support */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FORMAT_SPECS.map((spec) => (
              <div
                key={spec.support}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E222A] p-5 space-y-1.5"
              >
                <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {spec.support}
                </p>
                <p className="font-mono-tabular text-xs font-semibold brand-text">{spec.ratio}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                  {spec.useCase}
                </p>
              </div>
            ))}
          </div>

          {/* Plan des 6 captures recommandées */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E222A] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Les 6 captures recommandées pour exposer votre MVP
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Prêt pour site web, pitch, flyers et réseaux
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-5 font-semibold">N°</th>
                    <th className="py-3 px-5 font-semibold">Écran à capturer</th>
                    <th className="py-3 px-5 font-semibold">Où le trouver</th>
                    <th className="py-3 px-5 font-semibold">Message clé</th>
                    <th className="py-3 px-5 font-semibold">Formats conseillés</th>
                    <th className="py-3 px-5 font-semibold">Cible</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {CAPTURE_GUIDE.map((item) => (
                    <tr
                      key={item.order}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3.5 px-5 font-mono-tabular font-semibold brand-text">
                        {item.order}
                      </td>
                      <td className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white">
                        <div className="flex items-center gap-3">
                          <img
                            src={item.imageSrc}
                            alt={item.screenName}
                            referrerPolicy="no-referrer"
                            className="w-14 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                          <span>{item.screenName}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-slate-500 dark:text-slate-400">
                        {item.whereInApp}
                      </td>
                      <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300 max-w-xs">
                        {item.sellingPoint}
                      </td>
                      <td className="py-3.5 px-5 font-mono-tabular text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {item.formats}
                      </td>
                      <td className="py-3.5 px-5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {item.audience}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
