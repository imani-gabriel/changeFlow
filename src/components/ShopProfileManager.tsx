import {
  Building2,
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  Globe,
  MapPin,
  Phone,
  QrCode,
  Save,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type {
  BackupInfo,
  FormeJuridiqueRdc,
  ModuleKey,
  ShopModulesConfig,
  ShopProfile,
  SubscriptionPlan,
} from '../types/exchange';
import { formatDateTimeFr } from '../utils/format';

interface ShopProfileManagerProps {
  canEdit: boolean;
  modules: ShopModulesConfig;
  onProfileUpdated?: (profile: ShopProfile) => void;
  onModulesUpdated?: (modules: ShopModulesConfig) => void;
  onOpenPublicPreview: () => void;
  onOpenSimulation?: () => void;
}

const PLAN_DEFINITIONS: Array<{
  id: SubscriptionPlan;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'ESSENTIEL',
    title: 'Essentiel',
    subtitle: 'Guichet de change, taux, reçus PDF A5, utilisateurs QR/PIN et vitrine publique RDC.',
  },
  {
    id: 'PRO',
    title: 'Pro (Lot 1 + KYC, Rapport Z & TV)',
    subtitle:
      'Ajoute Caisse & Trésorerie, billetage, extourne, sauvegarde SQLite, KYC, Rapport Z et Écran TV.',
  },
  {
    id: 'ENTREPRISE',
    title: 'Entreprise (Lots 1, 2 & 3 Complets)',
    subtitle:
      'Suite intégrale : tous les modules incluant Taux VIP/LBC, Multi-Agences, Coffre-Fort et Exports BCC/DGI.',
  },
];

const MODULE_DEFINITIONS: Array<{
  key: ModuleKey;
  lot: 1 | 2 | 3;
  label: string;
  description: string;
  requiresCaisse?: boolean;
}> = [
  {
    key: 'caisse_tresorerie',
    lot: 1,
    label: 'Trésorerie & Sessions de Caisse',
    description:
      'Ouverture/clôture journalière, suivi des soldes espèces par devise et mouvements de coffre/banque.',
  },
  {
    key: 'controle_solde_strict',
    lot: 1,
    label: 'Contrôle strict de solde disponible',
    description:
      'Bloque automatiquement tout décaissement si la caisse ne possède pas assez d’espèces dans la devise cible.',
    requiresCaisse: true,
  },
  {
    key: 'billetage_cloture',
    lot: 1,
    label: 'Billetage physique de clôture',
    description:
      'Comptage des coupures (CDF, USD, EUR, GBP) à la fermeture avec calcul automatique de l’écart.',
    requiresCaisse: true,
  },
  {
    key: 'extourne_annulation',
    lot: 1,
    label: 'Extourne & Annulation supervisée',
    description:
      'Permet aux profils autorisés d’annuler une opération avec motif obligatoire, écritures inverses et audit.',
  },
  {
    key: 'pin_operateur',
    lot: 1,
    label: 'PIN personnel opérateur',
    description:
      'Après la 1ère connexion par QR, chaque caissier définit son PIN personnel pour se connecter chaque matin.',
  },
  {
    key: 'sauvegarde_bdd',
    lot: 1,
    label: 'Sauvegarde base de données SQLite',
    description:
      'Active le téléchargement à chaud d’un fichier de sauvegarde complet (.sqlite) depuis l’interface.',
  },
  {
    key: 'vitrine_publique',
    lot: 1,
    label: 'Vitrine commerciale publique (RDC)',
    description:
      'Publie la fiche légale (RCCM, ID.NAT, NIF, Agrément BCC) et les taux indicatifs sur le lien public.',
  },
  {
    key: 'repertoire_clients_kyc',
    lot: 2,
    label: 'Répertoire Clients & Conformité KYC',
    description:
      'Fiches particuliers/entreprises, pièces d’identité (Carte Électeur, Passeport, RCCM), statut VIP et historique.',
  },
  {
    key: 'frais_taux_negocie',
    lot: 2,
    label: 'Taux préférentiel VIP & Commission guichet',
    description:
      'Autorise un taux négocié justifié ou une commission guichet tout en conservant le taux standard sur le reçu.',
  },
  {
    key: 'alertes_conformite_aml',
    lot: 2,
    label: 'Alertes Conformité LBC/FT & Fractionnement',
    description:
      'Détection automatique des gros montants (≥ 5 000 / 10 000 USD), fractionnements 24h et pièces expirées.',
  },
  {
    key: 'comptabilite_rapports_z',
    lot: 2,
    label: 'Rentabilité, Marges & Rapport Z PDF',
    description:
      'Calcul des marges brutes estimées par devise, performance par guichetier et export officiel du Rapport Z en PDF.',
  },
  {
    key: 'multi_agences',
    lot: 3,
    label: 'Multi-Agences & Transferts Inter-Sites',
    description:
      'Gestion des succursales du réseau et suivi des envois/réceptions de liquidités entre agences.',
  },
  {
    key: 'coffre_reserve',
    lot: 3,
    label: 'Coffre-Fort, Réserves & Seuils d’alerte',
    description:
      'Suivi des réserves centrales par devise séparées des guichets, dépôts/retraits banque et alertes de seuil bas.',
  },
  {
    key: 'affichage_ecran_tv',
    lot: 3,
    label: 'Tableau des Cours Écran TV (Comptoir)',
    description:
      'Affichage public plein écran à actualisation automatique avec cours achat/vente et message d’information.',
  },
  {
    key: 'exports_reglementaires_bcc',
    lot: 3,
    label: 'Exports Réglementaires BCC & DGI',
    description:
      'Registre des changes Excel (CSV) et déclaration périodique PDF A4 incluant les opérations ≥ 10 000 USD.',
  },
];

