import { useEffect, useState } from 'react';
import { useStore, me, isAdmin, runAutomations, pendingSuggestions, unreadCount, myWishes, actions, todayIso, fmtDate } from './store.js';
import { useHashRoute, navigate } from './ui.jsx';
import Splash from './components/Splash.jsx';
import Login from './views/Login.jsx';
import Home from './views/Home.jsx';
import Zettel from './views/Zettel.jsx';
import Verwaltung from './views/Verwaltung.jsx';
import Mitteilungen from './views/Mitteilungen.jsx';
import InstallHint from './components/InstallHint.jsx';
import { WishForm, SuggestForm } from './components/Forms.jsx';

export default function App() {
  const s = useStore();
  const route = useHashRoute();
  const [splash, setSplash] = useState('on');
  const [ready, setReady] = useState(false);
  const [sheet, setSheet] = useState(null);
  useEffect(() => { runAutomations(); }, []);

  const [page, arg] = route;
  const user = me(s);
  const admin = isAdmin(s);
  const shared = page === 'teilen';

  function splashDone() {
    setSplash('leaving');
    setReady(true);
    setTimeout(() => setSplash('off'), 650);
  }

  let content;
  if (shared) content = <Home festId={arg} shared />;
  else if (!user || page === 'einladung') content = <Login inviteCode={page === 'einladung' ? arg : null} />;
  else if (page === 'zettel') content = <Zettel />;
  else if (page === 'verwaltung') content = <Verwaltung tab={arg} />;
  else if (page === 'mitteilungen') content = <Mitteilungen />;
  else content = <Home festId={page === 'fest' ? arg : null} />;

  const currentFest = page === 'fest' ? arg : undefined;
  const pending = admin ? pendingSuggestions(s).length : 0;
  const unread = user ? unreadCount(s) : 0;

  return (
    <>
      {splash !== 'off' && <Splash onDone={splashDone} />}
      <div id="app" className={ready ? 'ready' : ''}>
        {(user || shared) && page !== 'einladung' && (
          <header className="head">
            <img src={s.settings.familyPhoto} alt="" onClick={() => navigate('/')} onError={(e) => (e.currentTarget.src = 'icon.svg')} />
            <div className="brand" onClick={() => navigate('/')}>Wunsch<i>werk</i></div>
            {shared ? (
              <div className="mono head-right">Nur ansehen</div>
            ) : (
              <div className="head-right">
                {admin && (
                  <button className="head-btn" onClick={() => navigate('/verwaltung/freigaben')} aria-label="Verwaltung">⚙︎{pending > 0 && <span className="dot">{pending}</span>}</button>
                )}
                <button className="head-btn" onClick={() => navigate('/mitteilungen')} aria-label="Mitteilungen">🔔{unread > 0 && <span className="dot">{unread}</span>}</button>
                <button className="head-me" onClick={() => { if (confirm(`Als ${user.name} abmelden?`)) { actions.logout(); navigate('/'); } }}>
                  <span className="mono">Hallo {user.name.split(' ').slice(-1)[0]}</span>
                  <span className="mono">{fmtDate(todayIso(), { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
                </button>
              </div>
            )}
          </header>
        )}
        {content}
      </div>
      {user && !shared && page !== 'einladung' && (
        <nav className="bottom">
          <button className={!['zettel', 'verwaltung', 'mitteilungen'].includes(page) ? 'on' : ''} onClick={() => navigate(currentFest ? `/fest/${currentFest}` : '/')}>Feste</button>
          <button className="plus" onClick={() => setSheet(admin ? 'wish' : 'suggest')}>＋ {admin ? 'Wunsch' : 'Idee'}</button>
          <button className={page === 'zettel' ? 'on' : ''} onClick={() => navigate('/zettel')}>Mein Zettel <span className="badge">{myWishes(s).length}</span></button>
        </nav>
      )}
      {user && <SuggestForm open={sheet === 'suggest'} onClose={() => setSheet(null)} festId={currentFest} />}
      {admin && <WishForm open={sheet === 'wish'} onClose={() => setSheet(null)} festId={currentFest || undefined} />}
      {user && ready && <InstallHint />}
    </>
  );
}
