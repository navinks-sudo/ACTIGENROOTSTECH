import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';
import './tokens.css';
import './motion/motion.css';
import './canvas.css';
import './app.css';
import { reloadForUpdate } from './staleBuild.ts';
// Vite reports a page-code file that is gone (a newer version is live): load the new version.
window.addEventListener('vite:preloadError', (e) => {
  if (reloadForUpdate()) e.preventDefault();
});

const root = document.getElementById('root');
if (!root) throw new Error('The page has no place to start');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
