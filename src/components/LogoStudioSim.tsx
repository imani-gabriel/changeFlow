import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  Check,
  Coins,
  KeyRound,
  Mail,
  Moon,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sun,
  TrendingUp,
  UserCheck,
  Users,
  Vault,
} from 'lucide-react';
import { useState } from 'react';
import firstLogoMark from '../assets/images/changeflow_logo_mark_1798129293598.jpg';
import { BRAND_THEMES, type BrandThemeId } from '../utils/brandTheme';

interface LogoStudioSimProps {
  activeTheme: BrandThemeId;
  onApplyTheme: (theme: BrandThemeId) => void;
}

interface ThemeVisualStyle {
  bannerGradientClass: string;
  sidebarGradientClass: string;
  accentTextClass: string;
  accentButtonClass: string;
  progressGradientClass: string;
  signatureTextClass: string;
  darkSplashBgClass: string;
}

const THEME_VISUALS: Record<BrandThemeId, ThemeVisualStyle> = {
  cobalt: {
    bannerGradientClass: 'bg-gradient-to-r from-[#1EA8E7] to-[#1662D4]',
    sidebarGradientClass: 'bg-gradient-to-b from-[#1EA8E7] via-[#1B84E7] to-[#1662D4]',
    accentTextClass: 'text-[#1EA8E7]',
    accentButtonClass: 'bg-[#1EA8E7] hover:bg-[#1793CE] text-white',
    progressGradientClass: 'bg-gradient-to-r from-[#1662D4] via-[#1EA8E7] to-[#10B981]',
    signatureTextClass: 'text-[#1662D4] dark:text-[#4BB8F0]',
    darkSplashBgClass: 'bg-[#0F1318]',
  },
  emeraude: {
    bannerGradientClass: 'bg-gradient-to-r from-[#065F46] to-[#047857]',
    sidebarGradientClass: 'bg-gradient-to-b from-[#064E3B] via-[#065F46] to-[#047857]',
    accentTextClass: 'text-[#065F46] dark:text-emerald-400',
    accentButtonClass: 'bg-[#065F46] hover:bg-[#047857] text-white',
    progressGradientClass: 'bg-gradient-to-r from-[#065F46] via-[#C59B27] to-[#10B981]',
    signatureTextClass: 'text-[#065F46] dark:text-emerald-400',
    darkSplashBgClass: 'bg-[#071914]',
  },
  indigo: {
    bannerGradientClass: 'bg-gradient-to-r from-[#0B132B] to-[#1C2541]',
    sidebarGradientClass: 'bg-gradient-to-b from-[#0B132B] via-[#121D3A] to-[#1C2541]',
    accentTextClass: 'text-[#0284C7] dark:text-[#38BDF8]',
    accentButtonClass: 'bg-[#0B132B] hover:bg-[#1C2541] text-white',
    progressGradientClass: 'bg-gradient-to-r from-[#38BDF8] via-[#7DD3FC] to-[#FFFFFF]',
    signatureTextClass: 'text-[#38BDF8]',
    darkSplashBgClass: 'bg-[#0B132B]',
  },
};

const MOCK_NAV_ITEMS = [
  { label: 'Tableau de bord', icon: BarChart3, active: true },
  { label: 'Guichet / Caisse', icon: ArrowLeftRight, active: false },
  { label: 'Trésorerie & Coffre', icon: Vault, active: false },
  { label: "Taux d'échange", icon: TrendingUp, active: false },
  { label: 'Devises', icon: Coins, active: false },
  { label: 'Mon Shop', icon: Building2, active: false },
  { label: 'Utilisateurs', icon: Users, active: false },
];

