import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type { Devise, TauxEchange } from '../types/exchange';
import { formatDateTimeFr } from '../utils/format';

interface RateManagerProps {
  prefillSourceId?: number;
  prefillTargetId?: number;
}

function getLocalDatetimeInputNow(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}`;
}

export function RateManager({ prefillSourceId, prefillTargetId }: RateManagerProps) {
  const [devises, setDevises] = useState<Devise[]>([]);
  const [history, setHistory] = useState<TauxEchange[]>([]);
  const [viewMode, setViewMode] = useState<'actifs' | 'historique'>('historique');
  const [filterPairSource, setFilterPairSource] = useState<string>('');
  const [filterPairTarget, setFilterPairTarget] = useState<string>('');

  const [sourceId, setSourceId] = useState<number>(0);
  const [targetId, setTargetId] = useState<number>(0);
  const [rateValue, setRateValue] = useState<string>('');
  const [dateEffet, setDateEffet] = useState<string>(getLocalDatetimeInputNow());

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [devList, rateList] = await Promise.all([
        ApiService.getDevises(false),
        ApiService.getRateHistory({
          source: filterPairSource ? Number(filterPairSource) : undefined,
          cible: filterPairTarget ? Number(filterPairTarget) : undefined,
        }),
      ]);
      setDevises(devList);
      setHistory(rateList);

      if (devList.length >= 2) {
        setSourceId((prev) => {
          if (prefillSourceId && devList.some((d) => d.id_devise === prefillSourceId)) {
            return prefillSourceId;
          }
          return prev || devList[0].id_devise;
        });
        setTargetId((prev) => {
          if (prefillTargetId && devList.some((d) => d.id_devise === prefillTargetId)) {
            return prefillTargetId;
          }
          return prev || devList[1].id_devise;
        });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [filterPairSource, filterPairTarget, prefillSourceId, prefillTargetId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const created = await ApiService.createRate({
        id_devise_source: sourceId,
        id_devise_cible: targetId,
        taux_conversion: rateValue,
        date_effet: dateEffet,
      });
      setRateValue('');
      setDateEffet(getLocalDatetimeInputNow());
      setSuccessMsg(
        `Nouveau taux #${created.id_taux} enregistré (${created.code_source} → ${created.code_cible} = ${created.taux_conversion}).`
      );
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const displayedRates =
    viewMode === 'actifs' ? history.filter((r) => r.est_actif_actuellement) : history;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Gestion des Taux d'Échange
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Historisation stricte : chaque nouveau taux s'ajoute avec sa date d'effet sans altérer les taux
          archivés.
        </p>
      </div>

      {/* Formulaire d'ajout de taux */}
      <form
        onSubmit={handleSubmit}
        className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Publier un nouveau taux d'échange
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Format décimal exact à 6 décimales (ex: 0.000357 ou 2800.000000)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="rate-source"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Devise Source
            </label>
            <select
              id="rate-source"
              value={sourceId}
              onChange={(e) => setSourceId(Number(e.target.value))}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            >
              {devises.map((d) => (
                <option key={d.id_devise} value={d.id_devise}>
                  {d.code_devise} — {d.nom_devise}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="rate-target"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Devise Cible
            </label>
            <select
              id="rate-target"
              value={targetId}
              onChange={(e) => setTargetId(Number(e.target.value))}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            >
              {devises.map((d) => (
                <option key={d.id_devise} value={d.id_devise}>
                  {d.code_devise} — {d.nom_devise}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="rate-value"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Taux de conversion
            </label>
            <input
              id="rate-value"
              type="text"
              inputMode="decimal"
              required
              value={rateValue}
              onChange={(e) => setRateValue(e.target.value)}
              placeholder="0.000357"
              className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>

          <div>
            <label
              htmlFor="rate-date"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Date d'effet
            </label>
            <input
              id="rate-date"
              type="datetime-local"
              value={dateEffet}
              onChange={(e) => setDateEffet(e.target.value)}
              className="w-full h-10 px-3 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>
        </div>

        {error && <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>}
        {successMsg && (
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">{successMsg}</p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-sky-600 hover:bg-sky-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {submitting ? 'Enregistrement...' : 'Ajouter ce taux'}
          </button>
        </div>
      </form>

      {/* Historique et Taux Actifs */}
      <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('historique')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === 'historique'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Historique complet ({history.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('actifs')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === 'actifs'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Taux actifs uniquement
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filtrer par devise source"
              value={filterPairSource}
              onChange={(e) => setFilterPairSource(e.target.value)}
              className="h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
            >
              <option value="">Source : Toutes</option>
              {devises.map((d) => (
                <option key={d.id_devise} value={d.id_devise}>
                  {d.code_devise}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrer par devise cible"
              value={filterPairTarget}
              onChange={(e) => setFilterPairTarget(e.target.value)}
              className="h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
            >
              <option value="">Cible : Toutes</option>
              {devises.map((d) => (
                <option key={d.id_devise} value={d.id_devise}>
                  {d.code_devise}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/60 dark:bg-slate-900/50">
                <th className="py-3 px-6">ID Taux</th>
                <th className="py-3 px-4">Paire</th>
                <th className="py-3 px-4 text-right">Taux de conversion</th>
                <th className="py-3 px-4">Date d'effet</th>
                <th className="py-3 px-6 text-right">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Chargement de l'historique des taux...
                  </td>
                </tr>
              ) : displayedRates.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    Aucun taux trouvé pour cette sélection.
                  </td>
                </tr>
              ) : (
                displayedRates.map((rate) => (
                  <tr
                    key={rate.id_taux}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-6 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                      #{rate.id_taux}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {rate.code_source} → {rate.code_cible}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {rate.taux_conversion}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTimeFr(rate.date_effet)}
                    </td>
                    <td className="py-3 px-6 text-right text-xs font-medium whitespace-nowrap">
                      {rate.est_actif_actuellement ? (
                        <span className="text-emerald-700 dark:text-emerald-400">En vigueur</span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">Historique archivé</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
