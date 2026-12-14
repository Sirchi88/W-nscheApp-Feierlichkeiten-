import { useEffect, useState } from 'react';
import {
  actions, useStore, activeFeste, festTitle, festEmoji, kidById, fmtDate, easterSunday, todayIso, ANLAESSE, shopName, linkPreview,
} from '../store.js';
import { Sheet, Field, Toggle, useToast } from '../ui.jsx';

const EMOJIS = ['🎁', '🧸', '🏡', '🚲', '🎧', '📖', '🎨', '👗', '👢', '🧩', '🌈', '🐰', '🪀', '🛝', '🎒', '⚽️', '🎹', '🦄'];

/* Aus einem Shop-Link einen Titel raten (z. B. Amazon-URLs enthalten den Produktnamen) */
function guessTitle(url) {
  try {
    const u = new URL(url);
    const parts = u.pathname.split('/').filter(Boolean);
    const slug = parts.find((p) => /[a-zA-Z].*-.*[a-zA-Z]/.test(p) && p.length > 8 && !/^(dp|gp|product|p)$/i.test(p));
    if (!slug) return '';
    return decodeURIComponent(slug).replace(/\.(html?|php)$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  } catch { return ''; }
}
const toNum = (v) => (v === '' || v == null ? null : Number(String(v).replace(',', '.')));

function FestSelect({ value, onChange }) {
  const s = useStore();
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {activeFeste(s).map((f) => {
        const t = festTitle(f, s);
        return <option key={f.id} value={f.id}>{festEmoji(f)} {f.anlass === 'Sonstiges' ? f.title : f.anlass} · {kidById(f.kidId, s)?.name} · {fmtDate(f.datum, { day: 'numeric', month: 'short' })}{f.anlass === 'Geburtstag' ? ` (${t.sub})` : ''}</option>;
      })}
    </select>
  );
}

