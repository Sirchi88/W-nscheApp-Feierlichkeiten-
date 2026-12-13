import { useState } from 'react';

/* Kurzer Hinweis, die App auf den Home-Bildschirm zu legen (nötig für Push-Nachrichten auf dem iPhone) */
export default function InstallHint() {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const [hidden, setHidden] = useState(() => standalone || localStorage.getItem('wunschwerk:installHint') === 'weg');
  if (hidden) return null;
  const close = () => { localStorage.setItem('wunschwerk:installHint', 'weg'); setHidden(true); };
  return (
    <div className="install">
      <div className="install-ic"><img src="icon.svg" alt="" /></div>
      <div>
        <b>Wunschwerk auf den Home-Bildschirm</b>
        <p>{ios ? <>Tippe unten auf <span className="kbd">Teilen ⬆︎</span> und dann auf <span className="kbd">Zum Home-Bildschirm</span>.</> : <>Im Browser-Menü <span className="kbd">App installieren</span> wählen.</>} So kommen später auch Benachrichtigungen an.</p>
      </div>
      <button onClick={close} aria-label="Schließen">✕</button>
    </div>
  );
}
