import {
  Check,
  Copy,
  Download,
  KeyRound,
  Pencil,
  Plus,
  QrCode,
  Search,
  Shield,
  UserPlus,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type {
  AgenceRecord,
  GeneratedQrKeyPayload,
  PermissionCode,
  ShopUser,
  UserRole,
} from '../types/exchange';
import { formatDateTimeFr, formatMoney } from '../utils/format';

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Gérant (Admin)',
  SUPERVISEUR: 'Superviseur Guichet',
  CAISSIER: 'Caissier / Guichetier',
  AUDITEUR: 'Auditeur / Comptable',
};

const PERMISSION_CATALOG: Array<{ code: PermissionCode; label: string }> = [
  { code: 'DASHBOARD_VOIR', label: 'Voir le tableau de bord' },
  { code: 'CAISSE_OPERER', label: 'Effectuer des changes (Caisse)' },
  { code: 'CAISSE_TRESORERIE', label: 'Ouvrir / clôturer la trésorerie' },
  { code: 'JOURNAL_VOIR', label: 'Consulter le journal' },
  { code: 'JOURNAL_EXPORTER', label: 'Exporter le journal CSV' },
  { code: 'TRANSACTIONS_ANNULER', label: 'Annuler / extourner des opérations' },
  { code: 'TAUX_VOIR', label: 'Consulter les taux' },
  { code: 'TAUX_MODIFIER', label: 'Publier de nouveaux taux' },
  { code: 'DEVISES_GERER', label: 'Gérer les devises' },
  { code: 'SHOP_GERER', label: 'Gérer la fiche shop, modules & sauvegarde' },
  { code: 'UTILISATEURS_GERER', label: 'Gérer utilisateurs & clés QR' },
];

interface UserFormState {
  nom_complet: string;
  identifiant: string;
  telephone: string;
  guichet: string;
  role: UserRole;
  permissions: PermissionCode[];
  plafond_operation: string;
  plafond_journalier: string;
  client_obligatoire_seuil: string;
  peut_imprimer_duplicata: boolean;
  actif: boolean;
  id_agence: string;
  acces_toutes_agences: boolean;
}

const DEFAULT_ROLE_PERMS: Record<UserRole, PermissionCode[]> = {
  ADMIN: PERMISSION_CATALOG.map((p) => p.code),
  SUPERVISEUR: [
    'DASHBOARD_VOIR',
    'CAISSE_OPERER',
    'CAISSE_TRESORERIE',
    'JOURNAL_VOIR',
    'JOURNAL_EXPORTER',
    'TRANSACTIONS_ANNULER',
    'TAUX_VOIR',
    'TAUX_MODIFIER',
  ],
  CAISSIER: ['DASHBOARD_VOIR', 'CAISSE_OPERER', 'JOURNAL_VOIR', 'TAUX_VOIR'],
  AUDITEUR: ['DASHBOARD_VOIR', 'JOURNAL_VOIR', 'JOURNAL_EXPORTER', 'TAUX_VOIR'],
};

function makeEmptyForm(): UserFormState {
  return {
    nom_complet: '',
    identifiant: '',
    telephone: '',
    guichet: 'Guichet 01',
    role: 'CAISSIER',
    permissions: [...DEFAULT_ROLE_PERMS.CAISSIER],
    plafond_operation: '2000.00',
    plafond_journalier: '10000.00',
    client_obligatoire_seuil: '500.00',
    peut_imprimer_duplicata: true,
    actif: true,
    id_agence: '',
    acces_toutes_agences: false,
  };
}

