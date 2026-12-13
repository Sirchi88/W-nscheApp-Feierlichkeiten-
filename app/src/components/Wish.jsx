import { useState } from 'react';
import { actions, useStore, memberName, fmtEuro, shopName, isAdmin, kidById, festById } from '../store.js';
import { Sheet, confetti, useToast, Initial } from '../ui.jsx';

export function WishPic({ wish, big }) {
  const [err, setErr] = useState(false);
  if (wish.image && !err) return <img className={big ? 'wish-img big' : 'wish-img'} src={wish.image} alt="" onError={() => setErr(true)} />;
  return <span className={big ? 'wish-emoji big' : 'wish-emoji'}>{wish.emoji || '🎁'}</span>;
}

/* Knopf/Status je nach Zustand des Wunsches */
export function WishAction({ wish, shared }) {
  const s = useStore();
  const toast = useToast();
  const mine = wish.by && wish.by === s.meId;
  if (shared) return wish.status === 'offen' ? <span className="mono small">noch frei</span> : null;
  if (wish.status === 'offen')
    return (
      <button className="take" onClick={(e) => {
        e.stopPropagation();
        actions.reserve(wish.id);
        confetti(e.clientX, e.clientY);
        toast(`Vergeben an dich: ${wish.title} 🎁`);
      }}>Nehme ich</button>
    );
  if (mine)
    return (
      <button className={`take ${wish.status === 'gekauft' ? 'done' : 'mine'}`} onClick={(e) => {
        e.stopPropagation();
        actions.setBought(wish.id, wish.status !== 'gekauft');
        toast(wish.status !== 'gekauft' ? 'Als gekauft markiert ✓' : 'Wieder auf „reserviert“');
      }}>{wish.status === 'gekauft' ? 'Gekauft ✓' : 'Deins · gekauft?'}</button>
    );
  return <span className="mono small">{memberName(wish.by, s)}</span>;
}

export function Ticket({ wish, index, onOpen, shared }) {
  const s = useStore();
  const taken = wish.status !== 'offen' && wish.by !== s.meId;
  const shop = wish.links?.[0]?.url ? shopName(wish.links[0].url) : '';
  const byName = memberName(wish.by, s);
  return (
    <div className={`ticket ${taken ? 'taken' : ''} ${wish.prio ? 'is-prio' : ''}`} onClick={() => onOpen?.(wish)}>
      <div className="stub"><WishPic wish={wish} /><span className="mono">Nº {String(index + 1).padStart(2, '0')}</span></div>
      <div className="tk">
        {wish.status !== 'offen' && (
          <div className="stamp new">VERGEBEN{!shared && <><br />{byName.split(' ').slice(-1)[0].toUpperCase()}</>}</div>
        )}
        {wish.prio && <span className="prio">♥ HERZENSWUNSCH</span>}
        <h3>{wish.title}</h3>
        <p>{[wish.desc, wish.details, wish.qty > 1 ? `${wish.qty} Stück` : ''].filter(Boolean).join(' · ') || '—'}</p>
        <div className="row">
          <span className="pr">{fmtEuro(wish.price)}{shop && <small>{shop.toUpperCase()} ↗</small>}</span>
          <WishAction wish={wish} shared={shared} />
        </div>
      </div>
    </div>
  );
}

/* Detailansicht eines Wunsches */
export function WishDetail({ wish, onClose, onEdit, shared }) {
  const s = useStore();
  const toast = useToast();
  const admin = isAdmin(s);
  const w = wish && s.wishes.find((x) => x.id === wish.id);
  const open = !!w;
  const fest = w && festById(w.festId, s);
  const kid = fest && kidById(fest.kidId, s);
  const mine = w?.by && w.by === s.meId;
  const noteKey = w && `${s.meId}:${w.id}`;
  return (
    <Sheet open={open} onClose={onClose}>
      {w && (
        <div className="detail">
          <div className="detail-pic"><WishPic wish={w} big /></div>
          {w.prio && <span className="prio">♥ HERZENSWUNSCH</span>}
          <h3>{w.title}</h3>
          <p className="mono small">Für {kid?.name} · {fest?.anlass}</p>
          {w.desc && <p>{w.desc}</p>}
          <dl className="facts">
            {w.price != null && <><dt>Preis</dt><dd>{fmtEuro(w.price)}</dd></>}
            {w.details && <><dt>Größe / Variante</dt><dd>{w.details}</dd></>}
            {w.qty > 1 && <><dt>Menge</dt><dd>{w.qty} Stück</dd></>}
            {!shared && <><dt>Status</dt><dd>{w.status === 'offen' ? 'Noch frei' : `${w.status === 'gekauft' ? 'Gekauft' : 'Reserviert'} von ${mine ? 'dir' : memberName(w.by, s)}`}</dd></>}
          </dl>
          {w.links?.length > 0 && (
            <div className="shop-links">
              {w.links.map((l, i) => <a key={i} href={l.url} target="_blank" rel="noreferrer" className="shop-link">{shopName(l.url)} ↗</a>)}
            </div>
          )}
          {!shared && mine && (
            <input className="note-input" placeholder="📝 Private Notiz, z. B. liegt im Schrank" defaultValue={s.notes[noteKey] || ''} onBlur={(e) => actions.setNote(w.id, e.target.value)} />
          )}
          {!shared && (
            <div className="detail-actions">
              <WishAction wish={w} />
              {mine && <button className="ghost-btn" onClick={() => { actions.release(w.id); toast('Wieder freigegeben'); }}>Freigeben</button>}
              {admin && !mine && w.status !== 'offen' && <button className="ghost-btn" onClick={() => { actions.release(w.id); toast('Reservierung aufgehoben'); }}>Reservierung lösen</button>}
            </div>
          )}
          {admin && !shared && (
            <div className="detail-admin">
              <button className="ghost-btn" onClick={() => { onClose(); onEdit(w); }}>✎ Bearbeiten</button>
              <button className="ghost-btn danger" onClick={() => { if (confirm(`„${w.title}“ löschen?`)) { actions.deleteWish(w.id); onClose(); toast('Gelöscht'); } }}>Löschen</button>
            </div>
          )}
          {w.fromSuggestion && <p className="mono small muted">Vorschlag von {memberName(w.createdBy, s)} <Initial name={memberName(w.createdBy, s)} size={16} /></p>}
        </div>
      )}
    </Sheet>
  );
}
