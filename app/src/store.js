/*
 * Datenhaltung von Wunschwerk.
 * Aktuell lokal im Browser (localStorage). Alle Zugriffe laufen über die
 * exportierten Aktionen, damit sie später 1:1 gegen Supabase getauscht werden können.
 */
import { useSyncExternalStore } from 'react';

const KEY = 'wunschwerk:v1';
const uid = () => Math.random().toString(36).slice(2, 10);
const nowIso = () => new Date().toISOString();

export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/* ---------- Datumshelfer ---------- */
export function easterSunday(year) {
  // Gauß'sche Osterformel (Gregorianisch)
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
export const daysUntil = (iso) => {
  const a = new Date(iso + 'T12:00:00'), b = new Date(todayIso() + 'T12:00:00');
  return Math.round((a - b) / 86400000);
};
export const ageOn = (birthday, iso) => {
  if (!birthday) return null;
  const b = new Date(birthday + 'T12:00:00'), d = new Date(iso + 'T12:00:00');
  let age = d.getFullYear() - b.getFullYear();
  if (d.getMonth() < b.getMonth() || (d.getMonth() === b.getMonth() && d.getDate() < b.getDate())) age--;
  return age;
};
export const fmtDate = (iso, opts = { day: 'numeric', month: 'long' }) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', opts);
export const fmtEuro = (n) =>
  n == null || n === '' || isNaN(n) ? '' : Number(n).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

export const ANLAESSE = {
  Geburtstag: '🎂',
  Weihnachten: '🎄',
  Ostern: '🐣',
  Nikolaus: '🎅',
  Einschulung: '🎒',
  Sonstiges: '🎁',
};

/* ---------- Startdaten ---------- */
function seed() {
  const y = new Date().getFullYear();
  const malia = { id: 'malia', name: 'Malia', birthday: `${y - 5}-03-08`, photo: 'private/malia.jpg' };
  const nele = { id: 'nele', name: 'Nele', birthday: `${y - 1}-06-21`, photo: 'private/nele.jpg' };
  const members = [
    { id: 'caro', name: 'Caro', role: 'admin', email: '' },
    { id: 'papa', name: 'Papa', role: 'admin', email: '' },
    { id: 'oma-gabi', name: 'Oma Gabi', role: 'member', email: '' },
    { id: 'opa-klaus', name: 'Opa Klaus', role: 'member', email: '' },
    { id: 'tante-jule', name: 'Tante Jule', role: 'member', email: '' },
  ];
  const xmas = `${y}-12-24`;
  const feste = [
    { id: 'f-xmas-malia', kidId: 'malia', anlass: 'Weihnachten', datum: xmas, auto: true },
    { id: 'f-xmas-nele', kidId: 'nele', anlass: 'Weihnachten', datum: xmas, auto: true },
  ];
  const w = (festId, title, extra = {}) => ({
    id: uid(), festId, title, desc: '', price: null, links: [], prio: false, details: '', qty: 1,
    status: 'offen', by: null, createdBy: 'caro', createdAt: nowIso(), ...extra,
  });
  const wishes = [
    w('f-xmas-malia', 'Holz-Puppenhaus', { desc: 'Mit Möbeln, ca. 60 cm hoch', price: 89.99, prio: true, emoji: '🏡', links: [{ url: 'https://www.amazon.de/' }] }),
    w('f-xmas-malia', 'Winterstiefel', { desc: 'Gefüttert, gern in Beige', details: 'Größe 28', price: 49, prio: true, emoji: '👢', links: [{ url: 'https://www.zalando.de/' }] }),
    w('f-xmas-malia', 'Kinder-Fahrradhelm', { details: 'Größe S (48–52 cm), rosa', price: 34.95, emoji: '🚲', status: 'reserviert', by: 'tante-jule', links: [{ url: 'https://www.decathlon.de/' }] }),
    w('f-xmas-malia', 'Tonie-Figur „Bibi & Tina“', { desc: 'Folge 1', price: 16.99, emoji: '🎧', links: [{ url: 'https://www.thalia.de/' }] }),
    w('f-xmas-malia', 'Bügelperlen-Set', { desc: 'Pastellfarben', price: 12.5, emoji: '📿', status: 'gekauft', by: 'opa-klaus' }),
    w('f-xmas-nele', 'Stapelturm aus Holz', { desc: 'Regenbogen-Farben', price: 19.9, prio: true, emoji: '🌈', links: [{ url: 'https://www.amazon.de/' }] }),
    w('f-xmas-nele', 'Kuschelhase', { desc: 'Jellycat, mittel', price: 29, emoji: '🐰', status: 'reserviert', by: 'oma-gabi' }),
    w('f-xmas-nele', 'Fühlbuch „Tiere“', { price: 9.99, emoji: '📖', links: [{ url: 'https://www.thalia.de/' }] }),
  ];
  return {
    version: 1,
    meId: null,
    settings: { autoFeste: true, reminderDays: [14, 3], familyPhoto: 'private/familie.jpg', winkPhoto: true, inviteCode: uid() },
    members, kids: [malia, nele], feste, wishes,
    suggestions: [
      { id: uid(), festId: 'f-xmas-nele', by: 'opa-klaus', title: 'Badewannen-Enten-Set', url: 'https://www.amazon.de/', price: 12.99, note: 'Hatte ich neulich gesehen, die sind so süß!', selfGift: true, status: 'pending', createdAt: nowIso() },
    ],
    notes: {},
    notifications: [],
  };
}

/* ---------- Store-Kern ---------- */
let state = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignorieren */ }
  return seed();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('Speichern fehlgeschlagen', e); }
}
function emit() { listeners.forEach((l) => l()); }
function set(mutator) {
  const draft = structuredClone(state);
  mutator(draft);
  state = draft;
  save();
  emit();
}
// Änderungen aus anderen Tabs übernehmen (simuliert mehrere Nutzer)
window.addEventListener('storage', (e) => {
  if (e.key === KEY && e.newValue) { state = JSON.parse(e.newValue); emit(); }
});

