import { useEffect, useState } from 'react';
import { actions } from '../store.js';
import { Initial } from '../ui.jsx';
import Welcome, { needsWelcome } from '../components/Welcome.jsx';

/*
 * Anmeldung ohne E-Mail und Passwort:
 * Einladungslink öffnen → auf den eigenen Namen tippen (Admins mit PIN) oder als neue Person beitreten.
 * Das Gerät merkt sich die Person dauerhaft.
 */
export function Login() {
  const [code, setCode] = useState(localStorage.getItem('wunschwerk:invite') || '');
  const [roster, setRoster] = useState(null); // null = lädt, [] = leer, 'invalid' = Code fehlt/falsch
  const [step, setStep] = useState('pick'); // pick | pin | new
  const [who, setWho] = useState(null);
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [welcome, setWelcome] = useState(needsWelcome);

  async function load(c) {
    setRoster(null);
    try { setRoster(await actions.roster(c)); } catch { setRoster('invalid'); }
  }
  useEffect(() => { load(code); }, []); // eslint-disable-line

  const first = Array.isArray(roster) && roster.length === 0;
  // Eingeladene auf dem Handy: erst die Anleitung (Home-Bildschirm → antippen → Name)
  if (welcome && Array.isArray(roster) && !first) {
    return <div className="login"><Welcome onSkip={() => setWelcome(false)} /></div>;
  }
  async function run(fn) { setBusy(true); try { await fn(); } catch { /* Toast zeigt den Fehler */ } setBusy(false); }

  function useCode(e) {
    e.preventDefault();
    const c = code.trim().split('/').pop();
    localStorage.setItem('wunschwerk:invite', c);
    setCode(c);
    load(c);
  }

  return (
    <div className="login">
      <div className="login-brand">Wunsch<i>werk</i></div>

      {roster === null && <p className="muted" style={{ marginTop: 40 }}>Einen Moment …</p>}

      {roster === 'invalid' && (
        <form onSubmit={useCode}>
          <h1>Hallo! 👋</h1>
          <p className="muted">Um mitzumachen, brauchst du den Einladungslink von Caro. Öffne ihn einfach – oder füge ihn hier ein:</p>
          <input className="big-input" placeholder="Einladungslink oder Code" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn-primary" type="submit" disabled={!code.trim()}>Weiter</button>
        </form>
      )}

      {Array.isArray(roster) && (first || step === 'new') && (
        <form onSubmit={(e) => { e.preventDefault(); run(() => actions.join(name, code, first ? pin : null)); }}>
          <h1>{first ? 'Los geht’s! 🎉' : 'Schön, dass du da bist!'}</h1>
          <p className="muted">{first ? 'Du bist die erste Person in Wunschwerk und wirst Admin.' : 'Wie sollen dich die anderen in der App sehen?'}</p>
          {!first && <p className="welcome-tip">💡 Merk dir den Namen: Auf einem neuen Handy tippst du später einfach wieder darauf – bitte nicht neu anlegen.</p>}
          <input className="big-input" required autoFocus placeholder={first ? 'z. B. Caro' : 'z. B. Oma Gabi'} value={name} onChange={(e) => setName(e.target.value)} />
          {first && (
            <>
              <p className="muted small">Admin-PIN (4 Ziffern) – damit sich nur du als Admin anmelden kannst:</p>
              <input className="big-input code" inputMode="numeric" maxLength={8} placeholder="••••" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
            </>
          )}
          <button className="btn-primary" type="submit" disabled={busy || !name.trim() || (first && pin.length < 4)}>{busy ? 'Moment …' : first ? 'Starten' : 'Beitreten'}</button>
          {!first && <button type="button" className="link-btn" onClick={() => setStep('pick')}>← Ich bin schon dabei</button>}
        </form>
      )}

      {Array.isArray(roster) && !first && step === 'pick' && (
        <>
          <h1>Wer bist du?</h1>
          <p className="muted">Schon mal angemeldet? Dann tippe auf deinen Namen – dein Handy merkt sich das. Zum ersten Mal hier? Dann unten auf „Ich bin neu hier“.</p>
          <div className="login-list">
            {roster.map((m) => (
              <button key={m.id} className="login-item" disabled={busy}
                onClick={() => { if (m.has_pin) { setWho(m); setPin(''); setStep('pin'); } else run(() => actions.claim(code, m.id)); }}>
                <Initial name={m.name} size={36} />
                <span>{m.name}</span>
                {m.role === 'admin' && <em className="mono">Admin{m.has_pin ? ' · PIN' : ''}</em>}
              </button>
            ))}
          </div>
          <button className="btn-primary" onClick={() => { setName(''); setStep('new'); }}>Ich bin neu hier</button>
        </>
      )}

      {Array.isArray(roster) && step === 'pin' && who && (
        <form onSubmit={(e) => { e.preventDefault(); run(() => actions.claim(code, who.id, pin)); }}>
          <h1>Hallo {who.name}!</h1>
          <p className="muted">Bitte gib deinen Admin-PIN ein.</p>
          <input className="big-input code" autoFocus inputMode="numeric" maxLength={8} placeholder="••••" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
          <button className="btn-primary" type="submit" disabled={busy || pin.length < 4}>{busy ? 'Prüfe …' : 'Anmelden'}</button>
          <button type="button" className="link-btn" onClick={() => setStep('pick')}>← Zurück</button>
        </form>
      )}
    </div>
  );
}
