import { Activity, Clock, Layers, TrendingUp, Users } from 'lucide-react';
import { useState } from 'react';
import type { AdminUsageAnalytics } from '../types/exchange';

interface SuperAdminAnalyticsProps {
  analytics: AdminUsageAnalytics;
  periodeDays: number;
  onChangePeriod: (days: number) => void;
}

const PLAN_COLORS: Record<string, string> = {
  ESSENTIEL: '#1EA8E7',
  PRO: '#10B981',
  ENTREPRISE: '#6366F1',
};

const STATUS_COLORS: Record<string, string> = {
  ACTIF: '#10B981',
  ESSAI: '#1EA8E7',
  EXPIRE: '#F59E0B',
  SUSPENDU: '#EF4444',
};

function DonutChart({
  title,
  items,
}: {
  title: string;
  items: Array<{ label: string; value: number; color: string }>;
}) {
  const total = items.reduce((acc, i) => acc + i.value, 0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col gap-4">
      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
      <div className="flex items-center gap-5">
        <div className="relative w-28 h-28 shrink-0">
          <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="12"
              className="text-slate-100 dark:text-slate-800"
            />
            {total > 0 &&
              items.map((item) => {
                if (item.value <= 0) return null;
                const dash = (item.value / total) * circumference;
                const el = (
                  <circle
                    key={item.label}
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke={item.color}
                    strokeWidth="12"
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={-offset}
                  />
                );
                offset += dash;
                return el;
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-white">
              {total}
            </span>
            <span className="text-[10px] text-slate-500 uppercase">Total</span>
          </div>
        </div>

        <div className="flex-1 space-y-2 text-xs">
          {items.map((item) => {
            const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
            return (
              <div key={item.label} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-slate-600 dark:text-slate-300 truncate">{item.label}</span>
                </div>
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white shrink-0">
                  {item.value} <span className="text-slate-400 font-normal">({pct}%)</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function SuperAdminAnalytics({
  analytics,
  periodeDays,
  onChangePeriod,
}: SuperAdminAnalyticsProps) {
  const [activityMetric, setActivityMetric] = useState<
    'transactions' | 'actions_audit' | 'inscriptions'
  >('transactions');
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const series = analytics.activite_14_jours;
  const maxSeriesVal = Math.max(
    1,
    ...series.map((d) => d[activityMetric])
  );
  const totalSeriesVal = series.reduce((acc, d) => acc + d[activityMetric], 0);

  const maxHourVal = Math.max(1, ...analytics.heures_pointe.map((h) => h.operations));
  const peakHour = analytics.heures_pointe.reduce(
    (best, h) => (h.operations > best.operations ? h : best),
    analytics.heures_pointe[0] ?? { heure: 0, label: '00h', operations: 0 }
  );

  const maxFeatureVal = Math.max(1, ...analytics.adoption_fonctionnalites.map((f) => f.count));
  const maxOrgOps = Math.max(1, ...analytics.top_organisations.map((o) => o.operations));
  const maxPairCount = Math.max(1, ...analytics.top_paires_devises.map((p) => p.count));
  const maxOpCount = Math.max(1, ...analytics.repartition_operateurs.map((o) => o.count));

  const metricLabel =
    activityMetric === 'transactions'
      ? 'Opérations de change'
      : activityMetric === 'actions_audit'
      ? 'Actions utilisateurs (Audit)'
      : 'Nouvelles inscriptions';

  const metricColor =
    activityMetric === 'transactions'
      ? '#1EA8E7'
      : activityMetric === 'actions_audit'
      ? '#6366F1'
      : '#10B981';

  const chartPoints = series.map((d, idx) => {
    const x = series.length > 1 ? (idx / (series.length - 1)) * 100 : 50;
    const y = 92 - (d[activityMetric] / maxSeriesVal) * 76;
    return { x, y, ...d };
  });
  const linePath = chartPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath =
    chartPoints.length > 1
      ? `${linePath} L ${chartPoints[chartPoints.length - 1].x} 95 L ${chartPoints[0].x} 95 Z`
      : '';

  const totalPaymentsCur = analytics.repartition_devises_paiement.reduce(
    (acc, d) => acc + d.count,
    0
  );

  return (
    <div className="space-y-5">
      {/* Barre de contrôle de période */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#1EA8E7]" />
            Analyse du comportement d’utilisation
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tendances réelles agrégées depuis SQLite sur les {periodeDays} derniers jours
          </p>
        </div>

        <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onChangePeriod(d)}
              className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                periodeDays === d
                  ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              {d} jours
            </button>
          ))}
        </div>
      </div>

      {/* Graphique principal : Évolution d'activité */}
      <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Évolution quotidienne — {metricLabel}
            </p>
            <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {totalSeriesVal.toLocaleString('fr-FR')}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { id: 'transactions' as const, label: 'Transactions' },
              { id: 'actions_audit' as const, label: 'Actions audit' },
              { id: 'inscriptions' as const, label: 'Inscriptions' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setActivityMetric(m.id)}
                className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer transition-colors ${
                  activityMetric === m.id
                    ? 'border-[#1EA8E7] bg-[#1EA8E7]/10 text-[#1EA8E7]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative h-56 w-full">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
            {[20, 45, 70, 95].map((gy) => (
              <line
                key={gy}
                x1="0"
                y1={gy}
                x2="100"
                y2={gy}
                stroke="currentColor"
                strokeDasharray="1.5 1.5"
                strokeWidth="0.3"
                className="text-slate-200 dark:text-slate-800"
              />
            ))}
            {areaPath && <path d={areaPath} fill={metricColor} fillOpacity="0.12" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke={metricColor}
                strokeWidth="1.2"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {/* Zones interactives de survol */}
          <div className="absolute inset-0 flex">
            {chartPoints.map((pt, idx) => (
              <div
                key={pt.date}
                className="flex-1 h-full relative cursor-pointer"
                onMouseEnter={() => setHoveredDay(idx)}
                onMouseLeave={() => setHoveredDay(null)}
              >
                {hoveredDay === idx && (
                  <>
                    <div className="w-px h-full bg-slate-300 dark:bg-slate-600 mx-auto" />
                    <div className="absolute top-1 left-1/2 -translate-x-1/2 z-10 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] whitespace-nowrap shadow-md pointer-events-none">
                      <p className="font-mono-tabular font-semibold">{pt.label}</p>
                      <p className="font-mono-tabular">{pt[activityMetric]} {metricLabel.toLowerCase()}</p>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-between mt-2 text-[10px] font-mono-tabular text-slate-400">
          <span>{series[0]?.label ?? ''}</span>
          <span>{series[Math.floor(series.length / 2)]?.label ?? ''}</span>
          <span>{series[series.length - 1]?.label ?? ''}</span>
        </div>
      </div>

      {/* Ligne 2 : Donuts Formules / Statuts + Heures de pointe */}
      <div className="grid lg:grid-cols-3 gap-4">
        <DonutChart
          title="Répartition par formule"
          items={analytics.repartition_plans.map((p) => ({
            label: p.plan,
            value: p.count,
            color: PLAN_COLORS[p.plan] ?? '#64748B',
          }))}
        />

        <DonutChart
          title="Répartition par statut"
          items={analytics.repartition_statuts.map((s) => ({
            label: s.statut,
            value: s.count,
            color: STATUS_COLORS[s.statut] ?? '#64748B',
          }))}
        />

        <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display text-sm font-bold flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#1EA8E7]" />
                Heures de pointe (0h–23h)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Pic observé à <strong className="font-mono-tabular">{peakHour.label}</strong> ({peakHour.operations} op.)
              </p>
            </div>
          </div>

          <div className="h-28 flex items-end gap-[2px]">
            {analytics.heures_pointe.map((h, idx) => {
              const heightPct = h.operations > 0 ? Math.max(8, (h.operations / maxHourVal) * 100) : 3;
              const isPeak = h.operations > 0 && h.heure === peakHour.heure;
              return (
                <div
                  key={h.heure}
                  className="flex-1 h-full flex items-end relative group cursor-pointer"
                  onMouseEnter={() => setHoveredHour(idx)}
                  onMouseLeave={() => setHoveredHour(null)}
                >
                  <div
                    className={`w-full rounded-t-xs transition-colors ${
                      isPeak
                        ? 'bg-[#1EA8E7]'
                        : h.operations > 0
                        ? 'bg-[#1EA8E7]/45 group-hover:bg-[#1EA8E7]/80'
                        : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                  {hoveredHour === idx && (
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 z-10 px-2 py-1 rounded bg-slate-900 text-white text-[10px] font-mono-tabular whitespace-nowrap pointer-events-none">
                      {h.label} : {h.operations} op.
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] font-mono-tabular text-slate-400 mt-1.5">
            <span>00h</span>
            <span>06h</span>
            <span>12h</span>
            <span>18h</span>
            <span>23h</span>
          </div>
        </div>
      </div>

      {/* Ligne 3 : Adoption fonctionnalités & Entonnoir SaaS */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5">
          <h3 className="font-display text-sm font-bold flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-[#1EA8E7]" />
            Adoption des modules & fonctionnalités
          </h3>
          <div className="space-y-3">
            {analytics.adoption_fonctionnalites.map((feat) => {
              const width = Math.max(2, Math.round((feat.count / maxFeatureVal) * 100));
              return (
                <div key={feat.code} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-300">{feat.label}</span>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                      {feat.count.toLocaleString('fr-FR')}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1EA8E7]"
                      style={{ width: `${feat.count > 0 ? width : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-sm font-bold flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            Entonnoir de conversion SaaS
          </h3>
          <div className="space-y-3">
            {analytics.funnel.map((step, i) => (
              <div key={step.etape} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-700 dark:text-slate-200 font-medium">
                    {i + 1}. {step.etape}
                  </span>
                  <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                    {step.count}{' '}
                    <span className="text-slate-400 font-normal">({step.pct}%)</span>
                  </span>
                </div>
                <div className="h-3 rounded-md bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-md transition-all"
                    style={{
                      width: `${step.pct}%`,
                      backgroundColor:
                        i === 0 ? '#1EA8E7' : i === 1 ? '#38BDF8' : i === 2 ? '#6366F1' : '#10B981',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
              Devise choisie pour les paiements (USD vs CDF)
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              {analytics.repartition_devises_paiement.map((d) => {
                const share = totalPaymentsCur > 0 ? Math.round((d.count / totalPaymentsCur) * 100) : 0;
                return (
                  <div
                    key={d.devise}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800"
                  >
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      {d.devise} ({share}% des paiements)
                    </p>
                    <p className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                      {d.devise === 'CDF'
                        ? `${Math.round(Number(d.montant_total)).toLocaleString('fr-FR')} CDF`
                        : `${Number(d.montant_total).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} USD`}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Ligne 4 : Top Organisations, Paires populaires & Opérateurs Mobile Money */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-sm font-bold flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#1EA8E7]" />
            Top bureaux actifs
          </h3>
          {analytics.top_organisations.length === 0 ? (
            <p className="text-xs text-slate-500">Aucune donnée disponible.</p>
          ) : (
            <div className="space-y-3">
              {analytics.top_organisations.map((org) => (
                <div key={org.id_organisation} className="space-y-1 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {org.nom_enseigne}
                    </span>
                    <span className="font-mono-tabular text-slate-500 shrink-0">
                      {org.operations} op.
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{
                        width: `${
                          org.operations > 0 ? Math.max(4, Math.round((org.operations / maxOrgOps) * 100)) : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-sm font-bold">Paires de devises les plus échangées</h3>
          {analytics.top_paires_devises.length === 0 ? (
            <p className="text-xs text-slate-500">Aucune transaction enregistrée.</p>
          ) : (
            <div className="space-y-3">
              {analytics.top_paires_devises.map((pair) => (
                <div key={pair.paire} className="space-y-1 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-100">
                      {pair.paire}
                    </span>
                    <span className="font-mono-tabular text-slate-500">{pair.count} op.</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{ width: `${Math.max(5, Math.round((pair.count / maxPairCount) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-sm font-bold">Opérateurs Mobile Money préférés</h3>
          <div className="space-y-3">
            {analytics.repartition_operateurs.map((op) => (
              <div key={op.operateur} className="space-y-1 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="font-medium text-slate-700 dark:text-slate-200">{op.operateur}</span>
                  <span className="font-mono-tabular text-slate-500">
                    {op.count} dem. · {Number(op.montant_usd_equiv).toFixed(0)} USD
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-500"
                    style={{
                      width: `${
                        op.count > 0 ? Math.max(6, Math.round((op.count / maxOpCount) * 100)) : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
