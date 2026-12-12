(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js');

/* ---------- Sprüche ---------- */
const SAYINGS = [
 'Talent ist jetzt auch im Abo erhältlich.', 'Denken war gestern.', 'Fachwissen wird separat verkauft.',
 'Früher musste man dafür noch was können.', 'Endlich professionell überfordert.', 'Kompetenz erfolgreich ausgelagert.',
 'Du bist nicht faul. Du bist automatisiert.', 'Mit Halbwissen und Glasfaser zum Erfolg.', 'Die Idee war von mir. Der Rest ist kompliziert.',
 'Kreativität durch Fremdeinwirkung.', 'Keine Ahnung, aber hochauflösend.', 'Das Internet hat dich nicht gebraucht. Jetzt bist du trotzdem hier.',
 'Fehler machen jetzt andere für dich.', '100 % künstlich. 0 % Verantwortung.', 'Wer braucht Erfahrung, wenn er einen Prompt hat?',
 'Die Zukunft ist da. Sie kostet 19,99 € im Monat.', 'Früher hieß das Abschreiben.', 'Du bist nur einen weiteren Account vom Erfolg entfernt.',
 'Du musst es nicht verstehen. Es muss nur kompilieren.', 'Installiert ist schon halb benutzt.', 'Dein Projektordner hat Hoffnung. Noch.',
 'Ein weiteres Tool löst das bestimmt.', 'Die Anleitung ist da. Niemand wird sie lesen.', 'Heute ein neues Werkzeug, morgen dasselbe Problem.',
 'Version 1.0 deiner Ausrede.', 'Es liegt nicht an dir. Doch, ein bisschen.', 'Open Source: Andere haben gearbeitet, du darfst klicken.',
 'Schneller scheitern, schöner dokumentiert.', 'Der Algorithmus glaubt an dich. Er muss.', 'Lesezeichen sind auch eine Form von Fortschritt.',
 'Jetzt mit noch weniger eigener Leistung.', 'Dein Rechner war so jung und unschuldig.', 'Das hätte eine E-Mail sein können. Jetzt ist es ein Agent.',
 'Qualität, die man dir nicht zugetraut hätte.', 'Gestern Anfänger, heute Anfänger mit Software.', 'Auch Nichtkönnen verdient gutes Werkzeug.',
 'Der Ordner „später ansehen“ lässt grüßen.', 'Wir verleihen. Zurückbringen musst du nichts.', 'Mehr Tabs, weniger Zweifel.',
 'Bitte nicht nach dem Plan fragen.', 'Alles automatisch. Nur die Ausrede nicht.', 'Dein Zukunfts-Ich räumt das auf.',
 'Handgemacht, im Sinne von: von dir angeklickt.', 'Ein Meilenstein. Wohin, ist unklar.'
];
const FOOT = [
 'Für die Richtigkeit deiner Gedanken übernehmen wir keine Haftung.', 'Eigenleistung kann Spuren von Kompetenz enthalten.',
 'Diese Website wurde unter weitgehendem Ausschluss menschlicher Intelligenz entwickelt.', 'Geistiges Eigentum. Geist separat erhältlich.',
 'Keine Gehirnzellen wurden überlastet.', 'Rückgabe der Intelligenz bis Freitag, 18 Uhr.'
];
const SYSTEM = [
 'Dein Selbstvertrauen wurde erfolgreich aktualisiert.', 'Suche nach Motivation läuft. Bisher 0 Treffer.',
 'Ein Gedanke wurde blockiert. Er war eh von jemand anderem.', 'Kaffeestand kritisch. Bitte manuell prüfen.',
 'Backup deiner guten Ideen abgeschlossen: 3 KB.', 'Prozess „bald fange ich an“ läuft seit 41 Tagen.',
 'Kompetenz.exe reagiert nicht.', 'Hinweis: Zugucken zählt nicht als Lernen.'
];
const END = [
 'Das war alles. Gelernt hast du nichts, aber gründlich.', 'Ende der Seite. Ab hier musst du selbst weitermachen.',
 'Du hast bis ganz unten gescrollt. Das ist mehr Ausdauer als erwartet.', 'Hier kommt nichts mehr. Wie nach den meisten Tutorials.'
];
let bag = [];
const draw1 = () => { if (!bag.length) bag = [...SAYINGS].sort(() => Math.random() - .5); return bag.pop(); };
const pick = a => a[Math.random() * a.length | 0];
$$('[data-quip], #saying').forEach(el => {
  if (el.id !== 'saying') el.textContent = draw1(); el.title = 'Klick für den nächsten. Besser wird er nicht.';
  el.addEventListener('click', () => { el.textContent = draw1(); });
});
$('.footquip').textContent = pick(FOOT);
$('.endline').textContent = pick(END);

/* ---------- Speicher (nur lokal) ---------- */
const KEY = 'intelligenzverleih-v1';
const fresh = () => ({ open: [], favs: [], cats: [], ach: {} });
let store = fresh();
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s && typeof s === 'object') for (const k of ['open', 'favs', 'cats']) if (Array.isArray(s[k])) store[k] = s[k];
  if (s && s.ach && typeof s.ach === 'object') store.ach = s.ach;
} catch (e) { /* privater Modus: dann eben vergesslich */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };

