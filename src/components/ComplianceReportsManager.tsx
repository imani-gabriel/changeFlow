import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type {
  AlerteConformiteRecord,
  RapportZSummary,
  ShopModulesConfig,
  ShopUser,
} from '../types/exchange';
import { formatDateTimeFr, formatMoney } from '../utils/format';

interface ComplianceReportsManagerProps {
  modules: ShopModulesConfig;
  currentUser: ShopUser;
}

const ALERT_TYPE_LABELS: Record<string, string> = {
  SEUIL_MONTANT_ELEVE: 'Montant élevé LBC/FT',
  FRACTIONNEMENT_24H: 'Fractionnement 24h',
  TAUX_DEROGATOIRE: 'Taux dérogatoire',
  PIECE_EXPIREE: "Pièce d'identité expirée",
  PIECE_MANQUANTE: "Pièce d'identité manquante",
};

export function ComplianceReportsManager({
  modules,
  currentUser,
}: ComplianceReportsManagerProps) {
  const canReports = modules.comptabilite_rapports_z;
  const canAlerts = modules.alertes_conformite_aml;

  const [activeTab, setActiveTab] = useState<'rapport-z' | 'alertes'>(
    canReports ? 'rapport-z' : 'alertes'
  );

  // Rapport Z state
  const [dateRapport, setDateRapport] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [rapport, setRapport] = useState<RapportZSummary | null>(null);
  const [rapportLoading, setRapportLoading] = useState(false);
  const [rapportError, setRapportError] = useState<string | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);

  // Alertes Conformité state
  const [alertFilter, setAlertFilter] = useState<'TOUTES' | 'OUVERTE' | 'VERIFIEE' | 'CLASSEE'>(
    'TOUTES'
  );
  const [alerts, setAlerts] = useState<AlerteConformiteRecord[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [alertsError, setAlertsError] = useState<string | null>(null);
  const [resolveTarget, setResolveTarget] = useState<AlerteConformiteRecord | null>(null);
  const [resolveStatut, setResolveStatut] = useState<'VERIFIEE' | 'CLASSEE'>('VERIFIEE');
  const [resolveNote, setResolveNote] = useState('');
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);

  const canResolveAlerts =
    currentUser.role === 'ADMIN' ||
    currentUser.role === 'SUPERVISEUR' ||
    currentUser.role === 'AUDITEUR' ||
    currentUser.permissions.includes('SHOP_GERER') ||
    currentUser.permissions.includes('TRANSACTIONS_ANNULER');

  useEffect(() => {
    if (activeTab === 'rapport-z' && !canReports && canAlerts) {
      setActiveTab('alertes');
    } else if (activeTab === 'alertes' && !canAlerts && canReports) {
      setActiveTab('rapport-z');
    }
  }, [activeTab, canReports, canAlerts]);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  const loadRapportZ = useCallback(async () => {
    if (!canReports) return;
    setRapportLoading(true);
    setRapportError(null);
    try {
      const data = await ApiService.getRapportZ(dateRapport);
      setRapport(data);
    } catch (err) {
      setRapportError((err as Error).message);
    } finally {
      setRapportLoading(false);
    }
  }, [canReports, dateRapport]);

  const loadAlerts = useCallback(async () => {
    if (!canAlerts) return;
    setAlertsLoading(true);
    setAlertsError(null);
    try {
      const data = await ApiService.getComplianceAlerts(alertFilter);
      setAlerts(data);
    } catch (err) {
      setAlertsError((err as Error).message);
    } finally {
      setAlertsLoading(false);
    }
  }, [canAlerts, alertFilter]);

  useEffect(() => {
    if (activeTab === 'rapport-z') {
      loadRapportZ();
    } else {
      loadAlerts();
    }
  }, [activeTab, loadRapportZ, loadAlerts]);

  const handleOpenRapportPdf = async () => {
    setRapportError(null);
    setPdfLoading(true);
    try {
      const blobUrl = await ApiService.fetchRapportZPdfBlobUrl(dateRapport, false);
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl(blobUrl);
    } catch (err) {
      setRapportError((err as Error).message);
    } finally {
      setPdfLoading(false);
    }
  };

  const handleResolveSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!resolveTarget) return;
    setResolveError(null);
    setResolving(true);
    try {
      await ApiService.resolveComplianceAlert(resolveTarget.id_alerte, {
        statut: resolveStatut,
        note_traitement: resolveNote,
      });
      setResolveTarget(null);
      setResolveNote('');
      await loadAlerts();
    } catch (err) {
      setResolveError((err as Error).message);
    } finally {
      setResolving(false);
    }
  };

  const openCount = alerts.filter((a) => a.statut === 'OUVERTE').length;

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#2B2B2B] dark:text-white">
            Rapports Z, Rentabilité & Conformité LBC/FT
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Suivi des marges réalisées, clôture comptable journalière (Rapport Z) et vigilance réglementaire.
          </p>
        </div>
      </div>

      {/* Onglets */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        {canReports && (
          <button
            type="button"
            onClick={() => setActiveTab('rapport-z')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'rapport-z'
                ? 'border-[#1EA8E7] text-[#1EA8E7]'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Rapport Z & Rentabilité
          </button>
        )}
        {canAlerts && (
          <button
            type="button"
            onClick={() => setActiveTab('alertes')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'alertes'
                ? 'border-[#1EA8E7] text-[#1EA8E7]'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Alertes Conformité LBC/FT
            {openCount > 0 && (
              <span className="font-mono-tabular text-amber-600 dark:text-amber-400">
                · {openCount} ouverte{openCount > 1 ? 's' : ''}
              </span>
            )}
          </button>
        )}
      </div>

      {activeTab === 'rapport-z' && canReports ? (
        <div className="space-y-6">
          {/* Barre de date & export */}
          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label
                htmlFor="rapport-z-date"
                className="text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Journée comptable :
              </label>
              <input
                id="rapport-z-date"
                type="date"
                value={dateRapport}
                onChange={(e) => setDateRapport(e.target.value)}
                className="h-9 px-3 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={loadRapportZ}
                disabled={rapportLoading}
                className="h-9 inline-flex items-center gap-1.5 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${rapportLoading ? 'animate-spin' : ''}`} />
                Actualiser
              </button>
            </div>

            <button
              type="button"
              onClick={handleOpenRapportPdf}
              disabled={pdfLoading || !rapport}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" />
              {pdfLoading ? 'Génération PDF...' : 'Exporter Rapport Z (PDF)'}
            </button>
          </div>

          {rapportError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-400"
            >
              {rapportError}
            </div>
          )}

          {rapport && (
            <>
              {/* KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Opérations du jour
                  </p>
                  <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-1.5">
                    {rapport.nb_operations_validees}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {rapport.nb_operations_annulees} extourne(s) · {rapport.nb_taux_negocies} taux négocié(s)
                  </p>
                </div>

                <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Volume traité (USD équiv.)
                  </p>
                  <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-1.5">
                    {formatMoney(rapport.volume_usd_estime)} USD
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Conversion consolidée au cours du jour
                  </p>
                </div>

                <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Marge brute estimée
                  </p>
                  <p className="font-mono-tabular text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1.5">
                    {formatMoney(rapport.marge_brute_estimee_usd)} USD
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Spread achat/vente + commissions perçues
                  </p>
                </div>

                <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Frais & Vigilance jour
                  </p>
                  <p className="font-mono-tabular text-2xl font-bold text-[#1EA8E7] mt-1.5">
                    {formatMoney(rapport.total_frais_usd_estime)} USD
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {rapport.alertes_ouvertes_jour} alerte(s) LBC/FT · {rapport.sessions_cloturees_jour} clôture(s)
                  </p>
                </div>
              </div>

              {/* Synthèse par devise */}
              <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Flux, soldes & marges estimées par devise
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                        <th className="py-3 px-5">Devise</th>
                        <th className="py-3 px-4 text-right">Entrées change</th>
                        <th className="py-3 px-4 text-right">Sorties change</th>
                        <th className="py-3 px-4 text-right">Frais perçus</th>
                        <th className="py-3 px-4 text-right">Marge est. (USD)</th>
                        <th className="py-3 px-4 text-right">Solde caisse</th>
                        <th className="py-3 px-5 text-right">Écart billetage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {rapport.par_devise.map((row) => {
                        const ecartNum = Number(row.ecart_billetage);
                        return (
                          <tr key={row.id_devise} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/35">
                            <td className="py-3 px-5 font-semibold text-slate-900 dark:text-white">
                              {row.code_devise}{' '}
                              <span className="text-slate-400 font-normal">({row.nb_operations} op.)</span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                              {formatMoney(row.entrees_change)} {row.code_devise}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular text-[#1EA8E7] font-semibold">
                              {formatMoney(row.sorties_change)} {row.code_devise}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular text-slate-600 dark:text-slate-300">
                              {formatMoney(row.frais_percus)} {row.code_devise}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400">
                              {formatMoney(row.marge_estimee_usd)} USD
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular text-slate-800 dark:text-slate-200">
                              {formatMoney(row.solde_caisse_theorique)} {row.code_devise}
                            </td>
                            <td
                              className={`py-3 px-5 text-right font-mono-tabular font-semibold ${
                                ecartNum === 0
                                  ? 'text-slate-400'
                                  : ecartNum > 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {ecartNum > 0 ? '+' : ''}
                              {formatMoney(row.ecart_billetage)} {row.code_devise}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Performance par Caissier */}
              <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Activité par opérateur / guichetier
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                        <th className="py-3 px-5">Opérateur</th>
                        <th className="py-3 px-4 text-right">Validées</th>
                        <th className="py-3 px-4 text-right">Annulées</th>
                        <th className="py-3 px-4 text-right">Volume estimé (USD)</th>
                        <th className="py-3 px-5 text-right">Frais perçus (USD est.)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {rapport.par_caissier.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500">
                            Aucune opération enregistrée pour la date sélectionnée.
                          </td>
                        </tr>
                      ) : (
                        rapport.par_caissier.map((c) => (
                          <tr key={c.nom_caissier}>
                            <td className="py-3 px-5 font-semibold text-slate-900 dark:text-white">
                              {c.nom_caissier}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400">
                              {c.nb_validees}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular text-rose-600 dark:text-rose-400">
                              {c.nb_annulees}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900 dark:text-white">
                              {formatMoney(c.volume_usd_estime)} USD
                            </td>
                            <td className="py-3 px-5 text-right font-mono-tabular text-[#1EA8E7]">
                              {formatMoney(c.frais_usd_estime)} USD
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        /* Onglet Alertes Conformité LBC/FT */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
              {(['TOUTES', 'OUVERTE', 'VERIFIEE', 'CLASSEE'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setAlertFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    alertFilter === st
                      ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {st === 'TOUTES'
                    ? 'Toutes'
                    : st === 'OUVERTE'
                      ? 'Ouvertes'
                      : st === 'VERIFIEE'
                        ? 'Vérifiées'
                        : 'Classées'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={loadAlerts}
              disabled={alertsLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E222A] text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${alertsLoading ? 'animate-spin' : ''}`} />
              Actualiser
            </button>
          </div>

          {alertsError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-400"
            >
              {alertsError}
            </div>
          )}

          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Sévérité</th>
                    <th className="py-3 px-4">Alerte · Réf.</th>
                    <th className="py-3 px-4">Client · Équiv. USD</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Statut</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {alertsLoading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        Chargement des alertes LBC/FT...
                      </td>
                    </tr>
                  ) : alerts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        Aucune alerte de conformité pour ce filtre.
                      </td>
                    </tr>
                  ) : (
                    alerts.map((al) => (
                      <tr key={al.id_alerte} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/35">
                        <td className="py-3 px-4 font-mono-tabular text-slate-500 whitespace-nowrap">
                          {formatDateTimeFr(al.created_at)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              al.severite === 'CRITIQUE'
                                ? 'text-rose-600 dark:text-rose-400'
                                : al.severite === 'ATTENTION'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-[#1EA8E7]'
                            }`}
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {al.severite}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {ALERT_TYPE_LABELS[al.type_alerte] ?? al.type_alerte}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-slate-400">
                            {al.reference_tx || '—'}
                          </p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {al.nom_client || 'Client Comptoir'}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-slate-500">
                            {formatMoney(al.montant_usd_equiv)} USD
                          </p>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-sm">
                          <p className="leading-relaxed">{al.description}</p>
                          {al.note_traitement && (
                            <p className="text-[11px] text-slate-400 mt-1">
                              Note ({al.traitee_par}) : {al.note_traitement}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              al.statut === 'OUVERTE'
                                ? 'text-amber-600 dark:text-amber-400'
                                : al.statut === 'VERIFIEE'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-500'
                            }`}
                          >
                            {al.statut === 'OUVERTE'
                              ? 'À vérifier'
                              : al.statut === 'VERIFIEE'
                                ? 'Vérifiée'
                                : 'Classée'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {al.statut === 'OUVERTE' && canResolveAlerts ? (
                            <button
                              type="button"
                              onClick={() => {
                                setResolveTarget(al);
                                setResolveStatut('VERIFIEE');
                                setResolveNote('');
                                setResolveError(null);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-[#1EA8E7]" />
                              Traiter
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              {al.traitee_par || '—'}
                            </span>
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
      )}

      {/* Modal Aperçu PDF Rapport Z */}
      {pdfPreviewUrl && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
          onClick={() => setPdfPreviewUrl(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu PDF Rapport Z"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xl flex flex-col"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Rapport Z Journalier · {dateRapport}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Document A4 prêt pour archivage ou impression
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={pdfPreviewUrl}
                  download={`Rapport-Z-${dateRapport}.pdf`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Télécharger PDF
                </a>
                <a
                  href={pdfPreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Nouvel onglet
                </a>
                <button
                  type="button"
                  onClick={() => setPdfPreviewUrl(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-slate-100 dark:bg-slate-950 p-3">
              <iframe
                src={pdfPreviewUrl}
                title={`Rapport Z ${dateRapport}`}
                className="w-full h-[560px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal Traitement Alerte LBC/FT */}
      {resolveTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
          onClick={() => setResolveTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Traiter l'alerte LBC/FT"
        >
          <form
            onSubmit={handleResolveSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md acorn-card bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  Contrôle LBC/FT · {resolveTarget.severite}
                </p>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {ALERT_TYPE_LABELS[resolveTarget.type_alerte] ?? resolveTarget.type_alerte}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setResolveTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs space-y-1">
              <p className="text-slate-700 dark:text-slate-200">{resolveTarget.description}</p>
              <p className="text-slate-500 font-mono-tabular pt-1">
                Réf : {resolveTarget.reference_tx || '—'} · Client : {resolveTarget.nom_client}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Décision de conformité
              </label>
              <select
                value={resolveStatut}
                onChange={(e) => setResolveStatut(e.target.value as 'VERIFIEE' | 'CLASSEE')}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="VERIFIEE">Vérifiée — Pièces et origine conformes</option>
                <option value="CLASSEE">Classée — Faux positif / Justificatif archivé</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Note de vérification (obligatoire, 4 car. min.) *
              </label>
              <textarea
                rows={3}
                required
                minLength={4}
                value={resolveNote}
                onChange={(e) => setResolveNote(e.target.value)}
                placeholder="Ex: Passeport vérifié au comptoir et copie archivée, fonds issus de vente commerciale..."
                className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            {resolveError && (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {resolveError}
              </p>
            )}

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setResolveTarget(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={resolving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {resolving ? 'Validation...' : 'Enregistrer décision'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