const FORMES_JURIDIQUES: Array<{ value: FormeJuridiqueRdc; label: string }> = [
  { value: 'ETS', label: 'Établissement (ETS)' },
  { value: 'SARL', label: 'SARL' },
  { value: 'SARLU', label: 'SARLU' },
  { value: 'SA', label: 'SA' },
  { value: 'SAS', label: 'SAS' },
  { value: 'SNC', label: 'SNC' },
  { value: 'SCS', label: 'SCS' },
];

const PROVINCES_RDC = [
  'Kinshasa',
  'Haut-Katanga',
  'Lualaba',
  'Nord-Kivu',
  'Sud-Kivu',
  'Kongo-Central',
  'Tshopo',
  'Kasaï-Oriental',
  'Kasaï-Central',
  'Kasaï',
  'Équateur',
  'Ituri',
  'Maniema',
  'Tanganyika',
  'Haut-Lomami',
  'Lomami',
  'Sankuru',
  'Kwango',
  'Kwilu',
  'Mai-Ndombe',
  'Mongala',
  'Nord-Ubangi',
  'Sud-Ubangi',
  'Tshuapa',
  'Bas-Uele',
  'Haut-Uele',
];

export function ShopProfileManager({
  canEdit,
  modules,
  onProfileUpdated,
  onModulesUpdated,
  onOpenPublicPreview,
  onOpenSimulation,
}: ShopProfileManagerProps) {
  const [activeTab, setActiveTab] = useState<'fiche' | 'modules'>('fiche');
  const [form, setForm] = useState<ShopProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [qrData, setQrData] = useState<{ qr_data_url: string; url: string } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [modulesSaving, setModulesSaving] = useState(false);
  const [backupInfo, setBackupInfo] = useState<BackupInfo | null>(null);
  const [downloadingBackup, setDownloadingBackup] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const profile = await ApiService.getShopProfile();
      setForm(profile);
      if (canEdit) {
        const [qr, bak] = await Promise.all([
          ApiService.getShopPublicQr().catch(() => null),
          ApiService.getBackupInfo().catch(() => null),
        ]);
        if (qr) setQrData(qr);
        if (bak) setBackupInfo(bak);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [canEdit]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApplyPlan = async (plan: SubscriptionPlan) => {
    if (!canEdit) return;
    setError(null);
    setSuccessMsg(null);
    setModulesSaving(true);
    try {
      const updated = await ApiService.updateModulesConfig({ apply_preset: plan });
      onModulesUpdated?.(updated);
      setForm((prev) => (prev ? { ...prev, vitrine_publique_active: updated.vitrine_publique } : prev));
      setSuccessMsg(`Formule d'abonnement « ${plan} » appliquée aux modules du shop.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setModulesSaving(false);
    }
  };

  const handleToggleModule = async (key: ModuleKey, nextValue: boolean) => {
    if (!canEdit) return;
    setError(null);
    setSuccessMsg(null);
    setModulesSaving(true);
    try {
      const updated = await ApiService.updateModulesConfig({ [key]: nextValue });
      onModulesUpdated?.(updated);
      if (key === 'vitrine_publique') {
        setForm((prev) =>
          prev ? { ...prev, vitrine_publique_active: updated.vitrine_publique } : prev
        );
      }
      setSuccessMsg('Options modulaires mises à jour.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setModulesSaving(false);
    }
  };

  const handleDownloadBackup = async () => {
    setError(null);
    setSuccessMsg(null);
    setDownloadingBackup(true);
    try {
      const { blobUrl, filename } = await ApiService.downloadDatabaseBackupBlob();
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
      const refreshed = await ApiService.getBackupInfo().catch(() => null);
      if (refreshed) setBackupInfo(refreshed);
      setSuccessMsg(`Sauvegarde téléchargée (${filename}).`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDownloadingBackup(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form || !canEdit) return;
    setError(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      const saved = await ApiService.updateShopProfile(form);
      setForm(saved);
      onProfileUpdated?.(saved);
      setSuccessMsg(
        'Fiche du shop enregistrée. Les reçus PDF et la vitrine publique sont immédiatement mis à jour.'
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const publicUrl =
    qrData?.url ||
    (typeof window !== 'undefined' ? `${window.location.origin}/?vitrine=1` : '/?vitrine=1');

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (loading || !form) {
    return (
      <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500">
        {error ? error : 'Chargement de la fiche commerciale du shop...'}
      </div>
    );
  }

  const fullAddress = [form.adresse_physique, form.commune, form.ville, form.province]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#2B2B2B] dark:text-white">
            Mon Shop & Informations Commerciales (RDC)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Enregistrez les mentions légales (RCCM, ID.NAT, NIF, Agrément BCC), l'adresse et les
            contacts visibles au public et imprimés sur vos reçus.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenSimulation && (
            <button
              type="button"
              onClick={onOpenSimulation}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E222A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Simulation Abonné (A / B / C)
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPublicPreview}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E222A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#1EA8E7]" />
            Voir la vitrine publique
          </button>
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

      {/* Onglets Fiche Commerciale vs Modules & Sauvegarde */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('fiche')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'fiche'
              ? 'border-[#1EA8E7] text-[#1EA8E7]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          Fiche Commerciale & RDC
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('modules')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'modules'
              ? 'border-[#1EA8E7] text-[#1EA8E7]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Modules, Abonnement & Sauvegarde
        </button>
      </div>

      {activeTab === 'modules' ? (
        <div className="space-y-6">
          {/* Choix de la gamme d'abonnement */}
          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Gamme d'abonnement & Profil de modules
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Appliquez un pack prédéfini ou activez individuellement chaque module métier ci-dessous.
                </p>
              </div>
              <span className="font-mono-tabular text-xs font-semibold text-[#1EA8E7]">
                Formule actuelle : {modules.plan_abonnement}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {PLAN_DEFINITIONS.map((plan) => {
                const isSelected = modules.plan_abonnement === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    disabled={!canEdit || modulesSaving}
                    onClick={() => handleApplyPlan(plan.id)}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer disabled:opacity-60 ${
                      isSelected
                        ? 'border-[#1EA8E7] bg-[#EBF6FD]/60 dark:bg-sky-950/35'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {plan.title}
                      </span>
                      {isSelected && <Check className="w-4 h-4 text-[#1EA8E7]" />}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                      {plan.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggles granulaires par module (Lot 1 & Lot 2) */}
          {[
            {
              lot: 1 as const,
              title: 'Lot 1 — Exploitation, Trésorerie & Sécurité',
              subtitle:
                'Modules fondamentaux de contrôle des espèces, billetage, extournes et sauvegarde.',
            },
            {
              lot: 2 as const,
              title: 'Lot 2 — Clients KYC, Tarifs VIP, Conformité LBC/FT & Rapports Z',
              subtitle:
                'Options métier avancées pour la connaissance client, la gestion des marges et le suivi réglementaire.',
            },
            {
              lot: 3 as const,
              title: 'Lot 3 — Multi-Agences, Coffre-Fort, Écran TV & Exports BCC/DGI',
              subtitle:
                'Capacités réseau et conformité réglementaire pour les bureaux de change multi-sites et grands comptes.',
            },
          ].map((group) => (
            <div
              key={group.lot}
              className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-4"
            >
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {group.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {group.subtitle}
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {MODULE_DEFINITIONS.filter((m) => m.lot === group.lot).map((mod) => {
                  const enabled = Boolean(modules[mod.key]);
                  const dependencyLocked = Boolean(
                    mod.requiresCaisse && !modules.caisse_tresorerie
                  );
                  return (
                    <div
                      key={mod.key}
                      className="py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {mod.label}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {mod.description}
                          {dependencyLocked && ' (Nécessite le module Trésorerie & Caisse)'}
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-2.5 shrink-0 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!canEdit || modulesSaving || dependencyLocked}
                          checked={enabled}
                          onChange={(e) => handleToggleModule(mod.key, e.target.checked)}
                          className="w-4 h-4 rounded border-slate-300 text-[#1EA8E7] cursor-pointer disabled:opacity-40"
                        />
                        <span
                          className={`text-xs font-semibold w-14 text-right ${
                            enabled
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {enabled ? 'Actif' : 'Inactif'}
                        </span>
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Sauvegarde Base de Données SQLite */}
          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Database className="w-4 h-4 text-[#1EA8E7]" />
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Sauvegarde de la base de données (.sqlite)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Copie cohérente à chaud (WAL-safe) de toutes les transactions, taux, caisse et utilisateurs.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={!canEdit || !modules.sauvegarde_bdd || downloadingBackup}
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                {downloadingBackup ? 'Export en cours...' : 'Télécharger sauvegarde (.sqlite)'}
              </button>
            </div>

            {!modules.sauvegarde_bdd ? (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Activez le module « Sauvegarde base de données SQLite » ci-dessus pour autoriser les exports.
              </p>
            ) : backupInfo ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Taille du fichier</p>
                  <p className="font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
                    {(backupInfo.db_size_bytes / 1024).toFixed(1)} Ko
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Opérations archivées</p>
                  <p className="font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
                    {backupInfo.transactions_count}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Mouvements caisse</p>
                  <p className="font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
                    {backupInfo.mouvements_count}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Dernière sauvegarde</p>
                  <p className="font-mono-tabular font-semibold text-slate-900 dark:text-white mt-0.5">
                    {backupInfo.last_backup_at
                      ? `${formatDateTimeFr(backupInfo.last_backup_at)} (${backupInfo.last_backup_by})`
                      : 'Aucune encore'}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        /* Disposition Acorn 4 / 8 colonnes */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Colonne Gauche (4 cols) : Aperçu Carte Publique & QR Vitrine */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-start gap-3.5 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="w-12 h-12 rounded-xl bg-[#EBF6FD] dark:bg-sky-950/70 text-[#1EA8E7] flex items-center justify-center shrink-0">
                <Building2 className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#1EA8E7]">
                  {form.forme_juridique} · Bureau de Change
                </p>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug mt-0.5">
                  {form.nom_commercial || 'Nom du shop'}
                </h2>
                {form.slogan && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{form.slogan}</p>
                )}
              </div>
            </div>

            {/* Mentions RDC */}
            <div className="space-y-2 text-xs pb-4 border-b border-slate-100 dark:border-slate-800">
              <p className="font-display font-semibold text-slate-800 dark:text-slate-200">
                Identification Légale RDC
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">RCCM</span>
                <span className="font-mono-tabular font-medium text-slate-900 dark:text-slate-100 text-right">
                  {form.rccm || 'Non renseigné'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">ID. NAT</span>
                <span className="font-mono-tabular font-medium text-slate-900 dark:text-slate-100 text-right">
                  {form.id_nat || 'Non renseigné'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">NIF / Impôt</span>
                <span className="font-mono-tabular font-medium text-slate-900 dark:text-slate-100 text-right">
                  {form.nif || 'Non renseigné'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Agrément BCC</span>
                <span className="font-mono-tabular font-medium text-slate-900 dark:text-slate-100 text-right">
                  {form.agrement_bcc || 'Non renseigné'}
                </span>
              </div>
            </div>

            {/* Localisation & Contacts */}
            <div className="space-y-2.5 text-xs pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-start gap-2 text-slate-600 dark:text-slate-300">
                <MapPin className="w-3.5 h-3.5 text-[#1EA8E7] shrink-0 mt-0.5" />
                <span>{fullAddress || 'Adresse physique non renseignée'}</span>
              </div>
              {form.telephone && (
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <Phone className="w-3.5 h-3.5 text-[#1EA8E7] shrink-0" />
                  <span className="font-mono-tabular">{form.telephone}</span>
                </div>
              )}
              {form.email && (
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <Globe className="w-3.5 h-3.5 text-[#1EA8E7] shrink-0" />
                  <span className="truncate">{form.email}</span>
                </div>
              )}
            </div>

            {/* Lien & QR Code Vitrine Publique */}
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Visibilité publique
                </span>
                <span
                  className={`font-semibold ${
                    form.vitrine_publique_active
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {form.vitrine_publique_active ? 'Publiée' : 'Masquée'}
                </span>
              </div>

              {qrData && form.vitrine_publique_active && (
                <div className="pt-2 text-center space-y-2.5">
                  <div className="p-2.5 bg-white rounded-xl border border-slate-200 inline-block">
                    <img
                      src={qrData.qr_data_url}
                      alt="QR Code Vitrine Publique du Shop"
                      className="w-36 h-36 mx-auto"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    À afficher au comptoir : vos clients scannent ce QR pour vérifier votre RCCM,
                    ID.NAT, adresse et taux du jour.
                  </p>
                  <div className="flex items-center gap-2">
                    <a
                      href={qrData.qr_data_url}
                      download="QR-Vitrine-Shop.png"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Download className="w-3.5 h-3.5" />
                      QR PNG
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {copiedUrl ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedUrl ? 'Lien copié' : 'Copier lien'}
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-between text-[11px] text-slate-400">
                <span>Dernière mise à jour</span>
                <span className="font-mono-tabular">{formatDateTimeFr(form.updated_at)}</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Colonne Droite (8 cols) : Formulaire Complet Commercial & RDC */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-6"
        >
          {/* Section 1 : Identité Commerciale */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <Building2 className="w-4 h-4 text-[#1EA8E7]" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Identité commerciale & Présentation publique
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Dénomination commerciale du shop *
                </label>
                <input
                  type="text"
                  required
                  disabled={!canEdit}
                  value={form.nom_commercial}
                  onChange={(e) => setForm({ ...form, nom_commercial: e.target.value })}
                  placeholder="Ex: ChangeFlow Exchange SARL"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Forme juridique (OHADA/RDC)
                </label>
                <select
                  disabled={!canEdit}
                  value={form.forme_juridique}
                  onChange={(e) =>
                    setForm({ ...form, forme_juridique: e.target.value as FormeJuridiqueRdc })
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                >
                  {FORMES_JURIDIQUES.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Slogan ou accoche commerciale
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.slogan}
                onChange={(e) => setForm({ ...form, slogan: e.target.value })}
                placeholder="Ex: Change rapide, transparent et conforme en RDC"
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Description du shop (visible par le public)
              </label>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Présentez votre bureau de change, votre spécialité et vos engagements envers la clientèle..."
                className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Devises traitées au guichet
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.devises_acceptees}
                  onChange={(e) => setForm({ ...form, devises_acceptees: e.target.value })}
                  placeholder="CDF · USD · EUR · GBP"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Services proposés (séparés par des virgules)
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.services_proposes}
                  onChange={(e) => setForm({ ...form, services_proposes: e.target.value })}
                  placeholder="Change manuel espèces, Grosses coupures, Reçu officiel"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          {/* Section 2 : Mentions Légales & Réglementaires RDC */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <ShieldCheck className="w-4 h-4 text-[#1EA8E7]" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Documents Légaux & Fiscaux (République Démocratique du Congo)
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Numéro RCCM
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.rccm}
                  onChange={(e) => setForm({ ...form, rccm: e.target.value })}
                  placeholder="Ex: CD/KIN/RCCM/23-B-01482"
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Identification Nationale (ID. NAT)
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.id_nat}
                  onChange={(e) => setForm({ ...form, id_nat: e.target.value })}
                  placeholder="Ex: 01-K6500-N48219P"
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Numéro Impôt / NIF (DGI)
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.nif}
                  onChange={(e) => setForm({ ...form, nif: e.target.value })}
                  placeholder="Ex: A2309481K"
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Agrément Banque Centrale du Congo (BCC)
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.agrement_bcc}
                  onChange={(e) => setForm({ ...form, agrement_bcc: e.target.value })}
                  placeholder="Ex: BCC/DIR.SUP/BC/042/2024"
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          {/* Section 3 : Adresse Physique & Coordonnées */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <MapPin className="w-4 h-4 text-[#1EA8E7]" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Adresse physique & Coordonnées de contact
              </h3>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Adresse physique (N°, Avenue, Immeuble, Référence)
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.adresse_physique}
                onChange={(e) => setForm({ ...form, adresse_physique: e.target.value })}
                placeholder="Ex: N° 14, Avenue du Port, Immeuble Horizon"
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Commune / Territoire
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.commune}
                  onChange={(e) => setForm({ ...form, commune: e.target.value })}
                  placeholder="Ex: Gombe"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ville
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.ville}
                  onChange={(e) => setForm({ ...form, ville: e.target.value })}
                  placeholder="Ex: Kinshasa"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Province (RDC)
                </label>
                <select
                  disabled={!canEdit}
                  value={form.province}
                  onChange={(e) => setForm({ ...form, province: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                >
                  <option value="">Sélectionner une province...</option>
                  {PROVINCES_RDC.map((prov) => (
                    <option key={prov} value={prov}>
                      {prov}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Téléphone principal
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.telephone}
                  onChange={(e) => setForm({ ...form, telephone: e.target.value })}
                  placeholder="+243 81 000 0001"
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  WhatsApp commercial
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.whatsapp}
                  onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                  placeholder="+243 81 000 0001"
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email professionnel
                </label>
                <input
                  type="email"
                  disabled={!canEdit}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="contact@monshop.cd"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Site web (optionnel)
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.site_web}
                  onChange={(e) => setForm({ ...form, site_web: e.target.value })}
                  placeholder="https://monshop.cd"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Horaires d'ouverture
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.horaires}
                onChange={(e) => setForm({ ...form, horaires: e.target.value })}
                placeholder="Ex: Lundi – Samedi : 08h00 – 17h30"
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
              />
            </div>
          </div>

          {/* Section 4 : Visibilité publique */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Options de diffusion publique
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8">
              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={form.vitrine_publique_active}
                  onChange={(e) =>
                    setForm({ ...form, vitrine_publique_active: e.target.checked })
                  }
                  className="w-4 h-4 rounded border-slate-300 text-[#1EA8E7]"
                />
                Rendre la fiche commerciale & légale visible au public (sans connexion)
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={form.afficher_taux_public}
                  onChange={(e) => setForm({ ...form, afficher_taux_public: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-[#1EA8E7]"
                />
                Afficher les cours indicatifs du jour sur la vitrine
              </label>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <a
              href="/?vitrine=1"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1EA8E7] hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Ouvrir le lien public dans un onglet
            </a>

            {canEdit ? (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Enregistrement...' : 'Enregistrer la fiche du shop'}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <QrCode className="w-3.5 h-3.5" />
                Lecture seule (permission requise pour modifier)
              </span>
            )}
          </div>
        </form>
      </div>
      )}
    </div>
  );
}