/* ---------- Meldungen ---------- */
const toasts = $('.toasts');
function toast(text, head, ms = 5000) {
  const t = document.createElement('div'); t.className = 'toast';
  if (head) { const b = document.createElement('b'); b.textContent = head; t.append(b); }
  t.append(text); toasts.append(t);
  while (toasts.children.length > 3) toasts.firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 450); }, ms);
}

/* ---------- Erfolge ---------- */
const ACH = {
 zehn: ['Alles ausprobiert. Nichts fertig.', '10 verschiedene Werkzeuge geöffnet.'],
 sparfuchs: ['Sparfuchs mit Größenwahn', 'Ausschließlich kostenlose Werkzeuge angezeigt.'],
 betreut: ['Betreutes Denken', 'Ein KI-Werkzeug geöffnet.'],
 faecher: ['Fachkräftemangel behoben', '5 verschiedene Kategorien besucht.'],
 messie: ['Digitaler Messie', '20 Favoriten gespeichert.'],
 ende: ['Restintelligenz aufgebraucht', 'Bis zum Seitenende gescrollt.'],
 selbst: ['Ich kann das auch selbst', 'Den Button „Selbst denken“ betätigt.'],
 darsteller: ['Produktivitätsdarsteller', '25 Werkzeuge geöffnet.'],
 mutig: ['Wagemut ohne Grundlage', 'Trotz Warnung selbst gedacht.'],
 delegiert: ['Führungskraft', 'Das Denken sofort weitergegeben.'],
 leer: ['Visionär', 'Etwas gesucht, das es nicht gibt.'],
 merken: ['Gute Vorsätze', 'Das erste Werkzeug gemerkt.'],
 nacht: ['Nachtschicht ohne Zulage', 'Zwischen 0 und 5 Uhr hier gewesen.'],
 faenger: ['Reflexe wenigstens', 'Den flüchtenden Button erwischt.'],
 antwort: ['Die Antwort', 'Nach 42 gesucht.'],
 neugier: ['Liest auch Waschzettel', 'Fünfmal auf „Gering Digital“ geklickt. Warum?']
};
function unlock(id) {
  if (store.ach[id]) return;
  store.ach[id] = Date.now(); save(); renderAch();
  toast(ACH[id][1], ACH[id][0], 6500);
}
function renderAch() {
  const n = Object.keys(ACH).filter(k => store.ach[k]).length;
  $('.achcount').textContent = n;
  $('.achsum').textContent = `${n} von ${Object.keys(ACH).length}. Auf dem Lebenslauf bitte weglassen.`;
  const list = $('.achlist'); list.textContent = '';
  for (const [id, [name, how]] of Object.entries(ACH)) {
    const li = document.createElement('li'), b = document.createElement('b'), got = !!store.ach[id];
    const secret = id === 'neugier' && !got;
    b.textContent = secret ? '???' : name; li.append(b, secret ? 'Für besonders neugierige Menschen.' : how);
    if (got) li.className = 'got';
    list.append(li);
  }
}
const achbox = $('#achbox');
$$('.trophies').forEach(b => b.addEventListener('click', () => { renderAch(); achbox.showModal(); }));
$('.close', achbox).addEventListener('click', () => achbox.close());
$('.wipe', achbox).addEventListener('click', () => { store = fresh(); save(); renderAch(); renderFavs(); lent(); apply(); });

