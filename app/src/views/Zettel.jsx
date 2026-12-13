import { useStore, myWishes, festById, kidById, daysUntil, fmtEuro, actions, shopName } from '../store.js';
import { useToast, Empty, navigate } from '../ui.jsx';

/* "Mein Zettel": alle eigenen Geschenke als Kassenbon */
export default function Zettel() {
  const s = useStore();
  const toast = useToast();
  const mine = myWishes(s);
  const festIds = [...new Set(mine.map((w) => w.festId))].sort((a, b) => (festById(a, s)?.datum || '').localeCompare(festById(b, s)?.datum || ''));
  const sum = mine.reduce((t, w) => t + (Number(w.price) || 0) * (w.qty || 1), 0);
  const bought = mine.filter((w) => w.status === 'gekauft').length;

  return (
    <div className="receipt">
      <h2>Mein Einkaufszettel</h2>
      <div className="c">— NUR FÜR DICH SICHTBAR —</div>
      {mine.length === 0 ? (
        <Empty icon="🧾">Noch leer.<br />Tippe bei einem Wunsch auf „Nehme ich“.<br /><button className="link-btn" onClick={() => navigate('/')}>Zu den Festen →</button></Empty>
      ) : (
        festIds.map((fid) => {
          const f = festById(fid, s);
          const k = f && kidById(f.kidId, s);
          return (
            <div key={fid}>
              <div className="grp">{f?.anlass.toUpperCase()} · {k?.name.toUpperCase()} · {f?.archived ? 'VORBEI' : `IN ${daysUntil(f.datum)} TAGEN`}</div>
              {mine.filter((w) => w.festId === fid).map((w) => (
                <div key={w.id} className={`rl ${w.status === 'gekauft' ? 'bought' : ''}`}>
                  <input type="checkbox" checked={w.status === 'gekauft'} onChange={(e) => { actions.setBought(w.id, e.target.checked); if (e.target.checked) toast('Gekauft ✓'); }} aria-label="gekauft" />
                  <div className="t">
                    {w.title}{w.qty > 1 ? ` ×${w.qty}` : ''}
                    <small>
                      {w.details ? `${w.details} · ` : ''}
                      {w.links?.[0]?.url ? <a href={w.links[0].url} target="_blank" rel="noreferrer">{shopName(w.links[0].url)} ↗</a> : 'ohne Link'}
                    </small>
                  </div>
                  <div>{fmtEuro((Number(w.price) || 0) * (w.qty || 1))}</div>
                  <div className="x">
                    <input placeholder="Notiz …" defaultValue={s.notes[`${s.meId}:${w.id}`] || ''} onBlur={(e) => actions.setNote(w.id, e.target.value)} />
                    <button onClick={() => { actions.release(w.id); toast('Wieder freigegeben'); }}>FREIGEBEN</button>
                  </div>
                </div>
              ))}
            </div>
          );
        })
      )}
      <hr />
      <div className="sum"><span>SUMME</span><span>{fmtEuro(sum) || '0,00 €'}</span></div>
      <div className="c" style={{ margin: '10px 0 0' }}>{bought} VON {mine.length} GEKAUFT</div>
    </div>
  );
}