export const getState = () => state;
export function useStore(selector = (s) => s) {
  const s = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
  return selector(s);
}

/* ---------- Abgeleitete Werte ---------- */
export const me = (s = state) => s.members.find((m) => m.id === s.meId) || null;
export const isAdmin = (s = state) => me(s)?.role === 'admin';
export const memberName = (id, s = state) => s.members.find((m) => m.id === id)?.name || 'Jemand';
export const kidById = (id, s = state) => s.kids.find((k) => k.id === id);
export const festById = (id, s = state) => s.feste.find((f) => f.id === id);
export const wishesOf = (festId, s = state) => s.wishes.filter((w) => w.festId === festId);
export const openCount = (festId, s = state) => wishesOf(festId, s).filter((w) => w.status === 'offen').length;
export const activeFeste = (s = state) =>
  s.feste.filter((f) => !f.archived).sort((a, b) => a.datum.localeCompare(b.datum) || a.kidId.localeCompare(b.kidId));
export const archivedFeste = (s = state) => s.feste.filter((f) => f.archived).sort((a, b) => b.datum.localeCompare(a.datum));
export function festTitle(f, s = state) {
  const kid = kidById(f.kidId, s);
  if (f.anlass === 'Geburtstag') {
    const age = ageOn(kid?.birthday, f.datum);
    return { main: kid?.name || 'Geburtstag', sub: age != null ? `wird ${age}` : 'Geburtstag' };
  }
  return { main: f.title || f.anlass, sub: kid?.name || '' };
}
export const festEmoji = (f) => f.emoji || ANLAESSE[f.anlass] || '🎁';
export const myWishes = (s = state) => s.wishes.filter((w) => w.by === s.meId);
export const pendingSuggestions = (s = state) => s.suggestions.filter((x) => x.status === 'pending');
export const myNotifications = (s = state) => {
  const m = me(s);
  if (!m) return [];
  return s.notifications
    .filter((n) => n.to === 'all' || n.to === m.id || (n.to === 'admins' && m.role === 'admin'))
    .filter((n) => n.from !== m.id)
    .sort((a, b) => b.at.localeCompare(a.at));
};
export const unreadCount = (s = state) => myNotifications(s).filter((n) => !n.readBy?.includes(s.meId)).length;

function notify(d, to, text, extra = {}) {
  d.notifications.push({ id: uid(), to, text, at: nowIso(), from: d.meId, readBy: [], ...extra });
  if (d.notifications.length > 200) d.notifications.splice(0, d.notifications.length - 200);
}