/* ---------- Selbst denken ---------- */
const thinkbox = $('#thinkbox'), thinktext = $('.thinktext'), thinkDefault = thinktext.textContent;
$$('.think').forEach(b => b.addEventListener('click', () => {
  thinktext.textContent = thinkDefault; $('.boxactions', thinkbox).hidden = false;
  thinkbox.showModal(); unlock('selbst');
}));
$$('[data-think]', thinkbox).forEach(b => b.addEventListener('click', () => {
  if (b.dataset.think === 'risk') {
    unlock('mutig');
    thinktext.textContent = 'Gedacht. 0,4 Sekunden. Persönliche Bestleistung. Bitte jetzt ausruhen.';
    $('.boxactions', thinkbox).hidden = true;
    setTimeout(() => thinkbox.close(), 2600);
  } else {
    unlock('delegiert'); thinkbox.close();
    toast('Vernünftig. Hier sind die zuständigen Ersatzgehirne.');
    filter = 'all'; show('modelle'); jump();
  }
}));
thinkbox.addEventListener('click', e => { if (e.target === thinkbox) thinkbox.close(); });

/* ---------- Schubladen, Suche, Filter ---------- */
const cards = $$('.card'), q = $('.q'), sections = $$('main .cat'), chips = $$('.drawers a'), bar = $('.bar');
const picks = $$('.pick'), scrim = $('.scrim');
function sheet(id) {
  picks.forEach(p => p.setAttribute('aria-expanded', p.dataset.sheet === id));
  $$('.sheet').forEach(s => s.classList.toggle('open', s.id === id));
  scrim.hidden = !id;
}
picks.forEach(p => p.addEventListener('click', () => sheet(p.getAttribute('aria-expanded') === 'true' ? '' : p.dataset.sheet)));
scrim.addEventListener('click', () => sheet(''));
addEventListener('keydown', e => { if (e.key === 'Escape') sheet(''); });
const TITLES = {
 all: 'Quer durch alle Schubladen', 0: 'Für Lau. Genau dein Budget.', 1: 'Für Lau. Die KI zahlst du selbst.',
 2: 'Der erste Fehler ist kostenlos.', 3: 'Kompetenz hat ihren Preis.', fav: 'Werkzeuge, die du irgendwann ganz bestimmt benutzen wirst.'
};
const FIRST = sections[0].id;
const valid = id => id === 'alle' || sections.some(s => s.id === id);
let filter = 'all', query = '', cat = valid(location.hash.slice(1)) ? location.hash.slice(1) : FIRST, emptyTimer, stay;
const norm = s => s.toLowerCase().trim().replace(/\s+/g, ' ');
function apply() {
  const words = norm(query).split(' ').filter(Boolean);
  const global = words.length > 0 || filter === 'fav';   // Suche und Merkliste gehen über alle Schubladen
  const matches = c => (filter === 'all' || (filter === 'fav' ? store.favs.includes(c.dataset.id) : c.dataset.tier === filter))
    && words.every(w => c.dataset.q.includes(w));
  let n = 0;
  for (const s of sections) {
    if (s.id === 'inspiration') { s.hidden = global || filter !== 'all' || !(cat === 'inspiration' || cat === 'alle'); continue; }
    const here = global || cat === 'alle' || cat === s.id;
    let found = 0;
    for (const c of $$('.card', s)) {
      const ok = matches(c);
      if (ok) found++;
      c.hidden = !(ok && here);
    }
    s.hidden = !here || !found;
    if (here) n += found;
    const chip = $(`.drawers a[href="#${s.id}"]`);
    $('b', chip).textContent = found; chip.classList.toggle('leer', !found);
  }
  chips.forEach(a => a.toggleAttribute('aria-current', !global && a.hash === '#' + cat));
  $('.empty').hidden = n > 0 || (!global && cat === 'inspiration' && filter === 'all');
  $('.emptytext').textContent = filter === 'fav' && !store.favs.length ? 'Noch nichts gemerkt. Nicht mal Vorsätze.'
    : global ? 'Selbst die KI weiß nicht, was du willst.' : 'In dieser Schublade ist dafür nichts. Probier „Alle Schubladen“.';
  const title = $('.viewtitle');
  title.hidden = !global && cat !== 'alle'; title.textContent = TITLES[filter];
  $('.catname').textContent = global ? 'Alle (Suche)' : $(`.drawers a[href="#${cat}"] strong`).textContent;
  $('.pricename').textContent = $(`.seg [data-f="${filter === 'fav' ? 'all' : filter}"]`).textContent;
  $('.count').textContent = `${n} von ${cards.length} Werkzeugen`;
  $('.overview .reset').hidden = filter === 'all' && !words.length;
  $$('[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === filter));
  clearTimeout(emptyTimer);
  if (!n && words.length) emptyTimer = setTimeout(() => unlock('leer'), 900);
  tick();
}
const jump = () => $('#werkzeuge').scrollIntoView();
const jumpUp = () => { if ($('#werkzeuge').getBoundingClientRect().top < 0) jump(); };
function setFilter(f) { filter = f; if (f === '0') unlock('sparfuchs'); apply(); }
function reset() { filter = 'all'; query = ''; q.value = ''; apply(); }
function show(id) {
  cat = id; query = ''; q.value = ''; apply();
  history.replaceState(null, '', '#' + id);
  const a = chips.find(x => x.hash === '#' + id), nav = a.parentElement;
  const side = nav.parentElement;   // Liste links nur dann nachführen, wenn sie selbst scrollt
  if (side.scrollHeight > side.clientHeight) side.scrollTo({ top: a.offsetTop - side.clientHeight / 2, behavior: calm ? 'auto' : 'smooth' });
  clearTimeout(stay);
  if (id !== 'alle' && id !== 'inspiration') stay = setTimeout(() => {
    if (!store.cats.includes(id)) { store.cats.push(id); save(); }
    if (store.cats.length >= 5) unlock('faecher');
  }, 800);
}
$$('[data-f]').forEach(b => b.addEventListener('click', () => { sheet(''); setFilter(b.dataset.f); jumpUp(); }));
chips.forEach(a => a.addEventListener('click', e => { e.preventDefault(); sheet(''); show(a.hash.slice(1)); jumpUp(); }));
addEventListener('hashchange', () => { const id = location.hash.slice(1); if (valid(id)) { show(id); jump(); } });
q.addEventListener('input', () => {
  query = q.value; apply(); jumpUp();
  if (query.trim() === '42') { unlock('antwort'); toast('Die Antwort. Nur die Frage fehlt noch.'); }
});
q.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); jump(); }
  if (e.key === 'Escape') { query = ''; q.value = ''; apply(); }
});
$$('.reset').forEach(b => b.addEventListener('click', () => { reset(); jumpUp(); }));

