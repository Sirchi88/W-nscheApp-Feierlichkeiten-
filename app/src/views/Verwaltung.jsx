import { useState } from 'react';
import {
  useStore, actions, isAdmin, pendingSuggestions, memberName, festById, kidById, fmtDate, fmtEuro, activeFeste, archivedFeste,
  festEmoji, festTitle, openCount, wishesOf, daysUntil, ageOn, resizeImage, shopName,
} from '../store.js';
import { navigate, useToast, Empty, Sheet, Field, Toggle, KidAvatar, Initial } from '../ui.jsx';
import { FestForm } from '../components/Forms.jsx';

const TABS = [
  ['freigaben', 'Freigaben'],
  ['feste', 'Feste'],
  ['kinder', 'Kinder'],
  ['familie', 'Familie'],
  ['archiv', 'Archiv'],
  ['einstellungen', 'Einstellungen'],
];

export default function Verwaltung({ tab = 'freigaben' }) {
  const s = useStore();
  if (!isAdmin(s)) return <Empty icon="🔒">Nur für Admins.</Empty>;
  const pending = pendingSuggestions(s).length;
  return (
    <>
      <div className="page-h"><h1>Verwaltung</h1></div>
      <div className="tabs">
        {TABS.map(([id, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => navigate(`/verwaltung/${id}`)}>
            {label}{id === 'freigaben' && pending > 0 && <span className="badge">{pending}</span>}
          </button>
        ))}
      </div>
      {tab === 'freigaben' && <Freigaben />}
      {tab === 'feste' && <Feste />}
      {tab === 'kinder' && <Kinder />}
      {tab === 'familie' && <Familie />}
      {tab === 'archiv' && <Archiv />}
      {tab === 'einstellungen' && <Einstellungen />}
    </>
  );
}

/* ---------- Vorschläge annehmen / ablehnen ---------- */
function Freigaben() {
  const s = useStore();
  const toast = useToast();
  const [reject, setReject] = useState(null);
  const [reason, setReason] = useState('');
  const list = pendingSuggestions(s);
  const done = s.suggestions.filter((x) => x.status !== 'pending').slice(-5).reverse();
  return (
    <>
      {list.length === 0 && <Empty icon="💡">Keine offenen Vorschläge.</Empty>}
      {list.map((x) => {
        const f = festById(x.festId, s);
        const k = f && kidById(f.kidId, s);
        return (
          <div key={x.id} className="card">
            <div className="card-top"><Initial name={memberName(x.by, s)} size={28} /><span><b>{memberName(x.by, s)}</b> schlägt vor · für {k?.name}, {f?.anlass}</span></div>
            <h3>{x.title}</h3>
            {x.note && <p className="muted">„{x.note}“</p>}
            <p className="mono small">
              {x.price != null && fmtEuro(x.price)}{x.url && <> · <a href={x.url} target="_blank" rel="noreferrer">{shopName(x.url)} ↗</a></>}
              {x.selfGift && ' · möchte es selbst schenken'}
            </p>
            <div className="card-actions">
              <button className="pill accent" onClick={() => { actions.acceptSuggestion(x.id); toast('Angenommen ✓'); }}>✓ Annehmen</button>
              <button className="pill" onClick={() => { setReject(x); setReason(''); }}>Ablehnen</button>
            </div>
          </div>
        );
      })}
      {done.length > 0 && (
        <>
          <div className="list-h small"><h2>Zuletzt entschieden</h2></div>
          {done.map((x) => (
            <div key={x.id} className="row-item">
              <span>{x.status === 'accepted' ? '✓' : '✕'} {x.title}</span>
              <span className="mono small">{memberName(x.by, s)}</span>
            </div>
          ))}
        </>
      )}
      <Sheet open={!!reject} onClose={() => setReject(null)} title="Vorschlag ablehnen" sub={reject ? `${memberName(reject.by, s)} bekommt eine kurze Nachricht.` : ''}>
        <form className="form" onSubmit={(e) => { e.preventDefault(); actions.rejectSuggestion(reject.id, reason.trim()); setReject(null); toast('Abgelehnt'); }}>
          <Field label="Begründung (optional)"><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="z. B. hat sie schon" /></Field>
          <button className="btn-primary" type="submit">Ablehnen</button>
        </form>
      </Sheet>
    </>
  );
}

