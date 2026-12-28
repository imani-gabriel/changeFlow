export type BrandThemeId = 'cobalt' | 'emeraude' | 'indigo';

export interface BrandThemeOption {
  id: BrandThemeId;
  badge: string;
  name: string;
  shortLabel: string;
  description: string;
  swatchHexes: [string, string, string];
  primarySwatch: string;
  splashDarkPreferred: boolean;
}

export const BRAND_THEME_STORAGE_KEY = 'changeflow_brand_theme';

export const BRAND_THEMES: BrandThemeOption[] = [
  {
    id: 'cobalt',
    badge: 'Actuel',
    name: 'Cobalt & Ciel',
    shortLabel: 'Cobalt',
    description: 'Bleu vif lumineux et équilibre moderne (thème par défaut de ChangeFlow).',
    swatchHexes: ['#1662D4', '#1EA8E7', '#10B981'],
    primarySwatch: '#1EA8E7',
    splashDarkPreferred: false,
  },
  {
    id: 'emeraude',
    badge: 'Proposition 3',
    name: 'Émeraude & Or',
    shortLabel: 'Émeraude',
    description: 'Vert forêt profond avec accent or mat, style banque privée et prestige.',
    swatchHexes: ['#064E3B', '#065F46', '#C59B27'],
    primarySwatch: '#065F46',
    splashDarkPreferred: false,
  },
  {
    id: 'indigo',
    badge: 'Proposition 4',
    name: 'Indigo & Cyan',
    shortLabel: 'Indigo',
    description: 'Indigo nuit profond avec accent cyan lumineux, rendu néo-banque contemporain.',
    swatchHexes: ['#0B132B', '#1C2541', '#38BDF8'],
    primarySwatch: '#0B132B',
    splashDarkPreferred: true,
  },
];

export function isValidBrandTheme(value: unknown): value is BrandThemeId {
  return value === 'cobalt' || value === 'emeraude' || value === 'indigo';
}

export function getStoredBrandTheme(): BrandThemeId {
  if (typeof window === 'undefined') return 'cobalt';
  try {
    const raw = window.localStorage.getItem(BRAND_THEME_STORAGE_KEY);
    return isValidBrandTheme(raw) ? raw : 'cobalt';
  } catch {
    return 'cobalt';
  }
}

export function applyBrandTheme(theme: BrandThemeId): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-brand-theme', theme);
    const metaTheme = BRAND_THEMES.find((t) => t.id === theme);
    if (metaTheme) {
      let tag = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (!tag) {
        tag = document.createElement('meta');
        tag.name = 'theme-color';
        document.head.appendChild(tag);
      }
      tag.content = metaTheme.primarySwatch;
    }
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(BRAND_THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage quota / privacy mode errors
    }
  }
}
