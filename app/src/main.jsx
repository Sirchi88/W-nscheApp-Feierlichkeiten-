import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { ToastProvider } from './ui.jsx';
import { start } from './store.js';
import './styles.css';

// Einladungscode aus der Adresse (?k=…) übernehmen, z. B. beim Start vom Homescreen
const k = new URLSearchParams(window.location.search).get('k');
if (k) localStorage.setItem('wunschwerk:invite', k);

createRoot(document.getElementById('root')).render(<ToastProvider><App /></ToastProvider>);
start();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