/* ---------- Feste verwalten ---------- */
function Feste() {
  const s = useStore();
  const toast = useToast();
  const [form, setForm] = useState({ open: false, fest: null });
  return (
    <>
      <button className="btn-primary" onClick={() => setForm({ open: true, fest: null })}>＋ Neues Fest</button>
      <p className="mono small muted" style={{ margin: '12px 0' }}>
        {s.settings.autoFeste ? 'Geburtstage, Ostern und Weihnachten werden automatisch angelegt.' : 'Automatische Feste sind aus.'}
      </p>
      {activeFeste(s).map((f) => {
        const k = kidById(f.kidId, s);
        const t = festTitle(f, s);
        return (
          <div key={f.id} className="row-item">
            <div className="row-main" onClick={() => navigate(`/fest/${f.id}`)}>
              <KidAvatar kid={k} size={30} />
              <div><b>{festEmoji(f)} {f.anlass === 'Geburtstag' ? `${t.main} ${t.sub}` : `${t.main} · ${k?.name}`}</b>
                <span className="mono small">{fmtDate(f.datum, { day: 'numeric', month: 'short', year: 'numeric' })} · in {daysUntil(f.datum)} T · {wishesOf(f.id, s).length} Wünsche</span></div>
            </div>
            <div className="row-btns">
              <button className="icon-btn" onClick={() => setForm({ open: true, fest: f })} aria-label="Bearbeiten">✎</button>
              <button className="icon-btn" onClick={() => { actions.archiveFest(f.id); toast('Archiviert'); }} aria-label="Archivieren">⤓</button>
              <button className="icon-btn danger" onClick={() => { if (confirm('Fest samt Wünschen löschen?')) { actions.deleteFest(f.id); toast('Gelöscht'); } }} aria-label="Löschen">✕</button>
            </div>
          </div>
        );
      })}
      <FestForm open={form.open} fest={form.fest} onClose={() => setForm({ open: false, fest: null })} />
    </>
  );
}

/* ---------- Kinder ---------- */
function Kinder() {
  const s = useStore();
  const toast = useToast();
  const [edit, setEdit] = useState(null);
  return (
    <>
      <button className="btn-primary" onClick={() => setEdit({ name: '', birthday: '', photo: '' })}>＋ Kind hinzufügen</button>
      <div style={{ height: 12 }} />
      {s.kids.map((k) => (
        <div key={k.id} className="row-item">
          <div className="row-main"><KidAvatar kid={k} size={44} />
            <div><b>{k.name}</b><span className="mono small">{k.birthday ? `${fmtDate(k.birthday, { day: 'numeric', month: 'long', year: 'numeric' })} · ${ageOn(k.birthday, new Date().toISOString().slice(0, 10))} J.` : 'Geburtstag fehlt'}</span></div>
          </div>
          <div className="row-btns"><button className="icon-btn" onClick={() => setEdit(k)}>✎</button></div>
        </div>
      ))}
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `${edit.name} bearbeiten` : 'Neues Kind'}>
        {edit && (
          <form className="form" onSubmit={(e) => { e.preventDefault(); const d = edit; setEdit(null); actions.saveKid(d).then(() => toast('Gespeichert ✓')); }}>
            <div className="photo-pick">
              <KidAvatar kid={{ ...edit, name: edit.name || '?' }} size={84} />
              <label className="pill">Foto wählen<input type="file" accept="image/*" hidden onChange={async (e) => { const file = e.target.files[0]; if (file) setEdit({ ...edit, photo: await resizeImage(file) }); }} /></label>
            </div>
            <Field label="Name"><input required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Geburtstag" hint="Damit wird der Geburtstag jedes Jahr automatisch als Fest angelegt."><input type="date" value={edit.birthday || ''} onChange={(e) => setEdit({ ...edit, birthday: e.target.value })} /></Field>
            <button className="btn-primary" type="submit">Speichern</button>
            {edit.id && <button type="button" className="ghost-btn danger" onClick={() => { if (confirm(`${edit.name} mit allen Festen und Wünschen löschen?`)) { actions.deleteKid(edit.id); setEdit(null); } }}>Kind löschen</button>}
          </form>
        )}
      </Sheet>
    </>
  );
}

