import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

// A cached index.html from the previous deployment can reference hashed
// chunks that no longer exist after a publish, which blanks the page.
// Reload once to pick up the current index.html instead of white-screening.
window.addEventListener('vite:preloadError', (event) => {
  const reloadKey = 'sahi-stay-preload-reload';
  if (window.sessionStorage.getItem(reloadKey)) return;
  window.sessionStorage.setItem(reloadKey, '1');
  event.preventDefault();
  window.location.reload();
});

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element not found');

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
