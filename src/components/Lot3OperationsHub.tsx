import {
  ArrowRightLeft,
  Building,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Settings2,
  Tv,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type {
  AgenceRecord,
  AgenceZoneSummary,
  CoffreSoldeDevise,
  DeclarationBccSummary,
  Devise,
  ShopModulesConfig,
  ShopUser,
  TenantContextSummary,
  TransfertInterAgenceRecord,
  TvDisplayPayload,
  TypeMouvementCoffre,
  VaultOverview,
} from '../types/exchange';
import { formatDateTimeFr, formatMoney } from '../utils/format';

interface Lot3OperationsHubProps {
  modules: ShopModulesConfig;
  currentUser: ShopUser;
  onOpenTvMode: () => void;
}

type HubTab = 'agences' | 'coffre' | 'exports' | 'tv';

const MOUVEMENT_COFFRE_LABELS: Record<TypeMouvementCoffre, string> = {
  ENTREE_COFFRE: 'Entrée directe au coffre',
  SORTIE_VERS_GUICHET: 'Alimentation guichet (Sortie)',
  RETOUR_GUICHET: 'Retour fin de journée (Entrée)',
  DEPOT_BANQUE: 'Dépôt banque (Sortie)',
  RETRAIT_BANQUE: 'Retrait banque (Entrée)',
  INVENTAIRE: 'Ajustement inventaire',
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function monthStartIso(): string {
  return `${todayIso().slice(0, 7)}-01`;
}

export function Lot3OperationsHub({
  modules,
  currentUser,
  onOpenTvMode,
}: Lot3OperationsHubProps) {
  const availableTabs: Array<{ id: HubTab; label: string }> = [
    ...(modules.multi_agences ? [{ id: 'agences' as HubTab, label: 'Multi-Agences & Transferts' }] : []),
    ...(modules.coffre_reserve ? [{ id: 'coffre' as HubTab, label: 'Coffre-Fort & Réserves' }] : []),
    ...(modules.exports_reglementaires_bcc
      ? [{ id: 'exports' as HubTab, label: 'Exports BCC & DGI' }]
      : []),
    ...(modules.affichage_ecran_tv ? [{ id: 'tv' as HubTab, label: 'Écran TV Cours' }] : []),
  ];

  const [activeTab, setActiveTab] = useState<HubTab>(availableTabs[0]?.id ?? 'agences');
  const [devises, setDevises] = useState<Devise[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isManager =
    currentUser.role === 'ADMIN' || currentUser.permissions.includes('SHOP_GERER');

  // Agences & Transferts
  const [agencies, setAgencies] = useState<AgenceRecord[]>([]);
  const [zoneSummaries, setZoneSummaries] = useState<AgenceZoneSummary[]>([]);
  const [orgContext, setOrgContext] = useState<TenantContextSummary | null>(null);
  const [transfers, setTransfers] = useState<TransfertInterAgenceRecord[]>([]);
  const [agencyModalOpen, setAgencyModalOpen] = useState(false);
  const [editingAgency, setEditingAgency] = useState<AgenceRecord | null>(null);
  const [agencyForm, setAgencyForm] = useState({
    code_agence: '',
    nom_agence: '',
    ville: 'Kinshasa',
    commune: '',
    adresse: '',
    telephone: '',
    responsable: '',
    est_siege: false,
    taux_independant: false,
    actif: true,
  });

  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferForm, setTransferForm] = useState({
    id_agence_source: '',
    id_agence_cible: '',
    id_devise: '',
    montant: '',
    motif: '',
  });
  const [resolvingTransfer, setResolvingTransfer] = useState<TransfertInterAgenceRecord | null>(null);
  const [resolveNote, setResolveNote] = useState('');
  const [resolveStatut, setResolveStatut] = useState<'RECU' | 'ANNULE'>('RECU');

  // Coffre-Fort
  const [vault, setVault] = useState<VaultOverview | null>(null);
  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [vaultForm, setVaultForm] = useState({
    id_agence: '',
    id_devise: '',
    type_mouvement: 'SORTIE_VERS_GUICHET' as TypeMouvementCoffre,
    sens: 'SORTIE' as 'ENTREE' | 'SORTIE',
    montant: '',
    motif: '',
    reference_piece: '',
  });
  const [thresholdTarget, setThresholdTarget] = useState<CoffreSoldeDevise | null>(null);
  const [thresholdForm, setThresholdForm] = useState({
    seuil_alerte_bas: '',
    reserve_cible: '',
  });

  // Exports BCC / DGI
  const [bccStart, setBccStart] = useState(monthStartIso());
  const [bccEnd, setBccEnd] = useState(todayIso());
  const [bccSummary, setBccSummary] = useState<DeclarationBccSummary | null>(null);
  const [bccLoading, setBccLoading] = useState(false);
  const [bccPdfUrl, setBccPdfUrl] = useState<string | null>(null);

  // Écran TV
  const [tvPayload, setTvPayload] = useState<TvDisplayPayload | null>(null);
  const [tvMessage, setTvMessage] = useState('');
  const [tvSpread, setTvSpread] = useState('1.20');
  const [copiedTvUrl, setCopiedTvUrl] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((t) => t.id === activeTab)) {
      setActiveTab(availableTabs[0].id);
    }
  }, [activeTab, availableTabs]);

  useEffect(() => {
    ApiService.getDevises(true)
      .then((list) => {
        setDevises(list);
        if (list.length > 0) {
          setTransferForm((prev) => ({
            ...prev,
            id_devise: prev.id_devise || String(list[0].id_devise),
          }));
          setVaultForm((prev) => ({
            ...prev,
            id_devise: prev.id_devise || String(list[0].id_devise),
          }));
        }
      })
      .catch(() => {});
  }, []);

  const loadAgenciesData = useCallback(async () => {
    if (!modules.multi_agences) return;
    try {
      const [ags, trfs, sums, ctx] = await Promise.all([
        ApiService.getAgencies(),
        ApiService.getAgencyTransfers(),
        ApiService.getAgencySummaries().catch(() => [] as AgenceZoneSummary[]),
        ApiService.getOrganisationContext().catch(() => null),
      ]);
      setAgencies(ags);
      setTransfers(trfs);
      setZoneSummaries(sums);
      setOrgContext(ctx);
      if (ags.length >= 2) {
        setTransferForm((prev) => ({
          ...prev,
          id_agence_source: prev.id_agence_source || String(ags[0].id_agence),
          id_agence_cible: prev.id_agence_cible || String(ags[1].id_agence),
        }));
      } else if (ags.length === 1) {
        setTransferForm((prev) => ({
          ...prev,
          id_agence_source: prev.id_agence_source || String(ags[0].id_agence),
        }));
      }
    } catch (err) {
      setError((err as Error).message);
    }
  }, [modules.multi_agences]);

  const loadVaultData = useCallback(async () => {
    if (!modules.coffre_reserve) return;
    try {
      const data = await ApiService.getVaultOverview();
      setVault(data);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [modules.coffre_reserve]);

  const loadBccData = useCallback(async () => {
    if (!modules.exports_reglementaires_bcc) return;
    setBccLoading(true);
    try {
      const data = await ApiService.getBccSummary(bccStart, bccEnd);
      setBccSummary(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBccLoading(false);
    }
  }, [modules.exports_reglementaires_bcc, bccStart, bccEnd]);

  const loadTvData = useCallback(async () => {
    if (!modules.affichage_ecran_tv) return;
    try {
      const data = await ApiService.getTvDisplay();
      setTvPayload(data);
      setTvMessage(data.message_defilant);
      setTvSpread(data.spread_pct);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [modules.affichage_ecran_tv]);

  useEffect(() => {
    setError(null);
    if (activeTab === 'agences') loadAgenciesData();
    if (activeTab === 'coffre') {
      loadVaultData();
      if (modules.multi_agences && agencies.length === 0) {
        ApiService.getAgencies().then(setAgencies).catch(() => {});
      }
    }
    if (activeTab === 'exports') loadBccData();
    if (activeTab === 'tv') loadTvData();
  }, [
    activeTab,
    loadAgenciesData,
    loadVaultData,
    loadBccData,
    loadTvData,
    modules.multi_agences,
    agencies.length,
  ]);

  useEffect(() => {
    return () => {
      if (bccPdfUrl) URL.revokeObjectURL(bccPdfUrl);
    };
  }, [bccPdfUrl]);

  const openCreateAgency = () => {
    setEditingAgency(null);
    setAgencyForm({
      code_agence: '',
      nom_agence: '',
      ville: 'Kinshasa',
      commune: '',
      adresse: '',
      telephone: '',
      responsable: '',
      est_siege: false,
      taux_independant: false,
      actif: true,
    });
    setAgencyModalOpen(true);
  };

  const openEditAgency = (ag: AgenceRecord) => {
    setEditingAgency(ag);
    setAgencyForm({
      code_agence: ag.code_agence,
      nom_agence: ag.nom_agence,
      ville: ag.ville,
      commune: ag.commune,
      adresse: ag.adresse,
      telephone: ag.telephone,
      responsable: ag.responsable,
      est_siege: ag.est_siege,
      taux_independant: Boolean(ag.taux_independant),
      actif: ag.actif,
    });
    setAgencyModalOpen(true);
  };

  const handleSaveAgency = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      if (editingAgency) {
        await ApiService.updateAgency(editingAgency.id_agence, agencyForm);
        setSuccess(`Agence « ${agencyForm.nom_agence} » mise à jour.`);
      } else {
        await ApiService.createAgency(agencyForm);
        setSuccess(`Nouvelle agence « ${agencyForm.nom_agence} » créée.`);
      }
      setAgencyModalOpen(false);
      await loadAgenciesData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateTransfer = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const created = await ApiService.createAgencyTransfer({
        id_agence_source: Number(transferForm.id_agence_source),
        id_agence_cible: Number(transferForm.id_agence_cible),
        id_devise: Number(transferForm.id_devise),
        montant: transferForm.montant,
        motif: transferForm.motif,
      });
      setSuccess(`Transfert inter-agences ${created.reference} enregistré.`);
      setTransferModalOpen(false);
      setTransferForm((prev) => ({ ...prev, montant: '', motif: '' }));
      await loadAgenciesData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveTransfer = async (e: FormEvent) => {
    e.preventDefault();
    if (!resolvingTransfer) return;
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await ApiService.resolveAgencyTransfer(
        resolvingTransfer.id_transfert,
        resolveStatut,
        resolveNote
      );
      setSuccess(
        resolveStatut === 'RECU'
          ? `Réception confirmée pour ${resolvingTransfer.reference}.`
          : `Transfert ${resolvingTransfer.reference} annulé.`
      );
      setResolvingTransfer(null);
      setResolveNote('');
      await loadAgenciesData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddVaultMovement = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await ApiService.addVaultMovement({
        id_agence: vaultForm.id_agence ? Number(vaultForm.id_agence) : null,
        id_devise: Number(vaultForm.id_devise),
        type_mouvement: vaultForm.type_mouvement,
        sens: vaultForm.type_mouvement === 'INVENTAIRE' ? vaultForm.sens : undefined,
        montant: vaultForm.montant,
        motif: vaultForm.motif,
        reference_piece: vaultForm.reference_piece,
      });
      setSuccess('Mouvement de coffre enregistré.');
      setVaultModalOpen(false);
      setVaultForm((prev) => ({ ...prev, montant: '', motif: '', reference_piece: '' }));
      await loadVaultData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveThreshold = async (e: FormEvent) => {
    e.preventDefault();
    if (!thresholdTarget) return;
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const updated = await ApiService.updateVaultThreshold(thresholdTarget.id_devise, {
        seuil_alerte_bas: thresholdForm.seuil_alerte_bas,
        reserve_cible: thresholdForm.reserve_cible,
      });
      setVault(updated);
      setSuccess(`Seuils de réserve ${thresholdTarget.code_devise} mis à jour.`);
      setThresholdTarget(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadCsv = async () => {
    setError(null);
    setSuccess(null);
    try {
      const { blobUrl, filename } = await ApiService.downloadBccCsvBlob(bccStart, bccEnd);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
      setSuccess(`Registre CSV téléchargé (${filename}).`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handlePreviewBccPdf = async () => {
    setError(null);
    try {
      const url = await ApiService.fetchBccPdfBlobUrl(bccStart, bccEnd, false);
      if (bccPdfUrl) URL.revokeObjectURL(bccPdfUrl);
      setBccPdfUrl(url);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDownloadBccPdf = async () => {
    setError(null);
    try {
      const url = await ApiService.fetchBccPdfBlobUrl(bccStart, bccEnd, true);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Declaration-BCC-${bccStart}_${bccEnd}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      setSuccess('Déclaration BCC / DGI PDF téléchargée.');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSaveTvSettings = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const updated = await ApiService.updateTvSettings({
        message_defilant: tvMessage,
        spread_pct: tvSpread,
      });
      setTvPayload(updated);
      setSuccess("Paramètres de l'écran TV enregistrés.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const tvUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?ecran=1` : '/?ecran=1';

  const handleCopyTvUrl = async () => {
    try {
      await navigator.clipboard.writeText(tvUrl);
      setCopiedTvUrl(true);
      setTimeout(() => setCopiedTvUrl(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#2B2B2B] dark:text-white">
            Pilotage Entreprise & Réseau
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Multi-agences, réserves coffre-fort, déclarations réglementaires BCC/DGI et affichage
            public des cours sur écran TV.
          </p>
        </div>

        {modules.affichage_ecran_tv && (
          <button
            type="button"
            onClick={onOpenTvMode}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Tv className="w-3.5 h-3.5" />
            Ouvrir Écran TV
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-400"
        >
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Navigation par onglets Lot 3 */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        {availableTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              setError(null);
              setSuccess(null);
            }}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'border-[#1EA8E7] text-[#1EA8E7]'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ONGLET 1 : MULTI-AGENCES & TRANSFERTS */}
      {activeTab === 'agences' && modules.multi_agences && (
        <div className="space-y-6">
          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Building className="w-4 h-4 text-[#1EA8E7]" />
                  Agences & Points de Change
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {agencies.filter((a) => a.actif).length} site(s) actif(s) sur {agencies.length}
                  {orgContext && (
                    <span className="ml-2 font-mono-tabular">
                      · Formule {orgContext.plan_abonnement} (
                      {orgContext.max_shops === null
                        ? 'shops illimités'
                        : `quota ${orgContext.shops_total}/${orgContext.max_shops}`}
                      )
                    </span>
                  )}
                </p>
              </div>
              {isManager && (
                <button
                  type="button"
                  onClick={openCreateAgency}
                  disabled={Boolean(orgContext?.quota_atteint)}
                  title={
                    orgContext?.quota_atteint
                      ? `Quota atteint (${orgContext.max_shops} shop max sur ${orgContext.plan_abonnement})`
                      : undefined
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nouvelle agence
                </button>
              )}
            </div>

            {orgContext?.quota_atteint && (
              <div className="px-6 py-2.5 border-b border-amber-200/70 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-300">
                Quota atteint pour la formule {orgContext.plan_abonnement} ({orgContext.max_shops}{' '}
                shop(s)). Passez à la formule supérieure pour ouvrir une zone supplémentaire.
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                    <th className="py-3 px-6">Code</th>
                    <th className="py-3 px-4">Agence</th>
                    <th className="py-3 px-4">Ville / Commune</th>
                    <th className="py-3 px-4">Politique de taux</th>
                    <th className="py-3 px-4 text-right">Activité jour</th>
                    <th className="py-3 px-4">Responsable</th>
                    <th className="py-3 px-4">Statut</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {agencies.map((ag) => {
                    const summary = zoneSummaries.find((s) => s.id_agence === ag.id_agence);
                    return (
                      <tr
                        key={ag.id_agence}
                        className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30"
                      >
                        <td className="py-3 px-6 font-mono-tabular font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {ag.code_agence}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {ag.nom_agence}
                          </p>
                          {ag.adresse && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {ag.adresse}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {[ag.ville, ag.commune].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {ag.est_siege
                            ? 'Taux siège'
                            : ag.taux_independant
                            ? 'Taux local'
                            : 'Hérité du siège'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {summary ? (
                            <div>
                              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                                {summary.operations_jour} op. · {formatMoney(summary.volume_usd_estime)} USD
                              </span>
                              <span className="block text-[11px] text-slate-400 font-mono-tabular">
                                {summary.nb_utilisateurs} agent(s)
                                {summary.caisse_ouverte ? ' · Caisse ouverte' : ''}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {ag.responsable || '—'}
                          {ag.telephone && (
                            <span className="block font-mono-tabular text-[11px] text-slate-400">
                              {ag.telephone}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              ag.actif
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {ag.est_siege ? 'Siège · ' : ''}
                            {ag.actif ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3 px-6 text-right">
                          {isManager ? (
                            <button
                              type="button"
                              onClick={() => openEditAgency(ag)}
                              className="text-xs font-semibold text-[#1EA8E7] hover:underline cursor-pointer"
                            >
                              Modifier
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Transferts Inter-Sites */}
          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ArrowRightLeft className="w-4 h-4 text-[#1EA8E7]" />
                  Transferts de Liquidités Inter-Agences
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Traçabilité des envois d'espèces entre succursales avec confirmation de réception.
                </p>
              </div>
              <button
                type="button"
                disabled={agencies.filter((a) => a.actif).length < 2}
                onClick={() => setTransferModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#1EA8E7]" />
                Nouveau transfert
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                    <th className="py-3 px-6">Référence</th>
                    <th className="py-3 px-4">Trajet</th>
                    <th className="py-3 px-4 text-right">Montant</th>
                    <th className="py-3 px-4">Motif / Opérateur</th>
                    <th className="py-3 px-4">Statut</th>
                    <th className="py-3 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {transfers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        Aucun transfert inter-agences enregistré pour le moment.
                      </td>
                    </tr>
                  ) : (
                    transfers.map((trf) => (
                      <tr key={trf.id_transfert} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-6 font-mono-tabular font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {trf.reference}
                          <span className="block text-[11px] font-normal text-slate-400">
                            {formatDateTimeFr(trf.created_at)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {trf.code_source} → {trf.code_cible}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatMoney(trf.montant)} {trf.code_devise}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {trf.motif}
                          <span className="block text-[11px] text-slate-400">
                            Par {trf.envoye_par}
                            {trf.recu_par ? ` · Clôturé par ${trf.recu_par}` : ''}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-semibold">
                          <span
                            className={
                              trf.statut === 'RECU'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : trf.statut === 'ANNULE'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }
                          >
                            {trf.statut === 'ENVOYE'
                              ? 'En transit'
                              : trf.statut === 'RECU'
                              ? 'Reçu'
                              : 'Annulé'}
                          </span>
                        </td>
                        <td className="py-3 px-6 text-right whitespace-nowrap">
                          {trf.statut === 'ENVOYE' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setResolvingTransfer(trf);
                                setResolveStatut('RECU');
                                setResolveNote('');
                              }}
                              className="text-xs font-semibold text-[#1EA8E7] hover:underline cursor-pointer"
                            >
                              Confirmer / Annuler
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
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

      {/* ONGLET 2 : COFFRE-FORT & RÉSERVES */}
      {activeTab === 'coffre' && modules.coffre_reserve && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(vault?.soldes ?? []).map((s) => (
              <div
                key={s.id_devise}
                className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Réserve {s.code_devise}
                    </p>
                    <p className="font-mono-tabular text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                      {formatMoney(s.solde_coffre)}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      s.niveau === 'OK'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : s.niveau === 'BAS'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {s.niveau === 'OK' ? 'Nominal' : s.niveau === 'BAS' ? 'Seuil bas' : 'Critique'}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-mono-tabular">
                    Alerte &lt; {formatMoney(s.seuil_alerte_bas)}
                  </span>
                  {isManager && (
                    <button
                      type="button"
                      onClick={() => {
                        setThresholdTarget(s);
                        setThresholdForm({
                          seuil_alerte_bas: s.seuil_alerte_bas,
                          reserve_cible: s.reserve_cible,
                        });
                      }}
                      className="inline-flex items-center gap-1 text-[#1EA8E7] font-semibold hover:underline cursor-pointer"
                    >
                      <Settings2 className="w-3 h-3" />
                      Seuils
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#1EA8E7]" />
                  Mouvements du Coffre-Fort Central
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Entrées/sorties de réserve séparées de l'encaisse quotidienne des guichets.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVaultModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Enregistrer mouvement
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                    <th className="py-3 px-6">Date</th>
                    <th className="py-3 px-4">Type d'opération</th>
                    <th className="py-3 px-4">Site</th>
                    <th className="py-3 px-4 text-right">Montant</th>
                    <th className="py-3 px-6">Motif / Pièce</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {(vault?.mouvements ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Aucun mouvement de coffre enregistré.
                      </td>
                    </tr>
                  ) : (
                    (vault?.mouvements ?? []).map((m) => (
                      <tr
                        key={m.id_mouvement_coffre}
                        className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30"
                      >
                        <td className="py-3 px-6 font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDateTimeFr(m.created_at)}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                          {MOUVEMENT_COFFRE_LABELS[m.type_mouvement] ?? m.type_mouvement}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {m.nom_agence}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono-tabular font-bold whitespace-nowrap ${
                            m.sens === 'ENTREE'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {m.sens === 'ENTREE' ? '+' : '-'} {formatMoney(m.montant)} {m.code_devise}
                        </td>
                        <td className="py-3 px-6 text-slate-600 dark:text-slate-300">
                          {m.motif}
                          <span className="block text-[11px] text-slate-400">
                            {m.operateur}
                            {m.reference_piece ? ` · Réf: ${m.reference_piece}` : ''}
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
      )}

      {/* ONGLET 3 : EXPORTS RÉGLEMENTAIRES BCC & DGI */}
      {activeTab === 'exports' && modules.exports_reglementaires_bcc && (
        <div className="space-y-6">
          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Date de début
                  </label>
                  <input
                    type="date"
                    value={bccStart}
                    onChange={(e) => setBccStart(e.target.value)}
                    className="h-10 px-3 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Date de fin
                  </label>
                  <input
                    type="date"
                    value={bccEnd}
                    onChange={(e) => setBccEnd(e.target.value)}
                    className="h-10 px-3 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={loadBccData}
                  disabled={bccLoading}
                  className="h-10 inline-flex items-center gap-1.5 px-4 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${bccLoading ? 'animate-spin' : ''}`} />
                  Actualiser
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="h-10 inline-flex items-center gap-1.5 px-4 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5 text-emerald-600" />
                  Registre CSV (Excel)
                </button>
                <button
                  type="button"
                  onClick={handlePreviewBccPdf}
                  className="h-10 inline-flex items-center gap-1.5 px-4 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#1EA8E7]" />
                  Aperçu PDF BCC
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBccPdf}
                  className="h-10 inline-flex items-center gap-1.5 px-4 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Télécharger PDF
                </button>
              </div>
            </div>

            {bccSummary && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Opérations validées</p>
                  <p className="font-mono-tabular text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {bccSummary.nb_operations_validees}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Volume estimé (USD)
                  </p>
                  <p className="font-mono-tabular text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {formatMoney(bccSummary.volume_total_usd_estime)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Seuil déclarable ≥ 10 000 USD
                  </p>
                  <p className="font-mono-tabular text-xl font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                    {bccSummary.nb_operations_seuil_10k}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Commissions (USD est.)
                  </p>
                  <p className="font-mono-tabular text-xl font-bold text-[#1EA8E7] mt-0.5">
                    {formatMoney(bccSummary.commissions_usd_estime)}
                  </p>
                </div>
              </div>
            )}
          </div>

          {bccSummary && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Ventilation réglementaire par devise
                  </h2>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                      <th className="py-2.5 px-6">Devise</th>
                      <th className="py-2.5 px-3 text-right">Entrées</th>
                      <th className="py-2.5 px-3 text-right">Sorties</th>
                      <th className="py-2.5 px-6 text-right">Frais</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {bccSummary.par_devise.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-slate-500">
                          Aucune donnée sur cette période.
                        </td>
                      </tr>
                    ) : (
                      bccSummary.par_devise.map((row) => (
                        <tr key={row.code_devise}>
                          <td className="py-2.5 px-6 font-mono-tabular font-bold text-slate-900 dark:text-white">
                            {row.code_devise}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                            {formatMoney(row.entrees)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                            {formatMoney(row.sorties)}
                          </td>
                          <td className="py-2.5 px-6 text-right font-mono-tabular text-[#1EA8E7] font-semibold">
                            {formatMoney(row.frais)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Opérations déclarables (≥ 10 000 USD)
                  </h2>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                      <th className="py-2.5 px-6">Référence / Date</th>
                      <th className="py-2.5 px-3">Client</th>
                      <th className="py-2.5 px-6 text-right">Équiv. USD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {bccSummary.grosses_operations.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-slate-500">
                          Aucune opération dépassant 10 000 USD sur cette période.
                        </td>
                      </tr>
                    ) : (
                      bccSummary.grosses_operations.map((op) => (
                        <tr key={op.reference}>
                          <td className="py-2.5 px-6 font-mono-tabular text-slate-900 dark:text-white">
                            {op.reference}
                            <span className="block text-[11px] text-slate-400">
                              {formatDateTimeFr(op.date_transaction)}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                            {op.nom_client}
                            <span className="block text-[11px] text-slate-400">{op.paire}</span>
                          </td>
                          <td className="py-2.5 px-6 text-right font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
                            {formatMoney(op.usd_equiv)} USD
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ONGLET 4 : CONFIGURATION ÉCRAN TV */}
      {activeTab === 'tv' && modules.affichage_ecran_tv && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveTvSettings}
            className="lg:col-span-7 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-5"
          >
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Paramètres de l'Écran TV Comptoir
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Personnalisez le message affiché en bas de l'écran et l'écart achat/vente indicatif.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Écart achat / vente indicatif (%)
              </label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="15"
                disabled={!isManager}
                value={tvSpread}
                onChange={(e) => setTvSpread(e.target.value)}
                className="w-40 h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Ex : 1,20 % affiche −0,60 % en achat et +0,60 % en vente autour du taux officiel.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Message informatif en bandeau inférieur
              </label>
              <textarea
                rows={3}
                maxLength={260}
                disabled={!isManager}
                value={tvMessage}
                onChange={(e) => setTvMessage(e.target.value)}
                className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
              />
            </div>

            {isManager && (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                Enregistrer les réglages TV
              </button>
            )}
          </form>

          <div className="lg:col-span-5 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Diffusion sur téléviseur
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Ouvrez ce lien dédié sur une Smart TV ou un écran secondaire au guichet. Les taux
              s'actualisent automatiquement toutes les 30 secondes sans nécessiter de connexion
              opérateur.
            </p>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono-tabular text-xs text-slate-700 dark:text-slate-300 break-all">
              {tvUrl}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyTvUrl}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copiedTvUrl ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedTvUrl ? 'Lien copié' : 'Copier lien'}
              </button>
              <button
                type="button"
                onClick={onOpenTvMode}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Lancer affichage
              </button>
            </div>
            {tvPayload && (
              <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                {tvPayload.taux.length} paire(s) de devises publiée(s) en temps réel.
              </p>
            )}
          </div>
        </div>
      )}

      {/* MODALE : Créer / Modifier Agence */}
      {agencyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setAgencyModalOpen(false)}
        >
          <form
            onSubmit={handleSaveAgency}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {editingAgency ? "Modifier l'agence" : 'Nouvelle agence / succursale'}
              </h3>
              <button
                type="button"
                onClick={() => setAgencyModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Code *
                </label>
                <input
                  type="text"
                  required
                  value={agencyForm.code_agence}
                  onChange={(e) => setAgencyForm({ ...agencyForm, code_agence: e.target.value })}
                  placeholder="GOM-02"
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white uppercase"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nom commercial de l'agence *
                </label>
                <input
                  type="text"
                  required
                  value={agencyForm.nom_agence}
                  onChange={(e) => setAgencyForm({ ...agencyForm, nom_agence: e.target.value })}
                  placeholder="Agence Goma — Himbi"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ville
                </label>
                <input
                  type="text"
                  value={agencyForm.ville}
                  onChange={(e) => setAgencyForm({ ...agencyForm, ville: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Commune
                </label>
                <input
                  type="text"
                  value={agencyForm.commune}
                  onChange={(e) => setAgencyForm({ ...agencyForm, commune: e.target.value })}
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
                value={agencyForm.adresse}
                onChange={(e) => setAgencyForm({ ...agencyForm, adresse: e.target.value })}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Responsable
                </label>
                <input
                  type="text"
                  value={agencyForm.responsable}
                  onChange={(e) => setAgencyForm({ ...agencyForm, responsable: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Téléphone
                </label>
                <input
                  type="text"
                  value={agencyForm.telephone}
                  onChange={(e) => setAgencyForm({ ...agencyForm, telephone: e.target.value })}
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs">
              <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agencyForm.est_siege}
                  onChange={(e) => setAgencyForm({ ...agencyForm, est_siege: e.target.checked })}
                />
                Agence siège principal
              </label>
              {!agencyForm.est_siege && (
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agencyForm.taux_independant}
                    onChange={(e) =>
                      setAgencyForm({ ...agencyForm, taux_independant: e.target.checked })
                    }
                  />
                  Taux de change local (sinon hérité du siège)
                </label>
              )}
              <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agencyForm.actif}
                  onChange={(e) => setAgencyForm({ ...agencyForm, actif: e.target.checked })}
                />
                Agence active
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setAgencyModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer disabled:opacity-60"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODALE : Nouveau transfert inter-agences */}
      {transferModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setTransferModalOpen(false)}
        >
          <form
            onSubmit={handleCreateTransfer}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Nouveau transfert inter-agences
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Source
                </label>
                <select
                  value={transferForm.id_agence_source}
                  onChange={(e) =>
                    setTransferForm({ ...transferForm, id_agence_source: e.target.value })
                  }
                  className="w-full h-10 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  {agencies
                    .filter((a) => a.actif)
                    .map((a) => (
                      <option key={a.id_agence} value={a.id_agence}>
                        {a.code_agence} — {a.ville || a.nom_agence}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Destination
                </label>
                <select
                  value={transferForm.id_agence_cible}
                  onChange={(e) =>
                    setTransferForm({ ...transferForm, id_agence_cible: e.target.value })
                  }
                  className="w-full h-10 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  {agencies
                    .filter((a) => a.actif)
                    .map((a) => (
                      <option key={a.id_agence} value={a.id_agence}>
                        {a.code_agence} — {a.ville || a.nom_agence}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Devise
                </label>
                <select
                  value={transferForm.id_devise}
                  onChange={(e) => setTransferForm({ ...transferForm, id_devise: e.target.value })}
                  className="w-full h-10 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  {devises.map((d) => (
                    <option key={d.id_devise} value={d.id_devise}>
                      {d.code_devise}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Montant *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={transferForm.montant}
                  onChange={(e) => setTransferForm({ ...transferForm, montant: e.target.value })}
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Motif / Bordereau
              </label>
              <input
                type="text"
                value={transferForm.motif}
                onChange={(e) => setTransferForm({ ...transferForm, motif: e.target.value })}
                placeholder="Ex: Réapprovisionnement USD comptoir Lubumbashi"
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer disabled:opacity-60"
              >
                Émettre le transfert
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODALE : Confirmer / Annuler Transfert */}
      {resolvingTransfer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setResolvingTransfer(null)}
        >
          <form
            onSubmit={handleResolveTransfer}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Clôturer le transfert {resolvingTransfer.reference}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {resolvingTransfer.code_source} → {resolvingTransfer.code_cible} ·{' '}
              <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                {formatMoney(resolvingTransfer.montant)} {resolvingTransfer.code_devise}
              </span>
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setResolveStatut('RECU')}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                  resolveStatut === 'RECU'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                Confirmer réception
              </button>
              <button
                type="button"
                onClick={() => setResolveStatut('ANNULE')}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                  resolveStatut === 'ANNULE'
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                Annuler l'envoi
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Note de réception / motif {resolveStatut === 'ANNULE' ? '*' : ''}
              </label>
              <textarea
                rows={2}
                required={resolveStatut === 'ANNULE'}
                value={resolveNote}
                onChange={(e) => setResolveNote(e.target.value)}
                className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResolvingTransfer(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer disabled:opacity-60"
              >
                Valider
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODALE : Mouvement coffre-fort */}
      {vaultModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setVaultModalOpen(false)}
        >
          <form
            onSubmit={handleAddVaultMovement}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Nouveau mouvement de coffre
            </h3>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Type d'opération
              </label>
              <select
                value={vaultForm.type_mouvement}
                onChange={(e) =>
                  setVaultForm({
                    ...vaultForm,
                    type_mouvement: e.target.value as TypeMouvementCoffre,
                  })
                }
                className="w-full h-10 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                {Object.entries(MOUVEMENT_COFFRE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {vaultForm.type_mouvement === 'INVENTAIRE' && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setVaultForm({ ...vaultForm, sens: 'ENTREE' })}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    vaultForm.sens === 'ENTREE'
                      ? 'border-emerald-500 text-emerald-700 dark:text-emerald-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  Excédent (+ Entrée)
                </button>
                <button
                  type="button"
                  onClick={() => setVaultForm({ ...vaultForm, sens: 'SORTIE' })}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    vaultForm.sens === 'SORTIE'
                      ? 'border-rose-500 text-rose-600 dark:text-rose-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  Manquant (- Sortie)
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Devise
                </label>
                <select
                  value={vaultForm.id_devise}
                  onChange={(e) => setVaultForm({ ...vaultForm, id_devise: e.target.value })}
                  className="w-full h-10 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  {devises.map((d) => (
                    <option key={d.id_devise} value={d.id_devise}>
                      {d.code_devise}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Montant *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={vaultForm.montant}
                  onChange={(e) => setVaultForm({ ...vaultForm, montant: e.target.value })}
                  className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {agencies.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Agence rattachée
                </label>
                <select
                  value={vaultForm.id_agence}
                  onChange={(e) => setVaultForm({ ...vaultForm, id_agence: e.target.value })}
                  className="w-full h-10 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="">Siège principal (par défaut)</option>
                  {agencies.map((a) => (
                    <option key={a.id_agence} value={a.id_agence}>
                      {a.code_agence} — {a.nom_agence}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Motif *
              </label>
              <input
                type="text"
                required
                value={vaultForm.motif}
                onChange={(e) => setVaultForm({ ...vaultForm, motif: e.target.value })}
                placeholder="Ex: Dotation guichet 01 ouverture matinée"
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                N° bordereau / pièce (optionnel)
              </label>
              <input
                type="text"
                value={vaultForm.reference_piece}
                onChange={(e) => setVaultForm({ ...vaultForm, reference_piece: e.target.value })}
                className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVaultModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer disabled:opacity-60"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODALE : Seuils d'alerte coffre */}
      {thresholdTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setThresholdTarget(null)}
        >
          <form
            onSubmit={handleSaveThreshold}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Seuils de réserve {thresholdTarget.code_devise}
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Seuil d'alerte bas
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={thresholdForm.seuil_alerte_bas}
                onChange={(e) =>
                  setThresholdForm({ ...thresholdForm, seuil_alerte_bas: e.target.value })
                }
                className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Réserve cible recommandée
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={thresholdForm.reserve_cible}
                onChange={(e) =>
                  setThresholdForm({ ...thresholdForm, reserve_cible: e.target.value })
                }
                className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setThresholdTarget(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer disabled:opacity-60"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODALE : Aperçu PDF Déclaration BCC */}
      {bccPdfUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
          onClick={() => {
            URL.revokeObjectURL(bccPdfUrl);
            setBccPdfUrl(null);
          }}
        >
          <div
            className="w-full max-w-4xl h-[85vh] rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
              <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Aperçu Déclaration Périodique BCC / DGI ({bccStart} → {bccEnd})
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadBccPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] text-white cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Télécharger
                </button>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(bccPdfUrl);
                    setBccPdfUrl(null);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <iframe src={bccPdfUrl} title="Déclaration BCC PDF" className="w-full flex-1 bg-slate-100" />
          </div>
        </div>
      )}
    </div>
  );
}
