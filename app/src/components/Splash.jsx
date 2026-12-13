import { useEffect, useState } from 'react';
import { useStore } from '../store.js';

/* Startbildschirm: ca. 1,5 Sekunden, Familienfoto im Bogen, Caro zwinkert. Antippen überspringt. */
export default function Splash({ onDone }) {
  const settings = useStore((s) => s.settings);
  const [out, setOut] = useState(false);
  const [photoOk, setPhotoOk] = useState(true);
  const photo = settings.familyPhoto;
  const wink = settings.winkPhoto && photo === 'private/familie.jpg';

  useEffect(() => {
    const t = setTimeout(finish, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function finish() {
    if (out) return;
    setOut(true);
    onDone();
  }

  return (
    <div id="splash" className={out ? 'out' : ''} onClick={finish}>
      <div className="sp-glow" />
      {photo && photoOk ? (
        <div className="sp-frame">
          <div className="sp-photo">
            <div className="sp-zoom">
              <img src={photo} alt="Unsere Familie" onError={() => setPhotoOk(false)} />
              {wink && <img className="sp-eye" src="private/caro-zwinkern.png" alt="" />}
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
