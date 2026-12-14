/*
 * Datenhaltung von Wunschwerk – gemeinsame Daten über Supabase.
 * Die Oberfläche liest alles über useStore(); Änderungen laufen über `actions`.
 * Nach jeder Änderung (auch von anderen Familienmitgliedern, per Realtime) wird neu geladen.
 */
import { useSyncExternalStore } from 'react';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

/* ---------- Datumshelfer ---------- */
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export function easterSunday(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
export const daysUntil = (iso) => Math.round((new Date(iso + 'T12:00:00') - new Date(todayIso() + 'T12:00:00')) / 86400000);
export const ageOn = (birthday, iso) => {
  if (!birthday) return null;
  const b = new Date(birthday + 'T12:00:00'), d = new Date(iso + 'T12:00:00');
  let age = d.getFullYear() - b.getFullYear();
  if (d.getMonth() < b.getMonth() || (d.getMonth() === b.getMonth() && d.getDate() < b.getDate())) age--;
  return age;
};
export const fmtDate = (iso, opts = { day: 'numeric', month: 'long' }) => new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', opts);
export const fmtEuro = (n) => (n == null || n === '' || isNaN(n) ? '' : Number(n).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }));
export const ANLAESSE = { Geburtstag: '🎂', Weihnachten: '🎄', Ostern: '🐣', Nikolaus: '🎅', Einschulung: '🎒', Sonstiges: '🎁' };

/* ---------- Zustand ---------- */
const SPLASH_KEY = 'wunschwerk:splash';
const empty = {
  status: 'loading', // loading | signedOut | needsJoin | ready
  session: null, meId: null, myPinSet: false,
  members: [], kids: [], feste: [], wishes: [], suggestions: [], notes: {}, notifications: [],
  settings: { festTabs: true, autoFeste: true, reminderDays: [14, 3], inviteCode: '', winkEnabled: true, dismissedAuto: [] },
};
let state = { ...empty, splash: readSplashCache() };
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const patch = (p) => { state = { ...state, ...p }; emit(); };

export const getState = () => state;
export function useStore(selector = (s) => s) {
  const s = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
  return selector(s);
}

function readSplashCache() {
  try { return JSON.parse(localStorage.getItem(SPLASH_KEY)) || {}; } catch { return {}; }
}
async function toDataUrl(url) {
  const blob = await (await fetch(url)).blob();
  return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
}
/* Familienfoto + Zwinker-Bild lokal merken, damit der Startbildschirm sofort (auch offline) erscheint */
async function cacheSplash(settings) {
  try {
    const cache = readSplashCache();
    const next = { photoPath: settings.familyPhotoPath || null, winkPath: settings.winkPath || null, winkEnabled: settings.winkEnabled };
    if (next.photoPath !== cache.photoPath) next.photo = settings.familyPhoto ? await toDataUrl(settings.familyPhoto) : null; else next.photo = cache.photo;
    if (next.winkPath !== cache.winkPath) next.wink = settings.winkUrl ? await toDataUrl(settings.winkUrl) : null; else next.wink = cache.wink;
    localStorage.setItem(SPLASH_KEY, JSON.stringify(next));
    patch({ splash: next });
  } catch (e) { console.warn('Startfoto nicht gespeichert', e); }
}

/* ---------- Fehler an die Oberfläche melden ---------- */
function fail(error) {
  const msg = error?.message || String(error);
  window.dispatchEvent(new CustomEvent('ww-error', { detail: msg }));
  throw error;
}
const ok = ({ data, error }) => { if (error) fail(error); return data; };

