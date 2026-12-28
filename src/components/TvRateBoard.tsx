import { ArrowLeft, Maximize2, Minimize2, RefreshCw, Tv } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ApiService } from '../services/api';
import type { TvDisplayPayload } from '../types/exchange';
import { formatDateTimeFr } from '../utils/format';

const TV_RATES_CACHE_KEY = 'changeflow_last_tv_rates_v1';

interface CachedTvPayload {
  saved_at: string;
  payload: TvDisplayPayload;
}

function readCachedTvPayload(): CachedTvPayload | null {
  try {
    const raw = window.localStorage.getItem(TV_RATES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedTvPayload;
    if (!parsed?.payload || !parsed?.saved_at) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface TvRateBoardProps {
  isAuthenticated: boolean;
  onExit: () => void;
}

export function TvRateBoard({ isAuthenticated, onExit }: TvRateBoardProps) {
  const [data, setData] = useState<TvDisplayPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offlineSavedAt, setOfflineSavedAt] = useState<string | null>(null);
  const [clock, setClock] = useState(() => new Date());
  const [isFullscreen, setIsFullscreen] = useState(false);

  const loadBoard = useCallback(async () => {
    try {
      const payload = await ApiService.getTvDisplay();
      setData(payload);
      setError(null);
      setOfflineSavedAt(null);
      try {
        window.localStorage.setItem(
          TV_RATES_CACHE_KEY,
          JSON.stringify({ saved_at: new Date().toISOString(), payload })
        );
      } catch {
        // ignore storage quota errors
      }
    } catch (err) {
      const cached = readCachedTvPayload();
      if (cached) {
        setData(cached.payload);
        setOfflineSavedAt(cached.saved_at);
        setError(null);
      } else {
        setError((err as Error).message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoard();
    const refreshId = window.setInterval(loadBoard, 30000);
    const clockId = window.setInterval(() => setClock(new Date()), 1000);
    return () => {
      window.clearInterval(refreshId);
      window.clearInterval(clockId);
    };
  }, [loadBoard]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore fullscreen restrictions in iframe
    }
  };

  const formattedClock = new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(clock);

  const formattedDate = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(clock);

  const shop = data?.shop;

  return (
    <div className="min-h-screen flex flex-col bg-[#0B1220] text-slate-100">
      {/* Bandeau supérieur */}
      <header className="px-6 sm:px-10 py-5 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-6 bg-[#0F172A]">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <Tv className="w-6 h-6 text-[#38BDF8] shrink-0" />
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white truncate">
              {shop?.nom_commercial || 'ChangeFlow'}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {[
              shop?.forme_juridique ? `${shop.forme_juridique}` : '',
              shop?.ville || 'RDC',
              shop?.agrement_bcc ? `Agrément BCC : ${shop.agrement_bcc}` : '',
              shop?.rccm ? `RCCM : ${shop.rccm}` : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>

        <div className="flex items-center gap-6 shrink-0">
          <div className="text-right">
            <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-white leading-none">
              {formattedClock}
            </p>
            <p className="text-xs text-slate-400 capitalize mt-1">{formattedDate}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadBoard}
              aria-label="Actualiser les cours"
              className="p-2.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Quitter plein écran' : 'Plein écran'}
              className="p-2.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {isAuthenticated ? 'Retour gestion' : 'Accès opérateur'}
            </button>
          </div>
        </div>
      </header>

      {/* Bandeau hors-ligne lorsque les derniers taux connus sont affichés */}
      {offlineSavedAt && (
        <div
          role="status"
          className="bg-amber-600/95 text-white px-6 sm:px-10 py-2 text-xs font-semibold text-center"
        >
          Mode hors ligne — Affichage des derniers taux publics enregistrés le{' '}
          {formatDateTimeFr(offlineSavedAt)}.
        </div>
      )}

      {/* Zone centrale : Tableau des cours */}
      <main className="flex-1 px-6 sm:px-10 py-8 flex flex-col justify-center max-w-[1440px] w-full mx-auto">
        {loading ? (
          <p className="text-center text-sm text-slate-400">Chargement des taux du jour...</p>
        ) : error ? (
          <div className="max-w-lg mx-auto rounded-xl border border-rose-800 bg-rose-950/50 p-6 text-center text-sm text-rose-300">
            {error}
          </div>
        ) : !data?.actif ? (
          <div className="max-w-lg mx-auto rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center space-y-2">
            <h2 className="font-display text-xl font-bold text-white">
              Affichage Écran TV désactivé
            </h2>
            <p className="text-sm text-slate-400">
              Activez le module « Tableau des Cours Écran TV » dans Mon Shop & Modules pour publier
              vos taux en grand format.
            </p>
          </div>
        ) : data.taux.length === 0 ? (
          <div className="max-w-lg mx-auto rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center text-sm text-slate-400">
            Aucun taux actif configuré pour le moment.
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
                Cours de Change Officiels au Guichet
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                Actualisation automatique toutes les 30 secondes · Écart indicatif achat/vente :{' '}
                <span className="font-mono-tabular text-slate-200">{data.spread_pct} %</span>
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0F172A] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/90 text-xs sm:text-sm font-semibold text-slate-400">
                      <th className="py-4 px-6 sm:px-8">Paire de devises</th>
                      <th className="py-4 px-6 text-right text-emerald-400">Nous achetons</th>
                      <th className="py-4 px-6 text-right text-[#38BDF8]">Cours indicatif</th>
                      <th className="py-4 px-6 text-right text-amber-300">Nous vendons</th>
                      <th className="py-4 px-6 sm:px-8 text-right">Date d'effet</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {data.taux.map((rate) => (
                      <tr key={rate.id_taux} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-5 px-6 sm:px-8">
                          <p className="font-display text-lg sm:text-2xl font-bold text-white whitespace-nowrap">
                            1 {rate.code_source} <span className="text-slate-500 mx-1">→</span>{' '}
                            {rate.code_cible}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {rate.nom_source} vers {rate.nom_cible}
                          </p>
                        </td>
                        <td className="py-5 px-6 text-right font-mono-tabular text-lg sm:text-2xl font-bold text-emerald-400 whitespace-nowrap">
                          {rate.taux_achat}{' '}
                          <span className="text-xs sm:text-sm font-normal text-emerald-500/80">
                            {rate.code_cible}
                          </span>
                        </td>
                        <td className="py-5 px-6 text-right font-mono-tabular text-lg sm:text-2xl font-semibold text-[#38BDF8] whitespace-nowrap">
                          {rate.taux_indicatif}{' '}
                          <span className="text-xs sm:text-sm font-normal text-sky-400/75">
                            {rate.code_cible}
                          </span>
                        </td>
                        <td className="py-5 px-6 text-right font-mono-tabular text-lg sm:text-2xl font-bold text-amber-300 whitespace-nowrap">
                          {rate.taux_vente}{' '}
                          <span className="text-xs sm:text-sm font-normal text-amber-400/80">
                            {rate.code_cible}
                          </span>
                        </td>
                        <td className="py-5 px-6 sm:px-8 text-right font-mono-tabular text-xs sm:text-sm text-slate-400 whitespace-nowrap">
                          {formatDateTimeFr(rate.date_effet)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Bandeau inférieur : Message informatif & Horaires */}
      <footer className="px-6 sm:px-10 py-4 border-t border-slate-800 bg-[#0F172A] flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm">
        <p className="text-slate-200 font-medium">
          {data?.message_defilant ||
            'Bienvenue au bureau de change — Vérifiez vos billets et exigez votre reçu officiel.'}
        </p>
        <p className="text-slate-400 whitespace-nowrap">
          {[shop?.horaires, shop?.telephone].filter(Boolean).join(' · ')}
        </p>
      </footer>
    </div>
  );
}