/* ---------- Wunsch anlegen / bearbeiten (Admin) ---------- */
export function WishForm({ open, onClose, wish, festId }) {
  const toast = useToast();
  const st = useStore();
  const empty = { festId: festId || activeFeste(st)[0]?.id, title: '', desc: '', details: '', qty: 1, price: '', links: [{ url: '' }], prio: false, emoji: '🎁', image: '' };
  const [f, setF] = useState(empty);
  useEffect(() => {
    if (open) setF(wish ? { ...empty, ...wish, links: wish.links?.length ? wish.links : [{ url: '' }], price: wish.price ?? '' } : empty);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, wish, festId]);
  const up = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const [looking, setLooking] = useState(false);
  const setLink = (i, url) => {
    const links = f.links.map((l, j) => (j === i ? { url } : l));
    setF((x) => ({ ...x, links, title: x.title || (i === 0 ? guessTitle(url) : '') }));
  };
  // Bild (und ggf. Titel/Preis) von der Shop-Seite holen, sobald ein Link drin ist und noch kein Bild
  const firstUrl = (f.links.find((l) => l.url.trim()) || {}).url?.trim() || '';
  useEffect(() => {
    if (!open || !firstUrl || f.image) return undefined;
    let stop = false;
    const t = setTimeout(async () => {
      setLooking(true);
      const p = await linkPreview(firstUrl);
      setLooking(false);
      if (stop) return;
      setF((x) => {
        const cur = (x.links.find((l) => l.url.trim()) || {}).url?.trim();
        if (cur !== firstUrl) return x;
        const guessed = !x.title || x.title === guessTitle(firstUrl);
        return {
          ...x,
          image: x.image || p.image || '',
          title: guessed && p.title ? p.title.slice(0, 80) : x.title,
          price: x.price === '' && p.price ? String(p.price).replace('.', ',') : x.price,
        };
      });
    }, 500);
    return () => { stop = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, firstUrl]);
  function submit(e) {
    e.preventDefault();
    actions.saveWish({ ...f, price: toNum(f.price), qty: Number(f.qty) || 1, links: f.links.filter((l) => l.url.trim()) });
    toast(wish ? 'Gespeichert ✓' : 'Wunsch hinzugefügt ✨');
    onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title={wish ? 'Wunsch bearbeiten' : 'Neuer Wunsch'}>
      <form className="form" onSubmit={submit}>
        <Field label="Für"><FestSelect value={f.festId} onChange={(v) => up('festId', v)} /></Field>
        <Field label="Links zum Produkt" hint="Mehrere Shops zum Vergleichen möglich">
          {f.links.map((l, i) => (
            <div className="link-row" key={i}>
              <input type="url" placeholder="https://amazon.de/…" value={l.url} onChange={(e) => setLink(i, e.target.value)} />
              {f.links.length > 1 && <button type="button" className="icon-btn" onClick={() => up('links', f.links.filter((_, j) => j !== i))}>✕</button>}
            </div>
          ))}
          <button type="button" className="link-btn small" onClick={() => up('links', [...f.links, { url: '' }])}>＋ weiterer Link</button>
        </Field>
        <Field label="Was ist es?"><input required value={f.title} onChange={(e) => up('title', e.target.value)} placeholder="z. B. Holz-Puppenhaus" /></Field>
        <Field label="Beschreibung"><input value={f.desc} onChange={(e) => up('desc', e.target.value)} placeholder="Was ist wichtig?" /></Field>
        <div className="row2">
          <Field label="Preis"><input inputMode="decimal" value={f.price} onChange={(e) => up('price', e.target.value)} placeholder="€" /></Field>
          <Field label="Menge"><input type="number" min="1" value={f.qty} onChange={(e) => up('qty', e.target.value)} /></Field>
        </div>
        <Field label="Größe / Farbe / Variante"><input value={f.details} onChange={(e) => up('details', e.target.value)} placeholder="z. B. Größe 122, rosa" /></Field>
        <Field label="Symbol">
          <div className="emoji-row">
            {EMOJIS.map((em) => <button type="button" key={em} className={f.emoji === em ? 'on' : ''} onClick={() => up('emoji', em)}>{em}</button>)}
          </div>
        </Field>
        <Field label="Bild" hint={looking ? 'Suche Bild auf der Shop-Seite …' : f.image ? 'Automatisch von der Shop-Seite – passt es nicht, einfach entfernen' : 'Kommt automatisch vom Link. Sonst: lange auf das Produktbild drücken → Bildadresse kopieren'}>
          {f.image && (
            <div className="pic-preview" key={f.image}>
              <img src={f.image} alt="" onError={(e) => { e.currentTarget.parentElement.style.display = 'none'; }} />
              <button type="button" className="icon-btn" onClick={() => up('image', '')} aria-label="Bild entfernen">✕</button>
            </div>
          )}
          <input type="url" value={f.image} onChange={(e) => up('image', e.target.value)} placeholder={looking ? '…' : 'https://…jpg'} />
        </Field>
        <Toggle checked={f.prio} onChange={(v) => up('prio', v)} label="♥ Herzenswunsch" />
        <button className="btn-primary" type="submit">{wish ? 'Speichern' : 'Wunsch hinzufügen'}</button>
      </form>
    </Sheet>
  );
}

/* ---------- Fest anlegen / bearbeiten (Admin) ---------- */
function suggestDate(anlass, kid) {
  const t = todayIso(), y = Number(t.slice(0, 4));
  if (anlass === 'Weihnachten') return `${t > `${y}-12-24` ? y + 1 : y}-12-24`;
  if (anlass === 'Nikolaus') return `${t > `${y}-12-06` ? y + 1 : y}-12-06`;
  if (anlass === 'Ostern') { const e = easterSunday(y); return t > e ? easterSunday(y + 1) : e; }
  if (anlass === 'Geburtstag' && kid?.birthday) { const b = `${y}${kid.birthday.slice(4)}`; return t > b ? `${y + 1}${kid.birthday.slice(4)}` : b; }
  return '';
}
export function FestForm({ open, onClose, fest, onSaved }) {
  const kids = useStore((s) => s.kids);
  const toast = useToast();
  const [f, setF] = useState({});
  useEffect(() => {
    if (!open) return;
    if (fest) setF({ ...fest });
    else { const kid = kids[0]; setF({ kidId: kid?.id, anlass: 'Geburtstag', title: '', note: '', datum: suggestDate('Geburtstag', kid) }); }
  }, [open, fest, kids]);
  const up = (patch) => setF((x) => {
    const n = { ...x, ...patch };
    if (!fest && ('anlass' in patch || 'kidId' in patch)) n.datum = suggestDate(n.anlass, kids.find((k) => k.id === n.kidId)) || n.datum;
    return n;
  });
  async function submit(e) {
    e.preventDefault();
    const id = await actions.saveFest(f);
    toast(fest ? 'Fest gespeichert ✓' : 'Fest angelegt 🎉');
    onClose(); onSaved?.(id);
  }
  if (!kids.length) return <Sheet open={open} onClose={onClose} title="Erst ein Kind anlegen" sub="Unter Verwaltung → Kinder kannst du Kinder hinzufügen." />;
  return (
    <Sheet open={open} onClose={onClose} title={fest ? 'Fest bearbeiten' : 'Neues Fest'}>
      <form className="form" onSubmit={submit}>
        <Field label="Für wen?">
          <div className="chip-row">
            {kids.map((k) => <button type="button" key={k.id} className={`chip ${f.kidId === k.id ? 'on' : ''}`} onClick={() => up({ kidId: k.id })}>{k.name}</button>)}
          </div>
        </Field>
        <Field label="Anlass">
          <div className="chip-row wrap">
            {Object.entries(ANLAESSE).map(([a, em]) => <button type="button" key={a} className={`chip ${f.anlass === a ? 'on' : ''}`} onClick={() => up({ anlass: a })}>{em} {a}</button>)}
          </div>
        </Field>
        {f.anlass === 'Sonstiges' && <Field label="Name des Festes"><input required value={f.title || ''} onChange={(e) => up({ title: e.target.value })} placeholder="z. B. Kita-Abschied" /></Field>}
        <Field label="Datum"><input type="date" required value={f.datum || ''} onChange={(e) => up({ datum: e.target.value })} /></Field>
        <Field label="Notiz für alle (optional)"><input value={f.note || ''} onChange={(e) => up({ note: e.target.value })} placeholder="z. B. Feier am Samstag bei uns" /></Field>
        <button className="btn-primary" type="submit">{fest ? 'Speichern' : 'Fest anlegen'}</button>
      </form>
    </Sheet>
  );
}

/* ---------- Vorschlag machen (alle) ---------- */
export function SuggestForm({ open, onClose, festId }) {
  const toast = useToast();
  const s = useStore();
  const [f, setF] = useState({});
  useEffect(() => { if (open) setF({ festId: festId || activeFeste(s)[0]?.id, url: '', title: '', price: '', note: '', selfGift: true }); }, [open, festId]); // eslint-disable-line
  const up = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const admins = s.members.filter((m) => m.role === 'admin').map((m) => m.name).join(' & ');
  function submit(e) {
    e.preventDefault();
    actions.suggest({ ...f, price: toNum(f.price) });
    toast(`Vorschlag an ${admins || 'die Admins'} geschickt 💌`);
    onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title="Geschenk vorschlagen" sub={`${admins || 'Die Admins'} bekommt eine Nachricht und kann deinen Vorschlag annehmen.`}>
      <form className="form" onSubmit={submit}>
        <Field label="Für"><FestSelect value={f.festId} onChange={(v) => up('festId', v)} /></Field>
        <Field label="Link zum Produkt"><input type="url" value={f.url || ''} onChange={(e) => setF((x) => ({ ...x, url: e.target.value, title: x.title || guessTitle(e.target.value) }))} placeholder="https://amazon.de/…" /></Field>
        <div className="row2">
          <Field label="Was ist es?"><input required value={f.title || ''} onChange={(e) => up('title', e.target.value)} placeholder="z. B. Duplo-Zug" /></Field>
          <Field label="Preis"><input inputMode="decimal" value={f.price || ''} onChange={(e) => up('price', e.target.value)} placeholder="€" /></Field>
        </div>
        <Field label="Notiz"><input value={f.note || ''} onChange={(e) => up('note', e.target.value)} placeholder="Warum passt es? Größe, Farbe …" /></Field>
        <Toggle checked={!!f.selfGift} onChange={(v) => up('selfGift', v)} label="Ich würde es selbst schenken" />
        <button className="btn-primary" type="submit">Vorschlag senden</button>
      </form>
    </Sheet>
  );
}

export { shopName };
