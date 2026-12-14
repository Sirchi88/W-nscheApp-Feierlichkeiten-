import { useEffect, useState } from 'react';

/*
 * Willkommens-Anleitung beim ersten Öffnen des Einladungslinks im Browser:
 * 1. Auf den Home-Bildschirm legen  2. Symbol antippen  3. Mit dem eigenen Namen anmelden.
 * Erscheint nur auf Handys und nur, solange die App nicht schon vom Home-Bildschirm läuft.
 */
const ua = navigator.userAgent;
const IOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ANDROID = /android/i.test(ua);
const IOS_CHROME = IOS && /CriOS/i.test(ua);
const IOS_OTHER = IOS && /FxiOS|EdgiOS|OPiOS/i.test(ua);
const IN_APP = /FBAN|FBAV|Instagram|WhatsApp|Line\//i.test(ua);

export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
export const needsWelcome = () => (IOS || ANDROID) && !isStandalone() && sessionStorage.getItem('wunschwerk:imBrowser') !== 'ja';

// Android/Chrome: echtes „Installieren“-Fenster, falls der Browser es anbietet
let installEvent = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; window.dispatchEvent(new Event('ww-installable')); });

function Step({ n, title, children }) {
  return (
    <div className="welcome-step">
      <span className="welcome-n">{n}</span>
      <div><b>{title}</b>{children}</div>
    </div>
  );
}

export default function Welcome({ onSkip }) {
  const [canInstall, setCanInstall] = useState(!!installEvent);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const a = () => setCanInstall(true);
    const b = () => setInstalled(true);
    window.addEventListener('ww-installable', a);
    window.addEventListener('appinstalled', b);
    return () => { window.removeEventListener('ww-installable', a); window.removeEventListener('appinstalled', b); };
  }, []);

  async function install() {
    if (!installEvent) return;
    installEvent.prompt();
    const r = await installEvent.userChoice.catch(() => null);
    if (r?.outcome === 'accepted') setInstalled(true);
    installEvent = null; setCanInstall(false);
  }

  let howTo;
  if (IOS_CHROME) howTo = <>Tippe oben in der Adresszeile auf <span className="kbd">Teilen ⬆︎</span> und dann auf <span className="kbd">Zum Home-Bildschirm</span></>;
  else if (IOS_OTHER) howTo = <>Tippe im Browser-Menü auf <span className="kbd">Teilen ⬆︎</span> und dann auf <span className="kbd">Zum Home-Bildschirm</span></>;
  else if (IOS) howTo = <>Tippe in Safari auf <span className="kbd">Teilen ⬆︎</span> (evtl. erst auf <span className="kbd">•••</span>) und dann auf <span className="kbd">Zum Home-Bildschirm</span> → <span className="kbd">Hinzufügen</span></>;
  else howTo = <>Tippe oben rechts auf <span className="kbd">⋮</span> und dann auf <span className="kbd">App installieren</span> bzw. <span className="kbd">Zum Startbildschirm hinzufügen</span></>;

  return (
    <div className="welcome">
      <img className="welcome-icon" src="apple-touch-icon.png" alt="" />
      <h1>Willkommen bei Wunsch<i>werk</i>! 👋</h1>
      <p className="muted">Hier seht ihr die Wünsche der Kinder und könnt Geschenke reservieren. Einmal einrichten, dann ist es ganz einfach:</p>

      <Step n="1" title="Auf den Home-Bildschirm legen">
        {installed ? <p>Erledigt ✓</p> : (
          <>
            {canInstall
              ? <button className="btn-primary welcome-btn" onClick={install}>Jetzt installieren</button>
              : <p>{howTo}</p>}
            {IN_APP && <p className="small muted">Kein „Zum Home-Bildschirm“ zu sehen? Dann öffne den Link zuerst im normalen Browser ({IOS ? 'Safari' : 'Chrome'}), z. B. über <span className="kbd">⋮</span> oder <span className="kbd">Im Browser öffnen</span>.</p>}
          </>
        )}
      </Step>
      <Step n="2" title="Wunschwerk-Symbol antippen">
        <p>Auf dem Home-Bildschirm ist jetzt das Familienbild. Öffne die App ab jetzt immer darüber{IOS ? ' – dieses Browser-Fenster kannst du schließen' : ''}.</p>
      </Step>
      <Step n="3" title="Mit deinem Namen anmelden">
        <p>Beim ersten Start tippst du auf <span className="kbd">Ich bin neu hier</span> und trägst deinen Namen ein, z. B. „Opa Klaus“.</p>
        <p className="welcome-tip">💡 Merk dir den Namen: Er bleibt dein Name in Wunschwerk. Auf einem neuen Handy tippst du später einfach wieder auf genau diesen Namen – bitte nicht neu anlegen, sonst sind deine Geschenke nicht dabei.</p>
      </Step>

      <button className="link-btn small" onClick={() => { sessionStorage.setItem('wunschwerk:imBrowser', 'ja'); onSkip(); }}>
        Lieber hier im Browser weitermachen
      </button>
    </div>
  );
}
