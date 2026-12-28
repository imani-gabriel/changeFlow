import { Download, Share, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  /** Style visuel selon l'emplacement d'affichage */
  variant?: 'header' | 'sidebar' | 'auth';
  compact?: boolean;
}

export function PWAInstallButton({
  variant = 'header',
  compact = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  const buttonClasses =
    variant === 'sidebar'
      ? `w-full inline-flex items-center ${
          compact ? 'justify-center p-2' : 'justify-center gap-2 px-3 py-2'
        } text-xs font-semibold rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer`
      : variant === 'auth'
      ? 'w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Installer ChangeFlow sur cet appareil"
        aria-label="Installer l’application ChangeFlow"
        className={buttonClasses}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        {!compact && (
          <span>{isIOS && !isInstallable ? 'Installer (iOS)' : 'Installer l’app'}</span>
        )}
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-pwa-title"
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 p-6 shadow-xl text-slate-800 dark:text-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="ios-pwa-title"
                  className="font-display text-base font-bold text-slate-900 dark:text-white"
                >
                  Installer ChangeFlow sur iPhone / iPad
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Ajoutez l’application à votre écran d’accueil pour une ouverture plein écran.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Fermer"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-3 text-xs leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 font-mono-tabular font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Appuyez sur le bouton <strong className="inline-flex items-center gap-1">Partager <Share className="w-3 h-3" /></strong> dans la barre de Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 font-mono-tabular font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  Faites défiler vers le bas et choisissez <strong>« Sur l’écran d’accueil »</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 font-mono-tabular font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <span>
                  Validez avec <strong>« Ajouter »</strong> : l’icône ChangeFlow apparaîtra comme une application native.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="brand-btn w-full h-9 text-xs font-semibold rounded-lg cursor-pointer"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </>
  );
}
