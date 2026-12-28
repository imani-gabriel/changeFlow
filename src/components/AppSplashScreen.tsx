import { ChangeFlowLogo } from './ChangeFlowLogo';

interface AppSplashScreenProps {
  /** Active la transition fluide de sortie avant le retrait du DOM */
  exiting?: boolean;
}

export function AppSplashScreen({ exiting = false }: AppSplashScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Chargement de ChangeFlow"
      className={`brand-splash-surface fixed inset-0 z-50 flex flex-col items-center justify-between px-6 py-10 select-none transition-[opacity,transform,background-color] duration-350 ease-out ${
        exiting ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Espace supérieur équilibrant la signature basse */}
      <div className="h-10 shrink-0" aria-hidden="true" />

      {/* Bloc central emblématique façon ouverture d'application mobile */}
      <div className="flex flex-col items-center justify-center">
        <div className="cf-splash-logo-in">
          <ChangeFlowLogo
            sizeClassName="w-24 h-24 sm:w-28 sm:h-28"
            variant="plain"
            className="shadow-[0_12px_36px_rgba(15,23,42,0.18)] ring-1 ring-black/5 dark:ring-white/15 p-1.5"
          />
        </div>

        <h1 className="cf-splash-text-in mt-6 font-display text-2xl sm:text-[26px] font-bold tracking-tight">
          ChangeFlow
        </h1>

        <div
          className="brand-splash-track mt-6 w-36 h-[3px] rounded-full overflow-hidden"
          aria-hidden="true"
        >
          <div className="brand-progress-bar cf-splash-progress h-full w-full origin-left" />
        </div>

        <span className="sr-only">Initialisation de l’application ChangeFlow…</span>
      </div>

      {/* Signature basse sobre façon "from Meta" */}
      <div className="cf-splash-text-in flex flex-col items-center gap-0.5 text-center shrink-0">
        <span className="text-[11px] font-medium opacity-55">Bureau de Change</span>
        <span className="brand-splash-sig font-display text-xs font-semibold tracking-wide">
          ChangeFlow · RDC
        </span>
      </div>
    </div>
  );
}
