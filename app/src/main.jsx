import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { ToastProvider } from './ui.jsx';
import { start } from './store.js';
import './styles.css';

createRoot(document.getElementById('root')).render(<ToastProvider><App /></ToastProvider>);
start();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
