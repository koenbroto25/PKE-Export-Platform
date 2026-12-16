import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './styles.css';
import './work-oriented-ux.css';

// Vercel SSO-protected persistent-Auth UAT Preview cannot serve the manifest
// cross-origin. Add it dynamically only on non-UAT targets.
const persistentAuthUatPreview = import.meta.env.VITE_PKE_PERSISTENT_AUTH_UAT === 'true';
if (!persistentAuthUatPreview && !document.querySelector('link[rel="manifest"]')) {
  const manifestLink = document.createElement('link');
  manifestLink.rel = 'manifest';
  manifestLink.href = '/manifest.webmanifest';
  document.head.appendChild(manifestLink);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('/service-worker.js').catch(() => undefined); });
}
