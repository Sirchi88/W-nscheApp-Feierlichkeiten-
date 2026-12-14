import { useEffect, useState } from 'react';
import { useStore, me, isAdmin, pendingSuggestions, unreadCount, myWishes, actions, todayIso, fmtDate } from './store.js';
import { useHashRoute, navigate } from './ui.jsx';
import Splash from './components/Splash.jsx';
import { Login } from './views/Login.jsx';
import Home from './views/Home.jsx';
import Shared from './views/Shared.jsx';
import Zettel from './views/Zettel.jsx';
import Verwaltung from './views/Verwaltung.jsx';
import Mitteilungen from './views/Mitteilungen.jsx';
import InstallHint from './components/InstallHint.jsx';
import { WishForm, SuggestForm } from './components/Forms.jsx';

function rememberInvite(code) {
  localStorage.setItem('wunschwerk:invite', code);
  const u = new URL(window.location.href);
  if (u.searchParams.get('k') !== code) { u.searchParams.set('k', code); history.replaceState(history.state, '', u); }
}

export default function App() {
  const s = useStore();
  const route = useHashRoute();
  const [splash, setSplash] = useState('on');
  const [sheet, setSheet] = useState(null);
  const [page, arg] = route;

  // Einladungslink merken, dann zur Startseite
  useEffect(() => {
    if (page === 'einladung' && arg) { rememberInvite(arg); navigate('/'); }
  }, [page, arg]);
  // Code immer in der Adresse halten: „Zum Home-Bildschirm“ nimmt die Adresse mit.
  // Wichtig fürs iPhone, dort hat die Homescreen-App einen eigenen, leeren Speicher.
  useEffect(() => {
    const c = s.settings.inviteCode || localStorage.getItem('wunschwerk:invite');
    if (c) rememberInvite(c);
  }, [s.settings.inviteCode, page]);

  function splashDone() {
    setSplash('leaving');
    setTimeout(() => setSplash('off'), 650);
  }

  const shared = page === 'teilen';
  const user = me(s);
  const admin = isAdmin(s);
  const ready = splash !== 'on' && (shared || s.status !== 'loading');

  let content = null;
  if (shared) content = <Shared festId={arg} />;
  else if (s.status === 'signedOut' || s.status === 'needsJoin') content = <Login />;
  else if (s.status === 'ready') {
    if (page === 'zettel') content = <Zettel />;
    else if (page === 'verwaltung') content = <Verwaltung tab={arg} />;
    else if (page === 'mitteilungen') content = <Mitteilungen />;
    else content = <Home festId={page === 'fest' ? arg : null} />;
  }

  const currentFest = page === 'fest' ? arg : undefined;
  const pending = admin ? pendingSuggestions(s).length : 0;
  const unread = user ? unreadCount(s) : 0;
  const showChrome = s.status === 'ready' && user && !shared;
  const headPhoto = s.splash?.photo || s.settings.familyPhoto || 'bilder/familie.jpg';

  return (
    <>
      {splash !== 'off' && <Splash onDone={splashDone} />}
      <div id="app" className={ready ? 'ready' : ''}>
        {(showChrome || shared) && (
          <header className="head">
            <img src={headPhoto || 'icon.svg'} alt="" onClick={() => navigate('/')} onError={(e) => (e.currentTarget.src = 'icon.svg')} />
            <div className="brand" onClick={() => navigate('/')}>Wunsch<i>werk</i></div>
            {shared ? (
              <div className="mono head-right">Nur ansehen</div>
            ) : (
              <div className="head-right">
                {admin && (
                  <button className="head-btn" onClick={() => navigate('/verwaltung/freigaben')} aria-label="Verwaltung">⚙︎{pending > 0 && <span className="dot">{pending}</span>}</button>
                )}
                <button className="head-btn" onClick={() => navigate('/mitteilungen')} aria-label="Mitteilungen">🔔{unread > 0 && <span className="dot">{unread}</span>}</button>
                <button className="head-me" onClick={() => { if (confirm(`Auf diesem Handy als ${user.name} abmelden?`)) { actions.logout(); navigate('/'); } }}>
                  <span className="mono">Hallo {user.name.split(' ').slice(-1)[0]}</span>
                  <span className="mono">{fmtDate(todayIso(), { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
                </button>
              </div>
            )}
          </header>
        )}
        {content}
      </div>
      {showChrome && (
        <nav className="bottom">
          <button className={!['zettel', 'verwaltung', 'mitteilungen'].includes(page) ? 'on' : ''} onClick={() => navigate(currentFest ? `/fest/${currentFest}` : '/')}>Feste</button>
          <button className="plus" onClick={() => setSheet(admin ? 'wish' : 'suggest')}>＋ {admin ? 'Wunsch' : 'Idee'}</button>
          <button className={page === 'zettel' ? 'on' : ''} onClick={() => navigate('/zettel')}>Mein Zettel <span className="badge">{myWishes(s).length}</span></button>
        </nav>
      )}
      {showChrome && <SuggestForm open={sheet === 'suggest'} onClose={() => setSheet(null)} festId={currentFest} />}
      {showChrome && admin && <WishForm open={sheet === 'wish'} onClose={() => setSheet(null)} festId={currentFest || undefined} />}
      {showChrome && ready && <InstallHint />}
    </>
  );
}
