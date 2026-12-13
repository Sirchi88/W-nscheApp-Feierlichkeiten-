import { useState } from 'react';
import { actions, useStore } from '../store.js';

/*
 * Anmeldung per E-Mail: Man bekommt einen Link UND einen 6-stelligen Code.
 * Der Code ist wichtig für die App auf dem Home-Bildschirm (iPhone), weil Links dort im Browser aufgehen.
 */
export function Login() {
  const [email, setEmail] = useState(localStorage.getItem('wunschwerk:email') || '');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const invite = localStorage.getItem('wunschwerk:invite');

  async function send(e) {
    e.preventDefault();
    setBusy(true);
    try { localStorage.setItem('wunschwerk:email', email.trim()); await actions.sendLogin(email); setSent(true); } catch { /* Toast zeigt Fehler */ }
    setBusy(false);
  }
  async function verify(e) {
    e.preventDefault();
    setBusy(true);
    try { await actions.verifyCode(email, code); } catch { /* Toast */ }
    setBusy(false);
  }

  return (
    <div className="login">
      <div className="login-brand">Wunsch<i>werk</i></div>
      {!sent ? (
        <form onSubmit={send}>
          <h1>{invite ? 'Willkommen in der Familie!' : 'Schön, dass du da bist.'}</h1>
          <p className="muted">Gib deine E-Mail-Adresse ein. Du bekommst einen Anmelde-Link und einen Code – ganz ohne Passwort.</p>
          <input className="big-input" type="email" required autoComplete="email" inputMode="email" placeholder="name@beispiel.de" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn-primary" type="submit" disabled={busy || !email.includes('@')}>{busy ? 'Sende …' : 'Anmelde-Mail schicken'}</button>
        </form>
      ) : (
        <form onSubmit={verify}>
          <h1>Schau in dein Postfach 💌</h1>
          <p className="muted">Wir haben dir an <b>{email}</b> eine Mail geschickt. Tippe auf den Link – oder gib hier den Code aus der Mail ein:</p>
          <input className="big-input code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} placeholder="123456" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          <button className="btn-primary" type="submit" disabled={busy || code.length < 6}>{busy ? 'Prüfe …' : 'Anmelden'}</button>
          <button type="button" className="link-btn" onClick={() => { setSent(false); setCode(''); }}>← Andere E-Mail / neu senden</button>
        </form>
      )}
      <p className="login-note mono">Tipp: Keine Mail? Schau im Spam-Ordner nach.</p>
    </div>
  );
}

/* Nach der Anmeldung: Namen wählen und der Familie beitreten */
export function Join() {
  const s = useStore();
  const invite = localStorage.getItem('wunschwerk:invite');
  const [name, setName] = useState('');
  const [code, setCode] = useState(invite || '');
  const [busy, setBusy] = useState(false);
  const first = !s.familyHasMembers;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try { await actions.join(name, first ? null : code); } catch { /* Toast */ }
    setBusy(false);
  }
  return (
    <div className="login">
      <div className="login-brand">Wunsch<i>werk</i></div>
      <form onSubmit={submit}>
        <h1>{first ? 'Los geht’s! 🎉' : 'Fast geschafft'}</h1>
        <p className="muted">{first ? 'Du bist die erste Person in Wunschwerk und wirst automatisch Admin. Wie sollen dich die anderen sehen?' : 'Wie sollen dich die anderen in der App sehen?'}</p>
        <input className="big-input" required autoFocus placeholder={first ? 'z. B. Caro' : 'z. B. Oma Gabi'} value={name} onChange={(e) => setName(e.target.value)} />
        {!first && !invite && (
          <>
            <p className="muted small">Du brauchst den Einladungslink von Caro. Öffne ihn einfach – oder füge den Code hier ein:</p>
            <input className="big-input" placeholder="Einladungscode" value={code} onChange={(e) => setCode(e.target.value.trim().split('/').pop())} />
          </>
        )}
        <button className="btn-primary" type="submit" disabled={busy || !name.trim() || (!first && !code)}>{busy ? 'Moment …' : 'Beitreten'}</button>
        <button type="button" className="link-btn" onClick={() => actions.logout()}>Abmelden</button>
      </form>
    </div>
  );
}