/* ---------- Automatik: wiederkehrende Feste + Archiv ---------- */
export function runAutomations() {
  set((d) => {
    const today = todayIso();
    // vergangene Feste archivieren
    d.feste.forEach((f) => { if (!f.archived && f.datum < today) { f.archived = true; f.archivedAt = nowIso(); } });
    if (!d.settings.autoFeste) return;
    const y = new Date().getFullYear();
    const horizon = new Date(); horizon.setMonth(horizon.getMonth() + 12);
    const horizonIso = horizon.toISOString().slice(0, 10);
    const want = [];
    for (const kid of d.kids) {
      for (const yr of [y, y + 1]) {
        want.push({ kidId: kid.id, anlass: 'Weihnachten', datum: `${yr}-12-24` });
        want.push({ kidId: kid.id, anlass: 'Ostern', datum: easterSunday(yr) });
        if (kid.birthday) want.push({ kidId: kid.id, anlass: 'Geburtstag', datum: `${yr}${kid.birthday.slice(4)}` });
      }
    }
    for (const w of want) {
      if (w.datum < today || w.datum > horizonIso) continue;
      const exists = d.feste.some((f) => f.kidId === w.kidId && f.anlass === w.anlass && f.datum === w.datum);
      const dismissed = (d.settings.dismissedAuto || []).includes(`${w.kidId}|${w.anlass}|${w.datum}`);
      if (!exists && !dismissed) d.feste.push({ id: 'f-' + uid(), ...w, auto: true });
    }
  });
}

