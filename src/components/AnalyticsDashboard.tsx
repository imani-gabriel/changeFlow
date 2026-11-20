import { ArrowRight, ArrowUpRight, Banknote, Printer, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ApiService } from '../services/api';
import type { DashboardSummary, TauxEchange, TransactionRecord } from '../types/exchange';
import { formatDateFr, formatDateTimeFr, formatMoney } from '../utils/format';

interface AnalyticsDashboardProps {
  onNavigateToCashier: (sourceId?: number, targetId?: number) => void;
  onNavigateToJournal: () => void;
  onOpenReceipt: (tx: TransactionRecord) => void;
}

export function AnalyticsDashboard({
  onNavigateToCashier,
  onNavigateToJournal,
  onOpenReceipt,
}: AnalyticsDashboardProps) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chartCurrency, setChartCurrency] = useState<string>('OPS');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const loadSummary = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await ApiService.getDashboardSummary();
      setSummary(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary();
  }, []);

  const chartOptions = useMemo(() => {
    if (!summary) return ['OPS'];
    const codes = summary.volumes_aujourd_hui.map((v) => v.code_devise);
    return ['OPS', ...codes];
  }, [summary]);

  const chartValues = useMemo(() => {
    if (!summary) return [];
    return summary.serie_7_jours.map((day) => {
      const val =
        chartCurrency === 'OPS'
          ? day.nombre_operations
          : day.volumes_par_devise[chartCurrency] ?? 0;
      return { ...day, value: val };
    });
  }, [summary, chartCurrency]);

  const maxChartValue = useMemo(() => {
    const max = Math.max(...chartValues.map((d) => d.value), 1);
    return max;
  }, [chartValues]);

  // Calcul des proportions pour le widget Acorn "Répartition des opérations du jour"
  const todayPairShare = useMemo(() => {
    if (!summary) return [];
    const totalOps = summary.volumes_aujourd_hui.reduce((acc, v) => acc + v.nombre_operations, 0);
    return summary.volumes_aujourd_hui.map((v) => ({
      ...v,
      pct: totalOps > 0 ? Math.round((v.nombre_operations / totalOps) * 100) : 0,
    }));
  }, [summary]);

  if (loading && !summary) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 animate-pulse p-5"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 h-80 rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 animate-pulse" />
          <div className="lg:col-span-5 h-80 rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#1E222A] border border-rose-200 dark:border-rose-900/60 p-6">
        <p className="text-sm font-medium text-rose-700 dark:text-rose-400">{error}</p>
        <button
          type="button"
          onClick={loadSummary}
          className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[#1EA8E7] text-white cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Réessayer
        </button>
      </div>
    );
  }

  if (!summary) return null;

  const activeIndex = hoveredIdx !== null ? hoveredIdx : chartValues.length - 1;
  const activeHoverItem = chartValues[activeIndex];

  // Coordonnées SVG Acorn-style pour courbe lissée + aire dégradée
  const svgWidth = 600;
  const svgHeight = 190;
  const padX = 28;
  const padY = 20;
  const usableW = svgWidth - padX * 2;
  const usableH = svgHeight - padY * 2;

  const points = chartValues.map((d, i) => {
    const x =
      chartValues.length > 1 ? padX + (i / (chartValues.length - 1)) * usableW : svgWidth / 2;
    const y = padY + usableH - (d.value / maxChartValue) * usableH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(svgHeight - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(svgHeight - padY).toFixed(1)} Z`
      : '';

  return (
    <div className="space-y-6">
      {/* Acorn Title Container */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#2B2B2B] dark:text-white">
            Tableau de bord analytique
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Activité du {formatDateFr(summary.date_jour)} · {summary.total_operations_jour} opération
            {summary.total_operations_jour > 1 ? 's' : ''} aujourd'hui · {summary.total_operations_global} archivées
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadSummary}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
          <button
            type="button"
            onClick={() => onNavigateToCashier()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ouvrir le guichet
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Ligne 1 : Acorn KPI Cards — Volume total échangé aujourd'hui par devise */}
      <section aria-label="Volume total échangé aujourd'hui par devise">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {summary.volumes_aujourd_hui.map((vol) => (
            <div
              key={vol.id_devise}
              className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#EBF6FD] dark:bg-sky-950/60 text-[#1EA8E7] flex items-center justify-center shrink-0">
                  <Banknote className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                    {vol.nom_devise}
                  </p>
                  <div className="flex items-baseline justify-between gap-2 mt-0.5">
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {vol.code_devise}{' '}
                      <span className="text-xs font-normal text-slate-400">({vol.symbole})</span>
                    </h2>
                    <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                      {vol.nombre_operations} op.
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Entrées aujourd'hui</span>
                  <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-100">
                    {formatMoney(vol.total_entrees)} {vol.code_devise}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Sorties aujourd'hui</span>
                  <span className="font-mono-tabular font-semibold text-[#1EA8E7]">
                    {formatMoney(vol.total_sorties)} {vol.code_devise}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Ligne 2 : Acorn Analytics Chart (7 cols) + Taux & Part d'activité (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Acorn Line/Area Analytics Chart */}
        <div className="lg:col-span-7 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Performance des échanges (7 jours)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {activeHoverItem
                  ? `${activeHoverItem.label} · ${
                      chartCurrency === 'OPS'
                        ? `${activeHoverItem.value} opération${activeHoverItem.value > 1 ? 's' : ''}`
                        : `${formatMoney(activeHoverItem.value)} ${chartCurrency} encaissés`
                    }`
                  : ''}
              </p>
            </div>

            <div
              className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg"
              role="tablist"
              aria-label="Métrique du graphique"
            >
              {chartOptions.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setChartCurrency(opt)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    chartCurrency === opt
                      ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt === 'OPS' ? 'Opérations' : opt}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-52 overflow-visible"
              role="img"
              aria-label="Graphique d'évolution des opérations sur 7 jours"
            >
              <defs>
                <linearGradient id="acornAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1EA8E7" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#1EA8E7" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Lignes horizontales pointillées Acorn */}
              {[0.25, 0.5, 0.75, 1].map((frac) => {
                const y = padY + usableH * (1 - frac);
                return (
                  <line
                    key={frac}
                    x1={padX}
                    x2={svgWidth - padX}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeDasharray="4 4"
                    className="text-slate-200 dark:text-slate-800"
                  />
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#acornAreaGrad)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#1EA8E7"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {points.map((pt, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <g
                    key={pt.jour}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pt.x - 24}
                      y={0}
                      width={48}
                      height={svgHeight}
                      fill="transparent"
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 5.5 : 3.5}
                      fill="#ffffff"
                      stroke="#1EA8E7"
                      strokeWidth={isActive ? 3 : 2}
                    />
                  </g>
                );
              })}
            </svg>

            <div className="flex items-center justify-between px-3 pt-1">
              {chartValues.map((day, idx) => (
                <button
                  key={day.jour}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() => setHoveredIdx(idx)}
                  className={`text-xs transition-colors cursor-pointer ${
                    idx === activeIndex
                      ? 'font-semibold text-[#1EA8E7]'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {day.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Colonne droite : Taux en vigueur & Répartition Acorn Progress */}
        <div className="lg:col-span-5 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Taux en vigueur
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {summary.taux_actifs.length} paires actives · Cliquer pour convertir
                </p>
              </div>
            </div>

            <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800 max-h-44 overflow-y-auto pr-1">
              {summary.taux_actifs.map((taux: TauxEchange) => (
                <div
                  key={taux.id_taux}
                  className="py-2 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {taux.code_source} → {taux.code_cible}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Effet : {formatDateTimeFr(taux.date_effet)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-tabular text-sm font-semibold text-slate-900 dark:text-white">
                      {taux.taux_conversion}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigateToCashier(taux.id_devise_source, taux.id_devise_cible)}
                      title={`Convertir ${taux.code_source} vers ${taux.code_cible}`}
                      aria-label={`Convertir ${taux.code_source} vers ${taux.code_cible}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#1EA8E7] hover:bg-[#EBF6FD] dark:hover:bg-sky-950/50 transition-colors cursor-pointer"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Acorn Horizontal Distribution Bars */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <p className="font-display text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
              Part d'activité par devise aujourd'hui
            </p>
            <div className="space-y-2.5">
              {todayPairShare.map((item) => (
                <div key={item.id_devise}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {item.code_devise} · {item.nom_devise}
                    </span>
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                      {item.pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1EA8E7] transition-all duration-300"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Ligne 3 : Les 5 dernières transactions */}
      <section className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              5 dernières transactions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Opérations les plus récentes enregistrées en base SQLite
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToJournal}
            className="text-xs font-semibold text-[#1EA8E7] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Voir tout le journal
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                <th className="py-3 px-6">Référence</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Caissier · Client</th>
                <th className="py-3 px-4">Paire</th>
                <th className="py-3 px-4 text-right">Montant donné</th>
                <th className="py-3 px-4 text-right">Taux appliqué</th>
                <th className="py-3 px-4 text-right">Montant reçu</th>
                <th className="py-3 px-6 text-right">Reçu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {summary.dernieres_transactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    Aucune transaction enregistrée pour le moment.
                  </td>
                </tr>
              ) : (
                summary.dernieres_transactions.map((tx) => (
                  <tr
                    key={tx.id_transaction}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/35 transition-colors"
                  >
                    <td className="py-3.5 px-6 font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {tx.reference}
                    </td>
                    <td className="py-3.5 px-4 font-mono-tabular text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTimeFr(tx.date_transaction)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      <span className="font-semibold text-slate-900 dark:text-white">{tx.nom_caissier}</span>
                      <span className="text-slate-400 mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">{tx.nom_client}</span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {tx.code_source} → {tx.code_cible}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatMoney(tx.montant_source)} {tx.code_source}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {tx.taux_conversion}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular font-bold text-[#1EA8E7] whitespace-nowrap">
                      {formatMoney(tx.montant_cible)} {tx.code_cible}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(tx)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-[#EBF6FD] hover:text-[#1EA8E7] hover:border-[#1EA8E7]/40 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Reçu
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