/* ---------- Laden ---------- */
const DEFAULT_KID_PHOTOS = { malia: 'bilder/malia.jpg', nele: 'bilder/nele.jpg' };
const mapKid = (k, urls) => ({
  id: k.id, name: k.name, birthday: k.birthday, photoPath: k.photo_path,
  photo: (k.photo_path && urls[k.photo_path]) || DEFAULT_KID_PHOTOS[(k.name || '').trim().toLowerCase()] || null,
});
const mapFest = (f) => ({ id: f.id, kidId: f.kid_id, anlass: f.anlass, title: f.title, datum: f.datum, note: f.note, auto: f.auto, archived: f.archived });
export const mapWish = (w) => ({
  id: w.id, festId: w.fest_id, title: w.title, desc: w.descr || '', details: w.details || '', qty: w.qty || 1,
  price: w.price == null ? null : Number(w.price), links: w.links || [], prio: !!w.prio, emoji: w.emoji, image: w.image,
  status: w.status, by: w.reserved_by, createdBy: w.created_by, createdAt: w.created_at, fromSuggestion: w.from_suggestion,
});
const mapSugg = (x) => ({
  id: x.id, festId: x.fest_id, by: x.by_id, title: x.title, url: x.url, price: x.price == null ? null : Number(x.price),
  note: x.note, selfGift: x.self_gift, status: x.status, reason: x.reason, createdAt: x.created_at,
});

let loading = null;
let reloadAgain = false;
export async function reload() {
  if (loading) { reloadAgain = true; return loading; }
  loading = (async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { patch({ ...empty, status: 'signedOut', splash: state.splash }); return; }
    const { data: dev } = await supabase.from('member_devices').select('member_id').eq('auth_uid', session.user.id).maybeSingle();
    if (!dev) { patch({ status: 'needsJoin', session, meId: null }); return; }
    const uid = dev.member_id;
    const [pinSet, members, kids, feste, wishes, suggestions, notes, notifs, reads, settings] = await Promise.all([
      supabase.rpc('my_pin_set'),
      supabase.from('members').select('*').order('created_at'),
      supabase.from('kids').select('*').order('created_at'),
      supabase.from('feste').select('*').order('datum'),
      supabase.from('wishes').select('*').order('created_at'),
      supabase.from('suggestions').select('*').order('created_at'),
      supabase.from('notes').select('*'),
      supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('notification_reads').select('notification_id'),
      supabase.from('settings').select('*').eq('id', 1).maybeSingle(),
    ]);
    for (const r of [members, kids, feste, wishes, suggestions, notes, notifs, reads, settings]) if (r.error) fail(r.error);
    const st = settings.data || {};
    const paths = [...kids.data.map((k) => k.photo_path), st.family_photo_path, st.wink_path].filter(Boolean);
    const urls = {};
    if (paths.length) {
      const { data: signed } = await supabase.storage.from('photos').createSignedUrls(paths, 60 * 60 * 24 * 7);
      (signed || []).forEach((x) => { if (x.signedUrl) urls[x.path] = x.signedUrl; });
    }
    const readSet = new Set(reads.data.map((r) => r.notification_id));
    const settingsMapped = {
      autoFeste: st.auto_feste, reminderDays: st.reminder_days || [], inviteCode: st.invite_code,
      familyPhotoPath: st.family_photo_path, familyPhoto: urls[st.family_photo_path] || null,
      winkPath: st.wink_path, winkUrl: urls[st.wink_path] || null, winkEnabled: st.wink_enabled, dismissedAuto: st.dismissed_auto || [],
      festTabs: st.fest_tabs !== false,
    };
    patch({
      status: 'ready', session, meId: uid, myPinSet: !!pinSet.data,
      members: members.data,
      kids: kids.data.map((k) => mapKid(k, urls)),
      feste: feste.data.map(mapFest),
      wishes: wishes.data.map(mapWish),
      suggestions: suggestions.data.map(mapSugg),
      notes: Object.fromEntries(notes.data.map((n) => [`${uid}:${n.wish_id}`, n.text])),
      notifications: notifs.data.map((n) => ({ id: n.id, to: n.to_target, text: n.text, at: n.created_at, from: n.from_id, festId: n.fest_id, link: n.link, readBy: readSet.has(n.id) ? [uid] : [] })),
      settings: settingsMapped,
    });
    cacheSplash(settingsMapped);
  })();
  try { await loading; } finally {
    loading = null;
    if (reloadAgain) { reloadAgain = false; reload(); }
  }
}

