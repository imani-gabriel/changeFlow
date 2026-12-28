import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { applyBrandTheme, getStoredBrandTheme } from './utils/brandTheme.ts';

applyBrandTheme(getStoredBrandTheme());

createRoot(document.getElementById('root')!).render(<App />);
