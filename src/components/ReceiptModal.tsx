import { X } from 'lucide-react';
import { useEffect } from 'react';
import type { ShopProfile, TransactionRecord } from '../types/exchange';
import { ReceiptCard } from './ReceiptCard';

interface ReceiptModalProps {
  transaction: TransactionRecord | null;
  shopProfile?: ShopProfile | null;
  onClose: () => void;
}

export function ReceiptModal({ transaction, shopProfile, onClose }: ReceiptModalProps) {
  useEffect(() => {
    if (!transaction) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [transaction, onClose]);

  if (!transaction) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Reçu de transaction"
    >
      <div
        className="relative w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer le reçu"
          className="no-print absolute -top-3 -right-3 z-10 w-9 h-9 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shadow-sm cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        <ReceiptCard transaction={transaction} shopProfile={shopProfile} printable />
      </div>
    </div>
  );
}
