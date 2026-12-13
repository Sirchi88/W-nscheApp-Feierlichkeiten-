import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.js';

/* Startbildschirm: ca. 1,5 Sekunden, Familienfoto im Bogen, Caro zwinkert. Antippen überspringt.
   Ein hochgeladenes Foto kommt aus dem lokalen Zwischenspeicher, sonst das mitgelieferte Bild. */
export default function Splash({ onDone }) {
  const splash = useStore((s) => s.splash) || {};
  const [out, setOut] = useState(false);
  const [photoOk, setPhotoOk] = useState(true);
  const done = useRef(false);
  // Ohne eigenes Foto: das gezeichnete Familienbild samt Zwinker-Auge aus der App
  const photo = splash.photo || 'bilder/familie.jpg';
  const winkSrc = splash.wink || (!splash.photoPath ? 'bilder/caro-zwinkern.png' : null);
  const wink = splash.winkEnabled !== false && !!winkSrc;

  function finish() {
    if (done.current) return;
    done.current = true;
    setOut(true);
    onDone();
  }
  useEffect(() => { const t = setTimeout(finish, 1500); return () => clearTimeout(t); }, []); // eslint-disable-line

  return (
    <div id="splash" className={out ? 'out' : ''} onClick={finish}>
      <div className="sp-glow" />
      {photo && photoOk ? (
        <div className="sp-frame">
          <div className="sp-photo">
            <div className="sp-zoom">
              <img src={photo} alt="Unsere Familie" onError={() => setPhotoOk(false)} />
              {wink && <img className="sp-eye" src={winkSrc} alt="" />}
              {wink && <span className="sp-spark">✦</span>}
            </div>
          </div>
        </div>
      ) : (
        <div className="sp-logo"><img src="icon.svg" alt="" /></div>
      )}
      <div className="sp-text">
        <div className="sp-kicker">Willkommen bei</div>
        <div className="sp-title">Wunsch<i>werk</i></div>
        <div className="sp-dots"><span /><span /><span /></div>
      </div>
    </div>
  );
}
