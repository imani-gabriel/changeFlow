import { Download, MonitorSmartphone, Share, X } from 'lucide-react';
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
  const { isInstallable, isInstalled, isIOS, browserKind, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Masqué uniquement lorsque l'application est déjà ouverte en mode installé (standalone)
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        return;
      }
      return;
    }
    setShowGuide(true);
  };

  const buttonClasses =
    variant === 'sidebar'
      ? `w-full inline-flex items-center ${
          compact ? 'justify-center p-2' : 'justify-center gap-2 px-3 py-2'
        } text-xs font-semibold rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer`
      : variant === 'auth'
      ? 'w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  const browserLabel =
    browserKind === 'brave'
      ? 'Brave'
      : browserKind === 'edge'
      ? 'Microsoft Edge'
      : browserKind === 'chrome'
      ? 'Google Chrome'
      : isIOS
      ? 'Safari (iPhone / iPad)'
      : 'votre navigateur';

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

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 p-6 shadow-xl text-slate-800 dark:text-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <MonitorSmartphone className="w-5 h-5 brand-text shrink-0 mt-0.5" />
                <div>
                  <h2
                    id="pwa-guide-title"
                    className="font-display text-base font-bold text-slate-900 dark:text-white"
                  >
                    Installer ChangeFlow sur {browserLabel}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Ajoutez l’application pour l’ouvrir en plein écran depuis votre bureau ou écran
                    d’accueil.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fermer"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-xs leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 font-mono-tabular font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Appuyez sur le bouton{' '}
                    <strong className="inline-flex items-center gap-1">
                      Partager <Share className="w-3 h-3" />
                    </strong>{' '}
                    dans la barre de Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 font-mono-tabular font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Choisissez <strong>« Sur l’écran d’accueil »</strong> puis validez avec{' '}
                    <strong>« Ajouter »</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <div className="space-y-3 text-xs leading-relaxed">
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-700 p-3.5 space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Sur ordinateur (Chrome, Edge, Brave)
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    1. Ouvrez le menu <strong>⋮</strong> (Chrome/Brave) ou <strong>⋯</strong>{' '}
                    (Edge) en haut à droite.
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    2. Cliquez sur <strong>« Applications → Installer ChangeFlow »</strong> (ou{' '}
                    <strong>« Caster, enregistrer et partager → Installer la page en tant
                    qu’application »</strong>).
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Vous pouvez aussi cliquer sur la petite icône d’écran avec flèche située tout à
                    droite de la barre d’adresse.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-700 p-3.5 space-y-1.5">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Sur téléphone Android
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    Menu <strong>⋮</strong> du navigateur → <strong>« Installer l’application »</strong>{' '}
                    ou <strong>« Ajouter à l’écran d’accueil »</strong>.
                  </p>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Astuce : vérifiez que l’adresse n’est pas ouverte en navigation privée ni dans un
                  cadre intégré.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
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
