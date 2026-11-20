import {
  ArrowLeftRight,
  BarChart3,
  Coins,
  FileSpreadsheet,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { CashierCounter } from './components/CashierCounter';
import { CurrencyManager } from './components/CurrencyManager';
import { RateManager } from './components/RateManager';
import { ReceiptModal } from './components/ReceiptModal';
import { TransactionJournal } from './components/TransactionJournal';
import type { TransactionRecord } from './types/exchange';

type ViewId = 'dashboard' | 'caisse' | 'journal' | 'taux' | 'devises';

interface NavItem {
  id: ViewId;
  label: string;
  section: 'Exploitation' | 'Administration';
  breadcrumbParent: string;
  icon: typeof BarChart3;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Tableau de bord',
    section: 'Exploitation',
    breadcrumbParent: 'Analytique',
    icon: BarChart3,
  },
  {
    id: 'caisse',
    label: 'Guichet / Caisse',
    section: 'Exploitation',
    breadcrumbParent: 'Opérations',
    icon: ArrowLeftRight,
  },
  {
    id: 'journal',
    label: 'Journal',
    section: 'Exploitation',
    breadcrumbParent: 'Opérations',
    icon: FileSpreadsheet,
  },
  {
    id: 'taux',
    label: "Taux d'échange",
    section: 'Administration',
    breadcrumbParent: 'Administration',
    icon: TrendingUp,
  },
  {
    id: 'devises',
    label: 'Devises',
    section: 'Administration',
    breadcrumbParent: 'Administration',
    icon: Coins,
  },
];

const CAISSIERS_PRESETS = ['K. Mutombo', 'A. Mbuyi', 'J. Kabongo'];

