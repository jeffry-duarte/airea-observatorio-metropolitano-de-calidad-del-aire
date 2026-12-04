import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { LanguageProvider } from './i18n';
import './index.css';

const PRELOAD_RELOAD_KEY = 'airea_vite_preload_reload';

window.addEventListener('vite:preloadError', (event) => {
  const lastReload = Number(sessionStorage.getItem(PRELOAD_RELOAD_KEY) ?? 0);
  if (lastReload && Date.now() - lastReload < 30_000) return;

  event.preventDefault();
  sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(Date.now()));
  window.location.reload();
});

const removeNetlifyBadge = () => {
  document.querySelectorAll(
    '#nl-badge-frame, .netlify-badge, [data-nl-badge]'
  ).forEach((badge) => badge.remove());
};

removeNetlifyBadge();

const badgeObserver = new MutationObserver(removeNetlifyBadge);
badgeObserver.observe(document.documentElement, {
  childList: true,
  subtree: true
});

createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>
);