/* ---------- Familie & Admins ---------- */
function Familie() {
  const s = useStore();
  const toast = useToast();
  const [pin, setPin] = useState('');
  const code = s.settings.inviteCode;
  const link = `${location.origin}${location.pathname}?k=${code}#/einladung/${code}`;
  function invite() {
    const text = 'Komm in unsere Wunschwerk-Familie 🎁 Hier stehen die Wünsche der Kinder.\n\n'
      + 'So geht’s:\n1. Link öffnen und die Seite zum Home-Bildschirm hinzufügen\n'
      + '2. Wunschwerk dort antippen\n3. „Ich bin neu hier“ und deinen Namen eintragen – den Namen bitte merken\n';
    if (navigator.share) navigator.share({ title: 'Wunschwerk', text, url: link }).catch(() => {});
    else navigator.clipboard?.writeText(`${text}\n${link}`).then(() => toast('Einladung kopiert 🔗'));
  }
  return (
    <>
      <div className="card invite">
        <h3>Familie einladen</h3>
        <p className="muted">Schick den Link per WhatsApp. Eine kurze Anleitung ist dabei, und beim Öffnen führt die App Schritt für Schritt durch.</p>
        <button className="btn-primary" onClick={invite}>Einladungslink teilen</button>
        <button className="link-btn small" onClick={() => { if (confirm('Neuen Link erzeugen? Der alte funktioniert dann nicht mehr.')) actions.newInviteCode(); }}>Neuen Link erzeugen</button>
      </div>
      <div className="card">
        <h3>Dein Admin-PIN {s.myPinSet ? '🔒' : ''}</h3>
        <p className="muted">{s.myPinSet ? 'Ist gesetzt. Nur mit PIN kann sich jemand als du anmelden.' : 'Noch keiner gesetzt – jeder mit dem Einladungslink könnte sich als du anmelden.'}</p>
        <form className="row2" style={{ marginTop: 10 }} onSubmit={async (e) => { e.preventDefault(); await actions.setPin(pin); setPin(''); toast('PIN gespeichert 🔒'); }}>
          <label className="field"><input inputMode="numeric" maxLength={8} placeholder="Neuer PIN (4 Ziffern)" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} /></label>
          <button className="pill accent" type="submit" disabled={pin.length < 4}>Speichern</button>
        </form>
      </div>
      {s.members.map((m) => (
        <div key={m.id} className="row-item">
          <div className="row-main"><Initial name={m.name} size={34} /><div><b>{m.name}{m.id === s.meId ? ' (du)' : ''}</b><span className="mono small">{m.role === 'admin' ? 'Admin' : 'Familie'}</span></div></div>
          {m.id !== s.meId && (
            <div className="row-btns">
              <button className="pill small" onClick={() => actions.setRole(m.id, m.role === 'admin' ? 'member' : 'admin')}>{m.role === 'admin' ? 'Admin entfernen' : 'Zum Admin'}</button>
              <button className="icon-btn danger" onClick={() => { if (confirm(`${m.name} entfernen?`)) actions.removeMember(m.id); }}>✕</button>
            </div>
          )}
        </div>
      ))}
    </>
  );
}

