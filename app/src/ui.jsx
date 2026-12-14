import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';

/* ---------- Toast ---------- */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [msg, setMsg] = useState(null);
  const t = useRef();
  const show = useCallback((m) => {
    setMsg({ m, k: Date.now() });
    clearTimeout(t.current);
    t.current = setTimeout(() => setMsg(null), 2600);
  }, []);
  useEffect(() => {
    const h = (e) => {
      const m = e.detail || '';
      show(/Schon vergeben/.test(m) ? 'Da war jemand schneller – schon vergeben' : /Einladungslink/.test(m) ? 'Der Einladungslink ist ungültig' : `⚠️ ${m}`);
    };
    window.addEventListener('ww-error', h);
    return () => window.removeEventListener('ww-error', h);
  }, [show]);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && <div key={msg.k} className="toast show">{msg.m}</div>}
    </ToastCtx.Provider>
  );
}

/* ---------- Bottom-Sheet ---------- */
export function Sheet({ open, onClose, children, title, sub }) {
  const [shown, setShown] = useState(open);
  const card = useRef(null);
  const drag = useRef(null);
  useEffect(() => {
    if (open) setShown(true);
    else { const h = setTimeout(() => setShown(false), 350); return () => clearTimeout(h); }
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, onClose]);

  // Nach unten wischen schließt: am Griff/Kopf immer, sonst nur wenn ganz oben gescrollt
  function onTouchStart(e) {
    const el = card.current;
    const onHead = e.target.closest('.sheet-head');
    if (!onHead && el.scrollTop > 0) { drag.current = null; return; }
    drag.current = { y: e.touches[0].clientY, dy: 0, head: !!onHead };
  }
  function onTouchMove(e) {
    const d = drag.current; if (!d) return;
    d.dy = e.touches[0].clientY - d.y;
    if (!d.head && card.current.scrollTop > 0) { drag.current = null; return; }
    if (d.dy > 0) { card.current.style.transition = 'none'; card.current.style.transform = `translateY(${d.dy}px)`; }
  }
  function onTouchEnd() {
    const d = drag.current; drag.current = null;
    const el = card.current; if (!el) return;
    el.style.transition = ''; el.style.transform = '';
    if (d && d.dy > 90) onClose();
  }

  if (!shown) return null;
  return createPortal(
    <div className={`sheet ${open ? 'open' : ''}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet-card" ref={card} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}>
        <div className="sheet-head">
          <div className="sheet-grip" />
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Schließen">✕</button>
          {title && <h3>{title}</h3>}
        </div>
        {sub && <p className="sheet-sub">{sub}</p>}
        {children}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Konfetti ---------- */
export function confetti(x, y, colors = ['#E0A526', '#EFE2CF', '#c9874a', '#fff']) {
  const n = 26;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = 'confetti';
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.4;
    const d = 60 + Math.random() * 80;
    p.style.cssText = `left:${x}px;top:${y}px;background:${colors[i % colors.length]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 40}px;--r:${Math.random() * 720 - 360}deg;border-radius:${Math.random() > 0.5 ? '50%' : '2px'}`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 1100);
  }
}

/* ---------- Kinderfoto, das kurz aufpoppt ---------- */
export function popKid(kid, rect) {
  if (!kid) return;
  const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
  document.querySelectorAll('.kid-pop').forEach((e) => e.remove());
  const d = document.createElement('div');
  d.className = 'kid-pop';
  d.style.left = x + 'px'; d.style.top = y + 'px';
  if (kid.photo) d.style.backgroundImage = `url("${kid.photo}")`;
  else d.classList.add('noimg'), (d.dataset.initial = kid.name[0]);
  const s = document.createElement('span'); s.textContent = `${kid.name} ♥`; d.appendChild(s);
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1300);
  for (let i = 0; i < 5; i++) {
    const h = document.createElement('i');
    h.className = 'heart-fly'; h.textContent = '♥';
    h.style.cssText = `left:${x + (Math.random() * 60 - 30)}px;top:${y - 20}px;--hx:${Math.random() * 80 - 40}px;animation-delay:${i * 90}ms`;
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 1600);
  }
}

/* ---------- Avatare ---------- */
export function KidAvatar({ kid, size = 28, className = '', onClick }) {
  const [err, setErr] = useState(false);
  if (!kid) return null;
  const style = { width: size, height: size, fontSize: size * 0.45 };
  if (!kid.photo || err)
    return <span className={`kid-ava fallback ${className}`} style={style} onClick={onClick}>{kid.name[0]}</span>;
  return <img className={`kid-ava ${className}`} style={style} src={kid.photo} alt={kid.name} onError={() => setErr(true)} onClick={onClick} />;
}
export function Initial({ name, size = 22 }) {
  return <i className="initial" style={{ width: size, height: size, fontSize: size * 0.45 }}>{(name || '?')[0]}</i>;
}

/* ---------- Kleine Helfer ---------- */
export function Empty({ icon = '🎁', children }) {
  return <div className="empty"><div className="empty-ic">{icon}</div>{children}</div>;
}
export function Field({ label, children, hint }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Toggle({ checked, onChange, label }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-ui" />
      <span>{label}</span>
    </label>
  );
}
export function useHashRoute() {
  const [hash, setHash] = useState(window.location.hash || '#/');
  useEffect(() => {
    const h = () => setHash(window.location.hash || '#/');
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  return hash.replace(/^#/, '').split('/').filter(Boolean);
}
export const navigate = (path) => { window.location.hash = path; window.scrollTo({ top: 0, behavior: 'smooth' }); };
