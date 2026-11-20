import { Download, Printer, RotateCcw, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ApiService } from '../services/api';
import type { Devise, TransactionRecord } from '../types/exchange';
import { exportTransactionsCsv, formatDateTimeFr, formatMoney } from '../utils/format';

interface TransactionJournalProps {
  onOpenReceipt: (tx: TransactionRecord) => void;
}

export function TransactionJournal({ onOpenReceipt }: TransactionJournalProps) {
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [devises, setDevises] = useState<Devise[]>([]);
  const [caissiers, setCaissiers] = useState<string[]>([]);

  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [deviseFilter, setDeviseFilter] = useState('');
  const [caissierFilter, setCaissierFilter] = useState('');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleResetFilters = () => {
    setDateDebut('');
    setDateFin('');
    setDeviseFilter('');
    setCaissierFilter('');
    setSearch('');
  };

  const hasFilters = Boolean(dateDebut || dateFin || deviseFilter || caissierFilter || search);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Journal des Transactions
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Historique complet des opérations validées · {transactions.length} ligne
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
                <th className="py-3 px-4 text-right">Taux (ID)</th>
                <th className="py-3 px-4 text-right">Montant Cible</th>
                <th className="py-3 px-5 text-right">Reçu</th>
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
                transactions.map((tx) => (
                  <tr
                    key={tx.id_transaction}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-5 font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {tx.reference}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTimeFr(tx.date_transaction)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-medium text-slate-900 dark:text-white">{tx.nom_caissier}</span>
                      <span className="text-slate-400 mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">{tx.nom_client}</span>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {tx.code_source} → {tx.code_cible}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatMoney(tx.montant_source)} {tx.code_source}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {tx.taux_conversion}{' '}
                      <span className="text-slate-400 dark:text-slate-500">(#{tx.id_taux})</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                      {formatMoney(tx.montant_cible)} {tx.code_cible}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(tx)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Imprimer
                      </button>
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