export default function App() {
  const [activeView, setActiveView] = useState<ViewId>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [activeCashier, setActiveCashier] = useState<string>(CAISSIERS_PRESETS[0]);

  const [prefillPair, setPrefillPair] = useState<{ source?: number; target?: number }>({});
  const [modalReceipt, setModalReceipt] = useState<TransactionRecord | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const navigateTo = (view: ViewId, source?: number, target?: number) => {
    setPrefillPair({ source, target });
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activeView) ?? NAV_ITEMS[0];

  const renderSidebarLinks = (section: NavItem['section'], collapsed = false) =>
    NAV_ITEMS.filter((item) => item.section === section).map((item) => {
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
    });

  return (
    <div className="min-h-screen flex bg-[#F9F9F9] dark:bg-[#14171D] text-[#4E4E4E] dark:text-slate-200">
      {/* Sidebar Acorn Cobalt/Sky Blue Gradient (Pinnable / Collapsible) */}
      <aside
        className={`no-print hidden lg:flex lg:flex-col shrink-0 transition-[width] duration-200 ease-out rounded-r-2xl bg-gradient-to-b from-[#1EA8E7] via-[#1B84E7] to-[#1662D4] dark:from-[#162235] dark:via-[#121C2D] dark:to-[#0F172A] text-white ${
          sidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-[248px]'
        }`}
      >
        {/* Brand & Collapse toggle */}
        <div
          className={`h-16 flex items-center border-b border-white/15 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-5'
          }`}
        >
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => navigateTo('dashboard')}
              className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              ChangeFlow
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

        {/* Profil Caissier actif (Ergonomie Acorn User Area) */}
        <div className={`px-3.5 py-4 border-b border-white/15 ${sidebarCollapsed ? 'flex justify-center' : ''}`}>
          {sidebarCollapsed ? (
            <div
              title={`Guichetier actif : ${activeCashier}`}
              className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center font-display text-xs font-bold text-white"
            >
              {activeCashier.slice(0, 2).toUpperCase()}
            </div>
          ) : (
            <div className="flex items-center gap-3 px-2 py-1.5 rounded-xl bg-white/10">
              <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center font-display text-xs font-bold text-white shrink-0">
                {activeCashier.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <label htmlFor="sidebar-cashier-select" className="block text-[11px] text-white/75">
                  Guichetier actif
                </label>
                <select
                  id="sidebar-cashier-select"
                  value={activeCashier}
                  onChange={(e) => setActiveCashier(e.target.value)}
                  className="w-full bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer truncate"
                >
                  {CAISSIERS_PRESETS.map((c) => (
                    <option key={c} value={c} className="text-slate-900 bg-white">
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Navigation principale */}
        <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto" aria-label="Navigation principale">
          <div>
            {!sidebarCollapsed && (
              <p className="px-3.5 text-[11px] font-semibold tracking-wider text-white/60 mb-2">
                Exploitation
              </p>
            )}
            <div className="space-y-1">{renderSidebarLinks('Exploitation', sidebarCollapsed)}</div>
          </div>

          <div>
            {!sidebarCollapsed && (
              <p className="px-3.5 text-[11px] font-semibold tracking-wider text-white/60 mb-2">
                Administration
              </p>
            )}
            <div className="space-y-1">{renderSidebarLinks('Administration', sidebarCollapsed)}</div>
          </div>
        </nav>

        {/* Pied de barre latérale */}
        <div className="p-3.5 border-t border-white/15 flex items-center justify-between gap-2">
          {!sidebarCollapsed && (
            <span className="text-xs text-white/75 truncate">SQLite · MVC Express</span>
          )}
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            aria-label={darkMode ? 'Passer au thème clair' : 'Passer au thème sombre'}
            className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer mx-auto lg:mx-0"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* Drawer Mobile */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 lg:hidden bg-slate-950/50"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-72 h-full bg-gradient-to-b from-[#1EA8E7] via-[#1B84E7] to-[#1662D4] dark:from-[#162235] dark:to-[#0F172A] text-white flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/15">
              <span className="font-display text-lg font-bold tracking-tight text-white">
                ChangeFlow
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
              <div>
                <p className="px-3.5 text-[11px] font-semibold tracking-wider text-white/60 mb-2">
                  Exploitation
                </p>
                <div className="space-y-1">{renderSidebarLinks('Exploitation', false)}</div>
              </div>
              <div>
                <p className="px-3.5 text-[11px] font-semibold tracking-wider text-white/60 mb-2">
                  Administration
                </p>
                <div className="space-y-1">{renderSidebarLinks('Administration', false)}</div>
              </div>
            </nav>
          </aside>
        </div>
      )}

      {/* Workspace Principal */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Header Acorn */}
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

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <UserCheck className="w-3.5 h-3.5 text-[#1EA8E7]" />
              <span>{activeCashier}</span>
            </div>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Thème clair' : 'Thème sombre'}
              className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {activeView !== 'caisse' && (
              <button
                type="button"
                onClick={() => navigateTo('caisse')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Nouveau change
              </button>
            )}
          </div>
        </header>

        {/* Contenu principal */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeView === 'dashboard' && (
            <AnalyticsDashboard
              onNavigateToCashier={(src, dst) => navigateTo('caisse', src, dst)}
              onNavigateToJournal={() => navigateTo('journal')}
              onOpenReceipt={(tx) => setModalReceipt(tx)}
            />
          )}

          {activeView === 'caisse' && (
            <CashierCounter
              key={`${prefillPair.source ?? 'd'}-${prefillPair.target ?? 'd'}`}
              initialSourceId={prefillPair.source}
              initialTargetId={prefillPair.target}
              defaultCashier={activeCashier}
              onNavigateToRates={(src, dst) => navigateTo('taux', src, dst)}
            />
          )}

          {activeView === 'journal' && (
            <TransactionJournal onOpenReceipt={(tx) => setModalReceipt(tx)} />
          )}

          {activeView === 'taux' && (
            <RateManager
              prefillSourceId={prefillPair.source}
              prefillTargetId={prefillPair.target}
            />
          )}

          {activeView === 'devises' && <CurrencyManager />}
        </main>
      </div>

      {/* Modal Reçu */}
      <ReceiptModal transaction={modalReceipt} onClose={() => setModalReceipt(null)} />
    </div>
  );
}