/* Start: Sitzung prüfen, Automatik anstoßen, live auf Änderungen hören */
let channel = null;
let debounce = null;
export async function start() {
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') setTimeout(() => boot(), 0);
  });
  await boot();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state.status === 'ready') reload(); });
}
async function boot() {
  await reload();
  if (state.status === 'ready') {
    await supabase.rpc('run_automations');
    await reload();
    if (!channel) {
      channel = supabase.channel('ww-live')
        .on('postgres_changes', { event: '*', schema: 'public' }, () => { clearTimeout(debounce); debounce = setTimeout(reload, 300); })
        .subscribe();
    }
  } else if (channel) { supabase.removeChannel(channel); channel = null; }
}

/* ---------- Abgeleitete Werte ---------- */
export const me = (s = state) => s.members.find((m) => m.id === s.meId) || null;
export const isAdmin = (s = state) => me(s)?.role === 'admin';
export const memberName = (id, s = state) => s.members.find((m) => m.id === id)?.name || 'Jemand';
export const kidById = (id, s = state) => s.kids.find((k) => k.id === id);
export const festById = (id, s = state) => s.feste.find((f) => f.id === id);
export const wishesOf = (festId, s = state) => s.wishes.filter((w) => w.festId === festId);
export const openCount = (festId, s = state) => wishesOf(festId, s).filter((w) => w.status === 'offen').length;
export const activeFeste = (s = state) => s.feste.filter((f) => !f.archived).sort((a, b) => a.datum.localeCompare(b.datum) || (kidById(a.kidId, s)?.name || '').localeCompare(kidById(b.kidId, s)?.name || ''));
export const archivedFeste = (s = state) => s.feste.filter((f) => f.archived).sort((a, b) => b.datum.localeCompare(a.datum));
export function festTitle(f, s = state, kidOverride) {
  const kid = kidOverride || kidById(f.kidId, s);
  if (f.anlass === 'Geburtstag') {
    const age = ageOn(kid?.birthday, f.datum);
    return { main: kid?.name || 'Geburtstag', sub: age != null ? `wird ${age}` : 'Geburtstag' };
  }
  return { main: f.title || f.anlass, sub: kid?.name || '' };
}
export const festEmoji = (f) => ANLAESSE[f.anlass] || '🎁';
export const myWishes = (s = state) => s.wishes.filter((w) => w.by === s.meId);
export const pendingSuggestions = (s = state) => s.suggestions.filter((x) => x.status === 'pending');
export const myNotifications = (s = state) => s.notifications.filter((n) => n.from !== s.meId);
export const unreadCount = (s = state) => myNotifications(s).filter((n) => !n.readBy.includes(s.meId)).length;