/* ---------- Aktionen: Anmeldung (Demo) ---------- */
export const actions = {
  login(memberId) { set((d) => { d.meId = memberId; }); },
  logout() { set((d) => { d.meId = null; }); },
  join(name) {
    const id = 'm-' + uid();
    set((d) => {
      d.members.push({ id, name: name.trim(), role: 'member', email: '' });
      d.meId = id;
      notify(d, 'admins', `${name.trim()} ist der Familie beigetreten 👋`);
    });
    return id;
  },

  /* ---------- Reservieren ---------- */
  reserve(wishId) {
    set((d) => {
      const w = d.wishes.find((x) => x.id === wishId);
      if (!w || w.status !== 'offen') return;
      w.status = 'reserviert'; w.by = d.meId; w.reservedAt = nowIso();
      const f = d.feste.find((x) => x.id === w.festId);
      const kid = d.kids.find((k) => k.id === f?.kidId);
      notify(d, 'admins', `${memberName(d.meId, d)} kümmert sich um „${w.title}“ für ${kid?.name || ''} 🎁`, { festId: w.festId });
    });
  },
  setBought(wishId, bought) {
    set((d) => {
      const w = d.wishes.find((x) => x.id === wishId);
      if (!w || w.by !== d.meId) return;
      w.status = bought ? 'gekauft' : 'reserviert';
    });
  },
  release(wishId) {
    set((d) => {
      const w = d.wishes.find((x) => x.id === wishId);
      if (!w || (w.by !== d.meId && me(d)?.role !== 'admin')) return;
      w.status = 'offen'; w.by = null;
      notify(d, 'all', `„${w.title}“ ist wieder frei`, { festId: w.festId });
    });
  },
  setNote(wishId, text) {
    set((d) => { d.notes[`${d.meId}:${wishId}`] = text; });
  },

  /* ---------- Wünsche (Admin) ---------- */
  saveWish(data) {
    set((d) => {
      if (data.id) {
        const w = d.wishes.find((x) => x.id === data.id);
        Object.assign(w, data);
      } else {
        const w = { id: uid(), status: 'offen', by: null, createdBy: d.meId, createdAt: nowIso(), qty: 1, links: [], ...data };
        d.wishes.push(w);
        const f = d.feste.find((x) => x.id === w.festId);
        const kid = d.kids.find((k) => k.id === f?.kidId);
        notify(d, 'all', `Neuer Wunsch für ${kid?.name || ''}: „${w.title}“ ✨`, { festId: w.festId });
      }
    });
  },
  deleteWish(id) { set((d) => { d.wishes = d.wishes.filter((w) => w.id !== id); }); },

  /* ---------- Feste (Admin) ---------- */
  saveFest(data) {
    let id = data.id;
    set((d) => {
      if (id) Object.assign(d.feste.find((f) => f.id === id), data);
      else {
        id = 'f-' + uid();
        d.feste.push({ ...data, id, auto: false });
        const kid = d.kids.find((k) => k.id === data.kidId);
        notify(d, 'all', `Neues Fest: ${data.title || data.anlass} für ${kid?.name || ''} am ${fmtDate(data.datum)} 🎉`, { festId: id });
      }
    });
    return id;
  },
  deleteFest(id) {
    set((d) => {
      const f = d.feste.find((x) => x.id === id);
      if (f?.auto) d.settings.dismissedAuto = [...(d.settings.dismissedAuto || []), `${f.kidId}|${f.anlass}|${f.datum}`];
      d.feste = d.feste.filter((x) => x.id !== id);
      d.wishes = d.wishes.filter((w) => w.festId !== id);
    });
  },
  archiveFest(id, archived = true) {
    set((d) => { const f = d.feste.find((x) => x.id === id); f.archived = archived; f.archivedAt = archived ? nowIso() : null; });
  },
  carryOver(fromId, toId) {
    let n = 0;
    set((d) => {
      d.wishes.filter((w) => w.festId === fromId && w.status === 'offen').forEach((w) => {
        d.wishes.push({ ...structuredClone(w), id: uid(), festId: toId, createdAt: nowIso() });
        n++;
      });
    });
    return n;
  },

  /* ---------- Vorschläge ---------- */
  suggest(data) {
    set((d) => {
      d.suggestions.push({ id: uid(), by: d.meId, status: 'pending', createdAt: nowIso(), ...data });
      notify(d, 'admins', `${memberName(d.meId, d)} schlägt „${data.title}“ vor 💡`, { link: 'freigaben' });
    });
  },
  acceptSuggestion(id) {
    set((d) => {
      const s = d.suggestions.find((x) => x.id === id);
      s.status = 'accepted'; s.decidedAt = nowIso();
      const w = {
        id: uid(), festId: s.festId, title: s.title, desc: s.note || '', price: s.price ?? null,
        links: s.url ? [{ url: s.url }] : [], prio: false, details: '', qty: 1,
        status: s.selfGift ? 'reserviert' : 'offen', by: s.selfGift ? s.by : null,
        createdBy: s.by, createdAt: nowIso(), fromSuggestion: true,
      };
      d.wishes.push(w);
      notify(d, s.by, `Dein Vorschlag „${s.title}“ wurde angenommen ✓${s.selfGift ? ' Er liegt schon auf deinem Zettel.' : ''}`, { festId: s.festId });
    });
  },
  rejectSuggestion(id, reason) {
    set((d) => {
      const s = d.suggestions.find((x) => x.id === id);
      s.status = 'rejected'; s.reason = reason; s.decidedAt = nowIso();
      notify(d, s.by, `Dein Vorschlag „${s.title}“ passt leider nicht${reason ? `: ${reason}` : '.'}`);
    });
  },

  /* ---------- Kinder & Familie (Admin) ---------- */
  saveKid(data) {
    set((d) => {
      if (data.id && d.kids.some((k) => k.id === data.id)) Object.assign(d.kids.find((k) => k.id === data.id), data);
      else d.kids.push({ ...data, id: 'k-' + uid() });
    });
  },
  deleteKid(id) {
    set((d) => {
      const festIds = d.feste.filter((f) => f.kidId === id).map((f) => f.id);
      d.kids = d.kids.filter((k) => k.id !== id);
      d.feste = d.feste.filter((f) => f.kidId !== id);
      d.wishes = d.wishes.filter((w) => !festIds.includes(w.festId));
    });
  },
  setRole(memberId, role) {
    set((d) => {
      const m = d.members.find((x) => x.id === memberId);
      m.role = role;
      notify(d, memberId, role === 'admin' ? 'Du bist jetzt Admin 🛠️' : 'Deine Admin-Rechte wurden entfernt');
    });
  },
  removeMember(memberId) {
    set((d) => {
      d.members = d.members.filter((m) => m.id !== memberId);
      d.wishes.forEach((w) => { if (w.by === memberId) { w.by = null; w.status = 'offen'; } });
    });
  },
  renameMember(memberId, name) { set((d) => { d.members.find((m) => m.id === memberId).name = name; }); },
  setSettings(patch) { set((d) => { Object.assign(d.settings, patch); }); },
  markAllRead() {
    set((d) => { myNotifications(d).forEach((n) => { const real = d.notifications.find((x) => x.id === n.id); if (!real.readBy.includes(d.meId)) real.readBy.push(d.meId); }); });
  },
  resetDemo() { state = seed(); save(); emit(); },
};

/* ---------- Bild-Helfer: Foto verkleinern und als Data-URL speichern ---------- */
export function resizeImage(file, max = 360) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/* Shop-Name aus einem Link ableiten */
export function shopName(url) {
  try {
    const h = new URL(url).hostname.replace(/^www\./, '');
    const base = h.split('.').slice(-2, -1)[0] || h;
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch { return 'Link'; }
}
