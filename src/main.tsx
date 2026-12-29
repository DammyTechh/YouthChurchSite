import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

/* Take down the pre-render splash from index.html once React has painted. */
const boot = document.getElementById('boot');
if (boot) {
  requestAnimationFrame(() => {
    boot.classList.add('is-done');
    boot.addEventListener('transitionend', () => boot.remove(), { once: true });
    // Belt and braces, in case the transition never fires.
    window.setTimeout(() => boot.remove(), 600);
  });
}
