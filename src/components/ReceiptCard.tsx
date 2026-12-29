import { ExternalLink, FileDown, MessageCircle, Printer, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiService } from '../services/api';
import type { ShopProfile, TransactionRecord } from '../types/exchange';
import { formatDateTimeFr, formatMoney } from '../utils/format';
import { downloadReceiptPdf, getReceiptPdfFilename } from '../utils/receiptPdf';
import { buildReceiptWhatsAppUrl } from '../utils/whatsapp';

interface ReceiptCardProps {
  transaction: TransactionRecord;
  shopProfile?: ShopProfile | null;
  printable?: boolean;
  onNewOperation?: () => void;
}

export function ReceiptCard({
  transaction,
  shopProfile,
  printable = true,
  onNewOperation,
}: ReceiptCardProps) {
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const filename = getReceiptPdfFilename(transaction);

  useEffect(() => {
    return () => {
      if (pdfBlobUrl) {
        URL.revokeObjectURL(pdfBlobUrl);
      }
    };
  }, [pdfBlobUrl]);

  const handlePrint = () => {
    window.print();
  };

  const handleGeneratePdf = async () => {
    setPdfError(null);
    setPdfLoading(true);
    try {
      const serverBlobUrl = await ApiService.fetchTransactionPdfBlobUrl(transaction.id_transaction);
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
      setPdfBlobUrl(serverBlobUrl);
      setPdfPreviewOpen(true);
    } catch (err) {
      setPdfError((err as Error).message);
      // Repli client uniquement si la permission n'est pas refusée
      if (!(err as Error).message.includes('Règle du shop')) {
        downloadReceiptPdf(transaction, shopProfile);
      }
    } finally {
      setPdfLoading(false);
    }
  };

  const shopLocation = [
    shopProfile?.adresse_physique,
    shopProfile?.commune,
    shopProfile?.ville,
  ]
    .filter(Boolean)
    .join(', ');
  const shopContact = [shopProfile?.telephone, shopProfile?.email].filter(Boolean).join(' · ');
  const legalLine = [
    shopProfile?.rccm ? `RCCM: ${shopProfile.rccm}` : '',
    shopProfile?.id_nat ? `ID.NAT: ${shopProfile.id_nat}` : '',
    shopProfile?.nif ? `NIF: ${shopProfile.nif}` : '',
    shopProfile?.agrement_bcc ? `Agr. BCC: ${shopProfile.agrement_bcc}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <div
        id={printable ? 'printable-receipt' : undefined}
        className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-6 text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-dashed border-slate-300 dark:border-slate-700">
          <div>
            <p className="font-display text-xs font-semibold text-[#1EA8E7]">
              {shopProfile?.nom_commercial || 'ChangeFlow'}
            </p>
            <h3 className="font-display text-lg font-bold tracking-tight mt-0.5">
              Reçu d'Opération de Change
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {[shopLocation || 'Bureau de Change Agréé · Justificatif Client', shopContact]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {legalLine && (
              <p className="font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                {legalLine}
              </p>
            )}
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">Référence</p>
            <p className="font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {transaction.reference}
            </p>
          </div>
        </div>

        {transaction.statut === 'ANNULEE' && (
          <div className="mt-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            <p className="font-semibold">Opération annulée et extournée</p>
            {transaction.motif_annulation && (
              <p className="mt-0.5">Motif : {transaction.motif_annulation}</p>
            )}
          </div>
        )}

        <dl className="py-4 space-y-3 text-sm border-b border-dashed border-slate-300 dark:border-slate-700">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Date & Heure</dt>
            <dd className="font-mono-tabular font-medium text-right">
              {formatDateTimeFr(transaction.date_transaction)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Opération</dt>
            <dd className="font-semibold text-right">
              Échange {transaction.code_source} → {transaction.code_cible}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Caissier</dt>
            <dd className="font-medium text-right">{transaction.nom_caissier}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Client</dt>
            <dd className="font-medium text-right">{transaction.nom_client}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">
              {transaction.taux_applique &&
              transaction.taux_standard &&
              transaction.taux_applique !== transaction.taux_standard
                ? `Taux négocié (Std ${transaction.taux_standard})`
                : `Taux appliqué`}{' '}
              <span className="text-xs">(Taux #{transaction.id_taux})</span>
            </dt>
            <dd className="font-mono-tabular font-medium text-right">
              1 {transaction.code_source} = {transaction.taux_conversion} {transaction.code_cible}
            </dd>
          </div>
          {Number(transaction.frais_commission || 0) > 0 && (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Frais / Commission guichet</dt>
              <dd className="font-mono-tabular font-medium text-right">
                {formatMoney(transaction.frais_commission)} {transaction.code_cible}
              </dd>
            </div>
          )}
        </dl>

        <div className="py-4 space-y-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-sm text-slate-600 dark:text-slate-400">Montant donné</span>
            <span className="font-mono-tabular text-base font-semibold text-slate-900 dark:text-slate-100">
              {formatMoney(transaction.montant_source)} {transaction.code_source}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">Montant reçu</span>
            <span className="font-mono-tabular text-xl font-bold text-[#1EA8E7]">
              {formatMoney(transaction.montant_cible)} {transaction.code_cible}
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 mt-4 leading-relaxed">
          Opération validée et archivée au taux officiel en vigueur (
          {formatDateTimeFr(transaction.date_effet_taux)}). Merci de vérifier vos espèces avant de
          quitter le guichet.
        </p>

        {pdfError && (
          <p className="no-print mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
            {pdfError}
          </p>
        )}

        <div className="no-print flex flex-wrap items-center gap-2.5 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={handleGeneratePdf}
            disabled={pdfLoading}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <FileDown className="w-4 h-4" />
            {pdfLoading ? 'Préparation PDF...' : 'Imprimer en PDF'}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Imprimer sur papier"
          >
            <Printer className="w-4 h-4" />
            Imprimer
          </button>

          <a
            href={buildReceiptWhatsAppUrl(transaction, shopProfile)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-medium rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/40 transition-colors whitespace-nowrap shrink-0"
            title="Ouvrir WhatsApp avec le résumé du reçu pré-rempli (gratuit, envoi assisté)"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </a>

          {onNewOperation && (
            <button
              type="button"
              onClick={onNewOperation}
              className="w-full sm:w-auto px-3.5 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Nouvelle opération
            </button>
          )}
        </div>
      </div>

      {pdfPreviewOpen && pdfBlobUrl && (
        <div
          className="no-print fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
          onClick={() => setPdfPreviewOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu du reçu PDF"
        >
          <div
            className="w-full max-w-2xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Aperçu PDF · {filename}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Format A5 prêt pour téléchargement ou impression directe
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={pdfBlobUrl}
                  download={filename}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Télécharger
                </a>
                <a
                  href={pdfBlobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Nouvel onglet
                </a>
                <button
                  type="button"
                  onClick={() => setPdfPreviewOpen(false)}
                  aria-label="Fermer l'aperçu PDF"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="bg-slate-100 dark:bg-slate-950 p-3">
              <iframe
                src={pdfBlobUrl}
                title={`Reçu PDF ${transaction.reference}`}
                className="w-full h-[500px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