/* ---------- Details zu einem Werkzeug ---------- */
const toolbox = $('#toolbox');
cards.forEach(c => $('.info', c).addEventListener('click', () => {
  $('#tooltitle').textContent = $('h3', c).textContent;
  $('.toolbody').replaceChildren($('template', c).content.cloneNode(true));
  hint($('.toolbody'));
  toolbox.showModal();
}));
$('.close', toolbox).addEventListener('click', () => toolbox.close());
toolbox.addEventListener('click', e => { if (e.target === toolbox) toolbox.close(); });

function renderFavs() {
  $$('.fav').forEach(b => b.setAttribute('aria-pressed', store.favs.includes(b.dataset.fav)));
  $('.favcount').textContent = store.favs.length;
}
$$('.fav').forEach(b => b.addEventListener('click', () => {
  const id = b.dataset.fav, i = store.favs.indexOf(id);
  if (i < 0) { store.favs.push(id); unlock('merken'); } else store.favs.splice(i, 1);
  save(); renderFavs();
  if (store.favs.length >= 20) unlock('messie');
  if (filter === 'fav') apply();
}));

/* ---------- Geöffnete Werkzeuge ---------- */
const lent = () => { $('#lent').textContent = (8742 + store.open.length).toLocaleString('de-DE'); };
function opened(e) {
  const a = e.target.closest('[data-tool]'); if (!a || (e.type === 'auxclick' && e.button !== 1)) return;
  const id = a.dataset.tool;
  if (!store.open.includes(id)) { store.open.push(id); save(); lent(); }
  if (a.dataset.ki === '1') unlock('betreut');
  if (store.open.length >= 10) unlock('zehn');
  if (store.open.length >= 25) unlock('darsteller');
}
document.addEventListener('click', opened);
document.addEventListener('auxclick', opened);

