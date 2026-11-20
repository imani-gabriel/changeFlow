import { Pencil, Plus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type { Devise } from '../types/exchange';

export function CurrencyManager() {
  const [devises, setDevises] = useState<Devise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const [nom, setNom] = useState('');
  const [symbole, setSymbole] = useState('');
  const [actif, setActif] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadDevises = async () => {
    setLoading(true);
    try {
      const list = await ApiService.getDevises(false);
      setDevises(list);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDevises();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setCode('');
    setNom('');
    setSymbole('');
    setActif(true);
    setError(null);
  };

  const handleStartEdit = (d: Devise) => {
    setEditingId(d.id_devise);
    setCode(d.code_devise);
    setNom(d.nom_devise);
    setSymbole(d.symbole);
    setActif(Boolean(d.actif));
    setError(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      if (editingId) {
        const updated = await ApiService.updateDevise(editingId, {
          code_devise: code,
          nom_devise: nom,
          symbole,
          actif,
        });
        setSuccessMsg(`Devise ${updated.code_devise} mise à jour.`);
      } else {
        const created = await ApiService.createDevise({
          code_devise: code,
          nom_devise: nom,
          symbole,
          actif,
        });
        setSuccessMsg(`Devise ${created.code_devise} ajoutée.`);
      }
      resetForm();
      await loadDevises();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (d: Devise) => {
    setError(null);
    setSuccessMsg(null);
    try {
      await ApiService.updateDevise(d.id_devise, { actif: !d.actif });
      await loadDevises();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Gestion des Devises
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Configurez les devises acceptées au guichet et leur statut d'utilisation.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Formulaire Ajout / Modification */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {editingId ? 'Modifier la devise' : 'Ajouter une devise'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Annuler
              </button>
            )}
          </div>

          <div>
            <label
              htmlFor="dev-code"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Code ISO (3 à 5 lettres)
            </label>
            <input
              id="dev-code"
              type="text"
              maxLength={5}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ZAR"
              className="w-full h-10 px-3 font-mono-tabular uppercase text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>

          <div>
            <label
              htmlFor="dev-nom"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Libellé de la devise
            </label>
            <input
              id="dev-nom"
              type="text"
              required
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder="Rand Sud-Africain"
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>

          <div>
            <label
              htmlFor="dev-symbole"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Symbole
            </label>
            <input
              id="dev-symbole"
              type="text"
              maxLength={6}
              required
              value={symbole}
              onChange={(e) => setSymbole(e.target.value)}
              placeholder="R"
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>

          <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={actif}
              onChange={(e) => setActif(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            <span className="text-sm text-slate-700 dark:text-slate-300">
              Devise active au guichet
            </span>
          </label>

          {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
          {successMsg && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{successMsg}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-sky-600 hover:bg-sky-700 text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {submitting
              ? 'Enregistrement...'
              : editingId
              ? 'Enregistrer les modifications'
              : 'Ajouter la devise'}
          </button>
        </form>

        {/* Liste des devises */}
        <div className="lg:col-span-8 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Devises enregistrées ({devises.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/60 dark:bg-slate-900/50">
                  <th className="py-3 px-6">Code</th>
                  <th className="py-3 px-4">Nom</th>
                  <th className="py-3 px-4">Symbole</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      Chargement des devises...
                    </td>
                  </tr>
                ) : (
                  devises.map((d) => (
                    <tr
                      key={d.id_devise}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-6 font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        {d.code_devise}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{d.nom_devise}</td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-600 dark:text-slate-400">
                        {d.symbole}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium">
                        {d.actif ? (
                          <span className="text-emerald-700 dark:text-emerald-400">Active</span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">Inactive</span>
                        )}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(d)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Modifier
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(d)}
                          className="inline-flex items-center px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          {d.actif ? 'Désactiver' : 'Activer'}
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
    </div>
  );
}
