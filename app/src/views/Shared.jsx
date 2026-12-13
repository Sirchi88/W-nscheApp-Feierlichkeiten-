import { useEffect, useState } from 'react';
import { supabase, mapWish, festTitle, festEmoji, fmtDate, daysUntil, fmtEuro, shopName } from '../store.js';
import { Empty, Sheet } from '../ui.jsx';
import { Ticket, WishPic } from '../components/Wish.jsx';

/* Nur-Lesen-Ansicht für Leute ohne Konto (Link aus „Teilen“). Zeigt nicht, wer was schenkt. */
export default function Shared({ festId }) {
  const [data, setData] = useState(undefined);
  const [detail, setDetail] = useState(null);
  useEffect(() => {
    supabase.rpc('shared_fest', { p_fest: festId }).then(({ data: d, error }) => setData(error ? null : d));
  }, [festId]);
  if (data === undefined) return <Empty icon="⏳">Lade Wunschliste …</Empty>;
  if (!data) return <Empty icon="🔗">Diese Liste gibt es nicht (mehr).</Empty>;
  const fest = { id: data.fest.id, kidId: data.kid.id, anlass: data.fest.anlass, title: data.fest.title, datum: data.fest.datum };
  const kid = data.kid;
  const t = festTitle(fest, undefined, kid);
  const days = daysUntil(fest.datum);
  const wishes = data.wishes.map(mapWish).sort((a, b) => (b.prio ? 1 : 0) - (a.prio ? 1 : 0) || a.createdAt.localeCompare(b.createdAt));
  return (
    <>
      <div className="hero">
        <div className="mono hero-date">{festEmoji(fest)} {fmtDate(fest.datum, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <h1>{fest.anlass === 'Geburtstag' ? <>{t.main} <i>{t.sub}</i></> : t.main}</h1>
        {days === 0 ? <span className="big today">Heute! 🎉</span> : <><div className="mono">noch</div><span className="big">{days}</span><div className="mono">{days === 1 ? 'Tag' : 'Tage'}</div></>}
      </div>
      <div className="list-h"><h2>Wünsche von {kid.name}</h2><span className="mono">{wishes.filter((w) => w.status === 'offen').length} / {wishes.length} frei</span></div>
      {wishes.length === 0 ? <Empty icon="📝">Noch keine Wünsche eingetragen.</Empty> : wishes.map((w, i) => <Ticket key={w.id} wish={w} index={i} shared onOpen={setDetail} />)}
      <p className="mono small muted" style={{ textAlign: 'center', marginTop: 20 }}>Zum Reservieren brauchst du eine Einladung in die Familie.</p>
      <Sheet open={!!detail} onClose={() => setDetail(null)}>
        {detail && (
          <div className="detail">
            <div className="detail-pic"><WishPic wish={detail} big /></div>
            <h3>{detail.title}</h3>
            {detail.desc && <p>{detail.desc}</p>}
            <dl className="facts">
              {detail.price != null && <><dt>Preis</dt><dd>{fmtEuro(detail.price)}</dd></>}
              {detail.details && <><dt>Größe / Variante</dt><dd>{detail.details}</dd></>}
              <dt>Status</dt><dd>{detail.status === 'offen' ? 'Noch frei' : 'Schon vergeben'}</dd>
            </dl>
            <div className="shop-links">{detail.links.map((l, i) => <a key={i} className="shop-link" href={l.url} target="_blank" rel="noreferrer">{shopName(l.url)} ↗</a>)}</div>
          </div>
        )}
      </Sheet>
    </>
  );
}