/* ---------- Lichtschein ---------- */
cards.forEach(c => c.addEventListener('pointermove', e => {
  const r = c.getBoundingClientRect();
  c.style.setProperty('--x', e.clientX - r.left + 'px'); c.style.setProperty('--y', e.clientY - r.top + 'px');
}));

/* ---------- Scrollen: Parallax, Restintelligenz ---------- */
const STATES = [[100, 'Eigenständiges Denken möglich'], [75, 'Erste Anzeichen von Bequemlichkeit'], [50, 'Promptabhängigkeit festgestellt'], [25, 'Kompetenz erfolgreich ausgelagert'], [0, 'Vollständig digitalisiert']];
const hero = $('.hero'), scene = $('.scene'), herotext = $('.herotext');
const orbs = $$('.orb'), dock = $('.dock'), top_ = $('.totop');
const meter = $('.meter'), meterNum = $('.meterhead b'), meterFill = $('.meterbar i'), meterText = $('.meter small');
const cv = $('.sky canvas'), cx = cv.getContext('2d');
let W, H, dust = [], mx = 0, my = 0, queued = false, ended = false;
function draw() {
  queued = false; const y = scrollY;
  cx.clearRect(0, 0, W, H);
  for (const p of dust) {
    const py = ((p.y - (calm ? 0 : y * p.z * .35)) % H + H) % H;
    cx.fillStyle = `rgba(240,220,174,${.12 + p.z * .45})`; cx.beginPath(); cx.arc(p.x + mx * p.z * 14, py + my * p.z * 14, p.z * 1.4, 0, 7); cx.fill();
  }
  const max = Math.max(1, document.documentElement.scrollHeight - H), done = Math.min(1, Math.max(0, y / max));
  const rest = Math.round((1 - done) * 100);
  meterNum.textContent = rest + ' %'; meterFill.style.width = rest + '%'; meter.setAttribute('aria-valuenow', rest);
  meterText.textContent = STATES.find(s => rest >= s[0])[1];
  bar.classList.toggle('stuck', bar.getBoundingClientRect().top < 1);
  dock.classList.toggle('show', y > H * .6); top_.classList.toggle('show', y > 300);
  if (!calm && y < hero.offsetHeight) { scene.style.transform = `translate3d(0,${y * .3}px,0)`; herotext.style.opacity = Math.max(0, 1 - y / (hero.offsetHeight * .75)); }
  if (!ended && max > 200 && y > max - 60 && $('#theend').getBoundingClientRect().bottom < H + 40 && filter === 'all' && !query) {
    ended = true; unlock('ende'); toast(pick(END), 'Ende erreicht');
  }
  if (calm) return;
  orbs.forEach(o => o.style.transform = `translate3d(0,${y * o.dataset.speed * .5}px,0)`);
}
function tick() { if (!queued) { queued = true; requestAnimationFrame(draw); } }
function size() {
  const d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0);
  dust = Array.from({ length: Math.min(150, W / 9 | 0) }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random() * .9 + .1 }));
  tick();
}
addEventListener('scroll', tick, { passive: true });
addEventListener('resize', size);
if (!calm) addEventListener('pointermove', e => { mx = e.clientX / W - .5; my = e.clientY / H - .5; tick(); }, { passive: true });
top_.addEventListener('click', () => scrollTo({ top: 0 }));

/* ---------- Der Button, der nicht will ---------- */
const runner = $('.runner');
let flights = 0;
runner.addEventListener('pointerenter', e => {
  if (calm || e.pointerType !== 'mouse' || flights >= 4) { return; }
  flights++;
  const room = Math.max(0, (runner.parentElement.clientWidth - runner.offsetWidth) / 2 - 10);
  const x = (flights % 2 ? 1 : -1) * Math.min(room, 120 + Math.random() * 180);
  runner.style.transform = `translate(${x}px,${(Math.random() - .5) * 60}px)`;
  runner.textContent = ['Nein.', 'Netter Versuch.', 'Du meinst das ernst?', 'Na gut. Komm.'][flights - 1];
});
runner.addEventListener('click', () => {
  if (flights) unlock('faenger');
  toast('Download fehlgeschlagen: Auf diesem Gerät wurde kein Platz für Kompetenz gefunden.', 'Fehler 418');
  runner.style.transform = ''; runner.textContent = 'Nochmal versuchen (zwecklos)'; flights = 0;
});

