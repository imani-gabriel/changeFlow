import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  Coins,
  Contact,
  FileBarChart2,
  FileSpreadsheet,
  Globe,
  KeyRound,
  LogOut,
  Menu,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  Sun,
  TrendingUp,
  Tv,
  UserCheck,
  Users,
  Vault,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { AppSplashScreen } from './components/AppSplashScreen';
import { AuthGate } from './components/AuthGate';
import { CashierCounter } from './components/CashierCounter';
import { ChangeFlowLogo } from './components/ChangeFlowLogo';
import { ClientsKycManager } from './components/ClientsKycManager';
import { ComplianceReportsManager } from './components/ComplianceReportsManager';
import { CurrencyManager } from './components/CurrencyManager';
import { Lot3OperationsHub } from './components/Lot3OperationsHub';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnboardingSimulation } from './components/OnboardingSimulation';
import { PublicShopShowcase } from './components/PublicShopShowcase';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QrScannerModal } from './components/QrScannerPanel';
import { RateManager } from './components/RateManager';
import { ReceiptModal } from './components/ReceiptModal';
import { SetPinModal } from './components/SetPinModal';
import { ShopProfileManager } from './components/ShopProfileManager';
import { SubscriptionBanner } from './components/SubscriptionBanner';
import { SuperAdminConsole } from './components/SuperAdminConsole';
import { TransactionJournal } from './components/TransactionJournal';
import { TreasuryManager } from './components/TreasuryManager';
import { TvRateBoard } from './components/TvRateBoard';
import { UserOverviewManager } from './components/UserOverviewManager';
import { ApiService, onSessionReplaced } from './services/api';
import {
  applyBrandTheme,
  BRAND_THEMES,
  getStoredBrandTheme,
  type BrandThemeId,
} from './utils/brandTheme';
import type {
  AuthStatus,
  ModuleKey,
  PermissionCode,
  ShopModulesConfig,
  ShopProfile,
  ShopUser,
  TenantContextSummary,
  TransactionRecord,
} from './types/exchange';

type ViewId =
  | 'dashboard'
  | 'caisse'
  | 'tresorerie'
  | 'journal'
  | 'clients'
  | 'rapports'
  | 'reseau-bcc'
  | 'taux'
  | 'devises'
  | 'mon-shop'
  | 'utilisateurs';

interface NavItem {
  id: ViewId;
  label: string;
  section: 'Exploitation' | 'Administration';
  breadcrumbParent: string;
  icon: typeof BarChart3;
  requiredPermission?: PermissionCode;
  requiredAnyPermissions?: PermissionCode[];
  requiredModule?: ModuleKey;
  requiredAnyModules?: ModuleKey[];
}

