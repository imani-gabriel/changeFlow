import { AlertCircle, ArrowLeftRight, Calculator, CheckCircle2, ReceiptText, SlidersHorizontal, Star } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type {
  CalculEchangeResult,
  ClientKycRecord,
  Devise,
  ShopModulesConfig,
  ShopProfile,
  ShopUser,
  TransactionRecord,
} from '../types/exchange';
import { formatDateTimeFr, formatMoney } from '../utils/format';
import { ReceiptCard } from './ReceiptCard';

interface CashierCounterProps {
  initialSourceId?: number;
  initialTargetId?: number;
  currentUser: ShopUser;
  modules: ShopModulesConfig;
  shopProfile?: ShopProfile | null;
  onNavigateToRates: (sourceId?: number, targetId?: number) => void;
}

export function CashierCounter({
  initialSourceId,
  initialTargetId,
  currentUser,
  modules,
  shopProfile,
  onNavigateToRates,
}: CashierCounterProps) {
  const [devises, setDevises] = useState<Devise[]>([]);
  const [kycClients, setKycClients] = useState<ClientKycRecord[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<number>(0);

  const [sourceId, setSourceId] = useState<number>(0);
  const [targetId, setTargetId] = useState<number>(0);
  const [montant, setMontant] = useState<string>('');
  const caissier = currentUser.nom_complet;
  const [client, setClient] = useState<string>('');

  const [showNegotiatedPanel, setShowNegotiatedPanel] = useState(false);
  const [tauxNegocie, setTauxNegocie] = useState<string>('');
  const [fraisCommission, setFraisCommission] = useState<string>('');
  const [motifNegocie, setMotifNegocie] = useState<string>('');

  const [loadingDevises, setLoadingDevises] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<CalculEchangeResult | null>(null);
  const [isPreviewStale, setIsPreviewStale] = useState(false);
  const [receipt, setReceipt] = useState<TransactionRecord | null>(null);

  useEffect(() => {
    let active = true;
    ApiService.getDevises(true)
      .then((list) => {
        if (!active) return;
        setDevises(list);
        if (list.length >= 2) {
          const defSrc =
            initialSourceId && list.some((d) => d.id_devise === initialSourceId)
              ? initialSourceId
              : list.find((d) => d.code_devise === 'CDF')?.id_devise ?? list[0].id_devise;

          const defDst =
            initialTargetId &&
            initialTargetId !== defSrc &&
            list.some((d) => d.id_devise === initialTargetId)
              ? initialTargetId
              : list.find((d) => d.id_devise !== defSrc && d.code_devise === 'USD')?.id_devise ??
                list.find((d) => d.id_devise !== defSrc)?.id_devise ??
                list[1].id_devise;

          setSourceId(defSrc);
          setTargetId(defDst);
        }
      })
      .catch((err) => {
        if (active) setError((err as Error).message);
      })
      .finally(() => {
        if (active) setLoadingDevises(false);
      });
    return () => {
      active = false;
    };
  }, [initialSourceId, initialTargetId]);

  useEffect(() => {
    if (!modules.repertoire_clients_kyc) {
      setKycClients([]);
      return;
    }
    ApiService.getClients({ actif: true })
      .then(setKycClients)
      .catch(() => setKycClients([]));
  }, [modules.repertoire_clients_kyc]);

  const selectedKycClient = kycClients.find((c) => c.id_client === selectedClientId);

  const handleSelectKycClient = (idVal: number) => {
    setSelectedClientId(idVal);
    const found = kycClients.find((c) => c.id_client === idVal);
    if (found) {
      setClient(found.nom_complet);
      if (modules.frais_taux_negocie && found.statut_vip && Number(found.bonus_taux_pct) > 0 && preview) {
        const std = Number(preview.taux_standard || preview.taux_conversion);
        const vipRate = (std * (1 + Number(found.bonus_taux_pct) / 100)).toFixed(6);
        setTauxNegocie(vipRate);
        setMotifNegocie(`Tarif VIP (+${found.bonus_taux_pct}%)`);
        setShowNegotiatedPanel(true);
        setIsPreviewStale(true);
      }
    } else {
      setClient('');
    }
  };

  const handleSwap = () => {
    setSourceId(targetId);
    setTargetId(sourceId);
    setError(null);
    if (preview) setIsPreviewStale(true);
  };

  const handleCalculate = async () => {
    setError(null);
    if (!sourceId || !targetId) {
      setError('Veuillez sélectionner la devise source et la devise cible.');
      return;
    }
    if (sourceId === targetId) {
      setError('La devise source et la devise cible doivent être différentes.');
      return;
    }
    if (!montant.trim()) {
      setError('Veuillez saisir un montant source à convertir.');
      return;
    }

    setCalculating(true);
    try {
      const result = await ApiService.calculateExchange(sourceId, targetId, montant);
      let effectiveRate = Number(result.taux_conversion);
      let stdRate = result.taux_conversion;

      if (
        modules.frais_taux_negocie &&
        selectedKycClient?.statut_vip &&
        Number(selectedKycClient.bonus_taux_pct) > 0 &&
        !tauxNegocie.trim()
      ) {
        const vipComputed = (effectiveRate * (1 + Number(selectedKycClient.bonus_taux_pct) / 100)).toFixed(6);
        setTauxNegocie(vipComputed);
        setMotifNegocie(`Tarif VIP (+${selectedKycClient.bonus_taux_pct}%)`);
        setShowNegotiatedPanel(true);
        effectiveRate = Number(vipComputed);
      } else if (modules.frais_taux_negocie && tauxNegocie.trim()) {
        const customNum = Number(tauxNegocie.replace(',', '.'));
        if (Number.isFinite(customNum) && customNum > 0) {
          effectiveRate = customNum;
        }
      }

      const feeNum =
        modules.frais_taux_negocie && fraisCommission.trim()
          ? Math.max(0, Number(fraisCommission.replace(',', '.')) || 0)
          : 0;

      const srcNum = Number(result.montant_source);
      const netTarget = Math.max(0, srcNum * effectiveRate - feeNum);

      setPreview({
        ...result,
        taux_standard: stdRate,
        taux_applique: effectiveRate.toFixed(6),
        taux_conversion: effectiveRate.toFixed(6),
        frais_commission: feeNum.toFixed(2),
        montant_cible: netTarget.toFixed(2),
      });
      setIsPreviewStale(false);
    } catch (err) {
      setPreview(null);
      setIsPreviewStale(false);
      setError((err as Error).message);
    } finally {
      setCalculating(false);
    }
  };

  const handleValidateExchange = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!sourceId || !targetId) {
      setError('Veuillez sélectionner les devises.');
      return;
    }
    if (!montant.trim()) {
      setError('Veuillez saisir un montant source.');
      return;
    }
    if (!caissier.trim()) {
      setError('Veuillez indiquer le nom du caissier.');
      return;
    }

    setSubmitting(true);
    try {
      const tx = await ApiService.createTransaction({
        id_devise_source: sourceId,
        id_devise_cible: targetId,
        montant_source: montant,
        nom_caissier: caissier,
        nom_client: client.trim() || 'Client Comptoir',
        id_client: modules.repertoire_clients_kyc && selectedClientId > 0 ? selectedClientId : null,
        taux_negocie: modules.frais_taux_negocie && tauxNegocie.trim() ? tauxNegocie.trim() : undefined,
        frais_commission:
          modules.frais_taux_negocie && fraisCommission.trim() ? fraisCommission.trim() : undefined,
        motif_taux_negocie:
          modules.frais_taux_negocie && motifNegocie.trim() ? motifNegocie.trim() : undefined,
      });
      setReceipt(tx);
      setPreview({
        id_taux: tx.id_taux,
        code_source: tx.code_source,
        symbole_source: tx.symbole_source,
        code_cible: tx.code_cible,
        symbole_cible: tx.symbole_cible,
        montant_source: tx.montant_source,
        taux_conversion: tx.taux_conversion,
        taux_standard: tx.taux_standard,
        taux_applique: tx.taux_applique,
        frais_commission: tx.frais_commission,
        montant_cible: tx.montant_cible,
        date_effet: tx.date_effet_taux,
      });
      setIsPreviewStale(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetCounter = () => {
    setMontant('');
    setClient('');
    setSelectedClientId(0);
    setTauxNegocie('');
    setFraisCommission('');
    setMotifNegocie('');
    setShowNegotiatedPanel(false);
    setPreview(null);
    setReceipt(null);
    setError(null);
    setIsPreviewStale(false);
  };

  const sourceCurrency = devises.find((d) => d.id_devise === sourceId);
  const targetCurrency = devises.find((d) => d.id_devise === targetId);
  const isRateMissingError = error === 'Taux non configuré';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Guichet de Change (Caisse)
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Calculez la conversion au taux en vigueur et validez l'opération pour éditer le reçu client.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Colonne gauche : Formulaire Guichetier */}
        <form
          onSubmit={handleValidateExchange}
          className="lg:col-span-7 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-6"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Nouvelle opération de change
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Précision 6 décimales · Historisation automatique
            </span>
          </div>

          {/* Identification Caissier & Client */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="caissier-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Opérateur connecté ({currentUser.guichet})
              </label>
              <input
                id="caissier-input"
                type="text"
                value={caissier}
                readOnly
                className="w-full h-10 px-3 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none"
              />
              {currentUser.role !== 'ADMIN' && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Plafond :{' '}
                  {Number(currentUser.plafond_operation) === 0
                    ? 'Illimité'
                    : `${formatMoney(currentUser.plafond_operation)} USD`}
                  {Number(currentUser.client_obligatoire_seuil) > 0 &&
                    ` · KYC ≥ ${formatMoney(currentUser.client_obligatoire_seuil)} USD`}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="client-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Client{' '}
                <span className="text-slate-400 font-normal">
                  (obligatoire ≥ {formatMoney(currentUser.client_obligatoire_seuil)} USD)
                </span>
              </label>

              {modules.repertoire_clients_kyc && kycClients.length > 0 && (
                <select
                  aria-label="Sélectionner un client KYC enregistré"
                  value={selectedClientId}
                  onChange={(e) => handleSelectKycClient(Number(e.target.value))}
                  className="w-full h-9 px-2.5 mb-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                >
                  <option value={0}>Client Comptoir / Saisie libre...</option>
                  {kycClients.map((c) => (
                    <option key={c.id_client} value={c.id_client}>
                      {c.nom_complet}
                      {c.statut_vip ? ` [VIP +${c.bonus_taux_pct}%]` : ''}
                      {c.numero_piece ? ` · ${c.numero_piece}` : ''}
                    </option>
                  ))}
                </select>
              )}

              <input
                id="client-input"
                type="text"
                value={client}
                readOnly={Boolean(selectedKycClient)}
                onChange={(e) => setClient(e.target.value)}
                placeholder="Client Comptoir"
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7] read-only:bg-slate-50 dark:read-only:bg-slate-900"
              />
              {selectedKycClient && (
                <p className="text-[11px] text-[#1EA8E7] mt-1 flex items-center gap-1">
                  {selectedKycClient.statut_vip && <Star className="w-3 h-3" />}
                  KYC : {selectedKycClient.numero_piece || 'Pièce non saisie'}
                </p>
              )}
            </div>
          </div>

          {/* Sélection Paire de Devises */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-end">
            <div>
              <label
                htmlFor="devise-source"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Devise Source (reçue du client)
              </label>
              <select
                id="devise-source"
                disabled={loadingDevises}
                value={sourceId}
                onChange={(e) => {
                  setSourceId(Number(e.target.value));
                  setError(null);
                  if (preview) setIsPreviewStale(true);
                }}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500"
              >
                {devises.map((d) => (
                  <option key={d.id_devise} value={d.id_devise}>
                    {d.code_devise} — {d.nom_devise} ({d.symbole})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleSwap}
              title="Inverser les devises"
              aria-label="Inverser les devises source et cible"
              className="h-10 w-10 mx-auto inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>

            <div>
              <label
                htmlFor="devise-cible"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Devise Cible (remise au client)
              </label>
              <select
                id="devise-cible"
                disabled={loadingDevises}
                value={targetId}
                onChange={(e) => {
                  setTargetId(Number(e.target.value));
                  setError(null);
                  if (preview) setIsPreviewStale(true);
                }}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500"
              >
                {devises.map((d) => (
                  <option key={d.id_devise} value={d.id_devise}>
                    {d.code_devise} — {d.nom_devise} ({d.symbole})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Saisie Montant Source */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="montant-source"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Montant Source
              </label>
              <span className="text-xs text-slate-400">
                Exemples : 200000 CDF ou 76 USD
              </span>
            </div>
            <div className="relative">
              <input
                id="montant-source"
                type="text"
                inputMode="decimal"
                value={montant}
                onChange={(e) => {
                  setMontant(e.target.value);
                  setError(null);
                  if (preview) setIsPreviewStale(true);
                }}
                placeholder="0.00"
                className="w-full h-12 pl-4 pr-16 font-mono-tabular text-lg font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 font-mono-tabular text-sm font-semibold text-slate-500 dark:text-slate-400">
                {sourceCurrency?.code_devise ?? ''}
              </span>
            </div>
          </div>

          {/* Lot 2 : Option Taux Négocié / Commission guichet */}
          {modules.frais_taux_negocie && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowNegotiatedPanel((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1EA8E7] hover:underline cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {showNegotiatedPanel
                  ? 'Masquer taux préférentiel & frais'
                  : 'Appliquer un taux préférentiel VIP ou des frais guichet'}
              </button>

              {showNegotiatedPanel && (
                <div className="mt-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Taux négocié (optionnel)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={tauxNegocie}
                      onChange={(e) => {
                        setTauxNegocie(e.target.value);
                        if (preview) setIsPreviewStale(true);
                      }}
                      placeholder={preview?.taux_standard ?? 'Taux officiel'}
                      className="w-full h-9 px-2.5 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Frais ({targetCurrency?.code_devise ?? 'Cible'})
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={fraisCommission}
                      onChange={(e) => {
                        setFraisCommission(e.target.value);
                        if (preview) setIsPreviewStale(true);
                      }}
                      placeholder="0.00"
                      className="w-full h-9 px-2.5 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Motif tarifaire
                    </label>
                    <input
                      type="text"
                      value={motifNegocie}
                      onChange={(e) => setMotifNegocie(e.target.value)}
                      placeholder="Ex: Gros volume / Client VIP"
                      className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Alerte Erreur (ex: Taux non configuré) */}
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/40 p-4 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-rose-800 dark:text-rose-300">{error}</p>
                  {isRateMissingError && (
                    <p className="text-xs text-rose-700/80 dark:text-rose-400/90 mt-0.5">
                      Aucun taux d'échange actif n'existe pour la paire {sourceCurrency?.code_devise} →{' '}
                      {targetCurrency?.code_devise}.
                    </p>
                  )}
                </div>
              </div>
              {isRateMissingError && (
                <button
                  type="button"
                  onClick={() => onNavigateToRates(sourceId, targetId)}
                  className="px-3 py-1.5 text-xs font-medium rounded-md bg-rose-700 hover:bg-rose-800 text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Configurer ce taux
                </button>
              )}
            </div>
          )}

          {/* Zone de résultat du calcul temps réel */}
          {preview && (
            <div
              className={`rounded-xl border p-5 transition-opacity ${
                isPreviewStale
                  ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 opacity-85'
                  : 'border-sky-200 dark:border-sky-900/60 bg-sky-50/50 dark:bg-sky-950/25'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-800">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {isPreviewStale
                    ? 'Aperçu obsolète — cliquez sur « Calculer » pour actualiser'
                    : `Taux officiel appliqué (Taux #${preview.id_taux})`}
                </span>
                <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                  Effet : {formatDateTimeFr(preview.date_effet)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Taux de conversion</p>
                  <p className="font-mono-tabular text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    1 {preview.code_source} = {preview.taux_conversion} {preview.code_cible}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Montant Cible à remettre</p>
                  <p className="font-mono-tabular text-2xl font-bold text-[#1EA8E7] mt-0.5">
                    {formatMoney(preview.montant_cible)} {preview.code_cible}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Boutons d'action : Calculer + Valider l'échange */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleCalculate}
              disabled={calculating || loadingDevises}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Calculator className="w-4 h-4" />
              {calculating ? 'Calcul...' : 'Calculer'}
            </button>

            <button
              type="submit"
              disabled={submitting || loadingDevises}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'Enregistrement...' : "Valider l'échange"}
            </button>
          </div>
        </form>

        {/* Colonne droite : Affichage du Reçu après validation */}
        <div className="lg:col-span-5">
          {receipt ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Transaction validée et enregistrée
                </p>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                  {receipt.reference}
                </span>
              </div>
              <ReceiptCard
                transaction={receipt}
                shopProfile={shopProfile}
                printable
                onNewOperation={handleResetCounter}
              />
            </div>
          ) : (
            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-8 text-center">
              <div className="w-11 h-11 rounded-xl bg-[#EBF6FD] dark:bg-sky-950/60 text-[#1EA8E7] flex items-center justify-center mx-auto">
                <ReceiptText className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-4">
                Reçu client en attente
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed max-w-xs mx-auto">
                Saisissez le montant source, vérifiez la conversion avec « Calculer », puis cliquez sur «
                Valider l'échange » pour générer le reçu officiel imprimable.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
