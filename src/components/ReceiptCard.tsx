import { ExternalLink, FileDown, Printer, X } from 'lucide-react';
import { useState } from 'react';
import type { TransactionRecord } from '../types/exchange';
import { formatDateTimeFr, formatMoney } from '../utils/format';
import { downloadReceiptPdf, getReceiptPdfFilename } from '../utils/receiptPdf';

interface ReceiptCardProps {
  transaction: TransactionRecord;
  printable?: boolean;
  onNewOperation?: () => void;
}

export function ReceiptCard({ transaction, printable = true, onNewOperation }: ReceiptCardProps) {
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [pdfMessage, setPdfMessage] = useState<string | null>(null);

  const filename = getReceiptPdfFilename(transaction);
  const serverPdfInlineUrl = `/api/transactions/${transaction.id_transaction}/pdf`;
  const serverPdfDownloadUrl = `/api/transactions/${transaction.id_transaction}/pdf?download=1`;

  const handlePrint = () => {
    window.print();
  };

  const handleGeneratePdf = () => {
    downloadReceiptPdf(transaction);
    setPdfMessage(`PDF généré : ${filename}`);
    setPdfPreviewOpen(true);
  };

  return (
    <>
      <div
        id={printable ? 'printable-receipt' : undefined}
        className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-6 text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-dashed border-slate-300 dark:border-slate-700">
          <div>
            <p className="font-display text-xs font-semibold text-[#1EA8E7]">ChangeFlow</p>
            <h3 className="font-display text-lg font-bold tracking-tight mt-0.5">
              Reçu d'Opération de Change
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Bureau de Change Agréé · Justificatif Client
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400">Référence</p>
            <p className="font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {transaction.reference}
            </p>
          </div>
        </div>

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
              Taux appliqué <span className="text-xs">(Taux #{transaction.id_taux})</span>
            </dt>
            <dd className="font-mono-tabular font-medium text-right">
              1 {transaction.code_source} = {transaction.taux_conversion} {transaction.code_cible}
            </dd>
          </div>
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

        {pdfMessage && (
          <div className="no-print mt-4 px-3 py-2 rounded-lg bg-[#EBF6FD] dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-sky-800 dark:text-sky-300">{pdfMessage}</span>
            <a
              href={serverPdfInlineUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#1EA8E7] hover:underline whitespace-nowrap shrink-0"
            >
              Ouvrir PDF
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        <div className="no-print flex flex-wrap items-center gap-2.5 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={handleGeneratePdf}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            Imprimer en PDF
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

      {/* Visionneuse PDF intégrée (contourne les blocages de téléchargement/impression en iframe) */}
      {pdfPreviewOpen && (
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
                  href={serverPdfDownloadUrl}
                  download={filename}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Télécharger
                </a>
                <a
                  href={serverPdfInlineUrl}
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
                src={serverPdfInlineUrl}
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
