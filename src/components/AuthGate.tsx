import { Globe, KeyRound, Mail, QrCode, ShieldCheck, Store, UserCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiService } from '../services/api';
import type { AuthStatus, ShopUser, TenantContextSummary } from '../types/exchange';
import { BRAND_THEMES, type BrandThemeId } from '../utils/brandTheme';
import { ChangeFlowLogo } from './ChangeFlowLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { QrScannerPanel } from './QrScannerPanel';
import { SaasSignupFlow } from './SaasSignupFlow';

interface AuthGateProps {
  authStatus: AuthStatus;
  brandTheme: BrandThemeId;
  sessionNotice?: string | null;
  onChangeBrandTheme: (theme: BrandThemeId) => void;
  onAuthenticated: (user: ShopUser, organisation?: TenantContextSummary | null) => void;
  onOpenPublicShowcase?: () => void;
  onOpenSimulation?: () => void;
  onOpenSuperAdmin?: () => void;
}

export function AuthGate({
  authStatus,
  brandTheme,
  sessionNotice,
  onChangeBrandTheme,
  onAuthenticated,
  onOpenPublicShowcase,
  onOpenSimulation,
  onOpenSuperAdmin,
}: AuthGateProps) {
  const [mode, setMode] = useState<'qr' | 'pin' | 'owner' | 'admin'>(() => {
    if (!authStatus.admin_pin_configured) return 'admin';
    return authStatus.pin_operateur_actif ? 'pin' : 'qr';
  });
  const [signupOpen, setSignupOpen] = useState(false);
  const [identifiant, setIdentifiant] = useState('');
  const [userPin, setUserPin] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSaasMode = authStatus.mode_deploiement !== 'MONO_SHOP';

  const handleUserPinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await ApiService.userPinLogin(identifiant, userPin);
      onAuthenticated(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleOwnerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await ApiService.ownerLogin(ownerEmail, ownerPassword);
      onAuthenticated(res.user, res.organisation);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await ApiService.adminLogin(pin);
      onAuthenticated(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (signupOpen && isSaasMode) {
    return (
      <SaasSignupFlow
        whatsappOtpEnabled={Boolean(authStatus.whatsapp_otp_actif)}
        onClose={() => setSignupOpen(false)}
        onAuthenticated={(user, org) => {
          setSignupOpen(false);
          onAuthenticated(user, org);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F9F9F9] dark:bg-[#14171D] p-4">
      <div className="w-full max-w-md acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
        {/* Bandeau thématique */}
        <div className="brand-bg-banner px-6 py-5 text-white flex items-center gap-3.5 transition-colors">
          <ChangeFlowLogo sizeClassName="w-11 h-11" variant="surface" className="rounded-xl p-0.5" />
          <div className="min-w-0">
            <p className="font-display text-xl font-bold tracking-tight leading-tight">
              ChangeFlow
            </p>
            <p className="text-xs text-white/85 mt-0.5 truncate">
              Bureau de Change · Contrôle d'accès, PIN & Clé QR
            </p>
          </div>
        </div>

        {/* Sélecteur de mode */}
        <div className="px-6 pt-5">
          <div
            className={`grid ${
              authStatus.pin_operateur_actif ? 'grid-cols-4' : 'grid-cols-3'
            } gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl`}
          >
            {authStatus.pin_operateur_actif && (
              <button
                type="button"
                onClick={() => {
                  setMode('pin');
                  setError(null);
                }}
                className={`inline-flex items-center justify-center gap-1 py-2 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                  mode === 'pin'
                    ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                PIN
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMode('qr');
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1 py-2 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'qr'
                  ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              QR
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('owner');
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1 py-2 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'owner'
                  ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Mail className="w-3.5 h-3.5 shrink-0" />
              Email
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('admin');
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1 py-2 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                mode === 'admin'
                  ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              Gérant
            </button>
          </div>
        </div>

        <div className="p-6">
          {sessionNotice && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-200"
            >
              {sessionNotice}
            </div>
          )}
          {mode === 'pin' && authStatus.pin_operateur_actif ? (
            <form onSubmit={handleUserPinSubmit} className="space-y-4">
              <div>
                <h1 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Connexion Opérateur par PIN
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Saisissez votre identifiant de guichet et votre code PIN personnel (après votre
                  1ère activation QR).
                </p>
              </div>

              <div>
                <label
                  htmlFor="user-identifiant-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Identifiant guichet
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="user-identifiant-input"
                    type="text"
                    required
                    value={identifiant}
                    onChange={(e) => setIdentifiant(e.target.value)}
                    placeholder="Ex: k.mutombo ou a.mbuyi"
                    className="w-full h-11 pl-9 pr-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="user-pin-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Code PIN personnel
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="user-pin-input"
                    type="password"
                    required
                    minLength={4}
                    value={userPin}
                    onChange={(e) => setUserPin(e.target.value)}
                    placeholder="••••"
                    className="w-full h-11 pl-9 pr-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="brand-btn w-full h-10 text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Vérification...' : 'Ouvrir mon guichet'}
              </button>
            </form>
          ) : mode === 'qr' ? (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Connexion par Code QR
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Scannez ou importez la clé QR fournie par le gérant pour activer votre première
                  connexion au shop.
                </p>
              </div>
              <QrScannerPanel onSuccess={onAuthenticated} />
            </div>
          ) : mode === 'owner' ? (
            <form onSubmit={handleOwnerSubmit} className="space-y-4">
              <div>
                <h1 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Connexion Propriétaire
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Accédez à votre bureau de change avec l’email et le mot de passe choisis à
                  l’inscription.
                </p>
              </div>

              <div>
                <label
                  htmlFor="owner-email-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Email propriétaire
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="owner-email-input"
                    type="email"
                    required
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    placeholder="contact@monbureau.cd"
                    className="w-full h-11 pl-9 pr-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="owner-password-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Mot de passe
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="owner-password-input"
                    type="password"
                    required
                    minLength={4}
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 pl-9 pr-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="brand-btn w-full h-10 text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Connexion...' : 'Ouvrir mon espace bureau'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div>
                <h1 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {authStatus.admin_pin_configured
                    ? 'Connexion Gérant (Admin)'
                    : 'Initialisation du code PIN Gérant'}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {authStatus.admin_pin_configured
                    ? 'Saisissez votre code PIN pour accéder au pilotage du shop et à la gestion des utilisateurs.'
                    : 'Définissez votre code PIN Gérant (4 caractères min.) pour sécuriser l’administration du shop et générer des clés QR.'}
                </p>
              </div>

              <div>
                <label
                  htmlFor="admin-pin-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  {authStatus.admin_pin_configured ? 'Code PIN Gérant' : 'Nouveau code PIN Gérant'}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-pin-input"
                    type="password"
                    required
                    minLength={4}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="••••"
                    className="w-full h-11 pl-9 pr-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40 focus:border-[#1EA8E7]"
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="brand-btn w-full h-10 text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading
                  ? 'Vérification...'
                  : authStatus.admin_pin_configured
                  ? 'Ouvrir la session Gérant'
                  : 'Enregistrer le PIN & Entrer'}
              </button>
            </form>
          )}

          {isSaasMode && (
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSignupOpen(true)}
                className="brand-btn-outline w-full h-10 inline-flex items-center justify-center gap-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" />
                Nouveau bureau ? Essai gratuit 14 jours
              </button>
            </div>
          )}

          {(onOpenPublicShowcase || onOpenSimulation || onOpenSuperAdmin) && (
            <div
              className={`${
                isSaasMode ? 'mt-3 pt-3' : 'mt-5 pt-4 border-t border-slate-100 dark:border-slate-800'
              } flex flex-col items-center gap-2`}
            >
              {onOpenPublicShowcase && (
                <button
                  type="button"
                  onClick={onOpenPublicShowcase}
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#1EA8E7] hover:underline cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Consulter la vitrine commerciale & légale publique (RDC)
                </button>
              )}
              {onOpenSimulation && (
                <button
                  type="button"
                  onClick={onOpenSimulation}
                  className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 underline-offset-2 hover:underline cursor-pointer"
                >
                  Tester la simulation d'inscription (Optique A / B / C · Essai 14j)
                </button>
              )}
              {onOpenSuperAdmin && (
                <button
                  type="button"
                  onClick={onOpenSuperAdmin}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer mt-1"
                >
                  <ShieldCheck className="w-3 h-3" />
                  Espace Éditeur SaaS (Tarifs & Abonnés)
                </button>
              )}
            </div>
          )}

          <div className="mt-3">
            <PWAInstallButton variant="auth" />
          </div>

          {/* Sélecteur rapide des 3 thèmes (même logo conservé) */}
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Thème</span>
            <div className="flex items-center gap-1.5" role="group" aria-label="Choisir un thème">
              {BRAND_THEMES.map((t) => {
                const active = brandTheme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChangeBrandTheme(t.id)}
                    title={`${t.name} (${t.badge})`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'border-slate-400 dark:border-slate-500 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10"
                      style={{ backgroundColor: t.primarySwatch }}
                      aria-hidden="true"
                    />
                    {t.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
