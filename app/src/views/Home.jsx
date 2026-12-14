import { useEffect, useRef, useState } from 'react';
import {
  useStore, activeFeste, festById, kidById, wishesOf, openCount, festTitle, festEmoji, daysUntil, fmtDate, isAdmin,
} from '../store.js';
import { KidAvatar, popKid, navigate, Empty, useToast } from '../ui.jsx';
import { Ticket, WishDetail } from '../components/Wish.jsx';
import { WishForm, FestForm } from '../components/Forms.jsx';

export default function Home({ festId, shared = false }) {
  const s = useStore();
  const toast = useToast();
  const admin = isAdmin(s) && !shared;
  const feste = activeFeste(s);
  const fest = (festId && festById(festId, s)) || feste[0];
  const [detail, setDetail] = useState(null);
  const [editWish, setEditWish] = useState(null);
  const [wishFormOpen, setWishFormOpen] = useState(false);
  const [festFormOpen, setFestFormOpen] = useState(false);
  const tabsOn = !shared && s.settings.festTabs !== false && feste.length > 1;

  if (!fest)
    return (
      <Empty icon="🎈">
        Gerade steht kein Fest an.
        {admin && <><br /><button className="btn-primary" style={{ marginTop: 16 }} onClick={() => setFestFormOpen(true)}>Fest anlegen</button></>}
        <FestForm open={festFormOpen} onClose={() => setFestFormOpen(false)} onSaved={(id) => navigate(`/fest/${id}`)} />
      </Empty>
    );

  const kid = kidById(fest.kidId, s);
  const t = festTitle(fest, s);
  const days = daysUntil(fest.datum);
  const siblings = feste.filter((f) => f.anlass === fest.anlass && f.datum === fest.datum);
  const wishes = wishesOf(fest.id, s).slice().sort((a, b) =>
    (b.prio ? 1 : 0) - (a.prio ? 1 : 0) || a.createdAt.localeCompare(b.createdAt));
  const others = feste.filter((f) => !siblings.includes(f)).slice(0, 8);
  const go = (id) => navigate(shared ? `/teilen/${id}` : `/fest/${id}`);

  function share() {
    const url = `${location.origin}${location.pathname}#/teilen/${fest.id}`;
    const text = `Wunschliste von ${kid?.name} – ${fest.anlass}`;
    if (navigator.share) navigator.share({ title: text, url }).catch(() => {});
    else navigator.clipboard?.writeText(url).then(() => toast('Link kopiert 🔗'));
  }

  return (
    <>
      {tabsOn && <FestTabs feste={feste} current={fest.id} onPick={go} />}
      <div className="hero">
        {kid?.photo && <div className="kid-ghost" style={{ backgroundImage: `url("${kid.photo}")` }} key={kid.id} />}
        <div className="mono hero-date">
          <KidAvatar kid={kid} size={22} className="who-kid" onClick={(e) => popKid(kid, e.currentTarget.getBoundingClientRect())} />
          {festEmoji(fest)} {fmtDate(fest.datum, { weekday: 'long', day: 'numeric', month: 'long' })}
        </div>
        <h1>{fest.anlass === 'Geburtstag' ? <>{t.main} <i>{t.sub}</i></> : t.main}</h1>
        {days === 0 ? (
          <span className="big today">Heute! 🎉</span>
        ) : (
          <>
            <div className="mono">noch</div>
            <span className="big">{days}</span>
            <div className="mono">{days === 1 ? 'Tag' : 'Tage'}</div>
          </>
        )}
        {fest.note && <p className="fest-note">{fest.note}</p>}
        {!tabsOn && siblings.length > 1 && (
          <div className="seg">
            {siblings.map((f) => {
              const k = kidById(f.kidId, s);
              return (
                <button key={f.id} className={f.id === fest.id ? 'on' : ''} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); go(f.id); popKid(k, r); }}>
                  <KidAvatar kid={k} size={28} className="mini" />{k?.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="list-h">
        <h2>Wünsche von {kid?.name}</h2>
        <span className="mono">{openCount(fest.id, s)} / {wishes.length} frei</span>
      </div>

      {admin && (
        <div className="admin-bar">
          <button className="pill accent" onClick={() => { setEditWish(null); setWishFormOpen(true); }}>＋ Wunsch</button>
          <button className="pill" onClick={() => setFestFormOpen(true)}>✎ Fest</button>
          <button className="pill" onClick={share}>↗ Teilen</button>
        </div>
      )}

      {wishes.length === 0 ? (
        <Empty icon="📝">Noch keine Wünsche eingetragen.{admin ? ' Leg los mit „＋ Wunsch“.' : ''}</Empty>
      ) : (
        wishes.map((w, i) => <Ticket key={w.id} wish={w} index={i} onOpen={setDetail} shared={shared} />)
      )}

      {!admin && !shared && <button className="share-line" onClick={share}>↗ Liste teilen</button>}

      {!tabsOn && others.length > 0 && (
        <>
          <div className="list-h small"><h2>Demnächst</h2></div>
          <div className="timeline">
            {others.map((f) => {
              const k = kidById(f.kidId, s);
              return (
                <div key={f.id} className="tl" onClick={() => go(f.id)}>
                  <KidAvatar kid={k} size={24} className="ava" />
                  {f.anlass} {k?.name}<small>{daysUntil(f.datum)} T</small>
                </div>
              );
            })}
          </div>
        </>
      )}

      <WishDetail wish={detail} onClose={() => setDetail(null)} onEdit={(w) => { setEditWish(w); setWishFormOpen(true); }} shared={shared} />
      {admin && <WishForm open={wishFormOpen} onClose={() => setWishFormOpen(false)} wish={editWish} festId={fest.id} />}
      {admin && <FestForm open={festFormOpen} onClose={() => setFestFormOpen(false)} fest={fest} />}
    </>
  );
}

/* Reiter mit allen anstehenden Festen – zum Durchwischen */
function FestTabs({ feste, current, onPick }) {
  const s = useStore();
  const bar = useRef(null);
  useEffect(() => {
    const el = bar.current?.querySelector('.on');
    if (el) el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [current]);
  return (
    <div className="fest-tabs" ref={bar}>
      {feste.map((f) => {
        const k = kidById(f.kidId, s);
        const name = f.anlass === 'Sonstiges' ? (f.title || 'Fest') : f.anlass;
        return (
          <button key={f.id} className={f.id === current ? 'on' : ''}
            onClick={(e) => { const r = e.currentTarget.querySelector('.ava')?.getBoundingClientRect(); onPick(f.id); if (r && f.id !== current) popKid(k, r); }}>
            <KidAvatar kid={k} size={30} className="ava" />
            <span>
              <b>{k?.name}</b>
              <small>{festEmoji(f)} {name} · {fmtDate(f.datum, { day: '2-digit', month: '2-digit' })}</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}