export function LogoStudioSim({ activeTheme, onApplyTheme }: LogoStudioSimProps) {
  const [previewThemeId, setPreviewThemeId] = useState<BrandThemeId>(activeTheme);
  const [splashDark, setSplashDark] = useState<boolean>(
    BRAND_THEMES.find((t) => t.id === activeTheme)?.splashDarkPreferred ?? false
  );
  const [replayKey, setReplayKey] = useState<number>(0);

  const selectedTheme =
    BRAND_THEMES.find((item) => item.id === previewThemeId) ?? BRAND_THEMES[0];
  const visual = THEME_VISUALS[selectedTheme.id];
  const isApplied = activeTheme === selectedTheme.id;

  const handleSelectTheme = (id: BrandThemeId) => {
    setPreviewThemeId(id);
    const meta = BRAND_THEMES.find((t) => t.id === id);
    setSplashDark(Boolean(meta?.splashDarkPreferred));
    setReplayKey((prev) => prev + 1);
  };

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Thèmes ChangeFlow (Logo officiel conservé)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Le premier logo officiel est conservé sur les 3 thèmes :{' '}
            <strong>Cobalt & Ciel (Actuel)</strong>, <strong>Émeraude & Or</strong> et{' '}
            <strong>Indigo & Cyan</strong>. Testez chaque ambiance ci-dessous puis cliquez sur{' '}
            <strong>Appliquer ce thème</strong> pour le sauvegarder dans toute l’application.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSplashDark((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E222A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {splashDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {splashDark ? 'Fond clair' : 'Fond sombre'}
          </button>
          <button
            type="button"
            onClick={() => setReplayKey((prev) => prev + 1)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E222A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Rejouer le chargement
          </button>
        </div>
      </div>

      {/* Sélecteur des 3 thèmes avec le premier logo conservé */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {BRAND_THEMES.map((theme) => {
          const isSelected = theme.id === selectedTheme.id;
          const isLive = theme.id === activeTheme;
          const themeVisual = THEME_VISUALS[theme.id];
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => handleSelectTheme(theme.id)}
              className={`text-left rounded-2xl border p-5 transition-all cursor-pointer flex flex-col gap-4 bg-white dark:bg-[#1E222A] ${
                isSelected
                  ? 'border-slate-900 dark:border-white ring-2 ring-slate-900/10 dark:ring-white/15 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  {theme.badge}
                  {isLive ? ' · Actif' : ''}
                </span>
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {theme.swatchHexes.map((hex) => (
                    <span
                      key={hex}
                      className="w-3 h-3 rounded-full border border-slate-200 dark:border-slate-700"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div
                className={`rounded-xl px-4 py-4 flex items-center gap-3.5 ${themeVisual.bannerGradientClass}`}
              >
                <div className="w-12 h-12 rounded-xl bg-white p-1 overflow-hidden shrink-0 shadow-xs">
                  <img
                    src={firstLogoMark}
                    alt="Logo officiel ChangeFlow"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0 text-white">
                  <p className="font-display text-sm font-bold leading-tight truncate">
                    ChangeFlow
                  </p>
                  <p className="text-[11px] text-white/85 mt-0.5 truncate">{theme.name}</p>
                </div>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {theme.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Barre d'application directe */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#1E222A]">
        <div className="text-xs text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-white">
            Aperçu sélectionné : {selectedTheme.name} ({selectedTheme.badge})
          </span>
          <span className="mx-2 text-slate-300 dark:text-slate-700" aria-hidden="true">
            ·
          </span>
          <span>Même logo officiel appliqué sur tous les écrans</span>
        </div>
        <button
          type="button"
          onClick={() => onApplyTheme(selectedTheme.id)}
          disabled={isApplied}
          className={`inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-default ${
            isApplied
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              : visual.accentButtonClass
          }`}
        >
          {isApplied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              Thème actif dans l’application
            </>
          ) : (
            <>Appliquer le thème {selectedTheme.shortLabel}</>
          )}
        </button>
      </div>

      {/* 3 Maquettes interactives côte à côte */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* 1. Aperçu Écran de lancement */}
        <section className="lg:col-span-4 flex flex-col">
          <div className="flex items-center justify-between mb-2.5 px-1">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              1. Écran de lancement
            </h2>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {splashDark ? 'Sombre' : 'Clair'}
            </span>
          </div>

          <div
            key={`splash-${selectedTheme.id}-${replayKey}-${splashDark ? 'd' : 'l'}`}
            className={`flex-1 min-h-[430px] rounded-2xl border overflow-hidden flex flex-col items-center justify-between px-6 py-8 transition-colors ${
              splashDark
                ? `${visual.darkSplashBgClass} border-slate-800 text-white`
                : 'bg-white border-slate-200/80 text-slate-900'
            }`}
          >
            <div className="h-4" aria-hidden="true" />

            <div className="flex flex-col items-center">
              <div
                className={`cf-splash-logo-in w-24 h-24 rounded-3xl bg-white p-1.5 overflow-hidden flex items-center justify-center shadow-[0_12px_32px_rgba(15,23,42,0.18)] ring-1 ${
                  splashDark ? 'ring-white/15' : 'ring-slate-100'
                }`}
              >
                <img
                  src={firstLogoMark}
                  alt="Logo officiel ChangeFlow"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
              <p
                className={`cf-splash-text-in mt-5 font-display text-xl font-bold tracking-tight ${
                  splashDark ? 'text-white' : 'text-slate-900'
                }`}
              >
                ChangeFlow
              </p>
              <div
                className={`mt-5 w-32 h-[3px] rounded-full overflow-hidden ${
                  splashDark ? 'bg-white/15' : 'bg-slate-100'
                }`}
              >
                <div
                  className={`cf-splash-progress h-full w-full origin-left ${visual.progressGradientClass}`}
                />
              </div>
            </div>

            <div className="cf-splash-text-in text-center">
              <p className="text-[10px] font-medium opacity-55">Bureau de Change</p>
              <p
                className={`font-display text-xs font-semibold tracking-wide mt-0.5 ${visual.signatureTextClass}`}
              >
                ChangeFlow · RDC
              </p>
            </div>
          </div>
        </section>

        {/* 2. Aperçu Page de connexion */}
        <section className="lg:col-span-4 flex flex-col">
          <div className="flex items-center justify-between mb-2.5 px-1">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              2. Page de connexion
            </h2>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              PIN / QR / Email
            </span>
          </div>

          <div className="flex-1 min-h-[430px] rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-[#F9F9F9] dark:bg-[#14171D] p-5 flex items-center justify-center">
            <div className="w-full max-w-[300px] bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
              <div
                className={`px-4 py-4 text-white flex items-center gap-3 ${visual.bannerGradientClass}`}
              >
                <div className="w-10 h-10 rounded-xl bg-white p-0.5 overflow-hidden shrink-0 ring-1 ring-white/20">
                  <img
                    src={firstLogoMark}
                    alt="Logo officiel ChangeFlow"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-base font-bold leading-tight">ChangeFlow</p>
                  <p className="text-[10px] text-white/85 truncate mt-0.5">
                    Bureau de Change · RDC
                  </p>
                </div>
              </div>

              <div className="p-4 space-y-3">
                <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-[10px] font-semibold">
                  <span
                    className={`py-1.5 rounded-md bg-white dark:bg-[#1E222A] text-center shadow-xs inline-flex items-center justify-center gap-0.5 ${visual.accentTextClass}`}
                  >
                    <UserCheck className="w-2.5 h-2.5" />
                    PIN
                  </span>
                  <span className="py-1.5 text-center text-slate-500 inline-flex items-center justify-center gap-0.5">
                    <QrCode className="w-2.5 h-2.5" />
                    QR
                  </span>
                  <span className="py-1.5 text-center text-slate-500 inline-flex items-center justify-center gap-0.5">
                    <Mail className="w-2.5 h-2.5" />
                    Email
                  </span>
                  <span className="py-1.5 text-center text-slate-500 inline-flex items-center justify-center gap-0.5">
                    <ShieldCheck className="w-2.5 h-2.5" />
                    Gérant
                  </span>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/60 flex items-center text-[11px] text-slate-400">
                    k.mutombo
                  </div>
                  <div className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/60 flex items-center gap-2 text-[11px] text-slate-400 font-mono-tabular">
                    <KeyRound className="w-3 h-3" />
                    ••••
                  </div>
                </div>

                <div
                  className={`h-9 rounded-lg flex items-center justify-center text-xs font-semibold transition-colors ${visual.accentButtonClass}`}
                >
                  Ouvrir mon guichet
                </div>

                <p className="text-[10px] text-center text-slate-400 pt-1">
                  Essai gratuit 14 jours · Mono-Shop & Multi-Zones
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Aperçu Menu latéral */}
        <section className="lg:col-span-4 flex flex-col">
          <div className="flex items-center justify-between mb-2.5 px-1">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              3. Menu latéral
            </h2>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Navigation principale
            </span>
          </div>

          <div className="flex-1 min-h-[430px] rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-[#F9F9F9] dark:bg-[#14171D] overflow-hidden flex">
            {/* Barre latérale simulée */}
            <div
              className={`w-[210px] shrink-0 text-white flex flex-col ${visual.sidebarGradientClass}`}
            >
              <div className="h-14 px-4 flex items-center gap-2.5 border-b border-white/15">
                <div className="w-8 h-8 rounded-lg bg-white p-0.5 overflow-hidden shrink-0 ring-1 ring-white/15">
                  <img
                    src={firstLogoMark}
                    alt="Logo officiel ChangeFlow"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="font-display text-sm font-bold tracking-tight whitespace-nowrap">
                  ChangeFlow
                </span>
              </div>

              <div className="px-3 py-3 border-b border-white/15">
                <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg bg-white/10">
                  <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center font-display text-[10px] font-bold">
                    IK
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold truncate">I. Kalumuna</p>
                    <p className="text-[9px] text-white/75 truncate">ADMIN · Gombe</p>
                  </div>
                </div>
              </div>

              <div className="p-2.5 space-y-1 flex-1">
                {MOCK_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[11px] ${
                        item.active
                          ? 'bg-white/20 font-semibold text-white'
                          : 'text-white/80 font-medium'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Aperçu espace principal adjacent */}
            <div className="flex-1 p-4 space-y-3 min-w-0">
              <div className="h-6 rounded-md bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 px-2.5 flex items-center text-[10px] text-slate-400 truncate">
                Analytique / Tableau de bord
              </div>
              <div className="rounded-xl bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 p-3 space-y-1.5">
                <p className="text-[10px] text-slate-400">Volume jour</p>
                <p className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                  18 450 USD
                </p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 p-3 space-y-1.5">
                <p className="text-[10px] text-slate-400">Taux USD / CDF</p>
                <p className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                  2 800,00
                </p>
              </div>
              <div
                className={`h-8 rounded-lg flex items-center justify-center text-[10px] font-semibold ${visual.accentButtonClass}`}
              >
                Nouveau change
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