const DEFAULT_MODULES: ShopModulesConfig = {
  plan_abonnement: 'ENTREPRISE',
  caisse_tresorerie: true,
  controle_solde_strict: true,
  billetage_cloture: true,
  extourne_annulation: true,
  pin_operateur: true,
  sauvegarde_bdd: true,
  vitrine_publique: true,
  repertoire_clients_kyc: true,
  frais_taux_negocie: true,
  alertes_conformite_aml: true,
  comptabilite_rapports_z: true,
  multi_agences: true,
  coffre_reserve: true,
  affichage_ecran_tv: true,
  exports_reglementaires_bcc: true,
  updated_at: '',
};

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Tableau de bord',
    section: 'Exploitation',
    breadcrumbParent: 'Analytique',
    icon: BarChart3,
    requiredPermission: 'DASHBOARD_VOIR',
  },
  {
    id: 'caisse',
    label: 'Guichet / Caisse',
    section: 'Exploitation',
    breadcrumbParent: 'Opérations',
    icon: ArrowLeftRight,
    requiredPermission: 'CAISSE_OPERER',
  },
  {
    id: 'tresorerie',
    label: 'Trésorerie & Coffre',
    section: 'Exploitation',
    breadcrumbParent: 'Opérations',
    icon: Vault,
    requiredPermission: 'CAISSE_TRESORERIE',
    requiredModule: 'caisse_tresorerie',
  },
  {
    id: 'clients',
    label: 'Clients & KYC',
    section: 'Exploitation',
    breadcrumbParent: 'Opérations',
    icon: Contact,
    requiredAnyPermissions: ['CAISSE_OPERER', 'JOURNAL_VOIR', 'SHOP_GERER'],
    requiredModule: 'repertoire_clients_kyc',
  },
  {
    id: 'journal',
    label: 'Journal & Audit',
    section: 'Exploitation',
    breadcrumbParent: 'Opérations',
    icon: FileSpreadsheet,
    requiredPermission: 'JOURNAL_VOIR',
  },
  {
    id: 'rapports',
    label: 'Rapports Z & LBC',
    section: 'Administration',
    breadcrumbParent: 'Administration',
    icon: FileBarChart2,
    requiredAnyPermissions: ['DASHBOARD_VOIR', 'JOURNAL_VOIR', 'SHOP_GERER'],
    requiredAnyModules: ['comptabilite_rapports_z', 'alertes_conformite_aml'],
  },
  {
    id: 'reseau-bcc',
    label: 'Réseau & BCC',
    section: 'Administration',
    breadcrumbParent: 'Administration',
    icon: Network,
    requiredAnyPermissions: ['CAISSE_TRESORERIE', 'JOURNAL_EXPORTER', 'DASHBOARD_VOIR', 'SHOP_GERER'],
    requiredAnyModules: [
      'multi_agences',
      'coffre_reserve',
      'affichage_ecran_tv',
      'exports_reglementaires_bcc',
    ],
  },
  {
    id: 'taux',
    label: "Taux d'échange",
    section: 'Administration',
    breadcrumbParent: 'Administration',
    icon: TrendingUp,
    requiredPermission: 'TAUX_VOIR',
  },
  {
    id: 'devises',
    label: 'Devises',
    section: 'Administration',
    breadcrumbParent: 'Administration',
    icon: Coins,
    requiredPermission: 'DEVISES_GERER',
  },
  {
    id: 'mon-shop',
    label: 'Mon Shop & Modules',
    section: 'Administration',
    breadcrumbParent: 'Administration',
    icon: Building2,
    requiredPermission: 'SHOP_GERER',
  },
  {
    id: 'utilisateurs',
    label: 'Utilisateurs',
    section: 'Administration',
    breadcrumbParent: 'Administration',
    icon: Users,
    requiredPermission: 'UTILISATEURS_GERER',
  },
];

function userHasPermission(user: ShopUser, perm?: PermissionCode): boolean {
  if (!perm) return true;
  if (user.role === 'ADMIN') return true;
  return user.permissions.includes(perm);
}

