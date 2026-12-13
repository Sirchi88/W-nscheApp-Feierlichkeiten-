import { useState } from 'react';
import { actions, useStore } from '../store.js';
import { Initial, navigate } from '../ui.jsx';

/*
 * Vorläufige Anmeldung ohne Passwort: Man wählt sich aus der Familienliste aus
 * oder tritt über den Einladungslink bei. Wird später durch den Magic-Link per E-Mail (Supabase) ersetzt.
 */
export default function Login({ inviteCode }) {
  const members = useStore((s) => s.members);
  const settings = useStore((s) => s.settings);
  const validInvite = inviteCode && inviteCode === settings.inviteCode;
  const [name, setName] = useState('');
  const [mode, setMode] = useState(validInvite ? 'join' : 'pick');

  return (
    <div className="login">
      <div className="login-brand">Wunsch<i>werk</i></div>
      {mode === 'pick' ? (
        <>
          <h1>Wer bist du?</h1>
          <p className="muted">Tippe auf deinen Namen.</p>
          <div className="login-list">
            {members.map((m) => (
              <button key={m.id} className="login-item" onClick={() => { actions.login(m.id); navigate('/'); }}>
                <Initial name={m.name} size={36} />
                <span>{m.name}</span>
                {m.role === 'admin' && <em className="mono">Admin</em>}
              </button>
            ))}
          </div>
          <button className="link-btn" onClick={() => setMode('join')}>Neu hier? Familie beitreten →</button>
        </>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) { actions.join(name); navigate('/'); } }}>
          <h1>Schön, dass du da bist!</h1>
          <p className="muted">Wie sollen dich die anderen in der App sehen?</p>
          <input className="big-input" autoFocus placeholder="z. B. Oma Gabi" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn-primary" type="submit" disabled={!name.trim()}>Beitreten</button>
          <button type="button" className="link-btn" onClick={() => setMode('pick')}>← Ich bin schon dabei</button>
        </form>
      )}
      <p className="login-note mono">Später: Anmeldung per Link aus deiner E-Mail</p>
    </div>
  );
}
