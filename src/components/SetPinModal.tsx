import { KeyRound, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type { ShopUser } from '../types/exchange';

interface SetPinModalProps {
  open: boolean;
  currentUser: ShopUser;
  onClose: () => void;
  onUpdated: (user: ShopUser) => void;
}

export function SetPinModal({ open, currentUser, onClose, onUpdated }: SetPinModalProps) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (pin.trim().length < 4) {
      setError('Le code PIN doit contenir au moins 4 caractères.');
      return;
    }
    if (pin.trim() !== confirmPin.trim()) {
      setError('Les deux saisies de code PIN ne correspondent pas.');
      return;
    }

    setSaving(true);
    try {
      const updated = await ApiService.setOwnPin(pin.trim());
      setPin('');
      setConfirmPin('');
      onUpdated(updated);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Configurer mon code PIN personnel"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md acorn-card bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EBF6FD] dark:bg-sky-950/70 text-[#1EA8E7] flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {currentUser.has_pin ? 'Modifier mon code PIN' : 'Définir mon code PIN personnel'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                @{currentUser.identifiant} · Connexion quotidienne rapide sans scanner de QR
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nouveau code PIN (4 chiffres min.)
            </label>
            <input
              type="password"
              required
              minLength={4}
              maxLength={32}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••"
              className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Confirmer le code PIN
            </label>
            <input
              type="password"
              required
              minLength={4}
              maxLength={32}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              placeholder="••••"
              className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            Plus tard
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Enregistrement...' : 'Enregistrer mon PIN'}
          </button>
        </div>
      </form>
    </div>
  );
}
