import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.js';

/* Startbildschirm: ca. 1,5 Sekunden, Familienfoto im Bogen, Caro zwinkert. Antippen überspringt.
   Das Foto kommt aus dem lokalen Zwischenspeicher (erst nach der ersten Anmeldung vorhanden). */
export default function Splash({ onDone }) {
  const splash = useStore((s) => s.splash) || {};
  const [out, setOut] = useState(false);
  const [photoOk, setPhotoOk] = useState(true);
  const done = useRef(false);
  const photo = splash.photo;
  const wink = splash.winkEnabled !== false && !!splash.wink;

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
              {wink && <img className="sp-eye" src={splash.wink} alt="" />}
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
