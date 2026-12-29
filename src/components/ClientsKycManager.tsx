import {
  Building2,
  CheckCircle2,
  Edit3,
  Eye,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  Star,
  User,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type {
  ClientKycRecord,
  ClientTypeRdc,
  PieceIdentiteType,
  TransactionRecord,
} from '../types/exchange';
import { formatDateTimeFr, formatMoney } from '../utils/format';
import { buildClientWhatsAppUrl, normalizeWhatsAppDigits } from '../utils/whatsapp';

const PIECE_LABELS: Record<PieceIdentiteType, string> = {
  '': 'Aucune pièce enregistrée',
  CARTE_ELECTEUR: "Carte d'Électeur (CENI)",
  PASSEPORT: 'Passeport',
  PERMIS: 'Permis de conduire',
  CARTE_IDENTITE: "Carte d'identité",
  RCCM: 'RCCM / Entreprise',
};

interface ClientFormState {
  nom_complet: string;
  type_client: ClientTypeRdc;
  telephone: string;
  email: string;
  adresse: string;
  type_piece: PieceIdentiteType;
  numero_piece: string;
  date_expiration_piece: string;
  statut_vip: boolean;
  bonus_taux_pct: string;
  notes: string;
  actif: boolean;
}

const EMPTY_FORM: ClientFormState = {
  nom_complet: '',
  type_client: 'PARTICULIER',
  telephone: '',
  email: '',
  adresse: '',
  type_piece: 'CARTE_ELECTEUR',
  numero_piece: '',
  date_expiration_piece: '',
  statut_vip: false,
  bonus_taux_pct: '0.00',
  notes: '',
  actif: true,
};

export function ClientsKycManager() {
  const [clients, setClients] = useState<ClientKycRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientKycRecord | null>(null);
  const [form, setForm] = useState<ClientFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [detailTarget, setDetailTarget] = useState<{
    client: ClientKycRecord;
    transactions: TransactionRecord[];
  } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadClients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await ApiService.getClients({ search: search.trim() || undefined });
      setClients(list);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const todayIso = new Date().toISOString().slice(0, 10);

  const stats = useMemo(() => {
    const total = clients.length;
    const vip = clients.filter((c) => c.statut_vip).length;
    const verified = clients.filter(
      (c) =>
        Boolean(c.numero_piece.trim()) &&
        (!c.date_expiration_piece || c.date_expiration_piece >= todayIso)
    ).length;
    const attention = clients.filter(
      (c) =>
        !c.numero_piece.trim() ||
        Boolean(c.date_expiration_piece && c.date_expiration_piece < todayIso)
    ).length;
    return { total, vip, verified, attention };
  }, [clients, todayIso]);

  const openCreateModal = () => {
    setEditingClient(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (client: ClientKycRecord) => {
    setEditingClient(client);
    setForm({
      nom_complet: client.nom_complet,
      type_client: client.type_client,
      telephone: client.telephone,
      email: client.email,
      adresse: client.adresse,
      type_piece: client.type_piece,
      numero_piece: client.numero_piece,
      date_expiration_piece: client.date_expiration_piece,
      statut_vip: client.statut_vip,
      bonus_taux_pct: client.bonus_taux_pct,
      notes: client.notes,
      actif: client.actif,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveClient = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      if (editingClient) {
        await ApiService.updateClient(editingClient.id_client, form);
      } else {
        await ApiService.createClient(form);
      }
      setModalOpen(false);
      await loadClients();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleViewDetails = async (id: number) => {
    setDetailLoading(true);
    try {
      const data = await ApiService.getClientById(id);
      setDetailTarget(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#2B2B2B] dark:text-white">
            Répertoire Clients & Conformité KYC
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Identification des clients particuliers et entreprises, validité des pièces RDC et remises VIP.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Nouveau client KYC
        </button>
      </div>

      {/* KPI Synthèse */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Fiches enregistrées</p>
          <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-1.5">
            {stats.total}
          </p>
        </div>
        <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Clients VIP / Grands comptes</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#1EA8E7] mt-1.5">
            {stats.vip}
          </p>
        </div>
        <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Dossiers KYC valides</p>
          <p className="font-mono-tabular text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1.5">
            {stats.verified}
          </p>
        </div>
        <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pièces manquantes / expirées</p>
          <p className="font-mono-tabular text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1.5">
            {stats.attention}
          </p>
        </div>
      </div>

      {/* Barre de recherche */}
      <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-4">
        <div className="relative max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom, téléphone ou n° de pièce..."
            className="w-full h-9 pl-8 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
          />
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

      {/* Tableau Clients */}
      <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                <th className="py-3 px-5">Client / Raison sociale</th>
                <th className="py-3 px-4">Coordonnées</th>
                <th className="py-3 px-4">Pièce d'identité KYC</th>
                <th className="py-3 px-4">Tarification VIP</th>
                <th className="py-3 px-4 text-right">Opérations</th>
                <th className="py-3 px-4">État</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Chargement du répertoire clients...
                  </td>
                </tr>
              ) : clients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Aucun client enregistré pour ces critères.
                  </td>
                </tr>
              ) : (
                clients.map((client) => {
                  const isExpired = Boolean(
                    client.date_expiration_piece && client.date_expiration_piece < todayIso
                  );
                  const hasDoc = Boolean(client.numero_piece.trim());
                  return (
                    <tr
                      key={client.id_client}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-[#EBF6FD] dark:bg-sky-950/60 text-[#1EA8E7] flex items-center justify-center shrink-0">
                            {client.type_client === 'ENTREPRISE' ? (
                              <Building2 className="w-4 h-4" />
                            ) : (
                              <User className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {client.nom_complet}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {client.type_client === 'ENTREPRISE' ? 'Entreprise' : 'Particulier'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        <p className="font-mono-tabular">{client.telephone || '—'}</p>
                        <p className="text-[11px] text-slate-400 max-w-[200px] truncate">
                          {client.adresse || client.email || 'Adresse non renseignée'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        {hasDoc ? (
                          <div>
                            <p className="font-medium text-slate-800 dark:text-slate-200">
                              {PIECE_LABELS[client.type_piece] || client.type_piece}
                            </p>
                            <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                              {client.numero_piece}
                              {client.date_expiration_piece && (
                                <span
                                  className={
                                    isExpired ? 'text-rose-600 dark:text-rose-400 font-semibold ml-1.5' : 'ml-1.5'
                                  }
                                >
                                  · Exp. {client.date_expiration_piece}
                                  {isExpired ? ' (Expirée)' : ''}
                                </span>
                              )}
                            </p>
                          </div>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 font-medium">
                            Pièce manquante
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {client.statut_vip ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#1EA8E7]">
                            <Star className="w-3.5 h-3.5" />
                            VIP · +{client.bonus_taux_pct}%
                          </span>
                        ) : (
                          <span className="text-slate-400">Tarif standard</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular whitespace-nowrap">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {client.nb_operations ?? 0}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            client.actif
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {client.actif ? 'Actif' : 'Désactivé'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => handleViewDetails(client.id_client)}
                          disabled={detailLoading}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Historique
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(client)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Modifier
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Création / Édition Client KYC */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={editingClient ? 'Modifier la fiche client' : 'Nouvelle fiche client KYC'}
        >
          <form
            onSubmit={handleSaveClient}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto acorn-card bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-[#1EA8E7]">Répertoire KYC</p>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {editingClient ? `Modifier ${editingClient.nom_complet}` : 'Ajouter un client KYC'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nom complet / Raison sociale *
                </label>
                <input
                  type="text"
                  required
                  value={form.nom_complet}
                  onChange={(e) => setForm({ ...form, nom_complet: e.target.value })}
                  placeholder="Ex: Patrick Mukendi ou Congo Négoce SARL"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Type
                </label>
                <select
                  value={form.type_client}
                  onChange={(e) =>
                    setForm({ ...form, type_client: e.target.value as ClientTypeRdc })
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="PARTICULIER">Particulier</option>
                  <option value="ENTREPRISE">Entreprise</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Téléphone
                </label>
                <input
                  type="text"
                  value={form.telephone}
                  onChange={(e) => setForm({ ...form, telephone: e.target.value })}
                  placeholder="+243 81 000 0000"
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email (optionnel)
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="client@exemple.cd"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Adresse physique
              </label>
              <input
                type="text"
                value={form.adresse}
                onChange={(e) => setForm({ ...form, adresse: e.target.value })}
                placeholder="N°, Avenue, Commune, Ville..."
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Type de pièce KYC
                </label>
                <select
                  value={form.type_piece}
                  onChange={(e) =>
                    setForm({ ...form, type_piece: e.target.value as PieceIdentiteType })
                  }
                  className="w-full h-10 px-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  {Object.entries(PIECE_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Numéro de pièce
                </label>
                <input
                  type="text"
                  value={form.numero_piece}
                  onChange={(e) => setForm({ ...form, numero_piece: e.target.value })}
                  placeholder="Ex: CD-KIN-2023-..."
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Expiration pièce
                </label>
                <input
                  type="date"
                  value={form.date_expiration_piece}
                  onChange={(e) => setForm({ ...form, date_expiration_piece: e.target.value })}
                  className="w-full h-10 px-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.statut_vip}
                  onChange={(e) => setForm({ ...form, statut_vip: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-[#1EA8E7]"
                />
                Client VIP (taux préférentiel autorisé)
              </label>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Bonus taux VIP suggéré (%)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  max="5"
                  disabled={!form.statut_vip}
                  value={form.bonus_taux_pct}
                  onChange={(e) => setForm({ ...form, bonus_taux_pct: e.target.value })}
                  className="w-full h-9 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-40"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Notes conformité / guichet
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full p-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            {editingClient && (
              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.actif}
                  onChange={(e) => setForm({ ...form, actif: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-[#1EA8E7]"
                />
                Fiche client active
              </label>
            )}

            {formError && (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {saving ? 'Enregistrement...' : 'Enregistrer la fiche'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Historique Client */}
      {detailTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
          onClick={() => setDetailTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Historique client KYC"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto acorn-card bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-[#1EA8E7]">
                  <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />
                  Dossier Client · {detailTarget.client.type_client}
                </p>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {detailTarget.client.nom_complet}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs">
              <div>
                <p className="text-slate-500">Pièce KYC</p>
                <p className="font-mono-tabular font-semibold text-slate-900 dark:text-white mt-0.5">
                  {detailTarget.client.numero_piece || 'Non renseignée'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Téléphone</p>
                <p className="font-mono-tabular font-semibold text-slate-900 dark:text-white mt-0.5">
                  {detailTarget.client.telephone || '—'}
                </p>
                {normalizeWhatsAppDigits(detailTarget.client.telephone) && (
                  <a
                    href={buildClientWhatsAppUrl(
                      detailTarget.client.nom_complet,
                      detailTarget.client.telephone
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Envoyer un message WhatsApp
                  </a>
                )}
              </div>
              <div>
                <p className="text-slate-500">Opérations enregistrées</p>
                <p className="font-mono-tabular font-semibold text-[#1EA8E7] mt-0.5">
                  {detailTarget.transactions.length}
                </p>
              </div>
            </div>

            {detailTarget.transactions.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Aucune transaction rattachée à cette fiche client pour le moment.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-slate-500">
                      <th className="py-2.5 px-3">Réf.</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Paire</th>
                      <th className="py-2.5 px-3 text-right">Donné</th>
                      <th className="py-2.5 px-3 text-right">Reçu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {detailTarget.transactions.map((tx) => (
                      <tr key={tx.id_transaction}>
                        <td className="py-2.5 px-3 font-mono-tabular font-semibold">{tx.reference}</td>
                        <td className="py-2.5 px-3 font-mono-tabular text-slate-500">
                          {formatDateTimeFr(tx.date_transaction)}
                        </td>
                        <td className="py-2.5 px-3">
                          {tx.code_source} → {tx.code_cible}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular">
                          {formatMoney(tx.montant_source)} {tx.code_source}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular font-semibold text-[#1EA8E7]">
                          {formatMoney(tx.montant_cible)} {tx.code_cible}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
