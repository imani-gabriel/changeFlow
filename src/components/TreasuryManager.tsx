import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Check,
  Lock,
  Plus,
  RefreshCw,
  Unlock,
  Vault,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type {
  Devise,
  ShopModulesConfig,
  TreasuryOverview,
  TypeMouvementCaisse,
} from '../types/exchange';
import { formatDateTimeFr, formatMoney } from '../utils/format';

interface TreasuryManagerProps {
  modules: ShopModulesConfig;
}

const DENOMINATIONS_BY_CODE: Record<string, number[]> = {
  CDF: [20000, 10000, 5000, 1000, 500, 200, 100, 50],
  USD: [100, 50, 20, 10, 5, 1],
  EUR: [500, 200, 100, 50, 20, 10, 5],
  GBP: [50, 20, 10, 5],
};

function getDenominations(code: string): number[] {
  return DENOMINATIONS_BY_CODE[code.toUpperCase()] ?? [1000, 500, 100, 50, 20, 10, 5, 1];
}

const MOVEMENT_TYPE_LABELS: Record<TypeMouvementCaisse, string> = {
  OUVERTURE: 'Fond d’ouverture',
  APPROVISIONNEMENT: 'Approvisionnement coffre',
  VERSEMENT_BANQUE: 'Versement banque / coffre',
  DEPENSE: 'Dépense de guichet',
  AJUSTEMENT: 'Ajustement manuel',
  ECHANGE_ENTREE: 'Encaissement change',
  ECHANGE_SORTIE: 'Décaissement change',
  EXTOURNE_ENTREE: 'Extourne (retour devise)',
  EXTOURNE_SORTIE: 'Extourne (restitution client)',
};