export default function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [splashMinDone, setSplashMinDone] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('ecran') === '1';
  });
  const [splashPhase, setSplashPhase] = useState<'visible' | 'exiting' | 'done'>(() => {
    if (typeof window === 'undefined') return 'visible';
    return new URLSearchParams(window.location.search).get('ecran') === '1' ? 'done' : 'visible';
  });
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    admin_pin_configured: false,
    using_env_pin: false,
    pin_operateur_actif: true,
    authenticated: false,
    user: null,
  });
  const [currentUser, setCurrentUser] = useState<ShopUser | null>(null);
  const [organisation, setOrganisation] = useState<TenantContextSummary | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [modules, setModules] = useState<ShopModulesConfig>(DEFAULT_MODULES);

  const [activeView, setActiveView] = useState<ViewId>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [brandTheme, setBrandTheme] = useState<BrandThemeId>(() => getStoredBrandTheme());

  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [prefillPair, setPrefillPair] = useState<{ source?: number; target?: number }>({});
  const [modalReceipt, setModalReceipt] = useState<TransactionRecord | null>(null);
  const [shopProfile, setShopProfile] = useState<ShopProfile | null>(null);
  const [publicVitrineOpen, setPublicVitrineOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('vitrine') === '1';
  });
  const [tvModeOpen, setTvModeOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('ecran') === '1';
  });
  const [simulationOpen, setSimulationOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('simulation') === '1';
  });
  const [superAdminOpen, setSuperAdminOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('admin') === '1';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    applyBrandTheme(brandTheme);
  }, [brandTheme]);

  useEffect(() => {
    let mounted = true;
    ApiService.getAuthStatus()
      .then((status) => {
        if (!mounted) return;
        setAuthStatus(status);
        setCurrentUser(status.user);
        setOrganisation(status.organisation ?? null);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setAuthLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    onSessionReplaced((message) => {
      setCurrentUser(null);
      setOrganisation(null);
      setSessionNotice(message);
    });
    return () => {
      onSessionReplaced(null);
    };
  }, []);

  useEffect(() => {
    if (splashMinDone) return;
    const timer = window.setTimeout(() => {
      setSplashMinDone(true);
    }, 1450);
    return () => window.clearTimeout(timer);
  }, [splashMinDone]);

  useEffect(() => {
    if (splashPhase !== 'visible' || authLoading || !splashMinDone) return;
    setSplashPhase('exiting');
    const exitTimer = window.setTimeout(() => {
      setSplashPhase('done');
    }, 360);
    return () => window.clearTimeout(exitTimer);
  }, [splashPhase, authLoading, splashMinDone]);

  useEffect(() => {
    if (!currentUser) {
      setShopProfile(null);
      return;
    }
    let mounted = true;
    Promise.all([
      ApiService.getShopProfile().catch(() => null),
      ApiService.getModulesConfig().catch(() => null),
      ApiService.getOrganisationContext().catch(() => null),
    ]).then(([profile, modCfg, orgCtx]) => {
      if (!mounted) return;
      if (profile) setShopProfile(profile);
      if (modCfg) setModules(modCfg);
      if (orgCtx) setOrganisation(orgCtx);
    });
    return () => {
      mounted = false;
    };
  }, [currentUser]);

  const allowedNavItems = useMemo(() => {
    if (!currentUser) return [];
    return NAV_ITEMS.filter((item) => {
      if (item.requiredModule && !modules[item.requiredModule]) {
        return false;
      }
      if (item.requiredAnyModules && !item.requiredAnyModules.some((m) => modules[m])) {
        return false;
      }
      if (item.requiredAnyPermissions) {
        if (currentUser.role === 'ADMIN') return true;
        return item.requiredAnyPermissions.some((p) => currentUser.permissions.includes(p));
      }
      return userHasPermission(currentUser, item.requiredPermission);
    });
  }, [currentUser, modules]);

  // Redirige automatiquement vers une vue autorisée lors d'un changement de rôle/module
  useEffect(() => {
    if (!currentUser || allowedNavItems.length === 0) return;
    if (!allowedNavItems.some((item) => item.id === activeView)) {
      setActiveView(allowedNavItems[0].id);
    }
  }, [currentUser, allowedNavItems, activeView]);

  const navigateTo = (view: ViewId, source?: number, target?: number) => {
    setPrefillPair({ source, target });
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const handleAuthenticated = (user: ShopUser, orgCtx?: TenantContextSummary | null) => {
    setSessionNotice(null);
    setCurrentUser(user);
    if (orgCtx !== undefined) {
      setOrganisation(orgCtx);
    }
    setAuthStatus((prev) => ({
      ...prev,
      admin_pin_configured: true,
      authenticated: true,
      user,
      organisation: orgCtx !== undefined ? orgCtx : prev.organisation,
    }));
    if (authStatus.pin_operateur_actif && !user.has_pin && user.role !== 'ADMIN') {
      setPinModalOpen(true);
    }
    const firstAllowed = NAV_ITEMS.find((item) =>
      userHasPermission(user, item.requiredPermission)
    );
    if (firstAllowed) {
      setActiveView(firstAllowed.id);
    }
  };

  const handleLogout = async () => {
    await ApiService.logout();
    setSessionNotice(null);
    setCurrentUser(null);
    setOrganisation(null);
    const status = await ApiService.getAuthStatus().catch(() => null);
    if (status) setAuthStatus(status);
  };

  const closePublicVitrine = () => {
    setPublicVitrineOpen(false);
    if (typeof window !== 'undefined' && window.location.search.includes('vitrine=1')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('vitrine');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  };

  const closeTvMode = () => {
    setTvModeOpen(false);
    if (typeof window !== 'undefined' && window.location.search.includes('ecran=1')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('ecran');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  };

  const closeSimulation = () => {
    setSimulationOpen(false);
    if (typeof window !== 'undefined' && window.location.search.includes('simulation=1')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('simulation');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  };

  const closeSuperAdmin = () => {
    setSuperAdminOpen(false);
    if (typeof window !== 'undefined' && window.location.search.includes('admin=1')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('admin');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  };

  if (superAdminOpen) {
    return <SuperAdminConsole onExit={closeSuperAdmin} />;
  }

  if (simulationOpen) {
    return (
      <OnboardingSimulation
        onExit={closeSimulation}
        brandTheme={brandTheme}
        onChangeBrandTheme={setBrandTheme}
      />
    );
  }

  if (tvModeOpen) {
    return <TvRateBoard isAuthenticated={Boolean(currentUser)} onExit={closeTvMode} />;
  }

  if (publicVitrineOpen) {
    return (
      <PublicShopShowcase
        isAuthenticated={Boolean(currentUser)}
        onGoToLoginOrApp={closePublicVitrine}
      />
    );
  }

  if (authLoading) {
    return <AppSplashScreen exiting={false} />;
  }

  const splashOverlay =
    splashPhase !== 'done' ? <AppSplashScreen exiting={splashPhase === 'exiting'} /> : null;

  if (!currentUser) {
    return (
      <>
        <AuthGate
          authStatus={authStatus}
          brandTheme={brandTheme}
          sessionNotice={sessionNotice}
          onChangeBrandTheme={setBrandTheme}
          onAuthenticated={handleAuthenticated}
          onOpenPublicShowcase={() => setPublicVitrineOpen(true)}
          onOpenSimulation={() => setSimulationOpen(true)}
          onOpenSuperAdmin={() => setSuperAdminOpen(true)}
        />
        <OfflineIndicator />
        {splashOverlay}
      </>
    );
  }

  const currentNav =
    allowedNavItems.find((n) => n.id === activeView) ?? allowedNavItems[0] ?? NAV_ITEMS[0];

  const renderSidebarLinks = (section: NavItem['section'], collapsed = false) => {
    const items = allowedNavItems.filter((item) => item.section === section);
    if (items.length === 0) return null;
    return (
      <div>
        {!collapsed && (
          <p className="px-3.5 text-[11px] font-semibold tracking-wider text-white/60 mb-2">
            {section}
          </p>
        )}
        <div className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center ${
                  collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
                } py-2.5 text-[14px] rounded-xl transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white/20 text-white font-semibold shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18)]'
                    : 'text-white/80 hover:bg-white/10 hover:text-white font-medium'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const userInitials = currentUser.nom_complet
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="min-h-screen flex bg-[#F9F9F9] dark:bg-[#14171D] text-[#4E4E4E] dark:text-slate-200">
      {/* Sidebar thématique */}
      <aside
        className={`brand-bg-sidebar no-print hidden lg:flex lg:flex-col shrink-0 transition-[width] duration-200 ease-out rounded-r-2xl text-white ${
          sidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-[248px]'
        }`}
      >
        <div
          className={`h-16 flex items-center border-b border-white/15 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-5'
          }`}
        >
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => navigateTo(allowedNavItems[0]?.id ?? 'dashboard')}
              className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ChangeFlowLogo
                sizeClassName="w-8 h-8"
                variant="surface"
                className="rounded-lg p-0.5 shadow-none ring-0"
              />
              <span>ChangeFlow</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Déplier la navigation' : 'Réduire la navigation'}
            className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Profil Opérateur connecté (Acorn User Area) */}
        <div
          className={`px-3.5 py-4 border-b border-white/15 ${
            sidebarCollapsed ? 'flex justify-center' : ''
          }`}
        >
          {sidebarCollapsed ? (
            <div
              title={`${currentUser.nom_complet} (${currentUser.role})`}
              className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center font-display text-xs font-bold text-white"
            >
              {userInitials}
            </div>
          ) : (
            <div className="flex items-center gap-3 px-2.5 py-2 rounded-xl bg-white/10">
              <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center font-display text-xs font-bold text-white shrink-0">
                {userInitials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">{currentUser.nom_complet}</p>
                <p className="text-[11px] text-white/75 truncate">
                  {currentUser.role} · {currentUser.guichet}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Navigation principale filtrée par permissions & modules actifs */}
        <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto" aria-label="Navigation principale">
          {renderSidebarLinks('Exploitation', sidebarCollapsed)}
          {renderSidebarLinks('Administration', sidebarCollapsed)}
        </nav>

        {/* Pied de barre latérale */}
        <div className="p-3.5 border-t border-white/15 space-y-2.5">
          <PWAInstallButton variant="sidebar" compact={sidebarCollapsed} />

          {!sidebarCollapsed && (
            <div className="flex items-center justify-between px-2">
              <span className="text-[11px] font-medium text-white/70">Thème</span>
              <div className="flex items-center gap-1.5" role="group" aria-label="Thème de l'application">
                {BRAND_THEMES.map((t) => {
                  const active = brandTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setBrandTheme(t.id)}
                      title={`${t.name} (${t.badge})`}
                      aria-label={`Activer le thème ${t.name}`}
                      className={`w-5 h-5 rounded-full transition-transform cursor-pointer ring-offset-1 ${
                        active
                          ? 'ring-2 ring-white scale-110'
                          : 'ring-1 ring-white/40 opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: t.primarySwatch }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleLogout}
              title="Fermer la session"
              className={`inline-flex items-center gap-2 p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer ${
                sidebarCollapsed ? 'mx-auto' : 'text-xs font-medium'
              }`}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>Déconnexion</span>}
            </button>

            {!sidebarCollapsed && (
              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                aria-label={darkMode ? 'Passer au thème clair' : 'Passer au thème sombre'}
                className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Drawer Mobile */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 lg:hidden bg-slate-950/50"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="brand-bg-sidebar w-72 h-full text-white flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/15">
              <span className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-white">
                <ChangeFlowLogo
                  sizeClassName="w-8 h-8"
                  variant="surface"
                  className="rounded-lg p-0.5 shadow-none ring-0"
                />
                <span>ChangeFlow</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fermer le menu"
                className="p-2 rounded-lg text-white/80 hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3.5 py-5 space-y-6 overflow-y-auto">
              {renderSidebarLinks('Exploitation', false)}
              {renderSidebarLinks('Administration', false)}
            </nav>
            <div className="p-4 border-t border-white/15 space-y-3">
              <PWAInstallButton variant="sidebar" />
              <div className="flex items-center justify-between px-1">
                <span className="text-xs text-white/75">Thème</span>
                <div className="flex items-center gap-2" role="group" aria-label="Thème de l'application">
                  {BRAND_THEMES.map((t) => {
                    const active = brandTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setBrandTheme(t.id)}
                        title={t.name}
                        aria-label={`Activer le thème ${t.name}`}
                        className={`w-6 h-6 rounded-full cursor-pointer ${
                          active ? 'ring-2 ring-white scale-110' : 'ring-1 ring-white/40 opacity-80'
                        }`}
                        style={{ backgroundColor: t.primarySwatch }}
                      />
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-2 py-2 text-xs font-medium rounded-lg bg-white/15 text-white cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Déconnexion ({currentUser.nom_complet})
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Workspace Principal */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0 border-b border-slate-200/70 dark:border-slate-800/80 bg-white/80 dark:bg-[#191D24]/80 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir la navigation"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0 truncate">
              <span className="hidden sm:inline">ChangeFlow</span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                /
              </span>
              <span className="hidden sm:inline">{currentNav.breadcrumbParent}</span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mr-1">
              <UserCheck className="w-3.5 h-3.5 text-[#1EA8E7]" />
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {currentUser.nom_complet}
              </span>
              <span aria-hidden="true">·</span>
              <span>{currentUser.role}</span>
            </div>

            {modules.pin_operateur && (
              <button
                type="button"
                onClick={() => setPinModalOpen(true)}
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !currentUser.has_pin
                    ? 'border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
                title="Configurer mon code PIN personnel"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {currentUser.has_pin ? 'Mon PIN' : 'Définir PIN'}
              </button>
            )}

            {modules.vitrine_publique && (
              <button
                type="button"
                onClick={() => setPublicVitrineOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Voir la fiche commerciale & légale publique du shop"
              >
                <Globe className="w-3.5 h-3.5 text-[#1EA8E7]" />
                Vitrine Publique
              </button>
            )}

            {modules.affichage_ecran_tv && (
              <button
                type="button"
                onClick={() => setTvModeOpen(true)}
                className="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Ouvrir le tableau des cours grand format (Écran TV)"
              >
                <Tv className="w-3.5 h-3.5 text-[#1EA8E7]" />
                Écran TV
              </button>
            )}

            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#1EA8E7]" />
              Scanner Clé QR
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Thème clair' : 'Thème sombre'}
              className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {activeView !== 'caisse' && userHasPermission(currentUser, 'CAISSE_OPERER') && (
              <button
                type="button"
                onClick={() => navigateTo('caisse')}
                className="brand-btn px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Nouveau change
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <SubscriptionBanner organisation={organisation} />

          {activeView === 'dashboard' && (
            <AnalyticsDashboard
              onNavigateToCashier={(src, dst) => navigateTo('caisse', src, dst)}
              onNavigateToJournal={() => navigateTo('journal')}
              onOpenReceipt={(tx) => setModalReceipt(tx)}
            />
          )}

          {activeView === 'caisse' && (
            <CashierCounter
              key={`${currentUser.id_utilisateur}-${prefillPair.source ?? 'd'}-${
                prefillPair.target ?? 'd'
              }`}
              initialSourceId={prefillPair.source}
              initialTargetId={prefillPair.target}
              currentUser={currentUser}
              modules={modules}
              shopProfile={shopProfile}
              onNavigateToRates={(src, dst) => navigateTo('taux', src, dst)}
            />
          )}

          {activeView === 'tresorerie' && modules.caisse_tresorerie && (
            <TreasuryManager modules={modules} />
          )}

          {activeView === 'clients' && modules.repertoire_clients_kyc && <ClientsKycManager />}

          {activeView === 'journal' && (
            <TransactionJournal
              modules={modules}
              currentUser={currentUser}
              onOpenReceipt={(tx) => setModalReceipt(tx)}
            />
          )}

          {activeView === 'rapports' &&
            (modules.comptabilite_rapports_z || modules.alertes_conformite_aml) && (
              <ComplianceReportsManager modules={modules} currentUser={currentUser} />
            )}

          {activeView === 'reseau-bcc' &&
            (modules.multi_agences ||
              modules.coffre_reserve ||
              modules.affichage_ecran_tv ||
              modules.exports_reglementaires_bcc) && (
              <Lot3OperationsHub
                modules={modules}
                currentUser={currentUser}
                onOpenTvMode={() => setTvModeOpen(true)}
              />
            )}

          {activeView === 'taux' && (
            <RateManager
              prefillSourceId={prefillPair.source}
              prefillTargetId={prefillPair.target}
            />
          )}

          {activeView === 'devises' && <CurrencyManager />}

          {activeView === 'mon-shop' && (
            <ShopProfileManager
              canEdit={userHasPermission(currentUser, 'SHOP_GERER')}
              modules={modules}
              onProfileUpdated={(updated) => setShopProfile(updated)}
              onModulesUpdated={(updated) => {
                setModules(updated);
                setAuthStatus((prev) => ({
                  ...prev,
                  pin_operateur_actif: updated.pin_operateur,
                }));
              }}
              onOpenPublicPreview={() => setPublicVitrineOpen(true)}
              onOpenSimulation={() => setSimulationOpen(true)}
            />
          )}

          {activeView === 'utilisateurs' && <UserOverviewManager />}
        </main>
      </div>

      <QrScannerModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        onSuccess={handleAuthenticated}
      />

      <SetPinModal
        open={pinModalOpen}
        currentUser={currentUser}
        onClose={() => setPinModalOpen(false)}
        onUpdated={(updated) => setCurrentUser(updated)}
      />

      <ReceiptModal
        transaction={modalReceipt}
        shopProfile={shopProfile}
        onClose={() => setModalReceipt(null)}
      />

      <OfflineIndicator />
      {splashOverlay}
    </div>
  );
}
