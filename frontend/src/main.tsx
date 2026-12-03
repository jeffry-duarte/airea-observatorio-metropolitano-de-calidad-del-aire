import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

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

createRoot(document.getElementById('root')!).render(<App />);
