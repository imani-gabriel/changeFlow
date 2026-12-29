import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './hooks/usePWAInstall.ts';
import './index.css';
import { applyBrandTheme, getStoredBrandTheme } from './utils/brandTheme.ts';

applyBrandTheme(getStoredBrandTheme());

// Enregistre le Service Worker en mode dev ET en production (requis pour Chrome/Edge/Brave)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisterError() {
      // Ignore silencieusement les restrictions SW dans certains aperçus iframe
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