export function TreasuryManager({ modules }: TreasuryManagerProps) {
  const [overview, setOverview] = useState<TreasuryOverview | null>(null);
  const [devises, setDevises] = useState<Devise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [tab, setTab] = useState<'mouvements' | 'historique'>('mouvements');
  const [filterDeviseId, setFilterDeviseId] = useState<number | ''>('');

  // Formulaire mouvement manuel
  const [mvtDeviseId, setMvtDeviseId] = useState<number | ''>('');
  const [mvtType, setMvtType] = useState<TypeMouvementCaisse>('APPROVISIONNEMENT');
  const [mvtSens, setMvtSens] = useState<'ENTREE' | 'SORTIE'>('ENTREE');
  const [mvtMontant, setMvtMontant] = useState('');
  const [mvtMotif, setMvtMotif] = useState('');
  const [mvtRef, setMvtRef] = useState('');
  const [mvtSaving, setMvtSaving] = useState(false);

  // Modal Ouverture de Caisse
  const [openModal, setOpenModal] = useState(false);
  const [reporterSoldes, setReporterSoldes] = useState(true);
  const [notesOuverture, setNotesOuverture] = useState('');
  const [dotations, setDotations] = useState<Record<number, string>>({});
  const [openingSaving, setOpeningSaving] = useState(false);

  // Modal Clôture + Billetage
  const [closeModal, setCloseModal] = useState(false);
  const [notesCloture, setNotesCloture] = useState('');
  const [activeCloseCurrencyId, setActiveCloseCurrencyId] = useState<number | null>(null);
  const [billetageCounts, setBilletageCounts] = useState<Record<number, Record<number, number>>>({});
  const [closingSaving, setClosingSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, devs] = await Promise.all([
        ApiService.getTreasuryOverview({
          idDevise: filterDeviseId ? Number(filterDeviseId) : undefined,
        }),
        ApiService.getDevises(true),
      ]);
      setOverview(ov);
      setDevises(devs);
      setMvtDeviseId((prev) => (prev ? prev : devs[0]?.id_devise ?? ''));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [filterDeviseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeSession = overview?.session_active ?? null;

  const handleMovementSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!mvtDeviseId) return;
    setError(null);
    setSuccessMsg(null);
    setMvtSaving(true);
    try {
      await ApiService.addTreasuryMovement({
        id_devise: Number(mvtDeviseId),
        type_mouvement: mvtType,
        sens: mvtType === 'AJUSTEMENT' ? mvtSens : undefined,
        montant: mvtMontant,
        motif: mvtMotif,
        reference_liee: mvtRef,
      });
      setMvtMontant('');
      setMvtMotif('');
      setMvtRef('');
      setSuccessMsg('Mouvement de caisse enregistré et solde actualisé.');
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setMvtSaving(false);
    }
  };

  const handleOpenSessionModal = () => {
    setError(null);
    const hasPrevious = (overview?.dernieres_sessions?.length ?? 0) > 0;
    setReporterSoldes(hasPrevious);
    setNotesOuverture('');
    const initDots: Record<number, string> = {};
    for (const d of devises) {
      initDots[d.id_devise] = '';
    }
    setDotations(initDots);
    setOpenModal(true);
  };

  const handleConfirmOpen = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setOpeningSaving(true);
    try {
      const dotList = Object.entries(dotations)
        .filter(([, val]) => Number(String(val).replace(',', '.')) > 0)
        .map(([id, val]) => ({ id_devise: Number(id), montant: val }));

      await ApiService.openTreasurySession({
        notes_ouverture: notesOuverture,
        reporter_soldes: reporterSoldes,
        dotations: reporterSoldes ? undefined : dotList,
      });
      setOpenModal(false);
      setSuccessMsg('Session de caisse du jour ouverte avec succès.');
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setOpeningSaving(false);
    }
  };

  const handleOpenCloseModal = () => {
    setError(null);
    setNotesCloture('');
    const soldes = overview?.soldes ?? [];
    const initCounts: Record<number, Record<number, number>> = {};
    for (const s of soldes) {
      const counts: Record<number, number> = {};
      for (const denom of getDenominations(s.code_devise)) {
        counts[denom] = 0;
      }
      initCounts[s.id_devise] = counts;
    }
    setBilletageCounts(initCounts);
    setActiveCloseCurrencyId(soldes[0]?.id_devise ?? null);
    setCloseModal(true);
  };

  const billetageTotals = useMemo(() => {
    const soldes = overview?.soldes ?? [];
    const result: Record<number, { counted: number; theoretical: number; variance: number }> = {};
    for (const s of soldes) {
      const counts = billetageCounts[s.id_devise] ?? {};
      let counted = 0;
      for (const [denomStr, qty] of Object.entries(counts)) {
        counted += Number(denomStr) * (Number(qty) || 0);
      }
      const theoretical = Number(s.solde_actuel) || 0;
      result[s.id_devise] = {
        counted,
        theoretical,
        variance: counted - theoretical,
      };
    }
    return result;
  }, [overview?.soldes, billetageCounts]);

  const handleConfirmClose = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setClosingSaving(true);
    try {
      const payloadBilletages = modules.billetage_cloture
        ? (overview?.soldes ?? []).map((s) => ({
            id_devise: s.id_devise,
            coupures: Object.entries(billetageCounts[s.id_devise] ?? {}).map(([c, q]) => ({
              coupure: Number(c),
              quantite: Number(q) || 0,
            })),
          }))
        : undefined;

      await ApiService.closeTreasurySession({
        notes_cloture: notesCloture,
        billetages: payloadBilletages,
      });
      setCloseModal(false);
      setSuccessMsg('Session de caisse clôturée et billetage archivé.');
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setClosingSaving(false);
    }
  };

  if (loading && !overview) {
    return (
      <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500">
        Chargement de la trésorerie et des soldes...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#2B2B2B] dark:text-white">
            Caisse & Trésorerie du Shop
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
            <span>
              {activeSession ? (
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Session #{activeSession.id_session} ouverte ({activeSession.nom_ouverture})
                </span>
              ) : (
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  Caisse fermée — ouvrez une session pour encaisser
                </span>
              )}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Contrôle solde strict :{' '}
              <strong className="text-slate-700 dark:text-slate-200">
                {modules.controle_solde_strict ? 'Activé' : 'Souple'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Billetage :{' '}
              <strong className="text-slate-700 dark:text-slate-200">
                {modules.billetage_cloture ? 'Activé' : 'Désactivé'}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E222A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Actualiser
          </button>

          {activeSession ? (
            <button
              type="button"
              onClick={handleOpenCloseModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Clôturer la session
            </button>
          ) : (
            <button
              type="button"
              onClick={handleOpenSessionModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              Ouvrir la caisse du jour
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-400"
        >
          {error}
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Cartes Soldes Disponibles par Devise */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {(overview?.soldes ?? []).map((s) => (
          <div
            key={s.id_devise}
            className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {s.code_devise} · {s.nom_devise}
              </span>
              <Vault className="w-4 h-4 text-[#1EA8E7]" />
            </div>
            <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-2">
              {formatMoney(s.solde_actuel)}{' '}
              <span className="text-xs font-semibold text-[#1EA8E7]">{s.code_devise}</span>
            </p>
            <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
              <span className="text-emerald-600 dark:text-emerald-400">
                +{formatMoney(s.total_entrees)}
              </span>
              <span className="text-rose-600 dark:text-rose-400">
                -{formatMoney(s.total_sorties)}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Onglets */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTab('mouvements')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            tab === 'mouvements'
              ? 'border-[#1EA8E7] text-[#1EA8E7]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Mouvements de caisse & Coffre
        </button>
        <button
          type="button"
          onClick={() => setTab('historique')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            tab === 'historique'
              ? 'border-[#1EA8E7] text-[#1EA8E7]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Sessions & Billetages de clôture
        </button>
      </div>

      {tab === 'mouvements' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Colonne Gauche (4 cols) : Saisie Mouvement Manuel */}
          <form
            onSubmit={handleMovementSubmit}
            className="lg:col-span-4 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <Banknote className="w-4 h-4 text-[#1EA8E7]" />
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Enregistrer un mouvement
              </h2>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Devise concernée
              </label>
              <select
                required
                disabled={!activeSession}
                value={mvtDeviseId}
                onChange={(e) => setMvtDeviseId(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-50"
              >
                {devises.map((d) => (
                  <option key={d.id_devise} value={d.id_devise}>
                    {d.code_devise} — {d.nom_devise}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Type de mouvement
              </label>
              <select
                disabled={!activeSession}
                value={mvtType}
                onChange={(e) => setMvtType(e.target.value as TypeMouvementCaisse)}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-50"
              >
                <option value="APPROVISIONNEMENT">Approvisionnement coffre (Entrée)</option>
                <option value="VERSEMENT_BANQUE">Versement banque / coffre (Sortie)</option>
                <option value="DEPENSE">Dépense guichet (Sortie)</option>
                <option value="AJUSTEMENT">Ajustement inventaire (+/-)</option>
              </select>
            </div>

            {mvtType === 'AJUSTEMENT' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Sens de l'ajustement
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMvtSens('ENTREE')}
                    className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      mvtSens === 'ENTREE'
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    + Excédent (Entrée)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMvtSens('SORTIE')}
                    className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      mvtSens === 'SORTIE'
                        ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    - Manquant (Sortie)
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Montant *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                disabled={!activeSession}
                value={mvtMontant}
                onChange={(e) => setMvtMontant(e.target.value)}
                placeholder="0.00"
                className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Motif justificatif *
              </label>
              <input
                type="text"
                required
                minLength={3}
                disabled={!activeSession}
                value={mvtMotif}
                onChange={(e) => setMvtMotif(e.target.value)}
                placeholder="Ex: Renfort guichet USD / Dépôt Rawbank"
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Référence bordereau (optionnel)
              </label>
              <input
                type="text"
                disabled={!activeSession}
                value={mvtRef}
                onChange={(e) => setMvtRef(e.target.value)}
                placeholder="Ex: BRD-2026-01"
                className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-50"
              />
            </div>

            <button
              type="submit"
              disabled={!activeSession || mvtSaving}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              {mvtSaving ? 'Enregistrement...' : 'Valider le mouvement'}
            </button>
          </form>

          {/* Colonne Droite (8 cols) : Journal des mouvements de caisse */}
          <div className="lg:col-span-8 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Flux de caisse de la session
              </h2>
              <select
                aria-label="Filtrer par devise"
                value={filterDeviseId}
                onChange={(e) => setFilterDeviseId(e.target.value ? Number(e.target.value) : '')}
                className="h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
              >
                <option value="">Toutes les devises</option>
                {devises.map((d) => (
                  <option key={d.id_devise} value={d.id_devise}>
                    {d.code_devise}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Type · Motif</th>
                    <th className="py-3 px-4">Opérateur</th>
                    <th className="py-3 px-4 text-right">Montant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {(overview?.mouvements_recents ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-slate-500">
                        Aucun mouvement enregistré pour cette sélection.
                      </td>
                    </tr>
                  ) : (
                    (overview?.mouvements_recents ?? []).map((m) => (
                      <tr
                        key={m.id_mouvement}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/35"
                      >
                        <td className="py-3 px-4 font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDateTimeFr(m.created_at)}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-800 dark:text-slate-100">
                            {MOVEMENT_TYPE_LABELS[m.type_mouvement] ?? m.type_mouvement}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {m.motif}
                            {m.reference_liee ? ` · ${m.reference_liee}` : ''}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {m.nom_operateur}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular font-semibold whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 ${
                              m.sens === 'ENTREE'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {m.sens === 'ENTREE' ? (
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            )}
                            {m.sens === 'ENTREE' ? '+' : '-'}
                            {formatMoney(m.montant)} {m.code_devise}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Sessions récentes */}
          <div className="lg:col-span-6 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Sessions journalières récentes
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                    <th className="py-3 px-4">Session</th>
                    <th className="py-3 px-4">Ouverture</th>
                    <th className="py-3 px-4">Clôture</th>
                    <th className="py-3 px-4">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {(overview?.dernieres_sessions ?? []).map((sess) => (
                    <tr key={sess.id_session}>
                      <td className="py-3 px-4 font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        #{sess.id_session} · {sess.date_jour}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        <p>{sess.nom_ouverture}</p>
                        <p className="font-mono-tabular text-[11px] text-slate-400">
                          {formatDateTimeFr(sess.opened_at)}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {sess.closed_at ? (
                          <>
                            <p>{sess.nom_cloture}</p>
                            <p className="font-mono-tabular text-[11px] text-slate-400">
                              {formatDateTimeFr(sess.closed_at)}
                            </p>
                          </>
                        ) : (
                          <span className="text-slate-400">En cours</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-semibold">
                        <span
                          className={
                            sess.statut === 'OUVERTE'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {sess.statut === 'OUVERTE' ? 'Ouverte' : 'Clôturée'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Billetages de clôture */}
          <div className="lg:col-span-6 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Contrôles de Billetage archivés
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                    <th className="py-3 px-4">Session · Devise</th>
                    <th className="py-3 px-4 text-right">Théorique</th>
                    <th className="py-3 px-4 text-right">Compté</th>
                    <th className="py-3 px-4 text-right">Écart</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {(overview?.billetages_recents ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-slate-500">
                        Aucun billetage de clôture enregistré pour l'instant.
                      </td>
                    </tr>
                  ) : (
                    (overview?.billetages_recents ?? []).map((b) => {
                      const ecartNum = Number(b.ecart);
                      return (
                        <tr key={b.id_billetage}>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              Session #{b.id_session} · {b.code_devise}
                            </p>
                            <p className="font-mono-tabular text-[11px] text-slate-400">
                              {formatDateTimeFr(b.created_at)}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular text-slate-600 dark:text-slate-300">
                            {formatMoney(b.solde_theorique)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900 dark:text-white">
                            {formatMoney(b.total_compte)}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono-tabular font-semibold ${
                              ecartNum === 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {ecartNum > 0 ? `+${formatMoney(b.ecart)}` : formatMoney(b.ecart)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ouverture de Caisse */}
      {openModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
          onClick={() => setOpenModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Ouvrir la session de caisse"
        >
          <form
            onSubmit={handleConfirmOpen}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto acorn-card bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Ouverture de la caisse du jour
              </h3>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(overview?.dernieres_sessions?.length ?? 0) > 0 && (
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reporterSoldes}
                  onChange={(e) => setReporterSoldes(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#1EA8E7]"
                />
                Reporter automatiquement les soldes finaux de la dernière clôture
              </label>
            )}

            {!reporterSoldes && (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Dotations initiales en espèces (optionnel)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {devises.map((d) => (
                    <div key={d.id_devise}>
                      <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        {d.code_devise} ({d.nom_devise})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={dotations[d.id_devise] ?? ''}
                        onChange={(e) =>
                          setDotations((prev) => ({ ...prev, [d.id_devise]: e.target.value }))
                        }
                        placeholder="0.00"
                        className="w-full h-9 px-3 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Note d'ouverture
              </label>
              <input
                type="text"
                value={notesOuverture}
                onChange={(e) => setNotesOuverture(e.target.value)}
                placeholder="Ex: Ouverture équipe matin"
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={openingSaving}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer disabled:opacity-50"
              >
                {openingSaving ? 'Ouverture...' : 'Confirmer l’ouverture'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Clôture de Caisse & Billetage */}
      {closeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
          onClick={() => setCloseModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Clôturer la session de caisse"
        >
          <form
            onSubmit={handleConfirmClose}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto acorn-card bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Clôture de session #{activeSession?.id_session}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {modules.billetage_cloture
                    ? 'Saisissez les coupures physiques comptées pour chaque devise avant clôture.'
                    : 'Confirmez la clôture journalière de la caisse.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCloseModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modules.billetage_cloture && (overview?.soldes ?? []).length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-3">
                  {(overview?.soldes ?? []).map((s) => {
                    const summary = billetageTotals[s.id_devise];
                    const active = activeCloseCurrencyId === s.id_devise;
                    return (
                      <button
                        key={s.id_devise}
                        type="button"
                        onClick={() => setActiveCloseCurrencyId(s.id_devise)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'border-[#1EA8E7] bg-[#EBF6FD] dark:bg-sky-950/60 text-[#1EA8E7]'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {s.code_devise} · {formatMoney(summary?.counted ?? 0)}
                      </button>
                    );
                  })}
                </div>

                {(() => {
                  const selectedSolde = (overview?.soldes ?? []).find(
                    (s) => s.id_devise === activeCloseCurrencyId
                  );
                  if (!selectedSolde) return null;
                  const denoms = getDenominations(selectedSolde.code_devise);
                  const counts = billetageCounts[selectedSolde.id_devise] ?? {};
                  const summary = billetageTotals[selectedSolde.id_devise];

                  return (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {denoms.map((denom) => {
                          const qty = counts[denom] ?? 0;
                          return (
                            <div
                              key={denom}
                              className="p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-1"
                            >
                              <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                                <span className="font-semibold text-slate-700 dark:text-slate-200">
                                  {denom.toLocaleString('fr-FR')} {selectedSolde.code_devise}
                                </span>
                                <span className="text-slate-400">×</span>
                              </div>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                value={qty}
                                onChange={(e) => {
                                  const nextQty = Math.max(0, Math.floor(Number(e.target.value) || 0));
                                  setBilletageCounts((prev) => ({
                                    ...prev,
                                    [selectedSolde.id_devise]: {
                                      ...(prev[selectedSolde.id_devise] ?? {}),
                                      [denom]: nextQty,
                                    },
                                  }));
                                }}
                                className="w-full h-8 px-2 font-mono-tabular text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                              />
                              <p className="text-[11px] font-mono-tabular text-right text-slate-500">
                                = {formatMoney(denom * qty)}
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 text-xs">
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">Solde théorique</p>
                          <p className="font-mono-tabular font-semibold text-slate-900 dark:text-white mt-0.5">
                            {formatMoney(summary.theoretical)} {selectedSolde.code_devise}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">Total compté</p>
                          <p className="font-mono-tabular font-bold text-[#1EA8E7] mt-0.5">
                            {formatMoney(summary.counted)} {selectedSolde.code_devise}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">Écart constaté</p>
                          <p
                            className={`font-mono-tabular font-bold mt-0.5 ${
                              Math.abs(summary.variance) < 0.01
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {summary.variance > 0
                              ? `+${formatMoney(summary.variance)}`
                              : formatMoney(summary.variance)}{' '}
                            {selectedSolde.code_devise}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Observations de clôture
              </label>
              <input
                type="text"
                value={notesCloture}
                onChange={(e) => setNotesCloture(e.target.value)}
                placeholder="Ex: Caisse vérifiée conforme avec bordereau de remise"
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setCloseModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={closingSaving}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                {closingSaving ? 'Clôture...' : 'Clôturer la session'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
