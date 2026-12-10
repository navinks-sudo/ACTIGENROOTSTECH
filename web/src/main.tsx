import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';
import './tokens.css';
import './motion/motion.css';
import './canvas.css';
import './app.css';

const root = document.getElementById('root');
if (!root) throw new Error('The page has no place to start');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