/* ---------- Archiv: vergangene Feste, offene Wünsche übernehmen ---------- */
function Archiv() {
  const s = useStore();
  const toast = useToast();
  const [carry, setCarry] = useState(null);
  const list = archivedFeste(s);
  return (
    <>
      {list.length === 0 && <Empty icon="🗂️">Noch nichts archiviert. Vergangene Feste landen automatisch hier.</Empty>}
      {list.map((f) => {
        const k = kidById(f.kidId, s);
        const open = openCount(f.id, s);
        return (
          <div key={f.id} className="row-item">
            <div className="row-main"><KidAvatar kid={k} size={30} /><div><b>{festEmoji(f)} {f.anlass} · {k?.name}</b><span className="mono small">{fmtDate(f.datum, { day: 'numeric', month: 'short', year: 'numeric' })} · {wishesOf(f.id, s).length - open} verschenkt · {open} offen</span></div></div>
            <div className="row-btns">
              {open > 0 && <button className="pill small" onClick={() => setCarry(f)}>Offene übernehmen</button>}
              <button className="icon-btn" onClick={() => actions.archiveFest(f.id, false)} title="Wiederherstellen">↺</button>
            </div>
          </div>
        );
      })}
      <Sheet open={!!carry} onClose={() => setCarry(null)} title="Offene Wünsche übernehmen" sub="In welches Fest sollen die nicht verschenkten Wünsche?">
        <div className="pick-list">
          {carry && activeFeste(s).filter((f) => f.kidId === carry.kidId).map((f) => (
            <button key={f.id} className="row-item" onClick={async () => { setCarry(null); const n = await actions.carryOver(carry.id, f.id); toast(`${n} Wünsche übernommen ✓`); }}>
              <b>{festEmoji(f)} {f.anlass}</b><span className="mono small">{fmtDate(f.datum)}</span>
            </button>
          ))}
          {carry && activeFeste(s).filter((f) => f.kidId === carry.kidId).length === 0 && <p className="muted">Kein kommendes Fest für dieses Kind.</p>}
        </div>
      </Sheet>
    </>
  );
}

/* ---------- Einstellungen ---------- */
function Einstellungen() {
  const s = useStore();
  const toast = useToast();
  const st = s.settings;
  const [days, setDays] = useState(st.reminderDays.join(', '));
  return (
    <div className="form">
      <Toggle checked={st.festTabs} onChange={(v) => actions.setSettings({ festTabs: v })} label="Feste oben als Reiter anzeigen" />
      <Toggle checked={st.autoFeste} onChange={(v) => actions.setSettings({ autoFeste: v })} label="Geburtstage, Ostern & Weihnachten automatisch anlegen" />
      <Field label="Erinnerungen vor dem Fest (Tage)" hint="Kommt mit den Push-Nachrichten">
        <input value={days} onChange={(e) => setDays(e.target.value)} onBlur={() => actions.setSettings({ reminderDays: days.split(',').map((x) => parseInt(x, 10)).filter((x) => x > 0) })} />
      </Field>
      <Field label="Familienfoto für den Startbildschirm" hint="Optional – ohne Upload zeigt die App das gezeichnete Familienbild">
        <div className="photo-pick">
          <img src={st.familyPhoto || 'bilder/familie.jpg'} alt="" className="fam-thumb" />
          <label className="pill">Foto wählen<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files[0]; if (f) { toast('Lade hoch …'); await actions.setSettings({ familyPhotoFile: await resizeImage(f, 900), winkPath: null }); toast('Neues Startfoto ✓'); } }} /></label>
        </div>
      </Field>
      <Field label="Zwinker-Ebene (caro-zwinkern.png)" hint="Beim gezeichneten Familienbild schon dabei. Nur für ein eigenes Foto nötig.">
        <div className="photo-pick">
          {(st.winkUrl || !st.familyPhotoPath) && <img src={st.winkUrl || 'bilder/caro-zwinkern.png'} alt="" style={{ height: 32, background: '#fff', borderRadius: 6 }} />}
          <label className="pill">Datei wählen<input type="file" accept="image/png" hidden onChange={async (e) => { const f = e.target.files[0]; if (f) { await actions.setSettings({ winkFile: f }); toast('Zwinkern bereit 😉'); } }} /></label>
        </div>
      </Field>
      <Toggle checked={st.winkEnabled} onChange={(v) => actions.setSettings({ winkEnabled: v })} label="Caro zwinkert beim Start 😉" />
    </div>
  );
}
