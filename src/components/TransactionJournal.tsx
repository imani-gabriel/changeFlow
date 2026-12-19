import { Ban, Download, Eye, Printer, RotateCcw, Search, ShieldAlert, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type {
  AuditLogEntry,
  Devise,
  ShopModulesConfig,
  ShopUser,
  TransactionRecord,
} from '../types/exchange';
import { exportTransactionsCsv, formatDateTimeFr, formatMoney } from '../utils/format';

interface TransactionJournalProps {
  modules: ShopModulesConfig;
  currentUser: ShopUser;
  onOpenReceipt: (tx: TransactionRecord) => void;
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  MODULES_MODIFIES: 'Modification des modules',
  TRANSACTION_ANNULEE: 'Annulation & extourne',
  CAISSE_OUVERTE: 'Ouverture de caisse',
  CAISSE_CLOTUREE: 'Clôture de caisse',
  MOUVEMENT_APPORT: 'Apport de fonds en caisse',
  MOUVEMENT_RETRAIT: 'Retrait / décaissement caisse',
  MOUVEMENT_AJUSTEMENT: 'Ajustement de caisse',
  CONNEXION_ADMIN: 'Connexion Administrateur',
  CONNEXION_QR: 'Activation par Clé QR',
  CONNEXION_PIN_OPERATEUR: 'Connexion par PIN opérateur',
  PIN_CONFIGURE: 'Configuration du code PIN',
  PIN_REINITIALISE: 'Réinitialisation du code PIN',
  SAUVEGARDE_BDD: 'Sauvegarde base de données',
  CLIENT_KYC_CREE: 'Création fiche client KYC',
  CLIENT_KYC_MODIFIE: 'Modification fiche client KYC',
  TAUX_NEGOCIE_APPLIQUE: 'Taux négocié / Frais appliqué',
  ALERTE_TRAITEE: 'Traitement alerte LBC/FT',
  RAPPORT_Z_EXPORTE: 'Export PDF Rapport Z',
  AGENCE_CREEE: 'Création agence / succursale',
  AGENCE_MODIFIEE: 'Modification agence',
  TRANSFERT_INTER_AGENCE_ENVOYE: 'Transfert inter-agences émis',
  TRANSFERT_INTER_AGENCE_RECU: 'Transfert inter-agences reçu',
  TRANSFERT_INTER_AGENCE_ANNULE: 'Transfert inter-agences annulé',
  COFFRE_MOUVEMENT: 'Mouvement coffre-fort central',
  COFFRE_SEUIL_MODIFIE: 'Modification seuil réserve coffre',
  ECRAN_TV_CONFIGURE: 'Configuration Écran TV cours',
  EXPORT_BCC_CSV: 'Export Registre BCC (CSV)',
  EXPORT_BCC_PDF: 'Export Déclaration BCC (PDF)',
};

const MODULE_KEY_LABELS: Record<string, string> = {
  plan: 'Formule / Offre active',
  caisse_tresorerie: 'Caisse & Trésorerie (sessions et mouvements)',
  controle_solde_strict: 'Contrôle strict des soldes disponibles',
  billetage_cloture: 'Billetage physique à la clôture',
  extourne_annulation: 'Annulation & Extourne supervisée',
  pin_operateur: 'Connexion rapide par PIN opérateur',
  sauvegarde_bdd: 'Sauvegarde & export base SQLite',
  vitrine_publique: 'Vitrine publique & fiche commerciale',
  repertoire_clients_kyc: 'Répertoire Clients & Conformité KYC',
  frais_taux_negocie: 'Taux préférentiel VIP & Commission',
  alertes_conformite_aml: 'Alertes Conformité LBC/FT',
  comptabilite_rapports_z: 'Rentabilité & Rapports Z PDF',
  multi_agences: 'Multi-Agences & Transferts Inter-Sites',
  coffre_reserve: 'Coffre-Fort & Réserves de Devises',
  affichage_ecran_tv: 'Tableau des Cours Écran TV',
  exports_reglementaires_bcc: 'Exports Réglementaires BCC & DGI',
};

function getAuditActionLabel(action: string): string {
  if (AUDIT_ACTION_LABELS[action]) return AUDIT_ACTION_LABELS[action];
  if (action.startsWith('MOUVEMENT_')) {
    return `Mouvement de caisse (${action.replace('MOUVEMENT_', '')})`;
  }
  return action.replace(/_/g, ' ');
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function formatAuditSummary(log: AuditLogEntry): string {
  const parsed = parseJsonObject(log.details);
  if (!parsed) return log.details;

  if (log.action === 'MODULES_MODIFIES') {
    const plan = typeof parsed.plan === 'string' ? parsed.plan : 'PERSONNALISÉ';
    const moduleEntries = Object.entries(parsed).filter(([key]) => key !== 'plan');
    const activeCount = moduleEntries.filter(([, val]) => val === true).length;
    return `Formule ${plan} · ${activeCount}/${moduleEntries.length} modules activés`;
  }

  return Object.entries(parsed)
    .map(([key, val]) => `${MODULE_KEY_LABELS[key] ?? key}: ${String(val)}`)
    .join(' · ');
}

export function TransactionJournal({
  modules,
  currentUser,
  onOpenReceipt,
}: TransactionJournalProps) {
  const [activeTab, setActiveTab] = useState<'transactions' | 'audit'>('transactions');
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [devises, setDevises] = useState<Devise[]>([]);
  const [caissiers, setCaissiers] = useState<string[]>([]);

  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [deviseFilter, setDeviseFilter] = useState('');
  const [caissierFilter, setCaissierFilter] = useState('');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [auditLoading, setAuditLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal Annulation / Extourne
  const [cancelTarget, setCancelTarget] = useState<TransactionRecord | null>(null);
  const [cancelMotif, setCancelMotif] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Modal Détails Audit
  const [selectedAudit, setSelectedAudit] = useState<AuditLogEntry | null>(null);

  const canCancel =
    modules.extourne_annulation &&
    (currentUser.role === 'ADMIN' ||
      currentUser.role === 'SUPERVISEUR' ||
      currentUser.permissions.includes('TRANSACTIONS_ANNULER'));

  useEffect(() => {
    ApiService.getDevises(false)
      .then(setDevises)
      .catch(() => {});
  }, []);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ApiService.getTransactions({
        dateDebut: dateDebut || undefined,
        dateFin: dateFin || undefined,
        devise: deviseFilter || undefined,
        caissier: caissierFilter || undefined,
        search: search || undefined,
      });
      setTransactions(res.data);
      setCaissiers(res.caissiers);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [dateDebut, dateFin, deviseFilter, caissierFilter, search]);

  const fetchAudit = useCallback(async () => {
    setAuditLoading(true);
    try {
      const logs = await ApiService.getAuditLogs(120);
      setAuditLogs(logs);
    } catch {
      setAuditLogs([]);
    } finally {
      setAuditLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  useEffect(() => {
    if (activeTab === 'audit') {
      fetchAudit();
    }
  }, [activeTab, fetchAudit]);

  const handleResetFilters = () => {
    setDateDebut('');
    setDateFin('');
    setDeviseFilter('');
    setCaissierFilter('');
    setSearch('');
  };

  const handleConfirmCancel = async (e: FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelError(null);
    setCancelling(true);
    try {
      await ApiService.cancelTransaction(cancelTarget.id_transaction, cancelMotif);
      setCancelTarget(null);
      setCancelMotif('');
      await fetchTransactions();
      if (activeTab === 'audit') {
        await fetchAudit();
      }
    } catch (err) {
      setCancelError((err as Error).message);
    } finally {
      setCancelling(false);
    }
  };

  const hasFilters = Boolean(dateDebut || dateFin || deviseFilter || caissierFilter || search);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Journal des Transactions & Audit
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Historique complet des opérations de change · {transactions.length} ligne
            {transactions.length > 1 ? 's' : ''} affichée{transactions.length > 1 ? 's' : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportTransactionsCsv(transactions)}
          disabled={transactions.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" />
          Exporter CSV
        </button>
      </div>

      {/* Onglets Journal / Audit */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('transactions')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'transactions'
              ? 'border-[#1EA8E7] text-[#1EA8E7]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Opérations de Change
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'audit'
              ? 'border-[#1EA8E7] text-[#1EA8E7]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          Journal d'Audit
        </button>
      </div>

      {activeTab === 'transactions' ? (
        <>
          {/* Barre de filtres */}
          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <div>
                <label
                  htmlFor="filter-search"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Recherche
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="filter-search"
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Réf. ou client..."
                    className="w-full h-9 pl-8 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="filter-date-debut"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Date début
                </label>
                <input
                  id="filter-date-debut"
                  type="date"
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-date-fin"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Date fin
                </label>
                <input
                  id="filter-date-fin"
                  type="date"
                  value={dateFin}
                  onChange={(e) => setDateFin(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-devise"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Devise
                </label>
                <select
                  id="filter-devise"
                  value={deviseFilter}
                  onChange={(e) => setDeviseFilter(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                >
                  <option value="">Toutes les devises</option>
                  {devises.map((d) => (
                    <option key={d.id_devise} value={d.code_devise}>
                      {d.code_devise} — {d.nom_devise}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="filter-caissier"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Caissier
                </label>
                <select
                  id="filter-caissier"
                  value={caissierFilter}
                  onChange={(e) => setCaissierFilter(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                >
                  <option value="">Tous les caissiers</option>
                  {caissiers.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  disabled={!hasFilters}
                  className="w-full h-9 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Réinitialiser
                </button>
              </div>
            </div>
          </div>

          {/* Tableau du journal */}
          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
            {error && (
              <div className="p-4 text-sm text-rose-600 dark:text-rose-400 border-b border-slate-100 dark:border-slate-800">
                {error}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/60 dark:bg-slate-900/50">
                    <th className="py-3 px-5">Référence</th>
                    <th className="py-3 px-4">Date & Heure</th>
                    <th className="py-3 px-4">Caissier · Client</th>
                    <th className="py-3 px-4">Opération</th>
                    <th className="py-3 px-4 text-right">Montant Source</th>
                    <th className="py-3 px-4 text-right">Montant Cible</th>
                    <th className="py-3 px-4">Statut</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                        Chargement du journal...
                      </td>
                    </tr>
                  ) : transactions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500 dark:text-slate-400">
                        Aucune transaction ne correspond aux critères sélectionnés.
                      </td>
                    </tr>
                  ) : (
                    transactions.map((tx) => {
                      const isCancelled = tx.statut === 'ANNULEE';
                      return (
                        <tr
                          key={tx.id_transaction}
                          className={`transition-colors ${
                            isCancelled
                              ? 'bg-rose-50/35 dark:bg-rose-950/15 opacity-80'
                              : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-3 px-5 font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            <span className={isCancelled ? 'line-through' : ''}>
                              {tx.reference}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {formatDateTimeFr(tx.date_transaction)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="font-medium text-slate-900 dark:text-white">
                              {tx.nom_caissier}
                            </span>
                            <span className="text-slate-400 mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              {tx.nom_client}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {tx.code_source} → {tx.code_cible}
                            <p className="font-mono-tabular text-[11px] font-normal text-slate-400">
                              1 {tx.code_source} = {tx.taux_conversion} {tx.code_cible}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {formatMoney(tx.montant_source)} {tx.code_source}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                            {formatMoney(tx.montant_cible)} {tx.code_cible}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            {isCancelled ? (
                              <div>
                                <span className="font-semibold text-rose-600 dark:text-rose-400">
                                  Annulée
                                </span>
                                {tx.motif_annulation && (
                                  <p
                                    className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[160px] truncate"
                                    title={tx.motif_annulation}
                                  >
                                    {tx.motif_annulation}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                Validée
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-5 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenReceipt(tx)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Reçu
                            </button>
                            {canCancel && !isCancelled && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCancelTarget(tx);
                                  setCancelMotif('');
                                  setCancelError(null);
                                }}
                                title="Annuler et extourner cette opération"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                Annuler
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Journal d'Audit */
        <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Piste d'audit & actions sensibles
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Traçabilité immuable des extournes, ouvertures/clôtures de caisse, modifications de modules, PIN et sauvegardes.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                  <th className="py-3 px-4">Date & Heure</th>
                  <th className="py-3 px-4">Opérateur</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Cible</th>
                  <th className="py-3 px-4">Résumé des détails</th>
                  <th className="py-3 px-4 text-right">Détails</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {auditLoading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Chargement du journal d'audit...
                    </td>
                  </tr>
                ) : auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Aucun événement d'audit enregistré pour le moment.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr
                      key={log.id_audit}
                      onClick={() => setSelectedAudit(log)}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/45 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatDateTimeFr(log.created_at)}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {log.nom_utilisateur}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-semibold text-[#1EA8E7]">
                          {getAuditActionLabel(log.action)}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-slate-400">
                          {log.action}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {log.cible_type}
                        {log.cible_id ? ` · ${log.cible_id}` : ''}
                      </td>
                      <td
                        className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-md truncate"
                        title={log.details}
                      >
                        {formatAuditSummary(log)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedAudit(log);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Détails
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Annulation & Extourne */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
          onClick={() => setCancelTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Annuler et extourner la transaction"
        >
          <form
            onSubmit={handleConfirmCancel}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md acorn-card bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  Extourne supervisée
                </p>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  Annuler l'opération {cancelTarget.reference}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs space-y-1">
              <p className="text-slate-600 dark:text-slate-300">
                Opération :{' '}
                <strong className="font-mono-tabular">
                  {formatMoney(cancelTarget.montant_source)} {cancelTarget.code_source} →{' '}
                  {formatMoney(cancelTarget.montant_cible)} {cancelTarget.code_cible}
                </strong>
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Client : {cancelTarget.nom_client} · Caissier : {cancelTarget.nom_caissier}
              </p>
              {modules.caisse_tresorerie && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400 pt-1">
                  Des écritures inverses seront enregistrées automatiquement dans la session de caisse ouverte.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Motif d'annulation (obligatoire, 5 car. min.) *
              </label>
              <textarea
                rows={3}
                required
                minLength={5}
                value={cancelMotif}
                onChange={(e) => setCancelMotif(e.target.value)}
                placeholder="Ex: Erreur de saisie montant par le guichetier, client présent au comptoir..."
                className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            {cancelError && (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {cancelError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="submit"
                disabled={cancelling}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
              >
                {cancelling ? 'Extourne en cours...' : 'Confirmer l’annulation'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Détails Audit */}
      {selectedAudit && (() => {
        const parsedJson = parseJsonObject(selectedAudit.details);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={() => setSelectedAudit(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Détails de l'événement d'audit"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl max-h-[90vh] overflow-y-auto acorn-card bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
            >
              <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <p className="font-mono-tabular text-xs font-semibold text-[#1EA8E7]">
                    {selectedAudit.action} · Audit #{selectedAudit.id_audit}
                  </p>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {getAuditActionLabel(selectedAudit.action)}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAudit(null)}
                  aria-label="Fermer les détails d'audit"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Date & Heure</p>
                  <p className="font-mono-tabular font-semibold text-slate-900 dark:text-white mt-0.5">
                    {formatDateTimeFr(selectedAudit.created_at)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Opérateur</p>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {selectedAudit.nom_utilisateur}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Cible concernée</p>
                  <p className="font-mono-tabular font-semibold text-slate-900 dark:text-white mt-0.5">
                    {selectedAudit.cible_type}
                    {selectedAudit.cible_id ? ` · ${selectedAudit.cible_id}` : ''}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Détail complet de l'opération
                </h4>

                {parsedJson ? (
                  <div className="space-y-3">
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                      {Object.entries(parsedJson).map(([key, value]) => {
                        const label = MODULE_KEY_LABELS[key] ?? key.replace(/_/g, ' ');
                        const isBool = typeof value === 'boolean';
                        return (
                          <div
                            key={key}
                            className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs bg-white dark:bg-[#1E222A]"
                          >
                            <span className="text-slate-700 dark:text-slate-300 font-medium">
                              {label}
                            </span>
                            {isBool ? (
                              <span
                                className={`font-semibold shrink-0 ${
                                  value
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-400 dark:text-slate-500'
                                }`}
                              >
                                {value ? 'Activé' : 'Désactivé'}
                              </span>
                            ) : (
                              <span className="font-mono-tabular font-semibold text-[#1EA8E7] shrink-0">
                                {String(value)}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <details className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 px-3.5 py-2.5">
                      <summary className="text-xs font-medium text-slate-500 dark:text-slate-400 cursor-pointer select-none">
                        Voir les données brutes enregistrées (JSON)
                      </summary>
                      <pre className="mt-2 font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap break-all">
                        {JSON.stringify(parsedJson, null, 2)}
                      </pre>
                    </details>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                    {selectedAudit.details}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedAudit(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