/* ---------- Kaffeestrahl: fließt laufend, Wellen am Aufprall, kleine Spritzer ---------- */
(() => {
  const el = $('.pourfx'); if (!el) return;
  const ctx = el.getContext('2d'); if (!ctx) return;
  const mq = matchMedia('(max-aspect-ratio: 1/1)');
  const cfgs = {
    quer: { iw: 2400, ih: 1600, box: [1305, 570, 100, 80], s: [1339.5, 587], e: [1357, 644.5], w: 13, clip: 645.2, foam: 1 },
    hoch: { iw: 1296, ih: 2322, box: [244, 827, 145, 116], s: [301, 852], e: [326.5, 935], w: 19, clip: 936.2, foam: 1 }
  };
  let cfg, sc = 1, drops = [], on = true, last = 0, prev = 0;
  const setup = () => {
    cfg = mq.matches ? cfgs.hoch : cfgs.quer;
    const [bx, by, bw, bh] = cfg.box;
    Object.assign(el.style, { left: bx / cfg.iw * 100 + '%', top: by / cfg.ih * 100 + '%', width: bw / cfg.iw * 100 + '%', height: bh / cfg.ih * 100 + '%' });
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pos = (u, t) => {
    const [sx, sy] = cfg.s, [ex, ey] = cfg.e, dx = ex - sx, dy = ey - sy;
    const wob = Math.sin(u * 9 - t * 11) * .3 * Math.pow(u, .7) + Math.sin(u * 17 - t * 7) * .12 * u;
    return [sx + dx * (2 * u - u * u) + wob * cfg.w / 5, sy + dy * (.22 * u + .78 * u * u)];
  };
  const frame = (ms, dt) => {
    const d = Math.min(devicePixelRatio || 1, 2), [bx, by, bw, bh] = cfg.box;
    const W = Math.round(el.clientWidth * d), H = Math.round(el.clientHeight * d);
    if (!W || !H) return;
    if (el.width !== W || el.height !== H) { el.width = W; el.height = H; }
    sc = W / bw;
    ctx.setTransform(sc, 0, 0, sc, -bx * sc, -by * sc);
    ctx.clearRect(bx, by, bw, bh);
    const t = ms / 1000, N = 44, L = [], R = [], P = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, p = pos(u, t), q = pos(Math.min(1, u + .02), t), o = pos(Math.max(0, u - .02), t);
      let nx = -(q[1] - o[1]), ny = q[0] - o[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const w = cfg.w * (1 - .42 * u) * (1 + .1 * Math.sin(u * 26 - t * 17)) / 2;
      P.push(p); L.push([p[0] + nx * w, p[1] + ny * w]); R.push([p[0] - nx * w, p[1] - ny * w]);
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(bx, by, bw, cfg.clip - by); ctx.clip();
    const poly = (k, col) => {
      ctx.beginPath();
      for (let i = 0; i <= N; i++) { const m = P[i]; ctx.lineTo(m[0] + (L[i][0] - m[0]) * k, m[1] + (L[i][1] - m[1]) * k); }
      for (let i = N; i >= 0; i--) { const m = P[i]; ctx.lineTo(m[0] + (R[i][0] - m[0]) * k, m[1] + (R[i][1] - m[1]) * k); }
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    };
    poly(1, '#5b2a0a'); poly(.74, '#9a4c13'); poly(.4, '#d98a35');
    for (let i = 0; i < N; i++) {  /* wandernder Glanz */
      const u = i / N, a = Math.max(0, Math.sin(u * 38 - t * 21)) * .62 * (.5 + .5 * Math.sin(u * 7 + t * 3));
      if (a < .05) continue;
      const m = P[i], n = P[i + 1], k = .16;
      ctx.beginPath(); ctx.moveTo(m[0] + (L[i][0] - m[0]) * k, m[1] + (L[i][1] - m[1]) * k);
      ctx.lineTo(n[0] + (L[i + 1][0] - n[0]) * k, n[1] + (L[i + 1][1] - n[1]) * k);
      ctx.lineTo(n[0] - (n[0] - R[i + 1][0]) * k * .5, n[1] - (n[1] - R[i + 1][1]) * k * .5);
      ctx.lineTo(m[0] - (m[0] - R[i][0]) * k * .5, m[1] - (m[1] - R[i][1]) * k * .5);
      ctx.closePath(); ctx.fillStyle = `rgba(255,214,150,${a})`; ctx.fill();
    }
    const [ex, ey] = cfg.e, g = ctx.createRadialGradient(ex, ey - .6, 0, ex, ey - .6, cfg.w * 1.3);
    g.addColorStop(0, 'rgba(255,196,120,.55)'); g.addColorStop(1, 'rgba(255,196,120,0)');
    ctx.fillStyle = g; ctx.fillRect(ex - cfg.w * 2, ey - cfg.w * 2, cfg.w * 4, cfg.w * 3);
    ctx.lineWidth = .35 * cfg.w / 5;
    if (cfg.foam) {  /* Schaum am Becherrand */
      const fw = cfg.w * .78 * (1 + .1 * Math.sin(t * 13)), ff = ctx.createRadialGradient(ex, ey, 0, ex, ey, fw);
      ff.addColorStop(0, 'rgba(240,176,96,.5)'); ff.addColorStop(1, 'rgba(240,176,96,0)');
      ctx.save(); ctx.translate(ex, ey - .4); ctx.scale(1, .3); ctx.translate(-ex, -ey); ctx.fillStyle = ff; ctx.fillRect(ex - fw, ey - fw, fw * 2, fw * 2); ctx.restore();
    }
    for (let k = 0; !cfg.foam && k < 3; k++) {  /* Wellen auf dem Kaffee */
      const ph = (t * 1.1 + k / 3) % 1, rx = 1.5 + cfg.w * 2.4 * ph;
      ctx.beginPath(); ctx.ellipse(ex, ey + .5, rx, rx * .17, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(232,160,84,${.5 * (1 - ph)})`; ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.rect(bx, by, bw, cfg.clip - by + 1); ctx.clip();
    if (dt) {
      if (Math.random() < dt * 16) drops.push({ x: ex + rnd(-1.2, 1.2) * cfg.w / 5, y: ey - .5, vx: rnd(-16, 16) * cfg.w / 5, vy: -rnd(20, 40) * cfg.w / 5, r: rnd(.4, .85) * cfg.w / 5 });
      drops = drops.filter(p => { p.vy += 150 * cfg.w / 5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.y < ey; });
    }
    ctx.fillStyle = 'rgba(214,132,52,.85)';
    for (const p of drops) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    ctx.restore();
  };
  setup();
  mq.addEventListener('change', () => { setup(); frame(prev, 0); });
  if (calm) { prev = 3200; frame(prev, 0); addEventListener('resize', () => frame(prev, 0)); return; }
  const loop = ms => {
    if (!on) return;
    if (ms - last > 30) { const dt = Math.min((ms - last) / 1000, .1); last = ms; prev = ms; frame(ms, dt); }
    requestAnimationFrame(loop);
  };
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) requestAnimationFrame(loop); }).observe(el);
  requestAnimationFrame(loop);
})();

/* ---------- Dampf: wird laufend berechnet, kein Videoloop, kein Neustart ---------- */
(() => {
  const el = $('.steamfx'), gl = el.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) return;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v; uniform float t;
float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
float strand(float x,float y,float k,float f,float w,float ph){
  vec2 q=vec2(x*4.+k*7.,y*3.2-t*.42-k);
  float c=.5+y*(k*.13+.06)+y*(.12*sin(y*f-t*w+ph)+.055*sin(y*f*2.3-t*w*1.7+ph*2.))+(fbm(q)-.47)*.3*y;
  float d=(x-c)/(.022+.085*y);
  return exp(-d*d)*smoothstep(.22,.72,fbm(vec2(x*5.+k*3.,y*3.8-t*.58+k*5.)));
}
void main(){
  float y=v.y, x=v.x;
  float a=strand(x,y,0.,7.5,1.15,0.)+.8*strand(x,y,-1.,9.5,1.47,2.4)+.65*strand(x,y,1.,6.,.9,4.4);
  float hz=(x-.5-.1*y)/(.1+.22*y);
  a+=.28*exp(-hz*hz)*smoothstep(.35,.75,fbm(vec2(x*4.,y*3.-t*.5)));
  a*=smoothstep(0.,.12,y)*(1.-smoothstep(.4,.97,y));
  a*=smoothstep(0.,.1,x)*(1.-smoothstep(.9,1.,x));
  a=clamp(a*.5,0.,.42);
  gl_FragColor=vec4(vec3(.92,.87,.8)*a,a);
}`));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const t = gl.getUniformLocation(pr, 't');
  let on = true, last = 0;
  const frame = ms => {
    const d = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(el.clientWidth * d), h = Math.round(el.clientHeight * d);
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform1f(t, ms / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  if (calm) { frame(7000); addEventListener('resize', () => frame(7000)); return; }
  const loop = ms => { if (!on) return; if (ms - last > 30) { frame(ms); last = ms; } requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) requestAnimationFrame(loop); }).observe(el);
  requestAnimationFrame(loop);
})();

/* ---------- Kleinigkeiten ---------- */
let pokes = 0;
$('#eyebrow').addEventListener('click', () => { if (++pokes === 5) unlock('neugier'); });
const hints = { '.badge.t0': 'Wirklich kostenlos. Verdächtig, aber wahr.', '.badge.t1': 'Das Werkzeug ist gratis. Das Gehirn dahinter nicht.',
  '.badge.t2': 'Die ersten Schritte sind frei. Dann kommt die Rechnung.', '.badge.t3': 'Hier endet die Großzügigkeit.',
  '.art.off': 'Funktioniert sogar, wenn das Internet streikt. Du vermutlich nicht.', '.art.web': 'Läuft auf fremden Rechnern. Wie dein Plan.' };
function hint(root) { for (const [sel, text] of Object.entries(hints)) $$(sel, root).forEach(el => el.title = el.dataset.long ? `${el.dataset.long}. ${text}` : text); }
hint(document);

addEventListener('error', e => {
  if (e.target && e.target.classList && e.target.classList.contains('logo')) {
    const tile = e.target.parentElement; tile.classList.add('ohne'); tile.title = 'Das hätte eine KI besser hinbekommen.'; e.target.remove();
  } else if (e.message) toast('Das hätte eine KI besser hinbekommen.', 'Fehler beim Laden');
}, true);
document.addEventListener('click', e => {
  const b = e.target.closest('.copy'); if (!b) return;
  const done = () => { b.textContent = 'Kopiert'; setTimeout(() => { b.textContent = 'Kopieren'; }, 1400); };
  try { navigator.clipboard.writeText(b.dataset.copy).then(done, done); } catch { done(); }
});
$$('img.logo').forEach(i => { if (i.complete && i.src && !i.naturalWidth && i.loading !== 'lazy') { i.parentElement.classList.add('ohne'); i.remove(); } });

// gelegentliche Systemmeldung: höchstens drei pro Besuch, nie über einem Dialog
let sys = 0;
const sysTimer = setInterval(() => {
  if (document.hidden || thinkbox.open || achbox.open || scrollY < 300) return;
  toast(pick(SYSTEM), 'Systemmeldung', 5500);
  if (++sys >= 3) clearInterval(sysTimer);
}, 75000);

// Ladebildschirm: einmal pro Sitzung, blockiert keine Klicks
let seen = false;
try { seen = sessionStorage.getItem(KEY) === '1'; sessionStorage.setItem(KEY, '1'); } catch (e) {}
if (!seen && !calm) {
  const l = document.createElement('div'); l.className = 'loader'; l.setAttribute('aria-hidden', 'true');
  l.textContent = 'Menschliches Denken wird umgangen …'; document.body.append(l);
  setTimeout(() => { l.classList.add('out'); setTimeout(() => l.remove(), 500); }, 750);
}

renderFavs(); renderAch(); lent(); apply(); size();
// Nachtschicht erst melden, wenn niemand mehr das Titelbild ansieht
if (new Date().getHours() < 5) addEventListener('scroll', function night() {
  if (scrollY < innerHeight * .6) return;
  removeEventListener('scroll', night); unlock('nacht');
}, { passive: true });
})();
