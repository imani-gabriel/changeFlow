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
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between bg-white dark:bg-[#0F1318] px-6 py-10 select-none transition-[opacity,transform] duration-350 ease-out ${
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
            className="shadow-[0_12px_36px_rgba(22,98,212,0.12)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)] ring-1 ring-slate-100 dark:ring-white/10 p-1.5"
          />
        </div>

        <h1 className="cf-splash-text-in mt-6 font-display text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 dark:text-white">
          ChangeFlow
        </h1>

        <div
          className="mt-6 w-36 h-[3px] rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
          aria-hidden="true"
        >
          <div className="cf-splash-progress h-full w-full origin-left bg-gradient-to-r from-[#1662D4] via-[#1EA8E7] to-[#10B981]" />
        </div>

        <span className="sr-only">Initialisation de l’application ChangeFlow…</span>
      </div>

      {/* Signature basse sobre façon "from Meta" */}
      <div className="cf-splash-text-in flex flex-col items-center gap-0.5 text-center shrink-0">
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
          Bureau de Change
        </span>
        <span className="font-display text-xs font-semibold tracking-wide text-[#1662D4] dark:text-[#4BB8F0]">
          ChangeFlow · RDC
        </span>
      </div>
    </div>
  );
}