/* ---------- Hilfen ---------- */
async function ensureSession() {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) return session;
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) fail(/anonymous/i.test(error.message) ? new Error('Anonyme Anmeldung ist in Supabase noch ausgeschaltet') : error);
  return data.session;
}
const kidName = (festId) => kidById(festById(festId)?.kidId)?.name || '';
const notify = (to, text, extra = {}) => supabase.from('notifications').insert({ to_target: to, text, fest_id: extra.festId || null, link: extra.link || null });
function dataUrlToBlob(dataUrl) {
  const [head, b64] = dataUrl.split(',');
  const mime = head.match(/:(.*?);/)[1];
  const bin = atob(b64); const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
async function uploadPhoto(name, dataUrlOrFile) {
  const body = typeof dataUrlOrFile === 'string' ? dataUrlToBlob(dataUrlOrFile) : dataUrlOrFile;
  const ext = (body.type || '').includes('png') ? 'png' : 'jpg';
  const path = `${name}-${Date.now()}.${ext}`;
  ok(await supabase.storage.from('photos').upload(path, body, { contentType: body.type || 'image/jpeg', upsert: true }));
  return path;
}
const wishRow = (d) => ({
  fest_id: d.festId, title: d.title, descr: d.desc || null, details: d.details || null, qty: Number(d.qty) || 1,
  price: d.price === '' || d.price == null ? null : d.price, links: d.links || [], prio: !!d.prio, emoji: d.emoji || null, image: d.image || null,
});
async function after(p) { const r = await p; await reload(); return r; }

/* ---------- Link-Vorschau: Produktbild/Titel/Preis zu einem Shop-Link ----------
   Erst über Supabase (link_preview), sonst über den freien Dienst microlink.io. Fehler bleiben still. */
const previewCache = new Map();
export async function linkPreview(url) {
  if (!/^https?:\/\/[^/]+\.[a-z]{2,}/i.test(url || '')) return {};
  if (previewCache.has(url)) return previewCache.get(url);
  let res = {};
  try {
    const { data, error } = await supabase.rpc('link_preview', { p_url: url });
    if (!error && data) res = data;
  } catch { /* noch nicht eingerichtet */ }
  if (!res.image) {
    try {
      const r = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`);
      const j = await r.json();
      if (j?.status === 'success') {
        res = {
          image: res.image || j.data?.image?.url || undefined,
          title: res.title || j.data?.title || undefined,
          price: res.price,
        };
      }
    } catch { /* offline oder Limit erreicht */ }
  }
  previewCache.set(url, res);
  return res;
}

/* ---------- Aktionen ---------- */
export const actions = {
  /* Anmeldung ohne E-Mail: anonyme Sitzung pro Gerät + Verknüpfung mit einer Person */
  async roster(code) {
    await ensureSession();
    return ok(await supabase.rpc('family_roster', { p_code: code || null }));
  },
  async join(name, code, pin) {
    await ensureSession();
    ok(await supabase.rpc('join_family', { p_code: code || null, p_name: name.trim() }));
    if (pin) ok(await supabase.rpc('set_my_pin', { p_pin: pin }));
    await boot();
  },
  async claim(code, memberId, pin) {
    await ensureSession();
    ok(await supabase.rpc('claim_member', { p_code: code || null, p_member: memberId, p_pin: pin || null }));
    await boot();
  },
  async logout() {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) await supabase.from('member_devices').delete().eq('auth_uid', session.user.id);
    patch({ ...empty, status: 'needsJoin', session, splash: state.splash });
  },
  async setPin(pin) {
    ok(await supabase.rpc('set_my_pin', { p_pin: pin || '' }));
    await reload();
  },

  /* Reservieren */
  reserve: (id) => after(supabase.rpc('reserve_wish', { p_wish: id }).then(ok)),
  setBought: (id, bought) => after(supabase.rpc('set_bought', { p_wish: id, p_bought: bought }).then(ok)),
  release: (id) => after(supabase.rpc('release_wish', { p_wish: id }).then(ok)),
  setNote: (wishId, text) => after(supabase.from('notes').upsert({ member_id: state.meId, wish_id: wishId, text }).then(ok)),

  /* Wünsche */
  async saveWish(d) {
    if (d.id) ok(await supabase.from('wishes').update(wishRow(d)).eq('id', d.id));
    else {
      ok(await supabase.from('wishes').insert({ ...wishRow(d), created_by: state.meId }));
      await notify('all', `Neuer Wunsch für ${kidName(d.festId)}: „${d.title}“ ✨`, { festId: d.festId });
    }
    await reload();
  },
  deleteWish: (id) => after(supabase.from('wishes').delete().eq('id', id).then(ok)),

  /* Feste */
  async saveFest(d) {
    const row = { kid_id: d.kidId, anlass: d.anlass, title: d.anlass === 'Sonstiges' ? d.title : null, datum: d.datum, note: d.note || null };
    let id = d.id;
    if (id) ok(await supabase.from('feste').update(row).eq('id', id));
    else {
      id = ok(await supabase.from('feste').insert(row).select('id').single()).id;
      const kid = kidById(d.kidId);
      await notify('all', `Neues Fest: ${d.anlass === 'Sonstiges' ? d.title : d.anlass} für ${kid?.name || ''} am ${fmtDate(d.datum)} 🎉`, { festId: id });
    }
    await reload();
    return id;
  },
  async deleteFest(id) {
    const f = festById(id);
    if (f?.auto) ok(await supabase.from('settings').update({ dismissed_auto: [...state.settings.dismissedAuto, `${f.kidId}|${f.anlass}|${f.datum}`] }).eq('id', 1));
    ok(await supabase.from('feste').delete().eq('id', id));
    await reload();
  },
  archiveFest: (id, archived = true) => after(supabase.from('feste').update({ archived, archived_at: archived ? new Date().toISOString() : null }).eq('id', id).then(ok)),
  async carryOver(fromId, toId) {
    const open = wishesOf(fromId).filter((w) => w.status === 'offen');
    if (open.length) ok(await supabase.from('wishes').insert(open.map((w) => ({ ...wishRow({ ...w, festId: toId }), created_by: state.meId }))));
    await reload();
    return open.length;
  },

  /* Vorschläge */
  async suggest(d) {
    ok(await supabase.from('suggestions').insert({ fest_id: d.festId, by_id: state.meId, title: d.title, url: d.url || null, price: d.price ?? null, note: d.note || null, self_gift: !!d.selfGift }));
    await notify('admins', `${memberName(state.meId)} schlägt „${d.title}“ vor 💡`, { link: 'freigaben' });
    await reload();
  },
  async acceptSuggestion(id) {
    await after(supabase.rpc('decide_suggestion', { p_id: id, p_accept: true }).then(ok));
    // Neuer Wunsch aus dem Vorschlag: Produktbild vom Link nachladen
    const w = state.wishes.find((x) => x.fromSuggestion === id);
    const url = w?.links?.[0]?.url;
    if (w && !w.image && url) {
      const p = await linkPreview(url);
      if (p.image) await after(supabase.from('wishes').update({ image: p.image }).eq('id', w.id).then(ok));
    }
  },
  rejectSuggestion: (id, reason) => after(supabase.rpc('decide_suggestion', { p_id: id, p_accept: false, p_reason: reason || null }).then(ok)),

  /* Kinder */
  async saveKid(d) {
    const row = { name: d.name, birthday: d.birthday || null };
    let id = d.id;
    if (id) ok(await supabase.from('kids').update(row).eq('id', id));
    else id = ok(await supabase.from('kids').insert(row).select('id').single()).id;
    if (d.photo && d.photo.startsWith('data:')) {
      const path = await uploadPhoto(`kind-${id}`, d.photo);
      ok(await supabase.from('kids').update({ photo_path: path }).eq('id', id));
    }
    await supabase.rpc('run_automations');
    await reload();
  },
  deleteKid: (id) => after(supabase.from('kids').delete().eq('id', id).then(ok)),

  /* Familie */
  async setRole(memberId, role) {
    ok(await supabase.from('members').update({ role }).eq('id', memberId));
    await notify(memberId, role === 'admin' ? 'Du bist jetzt Admin 🛠️' : 'Deine Admin-Rechte wurden entfernt');
    await reload();
  },
  async removeMember(memberId) {
    ok(await supabase.from('wishes').update({ status: 'offen', reserved_by: null, reserved_at: null }).eq('reserved_by', memberId));
    ok(await supabase.from('members').delete().eq('id', memberId));
    await reload();
  },

  /* Einstellungen */
  async setSettings(p) {
    const row = {};
    if ('autoFeste' in p) row.auto_feste = p.autoFeste;
    if ('reminderDays' in p) row.reminder_days = p.reminderDays;
    if ('winkEnabled' in p) row.wink_enabled = p.winkEnabled;
    if ('festTabs' in p) row.fest_tabs = p.festTabs;
    if (p.familyPhotoFile) row.family_photo_path = await uploadPhoto('familie', p.familyPhotoFile);
    if (p.winkFile) row.wink_path = await uploadPhoto('zwinkern', p.winkFile);
    if ('winkPath' in p) row.wink_path = p.winkPath;
    ok(await supabase.from('settings').update(row).eq('id', 1));
    if ('autoFeste' in p) await supabase.rpc('run_automations');
    await reload();
  },
  async newInviteCode() {
    const code = crypto.randomUUID().replace(/-/g, '');
    ok(await supabase.from('settings').update({ invite_code: code }).eq('id', 1));
    await reload();
  },
  async markAllRead() {
    const unread = myNotifications().filter((n) => !n.readBy.includes(state.meId));
    if (!unread.length) return;
    await supabase.from('notification_reads').upsert(unread.map((n) => ({ notification_id: n.id, member_id: state.meId })));
    await reload();
  },
};

/* ---------- Bild-Helfer ---------- */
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
export function shopName(url) {
  try {
    const h = new URL(url).hostname.replace(/^www\./, '');
    const base = h.split('.').slice(-2, -1)[0] || h;
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch { return 'Link'; }
}
