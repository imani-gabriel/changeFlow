import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

// Store global initialisé dès le chargement du module pour ne jamais rater
// l'événement `beforeinstallprompt` qui peut se déclencher pendant l'écran de lancement.
let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let cachedIsInstalled = false;
let initialized = false;
const subscribers = new Set<() => void>();

function notifySubscribers() {
  subscribers.forEach((cb) => cb());
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectBrowserKind(): 'ios' | 'brave' | 'edge' | 'chrome' | 'other' {
  if (typeof window === 'undefined') return 'other';
  const nav = window.navigator as Navigator & { brave?: { isBrave?: () => Promise<boolean> } };
  const ua = nav.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  if (ua.includes('edg/')) return 'edge';
  if (nav.brave) return 'brave';
  if (ua.includes('chrome/') && !ua.includes('opr/')) return 'chrome';
  return 'other';
}

export function initPWAInstallListener(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  cachedIsInstalled = detectStandalone();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    cachedDeferredPrompt = e as BeforeInstallPromptEvent;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    cachedIsInstalled = true;
    cachedDeferredPrompt = null;
    notifySubscribers();
  });

  const mediaQuery = window.matchMedia('(display-mode: standalone)');
  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', (ev) => {
      cachedIsInstalled = ev.matches || detectStandalone();
      notifySubscribers();
    });
  }
}

// Initialisation immédiate dès l'import du module
initPWAInstallListener();

export function usePWAInstall() {
  const [, setTick] = useState(0);
  const [isIOS, setIsIOS] = useState(false);
  const [browserKind, setBrowserKind] = useState<'ios' | 'brave' | 'edge' | 'chrome' | 'other'>(
    'other'
  );

  useEffect(() => {
    initPWAInstallListener();
    const kind = detectBrowserKind();
    setBrowserKind(kind);
    setIsIOS(kind === 'ios');

    const handleChange = () => setTick((t) => t + 1);
    subscribers.add(handleChange);
    return () => {
      subscribers.delete(handleChange);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!cachedDeferredPrompt) return false;
    try {
      await cachedDeferredPrompt.prompt();
      const { outcome } = await cachedDeferredPrompt.userChoice;
      if (outcome === 'accepted') {
        cachedIsInstalled = true;
        cachedDeferredPrompt = null;
        notifySubscribers();
        return true;
      }
    } catch {
      return false;
    }
    return false;
  };

  return {
    isInstallable: Boolean(cachedDeferredPrompt),
    isInstalled: cachedIsInstalled,
    isIOS,
    browserKind,
    install,
  };
}
