import { useEffect } from 'react';
import { useStore, myNotifications, actions, memberName } from '../store.js';
import { Empty, navigate, Initial } from '../ui.jsx';

function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return 'gerade eben';
  if (m < 60) return `vor ${m} Min.`;
  const h = Math.round(m / 60);
  if (h < 24) return `vor ${h} Std.`;
  return new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
}

export default function Mitteilungen() {
  const s = useStore();
  const list = myNotifications(s);
  useEffect(() => { const t = setTimeout(() => actions.markAllRead(), 1200); return () => clearTimeout(t); }, [list.length]);
  return (
    <>
      <div className="page-h"><h1>Mitteilungen</h1><span className="mono">Push-Nachrichten folgen</span></div>
      {list.length === 0 ? <Empty icon="🔔">Alles ruhig. Hier erscheint, wenn sich etwas tut.</Empty> : (
        <div className="notes">
          {list.map((n) => (
            <button key={n.id} className={`note ${n.readBy.includes(s.meId) ? '' : 'unread'}`}
              onClick={() => navigate(n.link === 'freigaben' ? '/verwaltung/freigaben' : n.festId ? `/fest/${n.festId}` : '/')}>
              <Initial name={memberName(n.from, s)} size={30} />
              <div><p>{n.text}</p><span className="mono small">{ago(n.at)}</span></div>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
