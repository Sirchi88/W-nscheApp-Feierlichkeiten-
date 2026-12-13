/* Gemeinsame Demo-Logik für alle drei Design-Vorschläge (nur Prototyp, noch ohne Supabase) */
const TODAY = new Date('2026-12-13T12:00:00');

const STATE = {
  me: 'Oma Gabi',
  feste: [
    { id: 'xmas-malia', anlass: 'Weihnachten', kind: 'Malia', datum: '2026-12-24', emoji: '🎄' },
    { id: 'xmas-nele', anlass: 'Weihnachten', kind: 'Nele', datum: '2026-12-24', emoji: '🎄' },
    { id: 'bday-malia', anlass: 'Geburtstag', kind: 'Malia', datum: '2027-03-08', emoji: '🎂', zusatz: 'wird 5' },
    { id: 'ostern-nele', anlass: 'Ostern', kind: 'Nele', datum: '2027-03-28', emoji: '🐣' },
  ],
  wuensche: [
    { id: 1, fest: 'xmas-malia', titel: 'Holz-Puppenhaus', info: 'Mit Möbeln, ca. 60 cm hoch', preis: 89.99, shop: 'Amazon', emoji: '🏡', prio: true, status: 'offen' },
    { id: 2, fest: 'xmas-malia', titel: 'Kinder-Fahrradhelm', info: 'Größe S (48–52 cm), gern rosa', preis: 34.95, shop: 'Decathlon', emoji: '🚲', status: 'reserviert', von: 'Tante Jule' },
    { id: 3, fest: 'xmas-malia', titel: 'Tonies-Figur „Bibi & Tina“', info: 'Folge 1', preis: 16.99, shop: 'Thalia', emoji: '🎧', status: 'offen' },
    { id: 4, fest: 'xmas-malia', titel: 'Bastelset Perlen', info: 'Bügelperlen, Pastellfarben', preis: 12.5, shop: 'Müller', emoji: '📿', status: 'gekauft', von: 'Opa Klaus' },
    { id: 5, fest: 'xmas-malia', titel: 'Winterstiefel', info: 'Größe 28, gefüttert', preis: 49.0, shop: 'Zalando', emoji: '👢', prio: true, status: 'offen' },
    { id: 6, fest: 'xmas-nele', titel: 'Stapelturm Holz', info: 'Regenbogen-Farben', preis: 19.9, shop: 'Amazon', emoji: '🌈', prio: true, status: 'offen' },
    { id: 7, fest: 'xmas-nele', titel: 'Kuschelhase', info: 'Jellycat, mittel', preis: 29.0, shop: 'Jellycat', emoji: '🐰', status: 'reserviert', von: 'Oma Gabi' },
    { id: 8, fest: 'xmas-nele', titel: 'Fühlbuch „Tiere“', info: '', preis: 9.99, shop: 'Thalia', emoji: '📖', status: 'offen' },
    { id: 9, fest: 'bday-malia', titel: 'Laufrad → Fahrrad 16"', info: 'Mit Stützrädern', preis: 199.0, shop: 'Fahrrad XXL', emoji: '🚴‍♀️', prio: true, status: 'offen' },
    { id: 10, fest: 'bday-malia', titel: 'Malkoffer', info: '', preis: 24.99, shop: 'Amazon', emoji: '🎨', status: 'offen' },
    { id: 11, fest: 'ostern-nele', titel: 'Sandspielzeug-Set', info: '', preis: 14.99, shop: 'dm', emoji: '🪣', status: 'offen' },
  ],
};

const fmtEuro = (n) => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const fmtDate = (iso, opts = { day: 'numeric', month: 'long' }) => new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', opts);
const tageBis = (iso) => Math.round((new Date(iso + 'T12:00:00') - TODAY) / 86400000);
const festById = (id) => STATE.feste.find((f) => f.id === id);
const wuenscheVon = (festId) => STATE.wuensche.filter((w) => w.fest === festId);
const meine = () => STATE.wuensche.filter((w) => w.von === STATE.me);
const offenCount = (festId) => wuenscheVon(festId).filter((w) => w.status === 'offen').length;
const meinBudget = () => meine().reduce((s, w) => s + w.preis, 0);

function toggleReserve(id) {
  const w = STATE.wuensche.find((x) => x.id === id);
  if (w.status === 'offen') { w.status = 'reserviert'; w.von = STATE.me; return 'reserviert'; }
  if (w.von === STATE.me && w.status === 'reserviert') { w.status = 'gekauft'; return 'gekauft'; }
  if (w.von === STATE.me && w.status === 'gekauft') { w.status = 'offen'; delete w.von; return 'freigegeben'; }
  return null;
}
function freigeben(id) {
  const w = STATE.wuensche.find((x) => x.id === id);
  w.status = 'offen'; delete w.von;
}

/* Konfetti */
function confetti(x, y, colors) {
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

/* Toast */
function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2400);
}

/* Splash: ca. 1,5 Sekunden, Caro zwinkert, Tippen überspringt */
function runSplash(onDone) {
  const s = document.getElementById('splash');
  if (!s) return onDone();
  let done = false;
  const finish = () => {
    if (done) return; done = true;
    s.classList.add('out');
    onDone();
    setTimeout(() => s.remove(), 700);
  };
  s.addEventListener('click', finish);
  setTimeout(finish, 1500);
}

/* Bottom-Sheet "Vorschlag machen" (Demo) */
function openSheet(festId) {
  const sh = document.getElementById('sheet');
  const sel = sh.querySelector('select');
  sel.innerHTML = STATE.feste.map((f) => `<option value="${f.id}" ${f.id === festId ? 'selected' : ''}>${f.anlass} – ${f.kind}</option>`).join('');
  sh.classList.add('open');
}
function closeSheet() { document.getElementById('sheet').classList.remove('open'); }
function submitSheet(e) {
  e.preventDefault();
  closeSheet();
  toast('Vorschlag an Caro geschickt 💌');
}