export function UserOverviewManager() {
  const [users, setUsers] = useState<ShopUser[]>([]);
  const [agencies, setAgencies] = useState<AgenceRecord[]>([]);
  const [roleDefaults, setRoleDefaults] =
    useState<Record<UserRole, PermissionCode[]>>(DEFAULT_ROLE_PERMS);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal Création / Édition
  const [formOpen, setFormOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [form, setForm] = useState<UserFormState>(makeEmptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Modal QR Code généré
  const [qrPayload, setQrPayload] = useState<GeneratedQrKeyPayload | null>(null);
  const [qrGeneratingId, setQrGeneratingId] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ApiService.getUsers();
      setUsers(res.data);
      if (res.role_defaults) {
        setRoleDefaults(res.role_defaults);
      }
      setSelectedUserId((prev) => {
        if (prev && res.data.some((u) => u.id_utilisateur === prev)) return prev;
        return res.data[0]?.id_utilisateur ?? null;
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
    ApiService.getAgencies()
      .then((list) => setAgencies(list))
      .catch(() => setAgencies([]));
  }, [loadUsers]);

  const agencyLabel = useCallback(
    (id?: number | null) => {
      if (!id) return null;
      const found = agencies.find((a) => a.id_agence === id);
      return found ? `${found.code_agence} — ${found.nom_agence}` : null;
    },
    [agencies]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.nom_complet.toLowerCase().includes(q) ||
        u.identifiant.toLowerCase().includes(q) ||
        u.guichet.toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter]);

  const selectedUser = useMemo(
    () => users.find((u) => u.id_utilisateur === selectedUserId) ?? users[0] ?? null,
    [users, selectedUserId]
  );

  const stats = useMemo(() => {
    const actifs = users.filter((u) => u.actif).length;
    const enAttenteQr = users.filter((u) => u.actif && u.premiere_connexion_requise).length;
    const encadrement = users.filter((u) => u.role === 'ADMIN' || u.role === 'SUPERVISEUR').length;
    return { actifs, enAttenteQr, encadrement };
  }, [users]);

  const openCreateModal = () => {
    setEditingUserId(null);
    setForm(makeEmptyForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (user: ShopUser) => {
    setEditingUserId(user.id_utilisateur);
    setForm({
      nom_complet: user.nom_complet,
      identifiant: user.identifiant,
      telephone: user.telephone,
      guichet: user.guichet,
      role: user.role,
      permissions: [...user.permissions],
      plafond_operation: user.plafond_operation,
      plafond_journalier: user.plafond_journalier,
      client_obligatoire_seuil: user.client_obligatoire_seuil,
      peut_imprimer_duplicata: user.peut_imprimer_duplicata,
      actif: user.actif,
      id_agence: user.id_agence ? String(user.id_agence) : '',
      acces_toutes_agences: user.acces_toutes_agences ?? user.role === 'ADMIN',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleRoleChange = (nextRole: UserRole) => {
    setForm((prev) => ({
      ...prev,
      role: nextRole,
      permissions: [...(roleDefaults[nextRole] ?? DEFAULT_ROLE_PERMS[nextRole])],
    }));
  };

  const togglePermission = (perm: PermissionCode) => {
    setForm((prev) => {
      const exists = prev.permissions.includes(perm);
      const next = exists
        ? prev.permissions.filter((p) => p !== perm)
        : [...prev.permissions, perm];
      return { ...prev, permissions: next };
    });
  };

  const handleSaveUser = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        ...form,
        id_agence: form.id_agence ? Number(form.id_agence) : null,
      };
      let saved: ShopUser;
      if (editingUserId) {
        saved = await ApiService.updateUser(editingUserId, payload);
      } else {
        saved = await ApiService.createUser(payload);
      }
      setFormOpen(false);
      setSelectedUserId(saved.id_utilisateur);
      await loadUsers();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateQr = async (user: ShopUser) => {
    setError(null);
    setQrGeneratingId(user.id_utilisateur);
    setCopiedKey(false);
    try {
      const payload = await ApiService.generateUserQr(user.id_utilisateur);
      setQrPayload(payload);
      setSelectedUserId(user.id_utilisateur);
      await loadUsers();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setQrGeneratingId(null);
    }
  };

  const handleResetPin = async (user: ShopUser) => {
    setError(null);
    try {
      await ApiService.resetUserPin(user.id_utilisateur);
      await loadUsers();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleCopyKey = async () => {
    if (!qrPayload) return;
    try {
      await navigator.clipboard.writeText(qrPayload.qr_key);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const initials = (name: string) =>
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? '')
      .join('');

  return (
    <div className="space-y-6">
      {/* En-tête Acorn User Overview */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#2B2B2B] dark:text-white">
            Utilisateurs & Accès du Shop
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Attribuez les rôles, permissions, plafonds opérationnels et générez les clés QR de
            première connexion.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Nouvel utilisateur
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* Layout Acorn pages/user/overview : 4 cols Profil + 8 cols Stats & Équipe */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Colonne Gauche (4 cols) : Fiche Overview de l'opérateur sélectionné */}
        <aside className="lg:col-span-4 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          {selectedUser ? (
            <>
              <div className="flex flex-col items-center text-center pb-5 border-b border-slate-100 dark:border-slate-800">
                <div className="w-16 h-16 rounded-full bg-[#EBF6FD] dark:bg-sky-950/70 text-[#1EA8E7] font-display text-xl font-bold flex items-center justify-center">
                  {initials(selectedUser.nom_complet)}
                </div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-3">
                  {selectedUser.nom_complet}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  @{selectedUser.identifiant} · {ROLE_LABELS[selectedUser.role]}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {selectedUser.guichet}
                  {selectedUser.telephone ? ` · ${selectedUser.telephone}` : ''}
                </p>
                {agencies.length > 1 && (
                  <p className="text-[11px] font-medium text-[#1EA8E7] mt-1">
                    {selectedUser.acces_toutes_agences
                      ? 'Accès : toutes les zones'
                      : agencyLabel(selectedUser.id_agence) || 'Zone non assignée'}
                  </p>
                )}
              </div>

              {/* État & Connexion */}
              <div className="space-y-2.5 text-xs pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Statut du compte</span>
                  <span
                    className={`font-semibold ${
                      selectedUser.actif
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {selectedUser.actif ? 'Actif' : 'Désactivé'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Accès initial</span>
                  <span
                    className={`font-medium ${
                      selectedUser.premiere_connexion_requise
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {selectedUser.premiere_connexion_requise
                      ? '1ère connexion QR requise'
                      : 'Activé'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">PIN personnel</span>
                  <span
                    className={`font-medium ${
                      selectedUser.has_pin
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {selectedUser.has_pin ? 'Configuré' : 'Non défini'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Activité guichet</span>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                    {selectedUser.operations_aujourd_hui ?? 0} auj. ·{' '}
                    {selectedUser.operations_total ?? 0} total
                  </span>
                </div>
              </div>

              {/* Règles métier du Shop */}
              <div className="space-y-2.5 text-xs pb-4 border-b border-slate-100 dark:border-slate-800">
                <p className="font-display font-semibold text-slate-800 dark:text-slate-200">
                  Règles opérationnelles du shop
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Plafond / opération</span>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                    {Number(selectedUser.plafond_operation) === 0
                      ? 'Illimité'
                      : `${formatMoney(selectedUser.plafond_operation)} USD`}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Plafond journalier</span>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                    {Number(selectedUser.plafond_journalier) === 0
                      ? 'Illimité'
                      : `${formatMoney(selectedUser.plafond_journalier)} USD`}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">KYC Client nominatif</span>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                    {Number(selectedUser.client_obligatoire_seuil) === 0
                      ? 'Toujours libre'
                      : `≥ ${formatMoney(selectedUser.client_obligatoire_seuil)} USD`}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Duplicatas PDF anciens</span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {selectedUser.peut_imprimer_duplicata ? 'Autorisé' : 'Restreint'}
                  </span>
                </div>
              </div>

              {/* Permissions actives */}
              <div className="space-y-2 text-xs">
                <p className="font-display font-semibold text-slate-800 dark:text-slate-200">
                  Permissions ({selectedUser.permissions.length})
                </p>
                <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                  {PERMISSION_CATALOG.filter((p) => selectedUser.permissions.includes(p.code)).map(
                    (p) => (
                      <li key={p.code} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#1EA8E7] shrink-0" />
                        <span>{p.label}</span>
                      </li>
                    )
                  )}
                </ul>
              </div>

              {/* Actions Profil */}
              <div className="pt-2 space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleGenerateQr(selectedUser)}
                  disabled={!selectedUser.actif || qrGeneratingId === selectedUser.id_utilisateur}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  <QrCode className="w-4 h-4" />
                  {qrGeneratingId === selectedUser.id_utilisateur
                    ? 'Génération QR...'
                    : 'Générer Code QR (1ère connexion)'}
                </button>

                <button
                  type="button"
                  onClick={() => openEditModal(selectedUser)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Modifier rôle, permissions & règles
                </button>

                {selectedUser.has_pin && (
                  <button
                    type="button"
                    onClick={() => handleResetPin(selectedUser)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-amber-200 dark:border-amber-900/60 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Réinitialiser le PIN personnel
                  </button>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500 text-center py-8">
              Sélectionnez un utilisateur pour consulter son profil.
            </p>
          )}
        </aside>

        {/* Colonne Droite (8 cols) : KPI + Liste des Utilisateurs */}
        <div className="lg:col-span-8 space-y-5">
          {/* 3 Cartes Statistiques Acorn */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Comptes actifs</p>
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {stats.actifs}{' '}
                <span className="text-xs font-normal text-slate-400">/ {users.length}</span>
              </p>
            </div>
            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">En attente QR</p>
              <p className="font-display text-2xl font-bold text-[#1EA8E7] mt-1 tabular-nums">
                {stats.enAttenteQr}
              </p>
            </div>
            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Gérant & Superviseurs</p>
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {stats.encadrement}
              </p>
            </div>
          </div>

          {/* Tableau de l'équipe du Shop */}
          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Équipe du Bureau de Change
              </h2>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Rechercher..."
                    className="h-9 pl-8 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40"
                  />
                </div>
                <select
                  aria-label="Filtrer par rôle"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
                >
                  <option value="">Tous les rôles</option>
                  <option value="ADMIN">Gérant (Admin)</option>
                  <option value="SUPERVISEUR">Superviseur</option>
                  <option value="CAISSIER">Caissier</option>
                  <option value="AUDITEUR">Auditeur</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                    <th className="py-3 px-5">Opérateur</th>
                    <th className="py-3 px-4">Rôle · Guichet</th>
                    <th className="py-3 px-4 text-right">Plafond / Op.</th>
                    <th className="py-3 px-4">Accès QR</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                        Chargement des utilisateurs...
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-xs text-slate-500">
                        Aucun utilisateur trouvé.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isSelected = selectedUser?.id_utilisateur === u.id_utilisateur;
                      return (
                        <tr
                          key={u.id_utilisateur}
                          onClick={() => setSelectedUserId(u.id_utilisateur)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#EBF6FD]/60 dark:bg-sky-950/25'
                              : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/35'
                          }`}
                        >
                          <td className="py-3.5 px-5 whitespace-nowrap">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {u.nom_complet}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              @{u.identifiant}
                              {!u.actif && ' · Désactivé'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              {ROLE_LABELS[u.role]}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {u.guichet}
                              {agencies.length > 1 && (
                                <>
                                  {' · '}
                                  {u.acces_toutes_agences
                                    ? 'Toutes zones'
                                    : agencies.find((a) => a.id_agence === u.id_agence)?.code_agence ||
                                      'Non assigné'}
                                </>
                              )}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-tabular text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {Number(u.plafond_operation) === 0
                              ? 'Illimité'
                              : `${formatMoney(u.plafond_operation)} USD`}
                          </td>
                          <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                            {u.has_pending_qr ? (
                              <span className="font-medium text-[#1EA8E7]">Clé QR active</span>
                            ) : u.premiere_connexion_requise ? (
                              <span className="font-medium text-amber-700 dark:text-amber-400">
                                À générer
                              </span>
                            ) : (
                              <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                Activé
                              </span>
                            )}
                          </td>
                          <td
                            className="py-3.5 px-5 text-right whitespace-nowrap space-x-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => handleGenerateQr(u)}
                              disabled={!u.actif}
                              title="Générer une clé QR de première connexion"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-[#EBF6FD] hover:text-[#1EA8E7] dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              QR
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              title="Modifier"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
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
        </div>
      </div>

      {/* Modal Création / Édition Utilisateur, Rôles, Permissions & Règles */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-[2px]"
          onClick={() => setFormOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={editingUserId ? 'Modifier utilisateur' : 'Nouvel utilisateur'}
        >
          <form
            onSubmit={handleSaveUser}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto acorn-card bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Shield className="w-4 h-4 text-[#1EA8E7]" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {editingUserId
                    ? `Configurer ${form.nom_complet}`
                    : 'Créer un opérateur du shop'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Fermer"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Identité */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nom complet
                </label>
                <input
                  type="text"
                  required
                  value={form.nom_complet}
                  onChange={(e) => setForm((f) => ({ ...f, nom_complet: e.target.value }))}
                  placeholder="Ex: M. Kalala"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Identifiant unique
                </label>
                <input
                  type="text"
                  required
                  value={form.identifiant}
                  onChange={(e) => setForm((f) => ({ ...f, identifiant: e.target.value }))}
                  placeholder="m.kalala"
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Poste / Guichet
                </label>
                <input
                  type="text"
                  value={form.guichet}
                  onChange={(e) => setForm((f) => ({ ...f, guichet: e.target.value }))}
                  placeholder="Guichet 01"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Téléphone
                </label>
                <input
                  type="text"
                  value={form.telephone}
                  onChange={(e) => setForm((f) => ({ ...f, telephone: e.target.value }))}
                  placeholder="+243 ..."
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              {agencies.length > 0 && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Agence / Zone rattachée
                    </label>
                    <select
                      value={form.id_agence}
                      onChange={(e) => setForm((f) => ({ ...f, id_agence: e.target.value }))}
                      className="w-full h-10 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    >
                      <option value="">Siège principal (par défaut)</option>
                      {agencies.map((a) => (
                        <option key={a.id_agence} value={String(a.id_agence)}>
                          {a.code_agence} — {a.nom_agence}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.acces_toutes_agences}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, acces_toutes_agences: e.target.checked }))
                        }
                        className="w-4 h-4 rounded border-slate-300 text-[#1EA8E7]"
                      />
                      Accès à toutes les zones
                    </label>
                  </div>
                </>
              )}
            </div>

            {/* Rôle */}
            <div>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Rôle dans le shop (pré-remplit les permissions recommandées)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleRoleChange(r)}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left transition-colors cursor-pointer ${
                      form.role === r
                        ? 'border-[#1EA8E7] bg-[#EBF6FD] dark:bg-sky-950/60 text-[#1EA8E7]'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {ROLE_LABELS[r]}
                  </button>
                ))}
              </div>
            </div>

            {/* Permissions granulaires */}
            <div>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Permissions accordées
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PERMISSION_CATALOG.map((perm) => {
                  const checked = form.permissions.includes(perm.code);
                  return (
                    <label
                      key={perm.code}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-slate-200/80 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePermission(perm.code)}
                        className="w-4 h-4 rounded border-slate-300 text-[#1EA8E7]"
                      />
                      <span>{perm.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Règles de gestion du Shop d'échange */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Règles de sécurité & plafonds (0 = illimité / libre)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    Plafond / opération (USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.plafond_operation}
                    onChange={(e) => setForm((f) => ({ ...f, plafond_operation: e.target.value }))}
                    className="w-full h-9 px-3 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    Plafond journalier (USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.plafond_journalier}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, plafond_journalier: e.target.value }))
                    }
                    className="w-full h-9 px-3 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    Seuil KYC client (USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.client_obligatoire_seuil}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, client_obligatoire_seuil: e.target.value }))
                    }
                    className="w-full h-9 px-3 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.peut_imprimer_duplicata}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, peut_imprimer_duplicata: e.target.checked }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-[#1EA8E7]"
                  />
                  Autoriser la réimpression de duplicatas PDF anciens
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.actif}
                    onChange={(e) => setForm((f) => ({ ...f, actif: e.target.checked }))}
                    className="w-4 h-4 rounded border-slate-300 text-[#1EA8E7]"
                  />
                  Compte utilisateur actif
                </label>
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                {saving
                  ? 'Enregistrement...'
                  : editingUserId
                  ? 'Enregistrer'
                  : 'Créer l’utilisateur'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Code QR généré pour 1ère connexion */}
      {qrPayload && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
          onClick={() => setQrPayload(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Clé QR de première connexion"
        >
          <div
            className="w-full max-w-sm acorn-card bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between text-left">
              <div>
                <p className="text-xs font-semibold text-[#1EA8E7]">Clé d'accès à usage unique</p>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {qrPayload.user.nom_complet}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {ROLE_LABELS[qrPayload.user.role]} · {qrPayload.user.guichet}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrPayload(null)}
                aria-label="Fermer"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-white rounded-xl border border-slate-200 inline-block">
              <img
                src={qrPayload.qr_data_url}
                alt={`Code QR de première connexion pour ${qrPayload.user.nom_complet}`}
                className="w-52 h-52 mx-auto"
              />
            </div>

            <div className="text-left bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Clé texte</span>
                <span>Expire : {formatDateTimeFr(qrPayload.expires_at)}</span>
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 font-mono-tabular text-[11px] text-slate-800 dark:text-slate-200 truncate">
                  {qrPayload.qr_key}
                </code>
                <button
                  type="button"
                  onClick={handleCopyKey}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  {copiedKey ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {copiedKey ? 'Copié' : 'Copier'}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <a
                href={qrPayload.qr_data_url}
                download={`QR-Acces-${qrPayload.user.identifiant}.png`}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Télécharger QR (PNG)
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
