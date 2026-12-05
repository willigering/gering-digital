'use strict';
/* Last Flight – Spiellogik, Darstellung, Oberfläche */
const CFG = {
  LAUNCH_SPEED: 65, VCAP: 85, CRUISE_SPEED: 165, ICE_WATER: 30, CELL_POWER: 35, METAL_HULL: 8,
  FUEL_WATER: 5, FUEL_POWER: .9, WATER_CAP: 200,
  DT_G: .34, DP_G: .2, DT_F: .3, DP_F: .35, LAUNCH_POWER: 20, LEG: 10, D0: 1750, DGROW: 1.15, SENSE: 6000
};
const ICE_FUEL = CFG.ICE_WATER / CFG.FUEL_WATER;
const cv = $('#game'), ctx = cv.getContext('2d');
let W = innerWidth, H = innerHeight, dpr = 1;
let G = null, overlay = 'menu', manual = false, lastT = 0, introPage = 0, hudT = 0, animT = 0;
const cam = { x: 0, y: 0, zoom: 1, shake: 0, snap: true, shift: 0 };
const bg = { t1: makeStarTile(512, 90, 1, 2, '200,190,255'), t2: makeStarTile(512, 50, 2, 2, '230,220,255'), t3: makeStarTile(512, 22, 3, 3, '255,255,255'), cs: makeColorStarTile(512, 34, 9) };
const shoots = [];
const VERSION = 'v0.39 · 05.12.2026';
let lastRun = null;

/* ---------- Raketenwerte ---------- */
function rstats(r) { const u = r.up || {}, m = 1 + .12 * (r.tanks + r.hull) + .1 * r.engine; return { m, a: 36 * (1 + .3 * r.engine) * (u.ion ? 1.25 : 1) / m, burn: 7 * (u.ion ? .8 : 1), cap: 40 + 32 * (r.tanks - 1) + (r.bonusCap || 0) }; }
const landReserve = r => Math.ceil(7 + 1.5 * rstats(r).m);
// Eine Rundungslogik für HUD, Startprüfung und Meldungen: angezeigt wird immer der abgerundete Wert, geprüft wird gegen denselben Wert
const fuelU = v => Math.floor(v + 1e-6);
const launchMin = r => landReserve(r) + 13;
const spdU = v => Math.round(v);
const orbitOK = sp => spdU(sp) <= CFG.VCAP;
function syncRocket(r) {
  const key = r.tanks + ':' + r.hull + ':' + r.engine + ':' + r.qc + ':' + tankFillsQ(r).join(',') + ':' + Object.keys(r.up || {}).join('');
  if (r.skey !== key) { r.skey = key; r.sprite = null; }
}

/* ---------- Bauen (Schweißen): die Rakete wächst Schritt für Schritt ---------- */
const MAXLVL = 20, STEP_T = .9;
const capLvl = () => Math.min(MAXLVL, 4 + 3 * (G.planets.length - 1) + (resEff('fab') || 0));
const stepCost = r => ({ metal: 4 + Math.floor(r.lvl / 2), water: 2 + Math.floor(r.lvl / 3), power: 4 + Math.floor(r.lvl / 2) });
function growRocket(r) {
  r.lvl++; r.parts.push({ t: 'tank', q: ++r.qc }); r.tanks++;
  r.engine = Math.min(4, Math.floor(r.lvl / 4)); r.sprite = null; syncRocket(r);
}
function buildCheck() {
  const r = G.rocket, c = stepCost(r), miss = [];
  if (r.lvl >= MAXLVL) return { ok: false, bad: ['Maximale Größe erreicht'], miss, c };
  if (r.lvl >= capLvl()) return { ok: false, bad: ['Größer geht erst nach der nächsten Landung (oder mit Werkstatt)'], miss, c };
  if (G.inv.metal < c.metal) miss.push((c.metal - G.inv.metal) + ' Metall');
  if (G.water < c.water + 1) miss.push(Math.ceil(c.water + 1 - G.water) + ' Wasser');
  if (G.power < c.power + CFG.LAUNCH_POWER + 2) miss.push(Math.ceil(c.power + CFG.LAUNCH_POWER + 2 - G.power) + ' Strom');
  return { ok: !miss.length, bad: miss.length ? ['fehlt: ' + miss.join(', ')] : [], miss, c };
}
// Wirkung der nächsten Tankstufe (für die Anzeige an der Rakete)
function upgradeEffect() {
  const r = G.rocket, lv = r.lvl + 1, nr = { ...r, lvl: lv, tanks: r.tanks + 1, engine: Math.min(4, Math.floor(lv / 4)) }, s0 = rstats(r), s1 = rstats(nr);
  return { cap0: s0.cap, cap1: s1.cap, res0: landReserve(r), res1: landReserve(nr), eng: nr.engine > r.engine, km0: reachFor(r, s0.cap), km1: reachFor(nr, s1.cap) };
}
const kmR = v => fmt(Math.round(v / 100) * 100);

/* ---------- Spielstart ---------- */
function curP() { return G.planets[G.cur]; }
const HOME_RES = { ice: 38, metal: 38, cells: 13 };
function makeRun(pos = { x: 0, y: 0 }, pal = 0, seedIn) {
  const seed = seedIn != null ? seedIn | 0 : (Math.random() * 1e9) | 0;
  const p = makePlanet({ index: 0, seed, kind: 'balanced', R0: 240, pal, pos, res: { ...HOME_RES }, first: true });
  p.modules = [{ type: 'hab' }, { type: 'lab' }]; p.padAng = -PI / 2; setupBase(p, -PI / 2);
  const homeDesc = { id: 'home', seed, kind: 'balanced', R0: 240, pal, x: pos.x, y: pos.y, res: { ...HOME_RES }, core: true, reward: 'tank' };
  p.grav = 1; p.id = 'home'; p.desc = homeDesc; p.visited = true; p.reward = 'tank';
  const world = makeWorld(seed, pos, homeDesc);
  const run = {
    seed, time: 0, phase: 'ground', research: {}, machines: 1, det: false, detD: 0, detHit: null, inv: { ice: 0, metal: 12, cells: 3, gold: 0, rare: 0 }, thirst: 90, water: 30, power: 75, hull: 72,
    rocket: { up: {}, lvl: 0, tanks: 1, hull: 1, engine: 0, bonusCap: 0, parts: [{ t: 'tank', q: 0 }, { t: 'hull', q: 0 }], qc: 0, fuel: 8, pos: { ...pos }, vel: { x: 0, y: 0 }, rot: 0, leg: 1, flame: 0 },
    planets: [p], cur: 0, world, field: [], haz: [], mission: null, weld: { p: 0 },
    player: { ang: -PI / 2 + .62, dir: 1, walk: 0, t: 0, mine: 0, r: 240, lock: 0, vis: 1, tgt: null },
    parts: [], texts: [], debris: [], stats: { dist: 0, mined: 0, built: 0, cleared: 0, wrecks: 0, bohr: 0, left: 0, longHop: 0 }, trail: [{ ...pos }], paths: [], curPath: [], flight: null, landing: null, launch: null,
    map: false, over: null, warned: {}, sT: 0, acc: { fuel: 0, sup: 0, drink: 0 }, strandTimer: 0
  };
  world.homePlanet = p; finCore(world);
  run.stats.bonus = 0; run.mission = newMission(0);
  run.player.r = surfAt(p, run.player.ang);
  refreshActive(run, pos.x, pos.y);
  syncRocket(run.rocket); return run;
}
function newGame(seed) {
  G = makeRun(undefined, undefined, seed); cam.snap = true;
}

/* ---------- Welt: Startgebiet („altes Sternenfeld“) + endlos nachwachsende Sektoren ----------
   Alles wird aus dem Startwert des Laufs und der Sektorposition berechnet (natSector ist eine reine Funktion).
   Ein Sektor wird genau einmal fertig erzeugt (finSector) und bleibt danach samt Abbauzustand im Lauf erhalten. */
const SEC = 14000, CORE_R = 20500;
const STAR_T = [
  { c: ['#fffbe0', '#ffd45a', '#ff8a2a', '255,170,70'], core: [150, 250], fl: 8, sp: 7, ray: 0, pf: 1 },
  { c: ['#ffe9d0', '#ff9a6a', '#d83a2a', '255,110,80'], core: [270, 380], fl: 5, sp: 11, ray: 0, pf: .6 },
  { c: ['#ffffff', '#cfe6ff', '#7fb0ff', '150,190,255'], core: [120, 200], fl: 12, sp: 0, ray: 9, pf: 1.6 },
  { c: ['#fff2d8', '#ffb85a', '#d9701f', '255,150,60'], core: [170, 270], fl: 6, sp: 4, ray: 0, pf: .8 },
  { c: ['#f4e6ff', '#c28cff', '#6a2fc0', '190,130,255'], core: [90, 150], fl: 14, sp: 0, ray: 5, pf: 3.2 },
  { c: ['#eaffe0', '#9be86a', '#3a9a3a', '140,230,110'], core: [140, 230], fl: 4, sp: 9, ray: 0, pf: 1.2 }
];
const BODY_KINDS = ['ice', 'metal', 'balanced', 'ice', 'metal', 'cells', 'gold', 'rare', 'gold', 'rare'];
const seedOf = (s, a, b) => Math.floor(hash2(a | 0, b | 0, s | 0) * 4294967296) | 0;
const strHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h | 0; };
function bodyRes(kind, sc, rich, rnd) {
  const res = kind === 'ice' ? { ice: 52, metal: 26, cells: 14 } : kind === 'metal' ? { ice: 22, metal: 60, cells: 14, gold: 6 } : kind === 'cells' ? { ice: 26, metal: 30, cells: 34 } : kind === 'gold' ? { ice: 16, metal: 22, cells: 10, gold: 34 } : kind === 'rare' ? { ice: 16, metal: 22, cells: 10, rare: 30 } : { ice: 38, metal: 38, cells: 16, gold: 3, rare: 3 };
  for (const k in res) res[k] = Math.max(2, Math.round(res[k] * sc * rich * (.65 + rnd() * .8)));
  // Mindestvorrat: jede Welt erlaubt (mit Geduld) einen eigenen Weiterflug
  res.ice = Math.max(res.ice, 14); res.metal = Math.max(res.metal, 8); res.cells = Math.max(res.cells, 9);
  return res;
}
function mkDesc(rnd, o) {
  const kind = o.kind || (o.meteor ? ['metal', 'gold', 'rare', 'rare', 'gold', 'ice'][Math.floor(rnd() * 6)] : BODY_KINDS[Math.floor(rnd() * BODY_KINDS.length)]);
  const rich = Math.exp(Math.log(.32) + rnd() * (Math.log(3) - Math.log(.32))), res = o.res || bodyRes(kind, o.R0 / 240, rich, rnd);
  const tr = o.meteor ? 1 : rnd(), trait = tr < .22 ? 'vulkan' : tr < .42 ? 'duenn' : tr < .62 ? 'eis' : '';
  if (!o.res) { if (trait === 'vulkan') res.cells = Math.round(res.cells * 1.6); if (trait === 'eis') res.ice = Math.round(res.ice * 1.5); }
  return { id: o.id, seed: o.seed, kind, R0: o.R0, pal: o.meteor ? PALS.length - 1 : Math.floor(rnd() * (PALS.length - 1)), x: o.x, y: o.y, orb: o.orb || null, res, meteor: !!o.meteor, trait, dist: o.dist || 0, core: !!o.core, bridge: o.bridge || 0, reward: rnd() < .5 ? 'tank' : 'machine' };
}
const orbW = (rnd, ro) => (rnd() < .5 ? -1 : 1) * 26 * Math.sqrt(900 / ro) / ro;
function mkStarDesc(id, x, y, ci, core, orbits, seed) { return { id, x, y, ci, core, orbits, orbitR: orbits[orbits.length - 1] + 380, seed }; }
// Startgebiet: unverändert aus v0.27 übernommen (Startsystem + 14 Sonnensysteme + Meteoriten rund um den Start)
function genCore(seed, home) {
  const rnd = mulberry32(seed + 4242), descs = [], stars = [];
  const free = (p, R) => stars.every(q => Math.hypot(q.x - p.x, q.y - p.y) > q.core + R + 520) && descs.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 2400 + q.R0 + R) && Math.hypot(p.x - home.x, p.y - home.y) > 3200;
  const add = (pos, R0, dist, meteor, orb) => { const i = descs.length; descs.push(mkDesc(rnd, { id: 'c' + i, seed: seed + i * 131 + 7, x: pos.x, y: pos.y, R0, meteor, orb, dist, core: true })); };
  const a0 = rnd() * TAU, hs = mkStarDesc('s0', home.x + Math.cos(a0) * 4200, home.y + Math.sin(a0) * 4200, 0, 130, [1500, 3200], 99); hs.orbitR = 3600; stars.push(hs);
  hs.orbits.forEach(ro => { for (let t = 0; t < 40; t++) { const oa = rnd() * TAU, pos = { x: hs.x + Math.cos(oa) * ro, y: hs.y + Math.sin(oa) * ro }, R0 = Math.round(150 + rnd() * 90); if (Math.hypot(pos.x - home.x, pos.y - home.y) < 2600 || !free(pos, R0)) continue; add(pos, R0, ro, false, { sx: hs.x, sy: hs.y, star: hs.id, r: ro, a0: oa, w: orbW(rnd, ro) }); break; } });
  for (let j = 0, tries = 0; j < 6 && tries++ < 400;) {
    const ca = rnd() * TAU, cd = 7400 + j * 1500 + rnd() * 800, cc = { x: home.x + Math.cos(ca) * cd, y: home.y + Math.sin(ca) * cd };
    const ci = Math.floor(rnd() * STAR_T.length), stt = STAR_T[ci], core = Math.round(stt.core[0] + rnd() * (stt.core[1] - stt.core[0])), n = 2 + Math.floor(rnd() * 3), tier = cd / 2500;
    const orbits = []; let ro = core + 780 + rnd() * 200; for (let k = 0; k < Math.min(n, 3); k++) { orbits.push(Math.round(ro)); ro += 1900 + rnd() * 700; }
    const ext = orbits[orbits.length - 1] + 380;
    if (stars.some(q => Math.hypot(q.x - cc.x, q.y - cc.y) < q.orbitR + ext - 500)) continue;
    const star = mkStarDesc('s' + stars.length, cc.x, cc.y, ci, core, orbits, j + 1); stars.push(star); const placed = [];
    for (const orb of orbits) for (let t2 = 0; t2 < 30; t2++) {
      const oa = rnd() * TAU, pos = { x: cc.x + Math.cos(oa) * orb, y: cc.y + Math.sin(oa) * orb };
      let R0 = 105 + rnd() * (150 + tier * 40) * (rnd() < .2 ? 1.5 : 1); R0 = clamp(Math.round(R0), 85, 420);
      if (!free(pos, R0) || placed.some(q => Math.hypot(q[0].x - pos.x, q[0].y - pos.y) < 900 + q[1] + R0)) continue; placed.push([pos, R0, orb, oa]); break;
    }
    if (placed.length < 2) { stars.pop(); continue; }
    if (placed.length > 2) placed.splice(1, placed.length - 2); // höchstens 2 Welten je System (innerste + äußerste)
    j++;
    for (const [pos, R0, orb, oa] of placed) add(pos, R0, cd, false, { sx: cc.x, sy: cc.y, star: star.id, r: orb, a0: oa, w: orbW(rnd, orb) });
  }
  for (let m = 0, tries = 0; m < 4 && tries++ < 400;) {
    const a = rnd() * TAU, d = 6000 + rnd() * 11000, pos = { x: home.x + Math.cos(a) * d, y: home.y + Math.sin(a) * d }, R0 = Math.round(100 + rnd() * 60);
    if (!free(pos, R0) || descs.some(q => Math.hypot((q.orb ? q.orb.sx : q.x) - pos.x, (q.orb ? q.orb.sy : q.y) - pos.y) - (q.orb ? q.orb.r : 0) < 5200)) continue; add(pos, R0, d, true); m++;
  }
  // Besonderer Fund: eine Welt im Startsystem trägt ein verlassenes Bohrfeld
  const homeSys = descs.filter(d => d.orb && d.orb.star === 's0');
  if (homeSys.length) homeSys[Math.floor(rnd() * homeSys.length)].special = 'bohrfeld';
  return { descs, stars };
}
// Ein Sektor außerhalb des Startgebiets. Reine Funktion von (Startwert, i, j).
function natSector(W, i, j) {
  const key = i + ',' + j; let N = W.nat.get(key); if (N) return N;
  const rnd = mulberry32(seedOf(W.seed, i * 7 + 3, j * 13 + 5) ^ 0x2f6b5), x0 = W.ox + i * SEC, y0 = W.oy + j * SEC, cx = x0 + SEC / 2, cy = y0 + SEC / 2;
  const g = Math.hypot(cx - W.ox, cy - W.oy) / 20000, inCore = (x, y, rad) => Math.hypot(x - W.ox, y - W.oy) - rad < CORE_R + 1200;
  N = { key, i, j, g, stars: [], bodies: [], haz: [] }; W.nat.set(key, N);
  let k = 0; const bid = () => key + ':' + (k++);
  // Sonnensystem (wird mit dem Fortschritt seltener und weiter)
  if (rnd() < clamp(.52 - .06 * g, .14, .52)) {
    const ci = Math.floor(rnd() * STAR_T.length), stt = STAR_T[ci], core = Math.round(stt.core[0] + rnd() * (stt.core[1] - stt.core[0])), spread = 1 + Math.min(.6, .08 * g);
    let n = 2 + Math.floor(rnd() * 3); const orbits = []; let ro = core + 780 + rnd() * 200;
    for (let q = 0; q < n; q++) { orbits.push(Math.round(ro)); ro += (1500 + rnd() * 600) * spread; }
    while (orbits.length > 2 && orbits[orbits.length - 1] + 380 > 5600) orbits.pop();
    const ext = orbits[orbits.length - 1] + 380, m = SEC / 2 - ext - 700, sx = cx + (rnd() * 2 - 1) * m, sy = cy + (rnd() * 2 - 1) * m;
    if (!inCore(sx, sy, ext + 600)) {
      const star = mkStarDesc(key + ':s', sx, sy, ci, core, orbits, seedOf(W.seed, i, j) & 255); N.stars.push(star);
      for (const orb of orbits) {
        const oa = rnd() * TAU; let R0 = 105 + rnd() * (150 + Math.min(6, 1.7 + g * 1.4) * 40) * (rnd() < .2 ? 1.5 : 1); R0 = clamp(Math.round(R0), 85, 420);
        N.bodies.push(mkDesc(rnd, { id: bid(), seed: seedOf(W.seed, i * 31 + k, j * 17 + 1), x: sx + Math.cos(oa) * orb, y: sy + Math.sin(oa) * orb, R0, orb: { sx, sy, star: star.id, r: orb, a0: oa, w: orbW(rnd, orb) }, dist: g * 20000 }));
      }
    }
  }
  const okPos = (x, y, rad) => !inCore(x, y, rad) && N.stars.every(s => Math.hypot(s.x - x, s.y - y) > s.orbitR + rad + 700) && N.bodies.every(b => b.orb || Math.hypot(b.x - x, b.y - y) > b.R0 + rad + 1400);
  const rp = (mg) => ({ x: x0 + mg + rnd() * (SEC - 2 * mg), y: y0 + mg + rnd() * (SEC - 2 * mg) });
  // Meteoriten
  const pm = clamp(.3 - .05 * g, .05, .3), nm = rnd() < pm ? 1 : 0;
  for (let q = 0; q < nm; q++) for (let t = 0; t < 12; t++) { const p = rp(1300), R0 = Math.round(100 + rnd() * 60); if (!okPos(p.x, p.y, R0)) continue; N.bodies.push(mkDesc(rnd, { id: bid(), seed: seedOf(W.seed, i * 31 + k, j * 17 + 2), x: p.x, y: p.y, R0, meteor: true, dist: g * 20000 })); break; }
  // Gefahren und Wracks (weiter draußen häufiger gefährlich)
  const hz = [['wreck', .55, 150, 150], ['hail', .35, 520, 860], ['dust', .35, 520, 900], ['bh', clamp(.05 + .06 * g, 0, .35), 800, 1100]];
  for (const [type, pr, r0, r1] of hz) if (rnd() < pr) for (let t = 0; t < 10; t++) {
    const p = rp(1000), r = r0 + rnd() * (r1 - r0); if (!okPos(p.x, p.y, r) || N.haz.some(h => Math.hypot(h.x - p.x, h.y - p.y) < h.r + r + 300)) continue;
    const va = rnd() * TAU, vs = type === 'wreck' ? 3 + rnd() * 7 : type === 'dust' ? 8 + rnd() * 16 : type === 'hail' ? 32 + rnd() * 34 : 0;
    const h = { type, x: p.x, y: p.y, r, vx: Math.cos(va) * vs, vy: Math.sin(va) * vs, hs: seedOf(W.seed, i * 97 + N.haz.length, j * 89), box: { x0, y0, x1: x0 + SEC, y1: y0 + SEC } };
    if (type === 'wreck') h.loot = { metal: 4 + Math.floor(rnd() * 6), cells: 1 + Math.floor(rnd() * 3), gold: rnd() < .35 ? 1 + Math.floor(rnd() * 2) : 0, rare: rnd() < .22 ? 1 : 0, fuel: 6 + Math.floor(rnd() * 8 + g * 2) };
    N.haz.push(h); break;
  }
  return N;
}
function mkRocks(type, r, rnd) {
  const n = type === 'dust' ? 50 + Math.floor(rnd() * 30) : 14 + Math.floor(rnd() * 12);
  return Array.from({ length: n }, () => { const aa = rnd() * TAU, rr = Math.sqrt(rnd()) * r * .92, big = type === 'hail' && rnd() < .22; return { ox: Math.cos(aa) * rr, oy: Math.sin(aa) * rr, r: type === 'dust' ? 1.6 + rnd() * 3.4 : big ? 28 + rnd() * 18 : 11 + rnd() * 14, rot: rnd() * TAU, tone: rnd() }; });
}
function starObj(s) { const st = STAR_T[s.ci]; return { type: 'star', id: s.id, x: s.x, y: s.y, pos: { x: s.x, y: s.y }, core: s.core, r: s.core * 2.4, orbitR: s.orbitR, orbits: s.orbits, col: st.c, st, seed: s.seed }; }
function hazObj(h) {
  if (h.type === 'bh') return { type: 'bh', x: h.x, y: h.y, r: h.r };
  if (h.type === 'wreck') { const rnd = mulberry32(h.hs); return { type: 'wreck', x: h.x, y: h.y, r: 150, vx: h.vx, vy: h.vy, rot: rnd() * TAU, spin: (rnd() - .5) * .12, v: Math.floor(rnd() * 3), s: 0, taken: false, loot: { ...h.loot }, box: h.box }; }
  return { type: h.type, x: h.x, y: h.y, r: h.r, vx: h.vx, vy: h.vy, rocks: mkRocks(h.type, h.r, mulberry32(h.hs)), box: h.box };
}
const orbPos = (o, t) => ({ x: o.sx + Math.cos(o.a0 + o.w * t) * o.r, y: o.sy + Math.sin(o.a0 + o.w * t) * o.r });
function bodyFromDesc(W, d) {
  const pos = d.orb ? orbPos(d.orb, 0) : { x: d.x, y: d.y };
  const P = makePlanet({ index: 0, seed: d.seed, kind: d.kind, R0: d.R0, pal: d.pal, pos, res: { ...d.res }, meteor: d.meteor });
  if (P.name === 'Rubra') P.name = 'Rubrin'; // der Name gehört der Startwelt
  if (d.meteor) { P.name = 'Meteorit ' + P.name; P.noRing = true; }
  P.id = d.id; P.desc = d; P.trait = d.trait; P.dist = d.dist; P.reward = d.reward; P.bridge = d.bridge;
  if (d.orb) { const s = W.starObjs.get(d.orb.star); P.orb = { s: s || { x: d.orb.sx, y: d.orb.sy }, r: d.orb.r, a0: d.orb.a0, w: d.orb.w, a: d.orb.a0 }; }
  P.grav = gravOf(d);
  if (d.special === 'bohrfeld') { const rr = mulberry32(d.seed + 5); P.special = 'bohrfeld'; P.bohr = { ang: rr() * TAU, taken: false, hold: 0 }; P.bohr.ang = freeAng(P, P.bohr.ang); }
  W.ids.add(d.id); W.bodies.push(P); return P;
}
/* Schwerkraft je Welt (deterministisch aus Startwert + Planet): größere und dichtere Welten ziehen stärker. Rein Bewegung/Optik – Start, Treibstoff und Reichweitenmodell bleiben unverändert. */
function gravOf(d) {
  const size = clamp((d.R0 - 85) / (420 - 85), 0, 1), dens = { metal: 1.22, gold: 1.3, rare: 1.08, cells: .95, ice: .8, balanced: 1 }[d.kind] || 1;
  const g = (.5 + 1.25 * size) * dens * (d.meteor ? .55 : 1) * Math.exp((hash2(d.seed | 0, 77, 9) - .5) * .7);
  return Math.round(clamp(g, .3, 2.5) * 20) / 20;
}
const gravName = g => g < .6 ? 'sehr leicht' : g < .85 ? 'leicht' : g < 1.2 ? 'normal' : g < 1.7 ? 'schwer' : 'sehr schwer';
const gravTxt = g => 'Schwerkraft ' + String(g.toFixed(2)).replace(/0$/, '').replace('.', ',') + ' g · ' + gravName(g);
/* Springen: Leertaste am Boden. Gipfelhöhe und Flugzeit hängen von der Schwerkraft ab, der Sprung geht radial von der Oberfläche weg. */
const JUMP = { H1: 24, HMAX: 110, A1: 260 };
const jumpH = g => Math.min(JUMP.HMAX, JUMP.H1 * Math.pow(g, -1.6));
function astroPose(pl) {
  if (pl.h > 0) { const g = curP().grav || 1, v0 = Math.sqrt(2 * JUMP.A1 * g * jumpH(g)) || 1, k = (pl.vh || 0) / v0; return k > .3 ? 'rise' : k < -.3 ? 'fall' : 'apex'; }
  if (pl.land > .45) return 'land'; // Landung: kurz in die Knie
  return pl.walk ? (Math.floor(pl.walk) % 2 ? 'w1' : 'w2') : 'idle';
}
function jumpTick(dt, canJump) {
  const pl = G.player, g = curP().grav || 1, a = JUMP.A1 * g;
  if (input.jumpEdge && canJump && !(pl.h > 0)) { pl.vh = Math.sqrt(2 * a * jumpH(g)); pl.h = .01; pl.air = 0; Snd.tone(300 + 120 / g, .07, 'triangle', .04, 120); (G.jumpLog ||= []).push({ g, t: G.time }); }
  if (pl.h > 0) {
    pl.vh -= a * dt; pl.h += pl.vh * dt; pl.air = (pl.air || 0) + dt; pl.peak = Math.max(pl.peak || 0, pl.h);
    if (pl.h <= 0) { const imp = Math.min(1, Math.abs(pl.vh) / 160); pl.h = 0; pl.vh = 0; pl.land = .5 + .5 * imp; G.lastJump = { peak: pl.peak, air: pl.air, g }; pl.peak = 0;
      const w = surfPoint(pl.ang, 0, 0), P = curP(); for (let i = 0; i < 10; i++) spawn(w.x, w.y, (Math.random() - .5) * 90, -Math.random() * 40 * g, .5, 3, P.pal.base[Math.random() * 2 + 1 | 0], true); Snd.tone(110 + 40 * g, .08, 'sine', .05, -40); }
  }
  if (pl.land > 0) pl.land = Math.max(0, pl.land - dt * 3.5);
}
function freeAng(P, a) { for (let k = 0; k < 24; k++) { const b = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .09, md = Math.min(...P.deposits.map(d => Math.abs(angDiff(b, d.ang)) * P.R0), 999); if (md > 55) return b; } return a; }
function makeWorld(seed, home, homeDesc) {
  const W = { seed, ox: home.x, oy: home.y, nat: new Map(), fin: new Map(), extra: new Map(), ids: new Set(), visited: new Set(['home']), bridgeDescs: [], bodies: [], starObjs: new Map(), queue: [], qset: new Set(), key: null, budget: 1, activeDirty: true, stats: { sectors: 0, bridges: 0, emerg: 0, ms: 0, maxMs: 0 } };
  const core = genCore(seed, home); W.coreDescs = core.descs; W.coreStarDescs = core.stars; W.homeDesc = homeDesc;
  return W;
}
function finCore(W) {
  const t0 = performance.now(), haz = W.coreStarDescs.map(s => { const o = starObj(s); W.starObjs.set(s.id, o); return o; });
  W.homePlanet.desc = W.homeDesc; W.ids.add('home');
  const bodies = W.coreDescs.map(d => bodyFromDesc(W, d));
  const box = { x0: W.ox - 19000, y0: W.oy - 19000, x1: W.ox + 19000, y1: W.oy + 19000 };
  for (const h of genHaz(W.seed, bodies, haz.slice(), { x: W.ox, y: W.oy })) { if (h.type !== 'star') { if (h.vx || h.vy) h.box = box; haz.push(h); } }
  W.fin.set('core', { key: 'core', bodies, haz });
  for (const d of [W.homeDesc].concat(W.coreDescs)) addDescs(W, planBridges(W, d));
  W.stats.ms += performance.now() - t0;
}
function secKeyAt(W, x, y) { return Math.floor((x - W.ox) / SEC) + ',' + Math.floor((y - W.oy) / SEC); }
function finSector(W, key) {
  if (W.fin.has(key)) return W.fin.get(key);
  const t0 = performance.now(), [i, j] = key.split(',').map(Number), N = natSector(W, i, j);
  const haz = N.stars.map(s => { const o = starObj(s); W.starObjs.set(s.id, o); return o; }).concat(N.haz.map(hazObj));
  const S = { key, bodies: [], haz }; W.fin.set(key, S);
  for (const d of N.bodies) S.bodies.push(bodyFromDesc(W, d));
  for (const d of W.extra.get(key) || []) if (!W.ids.has(d.id)) S.bodies.push(bodyFromDesc(W, d));
  W.extra.delete(key);
  for (const d of N.bodies) addDescs(W, planBridges(W, d));
  W.stats.sectors++; W.activeDirty = true; const ms = performance.now() - t0; W.stats.ms += ms; W.stats.maxMs = Math.max(W.stats.maxMs, ms);
  return S;
}
function addDescs(W, list) {
  for (const d of list) {
    if (W.ids.has(d.id) || W.bridgeDescs.some(q => q.id === d.id)) continue;
    W.bridgeDescs.push(d); W.stats.bridges++;
    const key = Math.hypot(d.x - W.ox, d.y - W.oy) < CORE_R ? 'core' : secKeyAt(W, d.x, d.y), S = W.fin.get(key);
    if (S) { S.bodies.push(bodyFromDesc(W, d)); W.activeDirty = true; } else { if (!W.extra.has(key)) W.extra.set(key, []); W.extra.get(key).push(d); }
  }
}
/* ---------- Solar-Ausleger: lädt im Flug nur nahe einer Sonne (Abfall ~1/Abstand, ab 9.000 km nichts) ---------- */
const SOLAR = { MAX: 2.2, RANGE: 9000, FADE: 2500, SAFE_V: 165, K: .8 };
function solarGain(x, y, stars) {
  let g = 0;
  for (const s of stars) { if (s.type && s.type !== 'star') continue; const d = Math.hypot(s.x - x, s.y - y); if (d > SOLAR.RANGE) continue; const v = SOLAR.MAX * Math.min(1, (s.core * 1.1 + 1400) / d) * clamp((SOLAR.RANGE - d) / SOLAR.FADE, 0, 1); if (v > g) g = v; }
  return g < .05 ? 0 : g;
}
// Konservativ: Ladung entlang der geraden Strecke a→b bei Reisetempo 165 (kürzeste Zeit in Sonnennähe), davon 80 %
function routeSolarE(a, b, stars) { const L = Math.hypot(b.x - a.x, b.y - a.y), n = 24, dt = L / SOLAR.SAFE_V / n; let e = 0; for (let i = 0; i < n; i++) { const k = (i + .5) / n; e += solarGain(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, stars) * dt; } return e * SOLAR.K; }
/* ---------- Reichweite: dieselbe Rechnung für Weltgenerierung, Bodenhinweis und Ausbau-Anzeige ---------- */
// Treibstoffbedarf für eine Strecke D: Startverbrauch + Landereserve + Kurskorrektur (Wenden bis 130, Zielorbit/Zielfehler 30)
// + Beschleunigen auf 85; wird es zeitlich knapp (Strom im Flug), Teilstrecke mit 165 (kostet 0,9/s) inkl. Bremsen.
const POW_FLIGHT = 100 - CFG.LAUNCH_POWER - 10;
function hopNeed(D, r, solarE) {
  const s = rstats(r), eff = s.a * 2 / (s.burn * .72), beff = 75 / (s.burn * .45), dp = CFG.DP_F;
  const fix = s.burn * CFG.LAUNCH_SPEED / (s.a * 2.8) + landReserve(r) + 160 / eff + (CFG.VCAP - CFG.LAUNCH_SPEED) / eff;
  const T = (POW_FLIGHT + Math.min(100, solarE || 0)) / dp, d = Math.max(0, D) / .85; // solarE: Solarladung entlang des Kurses (nur mit Ausleger, sonst 0)
  if (d <= CFG.VCAP * T) return { fuel: fix, time: d / CFG.VCAP, fast: 0 };
  const t1 = (d - CFG.VCAP * T) / (CFG.CRUISE_SPEED - CFG.VCAP);
  if (t1 > T) return { fuel: Infinity, time: Infinity, fast: t1 };
  return { fuel: fix + (CFG.CRUISE_SPEED - CFG.VCAP) * (1 / eff + 1 / beff) + .9 * t1, time: T, fast: t1 };
}
function reachFor(r, fuel) { if (hopNeed(0, r).fuel > fuel) return 0; let lo = 0, hi = 90000; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (hopNeed(m, r).fuel <= fuel) lo = m; else hi = m; } return lo; }
const pseudoRocket = (lvl, up) => ({ lvl, tanks: 1 + lvl, hull: 1, engine: Math.min(4, Math.floor(lvl / 4)), up: up || {}, bonusCap: 0 });
// Was ein Spieler, der mit leeren Händen landet, auf dieser Welt allein erreichen kann (80 % der Vorkommen, Ausbaugrenze wie im Spiel)
function prepOf(d) {
  if (d._prep) return d._prep;
  const k = .8, capA = d.core ? 4 : 7; let metal = d.res.metal * k, w = 0, p = 0, lvl = 0;
  while (lvl < capA) { const c = stepCost({ lvl }); if (metal < c.metal) break; metal -= c.metal; w += c.water; p += c.power; lvl++; }
  const r = pseudoRocket(lvl), cap = rstats(r).cap;
  const fuelW = Math.max(0, d.res.ice * k * CFG.ICE_WATER - w) / CFG.FUEL_WATER, fuelP = Math.max(0, (d.res.cells * k - 5) * CFG.CELL_POWER - p) / CFG.FUEL_POWER;
  const fuel = Math.min(cap, fuelW, fuelP);
  return d._prep = { lvl, cap, fuel, reach: reachFor(r, fuel) };
}
const descC = d => d.orb ? { x: d.orb.sx, y: d.orb.sy, r: d.orb.r } : { x: d.x, y: d.y, r: 0 };
function maxDist(a, b) { const A = descC(a), B = descC(b); if (a.orb && b.orb && a.orb.star === b.orb.star) return A.r + B.r; return Math.hypot(A.x - B.x, A.y - B.y) + A.r + B.r; }
const zoneBase = d => d.R0 * 1.05 + 380;
const hopDist = (a, b) => Math.max(0, maxDist(a, b) - zoneBase(b));
function natNear(W, x, y, rad) {
  const out = [];
  if (Math.hypot(x - W.ox, y - W.oy) - rad < CORE_R + 6000) out.push(W.homeDesc, ...W.coreDescs);
  const i0 = Math.floor((x - rad - W.ox) / SEC), i1 = Math.floor((x + rad - W.ox) / SEC), j0 = Math.floor((y - rad - W.oy) / SEC), j1 = Math.floor((y + rad - W.oy) / SEC);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) out.push(...natSector(W, i, j).bodies);
  return out;
}
function routeTargets(W, d, reach, exclude, extra) {
  const c = descC(d), out = [];
  for (const t of natNear(W, c.x, c.y, reach + c.r + 6000).concat(extra || [])) { if (t.id === d.id || (exclude && exclude.has(t.id))) continue; const D = hopDist(d, t); if (D <= reach) out.push({ t, D }); }
  return out;
}
// Brücken-Welten (deterministisch): nur, wenn eine Etappe sonst zu wenige machbare Weiterflugziele hätte
function planBridges(W, d) {
  const out = []; let cur = d, prev = null;
  for (let depth = 0; depth < 8; depth++) {
    const reach = prepOf(cur).reach, ex = new Set(prev ? [prev.id] : []), ok = routeTargets(W, cur, reach, ex);
    if (ok.length >= (depth === 0 ? 2 : 1)) break;
    const c = descC(cur), rnd = mulberry32(strHash(d.id) ^ (W.seed + depth * 7919));
    let far = null, fd = 1e12; for (const t of natNear(W, c.x, c.y, reach + 30000)) { if (t.id === cur.id || ex.has(t.id) || ok.some(o => o.t === t)) continue; const tc = descC(t), dd = Math.hypot(tc.x - c.x, tc.y - c.y); if (dd < fd) { fd = dd; far = tc; } }
    const ang = far ? Math.atan2(far.y - c.y, far.x - c.x) : Math.atan2(c.y - W.oy, c.x - W.ox) + (rnd() - .5);
    const gg = Math.hypot(c.x - W.ox, c.y - W.oy) / 20000, L = Math.max(4000, reach * Math.min(.95, .66 + .24 * Math.min(1, gg / 4) + .06 * rnd()) - c.r), stars = natStarsNear(W, c.x, c.y, L + 9000);
    let best = null;
    for (let q = 0; q < 20 && !best; q++) {
      const a = ang + (q % 2 ? 1 : -1) * Math.ceil(q / 2) * .22, x = c.x + Math.cos(a) * L, y = c.y + Math.sin(a) * L;
      if (stars.every(s => { const ds = Math.hypot(s.x - x, s.y - y); return ds > s.core * 1.1 + 1600 && s.orbits.every(o => Math.abs(ds - o) > 1000); })) best = { x, y };
    }
    if (!best) best = { x: c.x + Math.cos(ang) * L, y: c.y + Math.sin(ang) * L };
    const b = mkDesc(rnd, { id: 'b:' + d.id + ':' + depth, seed: strHash(d.id) + depth * 977, x: best.x, y: best.y, R0: Math.round(130 + rnd() * 50), meteor: true, kind: 'balanced', res: { ice: 44, metal: 34, cells: 18, gold: 2 }, bridge: 1, dist: Math.hypot(best.x - W.ox, best.y - W.oy) });
    out.push(b); prev = cur; cur = b;
  }
  return out;
}
function natStarsNear(W, x, y, rad) {
  const out = []; if (Math.hypot(x - W.ox, y - W.oy) - rad < CORE_R + 6000) out.push(...W.coreStarDescs);
  const i0 = Math.floor((x - rad - W.ox) / SEC), i1 = Math.floor((x + rad - W.ox) / SEC), j0 = Math.floor((y - rad - W.oy) / SEC), j1 = Math.floor((y + rad - W.oy) / SEC);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) out.push(...natSector(W, i, j).stars);
  return out;
}
// Sicherheitsnetz zur Laufzeit: gibt es von hier kein unbesuchtes, erreichbares Ziel mehr (z. B. weil alle schon besucht sind), entsteht genau ein Notziel
function ensureFromHere(P) {
  const W = G.world, d = P.desc; if (!d) return;
  const reach = prepOf(d).reach, c = descC(d);
  const cand = natNear(W, c.x, c.y, reach + c.r + 6000).concat(W.bridgeDescs).filter(t => t.id !== d.id && !W.visited.has(t.id) && hopDist(d, t) <= reach);
  if (cand.length) return;
  const rnd = mulberry32(strHash('n:' + d.id) ^ W.seed), ang = Math.atan2(c.y - W.oy, c.x - W.ox) + (rnd() - .5) * 1.2, L = Math.max(2400, reach * .6 - c.r);
  addDescs(W, [mkDesc(rnd, { id: 'n:' + d.id, seed: strHash('n:' + d.id), x: c.x + Math.cos(ang) * L, y: c.y + Math.sin(ang) * L, R0: 150, meteor: true, kind: 'balanced', res: { ice: 44, metal: 34, cells: 18, gold: 2 }, bridge: 2 })]);
  W.stats.emerg++;
}
/* ---------- Laufende Erzeugung: Umgebung + Flugrichtung, höchstens ein Sektor pro Bild ---------- */
function wantSec(W, i, j, ax, ay) { const k = i + ',' + j; if (W.fin.has(k) || W.qset.has(k)) return; W.qset.add(k); W.queue.push(k); }
function worldTick(dt) {
  const W = G.world, fl = G.phase === 'flight' || G.phase === 'launch', r = G.rocket, P = curP(), ax = fl ? r.pos.x : P.pos.x, ay = fl ? r.pos.y : P.pos.y;
  const ci = Math.floor((ax - W.ox) / SEC), cj = Math.floor((ay - W.oy) / SEC), key = ci + ',' + cj;
  if (key !== W.key) {
    W.key = key; for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) wantSec(W, ci + di, cj + dj);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const k = (ci + di) + ',' + (cj + dj); if (!W.fin.has(k)) { finSector(W, k); W.qset.delete(k); } } // direkte Nachbarn sofort
    W.activeDirty = true;
  }
  if (fl) { W.laT = (W.laT || 0) - dt; if (W.laT <= 0) { W.laT = .5; const sp = Math.hypot(r.vel.x, r.vel.y); if (sp > 5) for (const t of [20, 45, 80, 120]) { const x = ax + r.vel.x * t, y = ay + r.vel.y * t, i = Math.floor((x - W.ox) / SEC), j = Math.floor((y - W.oy) / SEC); for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) wantSec(W, i + di, j + dj); } } }
  if (W.queue.length && W.budget > 0) {
    W.queue = W.queue.filter(k => !W.fin.has(k));
    if (W.queue.length) {
      let bi = 0, bd = 1e18; W.queue.forEach((k, n) => { const [i, j] = k.split(',').map(Number), dx = W.ox + (i + .5) * SEC - ax, dy = W.oy + (j + .5) * SEC - ay, d = dx * dx + dy * dy; if (d < bd) { bd = d; bi = n; } });
      const k = W.queue.splice(bi, 1)[0]; W.qset.delete(k); finSector(W, k); W.budget--;
    }
  }
  if (W.activeDirty) refreshActive(G, ax, ay);
}
function dropTex(P) { if (P.tex && P.tex.albedo) { P.tex = { S: P.tex.S, canvas: null, albedo: null }; P.dirty = true; } }
function refreshActive(run, ax, ay) {
  const W = run.world, ci = Math.floor((ax - W.ox) / SEC), cj = Math.floor((ay - W.oy) / SEC), bodies = [], haz = [];
  const take = S => { if (!S) return; bodies.push(...S.bodies); haz.push(...S.haz); };
  if (Math.hypot(ax - W.ox, ay - W.oy) < CORE_R + 3 * SEC) take(W.fin.get('core'));
  for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) take(W.fin.get((ci + di) + ',' + (cj + dj)));
  const set = new Set(bodies); for (const b of W.active || []) if (!set.has(b) && !b.visited) dropTex(b);
  W.active = bodies; run.field = bodies.filter(b => !b.visited); run.haz = haz; W.activeDirty = false;
}
const TRAITS = { vulkan: ['Vulkanwelt', 'Strom sinkt schneller, dafür viel Uran'], duenn: ['Dünne Atmosphäre', 'Start kostet fast keinen Strom'], eis: ['Eiswelt', 'Besonders viel Eis'] };
const KIND_N = { ice: 'Eisplaneten', metal: 'Metallplaneten', cells: 'Uranplaneten', gold: 'Goldplaneten', rare: 'Planeten mit Seltenen Erden', balanced: 'ausgewogenen Planeten' };
function genHaz(seed, planets, starsIn, home) {
  const rnd = mulberry32(seed + 777), stars = starsIn, out = [];
  const farStar = (p, rad) => stars.every(q => Math.hypot(q.x - p.x, q.y - p.y) > q.r + rad + 500);
  const ok = (p, rad) => Math.hypot(p.x - home.x, p.y - home.y) > 1500 + rad && farStar(p, rad) && planets.every((q, i) => Math.hypot(q.pos.x - p.x, q.pos.y - p.y) > q.R0 + rad + (i < 2 ? 900 : 260)) && out.every(h => Math.hypot(h.x - p.x, h.y - p.y) > h.r + rad + 200);
  const mk = (type, x, y, r, vx, vy) => { const h = { type, x, y, r, vx, vy, rocks: mkRocks(type, r, rnd) }; out.push(h); return h; };
  for (const [type, n, r0, r1] of [['hail', 14, 520, 860], ['dust', 16, 520, 900], ['bh', 5, 800, 1100]]) for (let k = 0, tries = 0; k < n && tries++ < 400;) {
    const d = 2400 + rnd() * 14000, a = rnd() * TAU, r = r0 + rnd() * (r1 - r0), p = { x: home.x + Math.cos(a) * d, y: home.y + Math.sin(a) * d };
    if (!ok(p, r)) continue; k++;
    if (type === 'bh') { out.push({ type, x: p.x, y: p.y, r }); continue; }
    const va = rnd() * TAU, vs = type === 'dust' ? 8 + rnd() * 16 : 32 + rnd() * 34; mk(type, p.x, p.y, r, Math.cos(va) * vs, Math.sin(va) * vs);
  }
  for (let k = 0, tries = 0; k < 11 && tries++ < 300;) {
    const d = 2200 + rnd() * 15000, a = rnd() * TAU, p = { x: home.x + Math.cos(a) * d, y: home.y + Math.sin(a) * d };
    if (!ok(p, 140)) continue; k++;
    const va = rnd() * TAU, vs = 3 + rnd() * 7;
    out.push({ type: 'wreck', x: p.x, y: p.y, r: 150, vx: Math.cos(va) * vs, vy: Math.sin(va) * vs, rot: rnd() * TAU, spin: (rnd() - .5) * .12, v: Math.floor(rnd() * 3), s: 0, taken: false, loot: { metal: 4 + Math.floor(rnd() * 6), cells: 1 + Math.floor(rnd() * 3), gold: rnd() < .35 ? 1 + Math.floor(rnd() * 2) : 0, rare: rnd() < .22 ? 1 : 0, fuel: 4 + Math.floor(rnd() * 6) } });
  }
  // Hagel, der einzelne Planeten zeitweise versperrt: zieht langsam heran, über den Planeten und wieder weg
  planets.forEach((q, i) => {
    if (i < 2 || rnd() > .38) return;
    const r = 640 + rnd() * 300, a = rnd() * TAU, off = q.R0 + r * .55 + 300, p = { x: q.pos.x + Math.cos(a) * off, y: q.pos.y + Math.sin(a) * off };
    if (!farStar(p, r)) return;
    const vs = 22 + rnd() * 20, ta = a + PI + (rnd() - .5) * .5; mk('hail', p.x, p.y, r, Math.cos(ta) * vs, Math.sin(ta) * vs);
  });
  return out;
}
// Aufträge: konkrete Vorhaben (Bergung, Abbau, Planetentyp); Kilometerziele bleiben als Zusatz
function newMission(n) {
  if (n === 0) return { n, t: 'bohr', text: 'Berge die Maschine am verlassenen Bohrfeld (Funkfeuer im Startsystem)', pts: 900, miss: 0 };
  const t = n % 4, k = (n / 4) | 0;
  if (t === 1) { const kinds = ['ice', 'metal', 'cells', 'gold', 'rare', 'balanced'], kind = kinds[k % 6], cnt = 1 + ((n / 16) | 0); return { n, t: 'land', kind, cnt, got: 0, text: `Lande auf ${cnt} ${KIND_N[kind]}`, pts: 600 + n * 250 }; }
  if (t === 2) return { n, t: 'clear', text: 'Baue eine Welt vollständig ab', pts: 900 + n * 250 };
  if (t === 3) return { n, t: 'wreck', text: 'Berge ein Wrack im All', pts: 700 + n * 250 };
  return k % 2 ? { n, t: 'big', text: 'Lande auf einem großen Planeten (ab 300)', pts: 800 + n * 250 } : { n, t: 'dist', goal: Math.round(G.stats.dist + 6000 + n * 1500), get text() { return `Fliege insgesamt ${fmt(this.goal)} km`; }, pts: 600 + n * 250 };
}
function missionDone() { const m = G.mission; G.stats.bonus += m.pts; toast('Auftrag erfüllt! +' + m.pts + ' Punkte', 'good', 4000); Snd.ok(); G.mission = newMission(m.n + 1); }
function missionEvent(ev, D) {
  const m = G.mission; if (!m) return;
  if (ev === 'land' && m.t === 'bohr' && !D.bohr && ++m.miss >= 2) { G.mission = newMission(1); toast('Funkfeuer außer Reichweite – neuer Auftrag: ' + G.mission.text, '', 4000); return; }
  if (ev === 'land' && ((m.t === 'land' && D.kind === m.kind && ++m.got >= m.cnt) || (m.t === 'big' && D.R0 >= 300))) missionDone();
  else if (ev === 'bohr' && m.t === 'bohr') missionDone();
  else if (ev === 'clear' && m.t === 'clear') missionDone();
  else if (ev === 'wreck' && m.t === 'wreck') missionDone();
}
function missionLanding(D) { missionEvent('land', D); }
const sizeName = R => R < 190 ? 'klein' : R < 330 ? 'mittel' : R < 470 ? 'groß' : 'riesig';

/* ---------- Hilfen ---------- */
function scaffold(ctx, bt, H) { ctx.save(); ctx.beginPath(); ctx.rect(-80, -H * bt, 160, H * bt + 6); ctx.clip(); }
function endScaffold(ctx, bt, H, hw) { ctx.restore(); ctx.fillStyle = '#c8b27a'; const top = Math.round(H * bt); ctx.fillRect(-hw - 2, -H, 2, H); ctx.fillRect(hw, -H, 2, H); for (let y = 8; y < H; y += 12) { ctx.fillRect(-hw - 2, -y, hw * 2 + 4, 1); } ctx.fillStyle = '#ffd24a'; ctx.fillRect(-hw - 4, -top - 2, hw * 2 + 8, 2); }
const done_ = m => m.bt == null || m.bt >= 1;
const hasHab = () => curP().modules.some(m => m.type === 'hab' && done_(m));
/* ---------- Forschung: Technologien mit Stufen, gelten für den ganzen Lauf auf jeder Welt ---------- */
const RESEARCH = {
  solar: { name: 'Solarpanel', eff: [.2, .35, .48, .58, .65], txt: v => 'Stromverbrauch an Land −' + Math.round(v * 100) + ' %',
    cost: [{ metal: 22, cells: 3 }, { metal: 44, cells: 6, gold: 1 }, { metal: 88, cells: 12, gold: 3 }, { metal: 170, cells: 22, gold: 6, rare: 2 }, { metal: 330, cells: 40, gold: 12, rare: 5 }] },
  gen: { name: 'Generator', eff: [[35, 28], [45, 32], [55, 36], [60, 40], [65, 45]], txt: v => 'unter ' + v[0] + ' Strom: 1 Uran → +' + v[1] + ' Strom',
    cost: [{ metal: 24, gold: 2 }, { metal: 48, gold: 4, cells: 3 }, { metal: 95, gold: 8, rare: 2 }, { metal: 180, gold: 15, rare: 5 }, { metal: 340, gold: 28, rare: 10 }] },
  wat: { name: 'Trinkwasser-Generator', eff: [3, 2.4, 1.9, 1.5, 1.2], txt: v => 'alle ' + String(v).replace('.', ',') + ' s: 1 Eis → +' + CFG.ICE_WATER + ' Wasser',
    cost: [{ metal: 20, cells: 3 }, { metal: 40, cells: 5, gold: 1 }, { metal: 80, cells: 9, gold: 3 }, { metal: 150, gold: 7, rare: 2 }, { metal: 290, gold: 14, rare: 5 }] },
  cfab: { name: 'Uran-Aufbereitung', eff: [[8, 2], [6.5, 2], [5, 2], [4, 1], [3, 1]], txt: v => 'alle ' + String(v[0]).replace('.', ',') + ' s: ' + v[1] + ' Metall + 1 Eis → 1 Uran',
    cost: [{ metal: 28, gold: 3 }, { metal: 56, gold: 6 }, { metal: 110, gold: 11, rare: 3 }, { metal: 210, gold: 20, rare: 7 }, { metal: 400, gold: 36, rare: 13 }] },
  drill: { name: 'Bohrtechnik', eff: [1.3, 1.6, 1.9, 2.2, 2.5], txt: v => 'Handabbau und Maschinen ×' + String(v).replace('.', ','),
    cost: [{ metal: 24, cells: 3 }, { metal: 48, cells: 5, gold: 2 }, { metal: 95, cells: 8, gold: 5 }, { metal: 180, gold: 11, rare: 4 }, { metal: 340, gold: 22, rare: 9 }] },
  fab: { name: 'Werkstatt', eff: [3, 5, 7], txt: v => 'Schiffsteile freigeschaltet · Ausbaulimit +' + v,
    cost: [{ metal: 34, cells: 4, gold: 4 }, { metal: 70, gold: 9, rare: 3 }, { metal: 140, gold: 18, rare: 8 }] }
};
const resLv = t => (G && G.research && G.research[t]) || 0;
const resEff = t => { const n = resLv(t); return n ? RESEARCH[t].eff[n - 1] : null; };
const hasMod = t => resLv(t) > 0; // erforscht = auf jeder Welt aktiv
const resTime = n => 3 + 1.5 * n;
/* Basisbereich: Rakete links/mittig, Landemodul + Forschungs-Anlagen rechts. Vorkommen liegen immer außerhalb. */
const BASE = { HW: 82, GAP: 66, STEP: 50, MARGIN: 70 };
const baseMods = P => P.maxMods != null ? P.maxMods : (P.maxMods = clamp(Math.floor((TAU * P.R0 - P.deposits.length * 92 - (BASE.HW + BASE.GAP) - BASE.HW - 2 * BASE.MARGIN) / BASE.STEP), 0, 6)); // Platz für Anlagen nach Abzug der Vorkommen
const baseFree = P => TAU * P.R0 - P.deposits.length * 92 - (BASE.HW + BASE.GAP) - BASE.HW - 2 * BASE.MARGIN; // freier Bogen (px) für Landemodul-Anbauten
const baseArc = P => { const R = Math.max(60, P.R0), sm = P.R0 < 200, hw = sm ? 64 : BASE.HW, mg = sm ? 34 : BASE.MARGIN; return { L: (hw + mg) / R, Rr: (hw + BASE.GAP + Math.max(baseMods(P) * BASE.STEP, Math.min(170, baseFree(P))) + mg) / R }; };
function modAng(m) { const P = curP(), hw = rocketHalfW(G.rocket), R = Math.max(70, P.Rmean), a0 = P.padAng + (hw + BASE.GAP) / R; return m && m.type === 'lab' ? a0 + 28 / R : a0; } // Landemodul; Forschungs-Modul: linke Kante direkt rechts daran
const labAng = () => { const P = curP(); return modAng(labMod()) + labLayout(G.research).W / Math.max(70, P.Rmean); }; // Mitte des Forschungs-Moduls
const labMod = () => curP().modules.find(m => m.type === 'lab');
// Landeplatz wählen (nahe der Ankunft, möglichst ohne Vorkommen) und Vorkommen, die im Basisbereich lägen, deterministisch nach außen verschieben
function setupBase(P, arr) {
  const A = baseArc(P), inBase = (a, pad) => { const d = angDiff(pad, a); return d > -A.L && d < A.Rr; };
  const foot = d => [d.ang - 24 / Math.max(60, P.R0), d.ang + 60 / Math.max(60, P.R0)]; // Fähnchen links, Stapel rechts
  const hits = pad => P.deposits.filter(d => foot(d).some(a => inBase(a, pad)) || inBase(d.ang, pad)).length;
  let pad = arr, bh = 1e9;
  for (let k = 0; k < 48; k++) { const a = arr + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .13, h = hits(a); if (h < bh) { bh = h; pad = a; } if (!h) break; }
  pad = ((pad % TAU) + TAU) % TAU; P.padAng = pad;
  const R = Math.max(60, P.R0), lo = pad + A.Rr + 60 / R, hi = pad - A.L + TAU - 30 / R; // freier Bogen für Vorkommen
  const keep = P.deposits.filter(d => !(foot(d).some(a => inBase(a, pad)) || inBase(d.ang, pad))), move = P.deposits.filter(d => !keep.includes(d));
  if (move.length) { // gleichmäßig im freien Bogen verteilen (alle Vorkommen neu, Reihenfolge bleibt → deterministisch)
    const all = P.deposits.slice().sort((a, b) => ((angDiff(lo, a.ang) + TAU) % TAU) - ((angDiff(lo, b.ang) + TAU) % TAU)), span = hi - lo;
    all.forEach((d, i) => { d.ang = ((lo + span * (i + .5) / all.length) % TAU + TAU) % TAU; });
  }
  if (P.bohr && (inBase(P.bohr.ang, pad) || inBase(P.bohr.ang - 30 / R, pad) || inBase(P.bohr.ang + 30 / R, pad))) { P.bohr.ang = pad - A.L - 40 / R; let best = P.bohr.ang, bd = -1; for (let k = 0; k < 40; k++) { const a = lo + (hi - lo) * k / 39, md = Math.min(...P.deposits.map(d => Math.abs(angDiff(a, d.ang)) * R), 999); if (md > bd) { bd = md; best = a; } } P.bohr.ang = best; }
  return pad;
}
function rocketPose(P, ang, alt, rocket = G.rocket) {
  const r = rocket, hw = rocketHalfW(r), c = rocketUnitsH(r) * .4, ps = surfAvg(P, ang, hw, 7), rO = ps + CFG.LEG + alt, pr = rO + c;
  const feet = [-1, 1].map(sd => { const a = ang + sd * (hw + 14) / Math.max(60, P.Rmean), rf = surfAt(P, a), da = a - ang; return { x: rf * Math.sin(da), y: rO - rf * Math.cos(da) }; });
  return { pos: { x: P.pos.x + Math.cos(ang) * pr, y: P.pos.y + Math.sin(ang) * pr }, rot: ang + PI / 2, feet, ps, c };
}
function toastLater(msg, kind, ms, delay) { (G.tq ||= []).push({ t: G.time + delay, msg, kind, ms }); }
function logbook(fn) { const L = Object.assign({ worlds: 0, names: [], wrecks: 0, parts: 0, cleared: 0, bohr: 0, longHop: 0, longest: 0, runs: 0 }, store.get('log', {})); if (fn) { fn(L); store.set('log', L); } return L; }
function toast(msg, kind, ms) {
  const t = $('#toast'); t.textContent = msg; t.className = kind || ''; t.classList.remove('hidden');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hidden'), ms || 3200);
}
function spawn(x, y, vx, vy, life, size, col, grav, puff) { if (G.parts.length < 900) G.parts.push({ x, y, vx, vy, life, max: life, size, col, grav, puff }); }
const SMOKE = ['#e9dcc4', '#d4c3a6', '#bfae96', '#a89a8c'];
function smoke(x, y, vx, vy, size, life, warm) { spawn(x, y, vx, vy, life, size, warm ? ['#f0c890', '#e0b078', '#d4c3a6'][Math.random() * 3 | 0] : SMOKE[Math.random() * SMOKE.length | 0], false, 1); }
function floatText(x, y, txt, col) { G.texts.push({ x, y, txt, col, life: 1.3 }); }
/* ---------- Rückmeldung für jede Ressourcengewinnung: schwebendes „+N …“, Aufleuchten des Zählers, Ton (gedrosselt) ---------- */
const GAIN_HUD = { ice: '#iIce', metal: '#iMetal', cells: '#iCell', gold: '#iGold', rare: '#iRare', mach: '#iMach', water: '#mWater', power: '#mPower', fuel: '#mFuel', tank: '#mFuel' };
const GAIN_NAME = { water: 'Wasser', power: 'Strom', fuel: 'Treibstoff', mach: 'Abbaumaschine', tank: 'Tankkapazität' };
const GAIN_COL = { water: '#46b6ff', power: '#ffe45e', fuel: '#9be8ff', mach: '#cdd6e2', tank: '#9be8ff' };
const GAIN_PITCH = { ice: 1.15, metal: .9, cells: 1.25, gold: 1.4, rare: 1.5, water: 1.05, power: 1.2, fuel: 1, mach: .85, tank: .85 };
function pulseHud(kind) {
  for (const sel of [GAIN_HUD[kind], G.phase === 'flight' && (kind === 'fuel' || kind === 'tank') ? '#fFuel' : null, G.phase === 'flight' && kind === 'power' ? '#fPow' : null]) {
    if (!sel) continue; const e0 = $(sel); if (!e0) continue; const e = e0.closest('.slot, .meter, .row') || e0;
    e.classList.remove('gpulse'); void e.offsetWidth; e.classList.add('gpulse');
  }
}
function gain(kind, n, pos, opt = {}) {
  if (!G || !(n > 0)) return;
  const name = GAIN_NAME[kind] || RES_N[kind] || kind, amt = Math.round(n), col = GAIN_COL[kind] || RES_COL[kind] || '#fff';
  const txt = '+' + amt + ' ' + (kind === 'mach' && amt > 1 ? 'Abbaumaschinen' : name) + (opt.pile ? ' im Stapel' : '');
  if (pos) { // gleiche Quelle kurz hintereinander: Zahl hochzählen statt neue Zeile
    const t = G.texts.find(q => q.kind === kind && q.pile === !!opt.pile && q.life > .8 && Math.abs(q.x - pos.x) < 80 && Math.abs(q.y - pos.y) < 80);
    if (t) { t.n += n; t.txt = '+' + Math.round(t.n) + ' ' + name + (opt.pile ? ' im Stapel' : ''); t.life = 1.5; }
    else G.texts.push({ x: pos.x, y: pos.y, txt, col, life: 1.5, kind, n, pile: !!opt.pile });
  }
  if (!opt.pile) pulseHud(kind);
  const now = G.time * 1000, last = G.gainLast || (G.gainLast = {}), key = kind + (opt.pile ? 'p' : ''); let snd = false; // Drosselung in Spielzeit
  if (!opt.quiet && now - (last[key] ?? -1e9) > (opt.gap || 280)) {
    last[key] = now; snd = true; const pr = GAIN_PITCH[kind] || 1;
    if (opt.pile) { if (!Snd.play('pick_0' + (1 + Math.floor(Math.random() * 4)), .35, pr)) Snd.tone(340 * pr, .05, 'sine', .03, 0); }
    else { if (!Snd.play('ok', .55, pr)) Snd.tone(660 * pr, .08, 'triangle', .05, 0); if (kind === 'mach' || kind === 'tank') Snd.build(); }
  }
  const L = gain.log || (gain.log = []); L.push({ kind, n, snd, pos: !!pos, pile: !!opt.pile, src: opt.src || '' }); if (L.length > 300) L.shift();
}
// Dauerquellen (Tanken, Solarladung): sammeln und höchstens alle ~0,8 s melden
function gainFlow(kind, n, pos, src, every) { const a = G.acc.flow || (G.acc.flow = {}), f = a[kind] || (a[kind] = { v: 0, t: -9 }); f.v += n; if (f.v >= 1 && G.time - f.t >= (every || .8)) { const k = Math.floor(f.v); f.v -= k; f.t = G.time; gain(kind, k, pos, { src, gap: 700 }); } }
function surfPoint(ang, up, side) { const P = curP(), r = surfAt(P, ang), ca = Math.cos(ang), sa = Math.sin(ang); return { x: P.pos.x + ca * (r + up) - sa * side, y: P.pos.y + sa * (r + up) + ca * side }; }

/* ---------- Aktualisierung ---------- */
function update(dt) {
  if (G?.crash) { updateCrash(dt); return; }
  if (G?.sunFx) { updateSun(dt); return; }
  if (G?.lostFx) { updateLost(dt); return; }
  // Forschung/Flugbuch/Anleitung im Spiel: am Boden läuft die Welt weiter (Spieler steht still); echte Pause, Hauptmenü und Flug pausieren
  const live = liveOverlay(); setC('#runsOn', 'hidden', !live);
  if (!G || (overlay && !live) || G.over) return;
  if (live && (G.power < 8 || G.strandTimer > 0)) { setOverlay(null); toast(G.power < 8 ? 'Menü geschlossen – der Strom wird kritisch! Uran am Container in Strom umwandeln.' : 'Menü geschlossen – keine Vorräte mehr für einen Start.', 'warn', 4500); Snd.bad(); return; }
  if (live && overlay === 'build') { const key = JSON.stringify(G.inv) + (G.job ? G.job.kind : '') + JSON.stringify(G.research); if (key !== G._bk) { G._bk = key; renderBuild(); } }
  if (G.dlg && G.dlg.pause) return; // Entscheidung offen: Spiel wartet
  G.time += dt; worldTick(dt); driftHazards(dt); orbitPlanets(dt);
  if (G.tq && G.tq.length && G.time >= G.tq[0].t) { const q = G.tq.shift(); toast(q.msg, q.kind, q.ms); }
  lifeSupport(dt);
  if (G.over) return;
  syncRocket(G.rocket);
  switch (G.phase) {
    case 'ground': case 'exit': updateGround(dt); break;
    case 'launch': updateLaunch(dt); break;
    case 'flight': updateFlight(dt); break;
    case 'landing': updateLanding(dt); break;
  }
  input.actEdge = input.boardEdge = input.cycEdge = input.altEdge = input.fuelkEdge = input.rigEdge = input.jumpEdge = false;
  if (G.over) return;
  G.planets.forEach(p => { if (updateShape(p, dt)) p.dirty = true; });
  updateParts(dt); updateCamera(dt);
  cam.shake = Math.max(0, cam.shake - dt * 14);
}
function orbitPlanets(dt) { for (const D of G.field) { const o = D.orb; if (!o) continue; o.a = o.a0 + o.w * G.time; D.pos.x = o.s.x + Math.cos(o.a) * o.r; D.pos.y = o.s.y + Math.sin(o.a) * o.r; } }
function driftHazards(dt) {
  for (const h of G.haz) { if (!h.vx && !h.vy) continue; h.x += h.vx * dt; h.y += h.vy * dt; const b = h.box; if (!b) continue; const bw = b.x1 - b.x0, bh = b.y1 - b.y0; if (h.x < b.x0) h.x += bw; else if (h.x > b.x1) h.x -= bw; if (h.y < b.y0) h.y += bh; else if (h.y > b.y1) h.y -= bh; }
}
function lifeSupport(dt) {
  const ground = G.phase === 'ground' || G.phase === 'exit', pl = G.player;
  let dt_ = ground ? CFG.DT_G : CFG.DT_F, dp = ground ? CFG.DP_G : CFG.DP_F;
  if (ground) { if (hasHab()) { dt_ *= .75; dp *= .65; } if (hasMod('solar')) dp *= 1 - resEff('solar'); if (pl.mining) dt_ *= 2; if (pl.welding) dt_ *= 1.5; }
  if (ground && curP().trait === 'vulkan') dp *= 1.6;
  G.power = Math.max(0, G.power - dp * dt);
  if (G.power < 20 && !G.warned.pw) { G.warned.pw = 1; Voice.say('power', 8000); toast('Strom wird knapp! Uran am Container in Strom umwandeln (E).', 'warn', 4000); Snd.bad(); }
  if (G.power > 30) G.warned.pw = 0;
  if (G.power <= 0 && ground && G.inv.cells > 0) { G.inv.cells--; G.power = CFG.CELL_POWER; toast('Notstrom: 1 Uran automatisch verbraucht.', 'warn', 3000); gain('power', CFG.CELL_POWER, surfPoint(pl.ang, 70, 0), { src: 'notstrom' }); }
  if (G.power <= 0 && ground) endGame('power');
}
// Lagerstätten sind unsichtbar: nur Maschinen, Stapel und die gerade vom Detektor getroffene Fundstelle sind zu sehen
// Bekannte Fundstelle: dort steht ein Fähnchen (vom Detektor gesetzt) – Maschine bauen und Handabbau gehen dann ohne Detektor
const detAt = d => !!(G && !d.rig && d.left > 0 && (d.flag || (G.det && G.detHit === d)));
const depVisible = (P, d) => d.rig || d.pile > 0 || !!d.flag || detAt(d);
function plantFlag(d) { if (d.flag) return; d.flag = { t: animT }; Snd.tone(880, .05, 'square', .05, 0); setTimeout(() => Snd.tone(1320, .07, 'triangle', .05, 0), 70); const w = depWorld(d); for (let i = 0; i < 8; i++) spawn(w.x + (Math.random() - .5) * 10, w.y - 4, (Math.random() - .5) * 70, -20 - Math.random() * 60, .5, 3, RES_COL[d.type], true); }
function depWorldAng(P, a) { const rr = surfAt(P, a); return { x: P.pos.x + Math.cos(a) * rr, y: P.pos.y + Math.sin(a) * rr }; }
function toggleDetector() {
  G.det = !G.det; G.detT = 0; G.detHit = null; Snd.ok();
  toast(G.det ? 'Detektor AN – geh langsam, lausche auf das Signal.' : 'Detektor aus.', G.det ? 'good' : 'warn', 2200);
}
function detectorTick(dt) {
  const P = curP(), pl = G.player, R = Math.max(60, pl.r); if (!G.det) return;
  if (G.power < 1) { G.det = false; G.detHit = null; toast('Detektor ohne Strom.', 'warn', 2000); return; }
  G.power -= .04 * dt;
  let best = null, bd = 1e9;
  for (const d of P.deposits) { if (d.left <= 0 || d.rig || d.flag) continue; const dist = Math.abs(angDiff(pl.ang, d.ang)) * R; if (dist < bd) { bd = dist; best = d; } } // Fähnchen = schon bekannt
  G.detD = bd;
  if (G.detHit && (G.detHit.rig || G.detHit.left <= 0 || Math.abs(angDiff(pl.ang, G.detHit.ang)) * R > 40)) G.detHit = null; // Fundstelle verlassen
  if (!best) return;
  if (G.detHit) return;
  if (bd < 26) { G.detHit = best; plantFlag(best); Snd.ok(); Snd.tone(1320, .22, 'sine', .08, 0); const tr = richTier(best); toast('Fündig! ' + RES_N[best.type] + '-Vorkommen: ' + TIER_N[tr] + ' (' + '●'.repeat(tr + 1) + '○'.repeat(3 - tr) + ') – Fähnchen gesetzt. G: Abbaumaschine aufstellen.', 'good', 4200); return; }
  G.detT -= dt;
  if (G.detT <= 0 && bd < 520) { const near = 1 - Math.min(1, bd / 520); G.detT = .12 + (1 - near) * (1 - near) * 1.1; Snd.tone(520 + near * 900, .06 + .03 * near, 'sine', .06, 0); }
}
function startJob(kind, type, obj, angFn, h, dur) { G.job = { kind, type, obj, angFn, h, dur, work: false, t: 0 }; if (kind !== 'unrig') toast(kind === 'res' ? 'Forschung läuft am Forschungs-Modul …' : 'Bauarbeiten …', 'good', 1800); }
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
function jobTick(dt) {
  const j = G.job; if (!j) return; const P = curP(), pl = G.player, R = Math.max(60, pl.r), ang = j.angFn(), o = j.obj;
  const side = angDiff(ang, pl.ang) >= 0 ? 1 : -1, stand = ang + side * (j.kind === 'mod' || j.kind === 'res' ? 34 : 24) / R, dd = angDiff(pl.ang, stand);
  pl.dir = -side;
  if (Math.abs(dd) * R > 3) { const mx = 80 * dt / R; pl.ang += clamp(dd, -mx, mx); pl.walk += dt * 9; j.work = false; return; }
  pl.walk = 0; j.work = true; pl.welding = true; (G.sfx ||= {}).weld = G.time; j.t += dt; o.bt = j.kind === 'unrig' ? Math.max(0, 1 - j.t / j.dur) : Math.min(1, j.t / j.dur);
  if (j.kind === 'unrig') { // Abbauen: dieselbe Animation rückwärts
    const tip = surfPoint(ang, j.h * o.bt, 0); if (Math.random() < dt * 50) { const a = Math.random() * TAU, sp = 40 + Math.random() * 120; spawn(tip.x + (Math.random() - .5) * 30, tip.y + (Math.random() - .5) * 8, Math.cos(a) * sp, Math.sin(a) * sp, .3 + Math.random() * .3, 2 + (Math.random() * 3 | 0), ['#fff7c2', '#7fd8ff', '#ffd24a', '#cdd6e2'][Math.random() * 4 | 0], true); }
    j.snd = (j.snd || 0) - dt; if (j.snd <= 0) { j.snd = .4; if (weldStyle() === 1) Snd.mine(); }
    if (j.t >= j.dur) {
      G.job = null; o.rig = 0; o.bt = 1; G.machines++; const w = depWorld(o); gain('mach', 1, { x: w.x, y: w.y - 40 }, { src: 'pack' }); Snd.build(); cam.shake = 1.5;
      for (let i = 0; i < 12; i++) spawn(w.x + (Math.random() - .5) * 30, w.y - Math.random() * 20, (Math.random() - .5) * 90, -Math.random() * 90, .7, 3 + (Math.random() * 3 | 0), '#cdd6e2', true);
      if (o.left > 0) o.flag = o.flag || { t: animT }; // Fähnchen kehrt zurück
      toast('Abbaumaschine abgebaut – im Gepäck.' + (o.pile > 0 ? ' Der Stapel bleibt liegen – hinlaufen sammelt ihn ein.' : ''), 'good', 3200);
    }
    return;
  }
  const tip = surfPoint(ang, j.h * o.bt, 0), st = weldStyle(), col = [['#fff7c2', '#7fd8ff', '#ffffff'], ['#ffd24a', '#ffffff', '#ffb347'], ['#cfc9de', '#9aa3b5', '#ffffff'], ['#b9aea0', '#8d8478', '#d0c6b4'], ['#ff9a3a', '#ffd24a', '#fff3b0']][st];
  if (Math.random() < dt * 50) { const a = Math.random() * TAU, sp = 40 + Math.random() * 120; spawn(tip.x + (Math.random() - .5) * 30, tip.y + (Math.random() - .5) * 8, Math.cos(a) * sp, Math.sin(a) * sp, .3 + Math.random() * .3, 2 + (Math.random() * 3 | 0), col[Math.random() * 3 | 0], true); }
  j.snd = (j.snd || 0) - dt; if (j.snd <= 0) { j.snd = .4; if (weldStyle() === 1) Snd.mine(); }
  if (o.bt >= 1 && j.kind === 'rig') {
    const t = RIG[j.type];
    if (j.carried && G.machines > 0) G.machines--;
    else if (!j.carried && canPay(t.cost)) payCost(t.cost);
    else { G.job = null; o.rig = 0; toast('Aufbau abgebrochen – Material fehlt.', 'warn', 3000); Snd.bad(); return; }
  }
  if (o.bt >= 1 && j.kind === 'res') {
    G.job = null; const n = (G.research[j.type] || 0) + 1; G.research[j.type] = n; G.stats.built++; G.stats.bonus += 60 * n; Snd.build(); Snd.ok(); cam.shake = 1.5; logbook(L => { L.parts++; });
    for (let i = 0; i < 24; i++) spawn(tip.x + (Math.random() - .5) * 50, tip.y + (Math.random() - .5) * 30, (Math.random() - .5) * 160, -Math.random() * 140, .9, 3 + (Math.random() * 3 | 0), ['#ffd24a', '#7fd8ff', '#ffffff', '#5dff3a'][Math.random() * 4 | 0], true);
    { const lp = surfPoint(labAng(), 90, 0); floatText(lp.x, lp.y, RESEARCH[j.type].name + ' ' + ROMAN[n], '#ffd24a'); Snd.tone(660, .12, 'triangle', .06, 0); setTimeout(() => Snd.tone(990, .16, 'triangle', .06, 0), 120); } // Popup am Forschungs-Modul
    toast(RESEARCH[j.type].name + ' · Stufe ' + ROMAN[n] + ' erforscht: ' + RESEARCH[j.type].txt(RESEARCH[j.type].eff[n - 1]) + ' – gilt ab sofort auf jeder Welt.', 'good', 5000);
    return;
  }
  if (o.bt >= 1) {
    G.job = null; G.stats.built++; G.stats.bonus += j.kind === 'mod' ? 40 : 20; Snd.build(); cam.shake = 2;
    for (let i = 0; i < 16; i++) spawn(tip.x + (Math.random() - .5) * 40, tip.y + (Math.random() - .5) * 20, (Math.random() - .5) * 140, -Math.random() * 120, .7, 3 + (Math.random() * 3 | 0), Math.random() < .5 ? '#ffd24a' : '#ffffff', true);
    toast((j.kind === 'mod' ? MOD[j.type].name + ' errichtet.' : 'Abbaumaschine läuft – Rohstoffe landen als Stapel daneben; hinlaufen sammelt sie ein.'), 'good', 3000);
  }
}
const costStr = c => Object.keys(c).map(k => RES_N[k] + ' ' + c[k]).join(', ');
const costHtml = c => Object.keys(c).map(k => `<span class="${G.inv[k] >= c[k] ? 'ok' : 'miss'}">${RES_N[k]} ${G.inv[k]}/${c[k]}${G.inv[k] >= c[k] ? ' ✓' : ' ✗ fehlt'}</span>`).join(' · ');
function rigState(d) { const P = curP(); if (d.left <= 0) return 'empty'; if (d.pile >= (PILE_CAP[d.type] || 12)) return 'full'; if (G.power <= 5) return 'nopow'; return 'work'; }
const ST_TXT = { work: 'fördert', full: 'Puffer voll – zum Stapel laufen', empty: 'Vorkommen erschöpft', nopow: 'zu wenig Strom' };
function placeRig(d) {
  if (G.job) return;
  if (d.rig) {
    if (!done_(d)) return;
    startJob('unrig', d.type, d, () => d.ang, 34, 2.0); d.pulse = 0; toast('Abbaumaschine wird abgebaut …', 'good', 1800); return; // Bauanimation rückwärts, Maschine erst am Ende im Gepäck
  }
  if (d.left <= 0) { toast('Dieses Vorkommen ist erschöpft.', 'warn', 2200); Snd.bad(); return; }
  const carried = G.machines > 0, t = RIG[d.type];
  if (!carried && !canPay(t.cost)) { toast('Material fehlt: ' + costStr(t.cost) + ' (im Gepäck keine Maschine).', 'warn', 3200); Snd.bad(); return; }
  if (!detAt(d)) { toast('Hier ist keine bekannte Fundstelle – erst mit dem Detektor (Q) suchen, dann steht dort ein Fähnchen.', 'warn', 2400); Snd.bad(); return; }
  d.flag = d.flag || { t: animT }; d.rig = 1; d.rigT = 0; d.bt = 0; startJob('rig', d.type, d, () => d.ang, 34, 2.4); G.job.carried = carried;
  G.det = false; G.detHit = null; // Detektor wird zum Aufbau eingepackt – für die nächste Fundstelle wieder mit Q einschalten
}
function collectPile(d) {
  if (!(d.pile > 0)) return; const n = d.pile, w = depWorld(d), P = curP(), r0 = surfAt(P, d.ang) - 2, ca = Math.cos(d.ang + PI / 2), sa = Math.sin(d.ang + PI / 2), bx = P.pos.x + Math.cos(d.ang) * r0, by = P.pos.y + Math.sin(d.ang) * r0;
  // Brocken fliegen sichtbar zum Astronauten und schrumpfen
  pileLayout(d.type, n, P.grav || 1).forEach((q, i) => (G.flyFx ||= []).push({ type: d.type, x: bx + q.x * ca - q.y * sa, y: by + q.x * sa + q.y * ca, rot: d.ang + PI / 2, t: -i * .03, dur: .42 + Math.random() * .12 }));
  G.inv[d.type] += n; d.pile = 0; gain(d.type, n, { x: w.x, y: w.y - 30 }, { src: 'pile' });
}
const REWARD_N = { tank: 'Reservetank (+20 Tankkapazität)', machine: 'zusätzliche Abbaumaschine' };
function checkCleared(P) {
  if (P.cleared || !P.deposits.every(q => q.left <= 0)) return;
  P.cleared = 1; G.stats.cleared++; G.inv.cells += 2; G.inv.metal += 4; const pp = surfPoint(G.player.ang, 60, 0);
  gain('cells', 2, pp, { src: 'clear' }); gain('metal', 4, { x: pp.x, y: pp.y - 18 }, { src: 'clear' });
  if (P.reward === 'machine') { G.machines++; gain('mach', 1, { x: pp.x, y: pp.y - 36 }, { src: 'clear' }); } else { G.rocket.bonusCap = (G.rocket.bonusCap || 0) + 20; G.rocket.sprite = null; gain('tank', 20, { x: pp.x, y: pp.y - 36 }, { src: 'clear' }); }
  toast('Planet vollständig abgebaut! Belohnung: ' + REWARD_N[P.reward || 'tank'] + ' · dazu 2 Uran + 4 Metall', 'good', 6000); Snd.ok(); Snd.build();
  missionEvent('clear', P); logbook(L => { L.cleared++; L.parts++; });
}
/* Handabbau: langsam, ohne Maschine – an einer Fundstelle des Detektors E halten. So kommt man auf jeder Welt aus eigener Kraft wieder weg. */
const HAND_T = { ice: 2.2, metal: 2.4, cells: 3.4, gold: 4.5, rare: 5 };
function handMine(dt, d) {
  const P = curP(), pl = G.player; if (d.left <= 0) return;
  pl.mining = true; pl.dir = angDiff(pl.ang, d.ang) >= 0 ? 1 : -1; G.power -= .05 * dt;
  d.hand = (d.hand || 0) + dt * (resEff('drill') || 1);
  G.acc.hm = (G.acc.hm || 0) - dt;
  if (G.acc.hm <= 0) { G.acc.hm = .45; Snd.mine(); const w = depWorld(d); for (let i = 0; i < 4; i++) spawn(w.x + (Math.random() - .5) * 16, w.y + (Math.random() - .5) * 8, (Math.random() - .5) * 70, -Math.random() * 70, .5, 3, Math.random() < .5 ? RES_COL[d.type] : P.pal.base[1], true); }
  if (d.hand >= HAND_T[d.type]) {
    d.hand = 0; d.left--; P.done++; G.stats.mined++; G.inv[d.type]++; d.pulse = 1;
    const w = depWorld(d); gain(d.type, 1, { x: w.x, y: w.y - 30 }, { src: 'hand' }); addCarve(P, d.ang, 1.2, 12); checkCleared(P);
  }
}
const nextStack = d => d.rig && done_(d) ? clamp(d.rigT / RIG_RATE[d.type][1], 0, 1) : clamp((d.hand || 0) / HAND_T[d.type], 0, 1);
function baseTick(dt) {
  const P = curP(), T = G.tick ||= { g: 0, w: 0, c: 0 };
  for (const d of P.deposits) {
    if (d.pulse > 0) d.pulse = Math.max(0, d.pulse - dt * 1.6);
    if (!d.rig || !done_(d)) continue;
    const st = rigState(d); d.st = st; if (st !== 'work') continue;
    G.power -= .12 * dt; const [u, sec] = RIG_RATE[d.type]; d.rigT += dt * (resEff('drill') || 1);
    if (d.rigT >= sec) {
      d.rigT = 0; const n = Math.min(u, d.left, (PILE_CAP[d.type] || 12) - d.pile);
      if (n > 0) { d.pile += n; d.left -= n; P.done += n; G.stats.mined += n; d.pulse = 1; const w = depWorld(d); gain(d.type, n, { x: w.x + 26, y: w.y - 22 }, { pile: true, gap: 1500, src: 'rig' }); }
      checkCleared(P);
    }
  }
  for (const m of P.modules) if (m.auto && m.bt < 1) m.bt = Math.min(1, m.bt + dt / 1.6); // Forschungs-Anlagen bauen sich bei der Landung von selbst auf
  const mpos = t => surfPoint(labAng(), 70, 0);
  if (hasMod('gen')) { const [thr, add] = resEff('gen'); T.g += dt; if (T.g > 3) { T.g = 0; if (G.power < thr && G.inv.cells > 0) { G.inv.cells--; const p0 = G.power; G.power = Math.min(100, G.power + add); gain('power', G.power - p0, mpos('gen'), { src: 'gen' }); } } }
  if (hasMod('wat')) { T.w += dt; if (T.w > resEff('wat')) { T.w = 0; if (G.inv.ice > 0 && G.water < CFG.WATER_CAP - 10) { G.inv.ice--; const w0 = G.water; G.water = Math.min(CFG.WATER_CAP, G.water + CFG.ICE_WATER); gain('water', G.water - w0, mpos('wat'), { src: 'wat', gap: 1500 }); } } }
  if (hasMod('cfab')) { const [iv, mc] = resEff('cfab'); T.c += dt; if (T.c > iv) { T.c = 0; if (G.inv.metal >= mc && G.inv.ice >= 1 && G.power > 8) { G.inv.metal -= mc; G.inv.ice--; G.inv.cells++; G.power -= 1.5; gain('cells', 1, mpos('cfab'), { src: 'cfab' }); } } }
}
function findInteract() {
  const P = curP(), pl = G.player, R = Math.max(60, pl.r), hw = rocketHalfW(G.rocket);
  let best = null, bd = 42;
  for (const d of P.deposits) {
    if (d.pile > 0) { const dp = Math.abs(angDiff(pl.ang, d.ang + 26 / R)) * R; if (dp < bd && dp < 24) { bd = dp; best = { kind: 'pile', d }; } }
    if (!(d.rig || detAt(d))) continue;
    const distance = Math.abs(angDiff(pl.ang, d.ang)) * R * (!d.rig && G.det && G.detHit === d ? .4 : 1); // frischer Detektorfund hat Vorrang; Fähnchen zählen normal
    if (distance < bd) { bd = distance; best = { kind: 'dep', d }; }
  }
  const dHab = hasHab() ? Math.abs(angDiff(pl.ang, modAng())) * R : 1e9;
  if (bd < 13 && !(dHab < 12 && dHab < bd)) return best; // direkt am Container hat der Container Vorrang
  if (P.bohr && !P.bohr.taken && Math.abs(angDiff(pl.ang, P.bohr.ang)) * R < 30) return { kind: 'bohr' };
  if (dHab < 26) return { kind: 'hab' };
  if (Math.abs(angDiff(pl.ang, P.padAng)) * R < hw + (pl.tgt && pl.tgt.kind === 'rocket' ? 44 : 30)) return { kind: 'rocket' };
  return best;
}
const TOOL_CYCLE = 2.4;
const weldStyle = () => Math.floor(G.time / TOOL_CYCLE + G.rocket.lvl * 1.7) % 5; // 0 schweißen 1 hämmern 2 schrauben 3 bohren 4 flexen
function weldTip(pl) { if (G.job && G.job.work) { const P = curP(), R = Math.max(60, pl.r), s = angDiff(G.job.angFn(), pl.ang) >= 0 ? 1 : -1; return surfPoint(pl.ang - s * 8 / R, 24 + Math.sin(G.time * 6) * 3, 0); } const P = curP(), R = Math.max(60, pl.r), s = angDiff(P.padAng, pl.ang) >= 0 ? 1 : -1, st = weldStyle(); const up = 27 + Math.sin(G.time * (st === 1 ? 10 : 3)) * (st === 1 ? 5 : 3); return surfPoint(P.padAng + s * (rocketHalfW(G.rocket) + 3) / R, up, 0); }
function updateGround(dt) {
  const P = curP(), pl = G.player, R = Math.max(60, pl.r), r = G.rocket;
  pl.t += dt;
  if (pl.lock > 0) pl.lock -= dt;
  const user = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (G.fetch && user) { G.fetch = null; toast('Einsammeln abgebrochen.', 'warn', 1800); }
  let mv = G.job ? 0 : pl.lock > 0 ? (G.phase === 'exit' ? 1 : 0) : user;
  if (G.fetch && !G.job && G.phase === 'ground') mv = fetchTick(dt);
  if (G.phase === 'exit' && pl.lock <= 0) G.phase = 'ground';
  const tgt = G.phase === 'ground' ? findInteract() : null; pl.tgt = tgt;
  if (mv) {
    if (pl.h > 0) { pl.jv = (pl.jv || 0) * (1 - .3 * dt) + mv * 92 * .25 * dt * 4; pl.jv = clamp(pl.jv, -92, 92); if (mv) pl.dir = mv; } // in der Luft: Schwung, A/D lenkt nur leicht, keine Schritte
    else { pl.dir = mv; pl.walk += dt * 9; pl.ang += mv * 92 * dt / R; pl.jv = mv * 92; }
  } else { pl.walk = 0; if (!(pl.h > 0)) pl.jv = 0; }
  if (pl.h > 0) { pl.ang += (pl.jv || 0) * dt / R; pl.walk = 0; }
  pl.r += (surfAvg(P, pl.ang, 10, 3) - pl.r) * Math.min(1, dt * 14);
  jumpTick(dt, G.phase === 'ground' && !G.job && !G.fetch && !G.dlg && !G.ask);
  pl.mining = pl.welding = pl.fueling = pl.supply = pl.drinking = false;
  const ready = G.phase === 'ground' && !mv && !G.job && !G.fetch;
  pl.mine = 0;
  if (G.phase === 'ground' || G.phase === 'exit') baseTick(dt);
  // Stapel werden beim Hinlaufen automatisch eingesammelt (kleine Reichweite um den Stapel)
  if (G.phase === 'ground') for (const d of P.deposits) if (d.pile > 0 && Math.abs(angDiff(pl.ang, d.ang + 26 / R)) * R < 30) collectPile(d);
  if (G.job && G.phase === 'ground') jobTick(dt); else if (G.job) G.job = null;
  if (G.phase === 'ground' && input.cycEdge) toggleDetector();
  if (G.phase === 'ground' || G.phase === 'exit') detectorTick(dt);
  if (!input.rig) G.rigLock = false; else if (G.job) G.rigLock = true; // G muss nach Aufstellen/Abbauen (bzw. während der Bauzeit gedrückt) erst losgelassen werden
  if (G.phase === 'ground' && tgt && (tgt.kind === 'dep' || tgt.kind === 'pile') && !G.job) {
    const d = tgt.d;
    if (d.rig) { if (input.rig && !G.rigLock) { G.rigHold = (G.rigHold || 0) + dt; if (G.rigHold >= .9) { G.rigHold = 0; G.rigLock = true; placeRig(d); } } else G.rigHold = 0; }
    else { G.rigHold = 0; if (input.rigEdge && !G.rigLock) { placeRig(d); G.rigLock = true; } }
    if (input.actEdge && d.pile > 0) collectPile(d);
    else if (tgt.kind === 'dep' && !d.rig && detAt(d) && input.act && ready && !(d.pile > 0)) handMine(dt, d);
  } else G.rigHold = 0;
  G.activeDep = tgt && (tgt.kind === 'dep' || tgt.kind === 'pile') ? tgt.d : (G.det && G.detHit) || null;
  const wasWeld = G.weld.act; G.weld.act = false;
  if (tgt && tgt.kind === 'bohr' && ready && input.act) bohrTick(dt); else if (P.bohr) P.bohr.hold = 0;
  if (tgt && ready) {
    if (tgt.kind === 'rocket') {
      const dA = angDiff(P.padAng, pl.ang), side = dA >= 0 ? 1 : -1; if (Math.abs(dA) * R > 8) pl.dir = -side;
      if (input.boardEdge) {
        tryLaunch();
        if (G.phase === 'launch') return;
      }
      if (input.act) doFuel(dt); // E: nur tanken – die Tankgröße ändert sich dabei nie
      else if (input.fuelk) { if (input.fuelkEdge) { const chk = buildCheck(); if (!chk.ok) { toast('Ausbau nicht möglich – ' + chk.bad.join(' · '), 'warn', 3200); Snd.bad(); } } doWeld(dt, side); } // R: Tank ausbauen
      if (input.alt) repairHull(dt);
    } else if (tgt.kind === 'hab') {
      if (input.act) doSupply(dt);
    }
  }
  if (!G.weld.act && G.weld.p > 0) G.weld.p = Math.max(0, G.weld.p - dt * .6);
  if (wasWeld && !G.weld.act) Snd.thrust(0);
  if (G.phase === 'ground') {
    G.sT += dt; if (G.sT > 1) { G.sT = 0; checkStranded(); G.jumpHint = jumpHint(); }
    if (G.strandTimer > 0) { G.strandTimer -= dt; if (G.strandTimer <= 0) { if (strandedNow()) endGame('stranded'); else G.strandTimer = 0; } }
  }
}
/* Verlassenes Bohrfeld: E halten birgt eine Abbaumaschine (+ etwas Metall) */
function bohrTick(dt) {
  const P = curP(), b = P.bohr, pl = G.player; pl.welding = true; (G.sfx ||= {}).weld = G.time; b.hold += dt;
  if (Math.random() < dt * 20) { const w = surfPoint(b.ang, 20, 0); spawn(w.x, w.y, (Math.random() - .5) * 100, -Math.random() * 90, .4, 3, Math.random() < .5 ? '#ffd24a' : '#cdd6e2', true); }
  if (b.hold < 1.6) return;
  b.taken = true; b.hold = 0; G.machines++; G.inv.metal += 5; G.stats.bohr++; cam.shake = 2; const bp = surfPoint(b.ang, 60, 0);
  gain('mach', 1, bp, { src: 'bohr' }); gain('metal', 5, { x: bp.x, y: bp.y - 18 }, { src: 'bohr' });
  toast('Abbaumaschine geborgen (+5 Metall)! Mit ' + G.machines + ' Maschinen kannst du ' + (G.machines > 1 ? 'mehrere Vorkommen gleichzeitig' : 'ein weiteres Vorkommen') + ' abbauen.', 'good', 6000);
  missionEvent('bohr', P); logbook(L => { L.bohr++; });
}
/* ---------- Adventure-Dialog: Antwortzeilen im Spiel statt Dialogfenster ----------
   talk(titel, [{ t: 'Text', k: 'schlüssel', safe: true }], rückruf, { pause }) – Auswahl mit ↑/↓ bzw. W/S, Enter/E, Ziffern 1–9,
   Klick/Tipp auf die Zeile; Esc/Q wählt die sichere Option. Entscheidungen zum Start pausieren das Spiel. */
function clearKeys() { Object.keys(keyState).forEach(k => keyState[k] = false); Object.keys(touchState).forEach(k => touchState[k] = false); recomputeInput(); input.actEdge = input.boardEdge = input.cycEdge = input.altEdge = input.fuelkEdge = input.rigEdge = input.jumpEdge = false; }
function talk(title, options, cb, opt = {}) {
  if (!G) return; G.dlg = { title, options, cb, sel: 0, pause: opt.pause !== false }; clearKeys(); Snd.thrust(0);
  Snd.play('radio_0' + (1 + Math.floor(Math.random() * 3)), .5) || Snd.tone(660, .06, 'triangle', .05);
  renderTalk();
}
function renderTalk() {
  const el = $('#talk'), d = G && G.dlg; el.classList.toggle('hidden', !d); document.body.classList.toggle('talking', !!d); if (!d) return;
  $('#talkSay').textContent = d.title;
  $('#talkOpts').innerHTML = d.options.map((o, i) => `<div class="tline${i === d.sel ? ' sel' : ''}" data-i="${i}"><span class="tn">${i + 1}.</span> ${o.t}</div>`).join('');
}
function talkAnswer(i) {
  const d = G && G.dlg; if (!d) return; const o = d.options[i]; if (!o) return;
  G.dlg = null; renderTalk(); clearKeys(); Snd.play('ui_click', .6) || Snd.ok(); d.cb(o.k);
}
function talkCancel() { const d = G && G.dlg; if (!d) return; const i = d.options.findIndex(o => o.safe); talkAnswer(i >= 0 ? i : d.options.length - 1); }
function talkKey(k) {
  const d = G.dlg, n = d.options.length;
  if (k === 'ArrowUp' || k === 'w' || k === 'W') { d.sel = (d.sel + n - 1) % n; renderTalk(); Snd.tone(520, .03, 'square', .03); }
  else if (k === 'ArrowDown' || k === 's' || k === 'S') { d.sel = (d.sel + 1) % n; renderTalk(); Snd.tone(520, .03, 'square', .03); }
  else if (k === 'Enter' || k === 'e' || k === 'E' || k === ' ') talkAnswer(d.sel);
  else if (/^[1-9]$/.test(k)) talkAnswer(+k - 1);
  else if (k === 'Escape' || k === 'q' || k === 'Q') talkCancel();
}
// Sprechzeile folgt dem Astronauten
function placeTalk() {
  if (!G || !G.dlg) return; const P = curP(), pl = G.player, z = cam.zoom, R = pl.r + 64, sx = W / 2 + cam.shift + (P.pos.x + Math.cos(pl.ang) * R - cam.x) * z, sy = H / 2 + (P.pos.y + Math.sin(pl.ang) * R - cam.y) * z;
  const e = $('#talkSay'); e.style.left = clamp(sx, 160, W - 160) + 'px'; e.style.top = clamp(sy, 60, H - 220) + 'px';
}
function startFetch() {
  const P = curP(), pl = G.player; G.dlg = null; renderTalk();
  const list = P.deposits.filter(d => d.pile > 0).sort((a, b) => Math.abs(angDiff(pl.ang, a.ang)) - Math.abs(angDiff(pl.ang, b.ang)));
  G.fetch = { list, t: 0 }; toast('Der Astronaut läuft hin, sammelt die Stapel ein und kommt zurück (A/D bricht ab).', 'good', 3200);
}
function fetchTick(dt) {
  const P = curP(), pl = G.player, R = Math.max(60, pl.r), f = G.fetch, d = f.list[0], target = d ? d.ang : P.padAng, dd = angDiff(pl.ang, target) * R;
  if (Math.abs(dd) > 4) return Math.sign(dd);
  if (d) {
    f.t += dt; pl.welding = true; (G.sfx ||= {}).weld = G.time;
    if (f.t >= .9) { f.t = 0; if (d.pile > 0) collectPile(d); f.list.shift(); }
    return 0;
  }
  G.fetch = null; toast('Stapel eingesammelt – F startet.', 'good', 3000); return 0;
}
function doWeld(dt, side) {
  const r = G.rocket, P = curP(), pl = G.player, w = G.weld;
  const chk = buildCheck(); if (!chk.ok) return; // Gründe stehen im Hinweisfeld an der Rakete (kein Warnton beim reinen Tanken)
  const c = chk.c;
  w.act = true; pl.welding = true; (G.sfx ||= {}).weld = G.time;
  const R = Math.max(60, pl.r), stand = P.padAng + side * (rocketHalfW(r) + 18) / R, dd = angDiff(pl.ang, stand), mx = 60 * dt / R; if (Math.abs(dd) > .01) pl.ang += clamp(dd, -mx, mx);
  w.p += dt / STEP_T;
  const tip = weldTip(pl);
  const st = weldStyle(), cols = [['#fff7c2', '#7fd8ff', '#ffd24a', '#ffffff'], ['#ffd24a', '#ffffff', '#ffb347', '#fff3b0'], ['#cfc9de', '#9aa3b5', '#ffffff', '#6c7686'], ['#b9aea0', '#8d8478', '#d0c6b4', '#6c5d58'], ['#ff9a3a', '#ffd24a', '#fff3b0', '#ff7a3a']][st];
  const n = [3, 1, 1, 2, 5][st], up = { x: Math.cos(P.padAng), y: Math.sin(P.padAng) }, dirx = Math.cos(pl.ang + (angDiff(P.padAng, pl.ang) >= 0 ? PI / 2 : -PI / 2));
  for (let i = 0; i < n; i++) if (Math.random() < dt * (st === 1 ? 14 : 60)) {
    let a = Math.random() * TAU, sp = 60 + Math.random() * 160, vx, vy;
    if (st === 0) { vx = Math.cos(a) * sp; vy = Math.sin(a) * sp - 40; }
    else if (st === 1) { if (Math.sin(G.time * 10) < .6) continue; vx = Math.cos(a) * sp * 1.4; vy = Math.sin(a) * sp * 1.4; }
    else if (st === 2) { vx = Math.cos(a) * sp * .25; vy = Math.sin(a) * sp * .25 - 20; }
    else if (st === 3) { vx = Math.cos(a) * sp * .45; vy = Math.sin(a) * sp * .45 + 30; }
    else { a = -PI / 2 + (Math.random() - .3) * 1.1; vx = Math.cos(a) * sp * 1.6 + up.x * 0; vy = Math.sin(a) * sp * 1.1 - 30; }
    spawn(tip.x, tip.y, vx, vy, .25 + Math.random() * (st === 4 ? .5 : .4), 2 + (Math.random() * (st === 3 ? 4 : 3) | 0), cols[Math.random() * 4 | 0], st !== 3 && st !== 2);
  }
  w.snd = (w.snd || 0) - dt; if (w.snd <= 0) { w.snd = .4; if (weldStyle() === 1) Snd.mine(); }
  if (w.p >= 1) {
    w.p = 0; G.inv.metal -= c.metal; G.water -= c.water; G.power -= c.power; G.stats.built++;
    const cap0 = rstats(r).cap; growRocket(r); logbook(L => { L.parts++; });
    toast('Tank ausgebaut: Kapazität ' + cap0 + ' → ' + rstats(r).cap + '. Der neue Platz ist leer – E halten zum Tanken.', 'good', 3800);
    Snd.build(); cam.shake = 2.5;
    const pose = rocketPose(P, P.padAng, 0), up = { x: Math.cos(P.padAng), y: Math.sin(P.padAng) }, top = rocketUnitsH(r) * .6;
    for (let i = 0; i < 18; i++) spawn(pose.pos.x + up.x * top * Math.random() + (Math.random() - .5) * 40, pose.pos.y + up.y * top * Math.random() + (Math.random() - .5) * 40, (Math.random() - .5) * 140, (Math.random() - .5) * 140, .7, 3 + (Math.random() * 3 | 0), Math.random() < .5 ? '#ffd24a' : '#7fd8ff', false);
  }
}
function repairHull(dt) {
  if (G.hull >= 100 || G.inv.metal < 1) return;
  G.acc.rep = (G.acc.rep || 0) + dt; if (G.acc.rep < .7) return; G.acc.rep = 0;
  G.inv.metal--; G.hull = Math.min(100, G.hull + CFG.METAL_HULL); Snd.build();
}
function doFuel(dt) {
  const r = G.rocket, pl = G.player, cap = rstats(r).cap; if (r.fuel >= cap - .01) return;
  const pFloor = CFG.LAUNCH_POWER + 2; // Strom für den Start bleibt reserviert
  if (G.water < CFG.FUEL_WATER || G.power < CFG.FUEL_POWER + pFloor) { if (!G.warned.nf) { G.warned.nf = 1; toast(G.water < CFG.FUEL_WATER ? 'Zum Betanken fehlt Wasser – Eis am Container (E) schmelzen.' : 'Zum Betanken fehlt Strom (Startstrom bleibt reserviert) – Uran am Container in Strom umwandeln.', 'warn'); } return; }
  G.warned.nf = 0; pl.fueling = true; (G.sfx ||= {}).fuel = G.time;
  const per = 7 * dt, n = Math.min(per, cap - r.fuel, G.water / CFG.FUEL_WATER, (G.power - pFloor) / CFG.FUEL_POWER);
  r.fuel += n; G.water -= n * CFG.FUEL_WATER; G.power -= n * CFG.FUEL_POWER;
  const P = curP(), pose = rocketPose(P, P.padAng, 0);
  gainFlow('fuel', n, { x: pose.pos.x, y: pose.pos.y - 40 }, 'tank', 1.2);
  if (Math.random() < dt * 30) spawn(pose.pos.x + (Math.random() - .5) * 30, pose.pos.y + (Math.random() - .5) * 30, (Math.random() - .5) * 30, (Math.random() - .5) * 30, .6, 3, Math.random() < .5 ? '#9be8ff' : '#e8fbff', false);
}
function doSupply(dt) {
  const pl = G.player; pl.supply = true; let did = false;
  if (false) { pl.drinking = true; const d = Math.min(16 * dt, G.water, 100 - G.thirst); G.thirst += d; G.water -= d; G.acc.drink += dt; if (G.acc.drink > .3) { G.acc.drink = 0; Snd.tone(620 + Math.random() * 80, .05, 'sine', .04); } }
  G.acc.sup += dt; if (G.acc.sup < .35) return; G.acc.sup = 0;
  const hp = surfPoint(modAng(), 30, 0);
  if (G.inv.ice > 0 && G.water <= CFG.WATER_CAP - CFG.ICE_WATER) { const gw = CFG.ICE_WATER; G.inv.ice--; G.water = Math.min(CFG.WATER_CAP, G.water + gw); did = true; gain('water', gw, { x: hp.x - 16, y: hp.y }, { src: 'hab' }); }
  if (G.inv.cells > 0 && G.power <= 100 - CFG.CELL_POWER * .6) { G.inv.cells--; const p0 = G.power; G.power = Math.min(100, G.power + CFG.CELL_POWER); did = true; gain('power', G.power - p0, { x: hp.x + 16, y: hp.y - 18 }, { src: 'hab' }); }
  if (did) { for (let i = 0; i < 6; i++) spawn(hp.x + (Math.random() - .5) * 20, hp.y + (Math.random() - .5) * 10, (Math.random() - .5) * 40, -20 - Math.random() * 40, .8, 3, '#bfeaff', false); }
}
function depWorld(d) { const P = curP(), r = surfAt(P, d.ang); return { x: P.pos.x + Math.cos(d.ang) * r, y: P.pos.y + Math.sin(d.ang) * r }; }
function launchProblems() {
  const r = G.rocket, res = [];
  if (G.hull < 25) res.push('Rumpf zu beschädigt (mind. 25 %): X halten zum Reparieren.');
  if (G.power < CFG.LAUNCH_POWER + 2) res.push('Zu wenig Strom für den Start (' + CFG.LAUNCH_POWER + ').');
  const need = launchMin(r);
  if (fuelU(r.fuel) < need) res.push('Zu wenig Treibstoff (' + fuelU(r.fuel) + ' / ' + need + ', darin ' + landReserve(r) + ' Landereserve): an der Rakete E halten zum Tanken.');
  return res;
}
function canStillLaunch() {
  const r = G.rocket, s = rstats(r), fuelAdd = Math.max(0, Math.min(s.cap - r.fuel, (G.water + G.inv.ice * CFG.ICE_WATER) / CFG.FUEL_WATER, (G.power + G.inv.cells * CFG.CELL_POWER - CFG.LAUNCH_POWER - 2) / CFG.FUEL_POWER));
  return fuelU(r.fuel + fuelAdd) >= launchMin(r) && G.power + G.inv.cells * CFG.CELL_POWER >= CFG.LAUNCH_POWER + 2 && G.hull + G.inv.metal * CFG.METAL_HULL >= 25;
}
function strandedNow() {
  const P = curP(); if (P.deposits.some(d => d.pile > 0)) return false;
  if (P.bohr && !P.bohr.taken) return false;
  if (P.deposits.some(d => d.left > 0)) return false; // Handabbau ist immer möglich, solange etwas im Boden ist
  return !canStillLaunch();
}
function checkStranded() {
  if (G.strandTimer > 0 || G.phase !== 'ground') return;
  if (strandedNow()) { G.strandTimer = 3; toast('Alle nutzbaren Vorräte sind verbraucht – kein Start mehr möglich.', 'warn', 3500); }
}
// Allgemeiner Hinweis am Boden (keine Ziele, Richtungen oder Entfernungen)
function jumpHint() {
  const P = curP(), d = P.desc, W = G.world, r = G.rocket; if (!d) return '';
  const c = descC(d), sol = r.up && r.up.sail, stars = sol ? natStarsNear(W, c.x, c.y, 30000) : null; let best = Infinity;
  for (const t of natNear(W, c.x, c.y, 26000).concat(W.bridgeDescs)) { if (t.id === d.id || W.visited.has(t.id)) continue; const n = hopNeed(hopDist(d, t), r, sol ? routeSolarE(c, descC(t), stars) : 0).fuel; if (n < best) best = n; }
  G.jumpNeed = best;
  if (best > rstats(r).cap) return 'Die Wege werden länger: für den nächsten Sprung den Tank ausbauen';
  if (best > fuelU(r.fuel)) return 'Für den nächsten Sprung mehr Reserve einplanen';
  if (G.power < 70 && G.inv.cells > 0) return 'Vor dem Start Strom am Container auffüllen';
  return 'Vorbereitung reicht für einen nahen Sprung';
}

/* ---------- Start ---------- */
function tryLaunch(force) {
  if (G.job) { toast('Erst die laufenden Arbeiten abschließen.', 'warn', 2200); Snd.bad(); return; }
  const pr = launchProblems(); if (pr.length) { toast(pr[0], 'warn', 3500); Snd.bad(); return; }
  const P = curP(), piles = P.deposits.filter(d => d.pile > 0), rigs = P.deposits.filter(d => d.rig && done_(d));
  if ((rigs.length || piles.length) && !force) {
    const what = [rigs.length ? (rigs.length > 1 ? rigs.length + ' Abbaumaschinen stehen' : 'Meine Abbaumaschine steht') + ' noch draußen' : '', piles.length ? piles.map(d => d.pile + ' ' + RES_N[d.type]).join(', ') + ' liegt noch im Stapel' : ''].filter(Boolean).join(', und ');
    talk('Moment … ' + what + '.', [
      ...(piles.length ? [{ t: 'Stapel einsammeln', k: 'fetch' }] : []),
      { t: rigs.length ? 'Trotzdem starten – ' + (rigs.length > 1 ? 'die Maschinen bleiben' : 'die Maschine bleibt') + ' hier' : 'Trotzdem starten', k: 'go' },
      { t: 'Noch nicht starten', k: 'stay', safe: true }
    ], k => { if (k === 'fetch') startFetch(); else if (k === 'go') tryLaunch(true); });
    return;
  }
  G.dlg = null; renderTalk(); G.fetch = null;
  for (const d of P.deposits) if (d.rig && !done_(d)) { d.rig = 0; d.bt = 0; } // halb aufgebaute Maschine: Bau abgebrochen, Maschine bleibt im Gepäck
  G.job = null;
  startLaunch();
  if (rigs.length) { G.stats.left += rigs.length; toast('Zündung… ' + rigs.length + ' Abbaumaschine' + (rigs.length > 1 ? 'n bleiben' : ' bleibt') + ' auf ' + P.name + ' zurück.', 'warn', 3200); }
}
function startLaunch() {
  G.power -= curP().trait === 'duenn' ? 4 : CFG.LAUNCH_POWER;
  const P = curP(), pose = rocketPose(P, P.padAng, 0), r = G.rocket;
  r.pos = pose.pos; r.rot = pose.rot; r.vel = { x: 0, y: 0 }; r.leg = 1; r.flame = 0;
  Snd.play('hatch', .7); G.launchT0 = G.time; G.phase = 'launch'; G.launch = { t: 0, stage: 'ignite', alt: 0, ang: P.padAng }; G.flight = { t: 0, lastPt: { ...r.pos }, lostT: 0, note: '', from: { ...P.pos }, fromName: P.name, predT: 0 };
  G.curPath = [{ x: P.pos.x, y: P.pos.y }]; G.player.vis = 0; G.map = false; G.weld.p = 0;
  Snd.play('ignite', .9); toast('Zündung…', '', 2000); showHint(99);
}
function updateLaunch(dt) {
  const r = G.rocket, la = G.launch, P = curP(), s = rstats(r), up = { x: Math.cos(la.ang), y: Math.sin(la.ang) }, tn = { x: -up.y, y: up.x };
  la.t += dt; la.ft = (la.ft || 0) + dt;
  if (la.stage === 'ignite') {
    const pose = rocketPose(P, la.ang, 0); r.pos = pose.pos; r.rot = pose.rot; r.flame = clamp(la.t / 1.6, 0, 1) * 2.4; cam.shake = Math.max(cam.shake, r.flame * 3.2);
    Snd.thrust(Math.min(1, r.flame) * .9);
    launchFx(dt, 'ignite', Math.min(1, la.t / 1.6) * .7 + (la.t > 1.0 ? .3 : 0), la.t);
    if (la.t >= 1.0 && !la.flash) { la.flash = animT; Snd.play('ignite', .8) || Snd.boom(); } // Lichtblitz beim vollen Zünden
    if (la.t >= 1.45) { la.stage = 'lift'; la.t = 0; cam.shake = 7; Snd.play('launch_thunder', 1) || Snd.land(); }
    return;
  }
  r.flame = la.t < 1.2 ? 2 : 1; r.leg = Math.max(0, r.leg - dt * .8);
  const sp = Math.hypot(r.vel.x, r.vel.y);
  if (sp < CFG.LAUNCH_SPEED) { r.vel.x += up.x * s.a * 2.8 * dt; r.vel.y += up.y * s.a * 2.8 * dt; r.fuel = Math.max(0, r.fuel - s.burn * dt); } else r.flame = Math.max(0, r.flame - dt * 3);
  r.pos.x += r.vel.x * dt; r.pos.y += r.vel.y * dt; G.stats.dist += Math.hypot(r.vel.x, r.vel.y) * dt;
  launchFx(dt, 'lift', 1, la.t); Snd.thrust(Math.min(1, r.flame) * .6);
  const alt = Math.hypot(r.pos.x - P.pos.x, r.pos.y - P.pos.y) - P.Rmean;
  if (la.t > .7) { G.phase = 'flight'; G.launch = null; toast('A / D drehen · W Schub (nur Schub ändert den Kurs) · S bremst und kostet Treibstoff', 'good', 5000); }
}
function exhaust(dt, level, k) {
  if (level < .1) return; const r = G.rocket, c = rocketUnitsH(r) * .4;
  if (G.phase === 'flight') { const down = { x: -Math.sin(r.rot), y: Math.cos(r.rot) }, nz = { x: r.pos.x + down.x * c, y: r.pos.y + down.y * c }; // im All: kleine helle Abgas-Wölkchen
    if (Math.random() < dt * 26 * level) fxAdd({ type: 'trail', x: nz.x + down.x * 14, y: nz.y + down.y * 14, vx: down.x * 70 + r.vel.x * .3 + (Math.random() - .5) * 30, vy: down.y * 70 + r.vel.y * .3 + (Math.random() - .5) * 30, t: 0, life: .9 + Math.random() * .9, s: 4 + Math.random() * 5, k: .5 });
    if (Math.random() < dt * 30 * level) fxAdd({ type: 'ember', x: nz.x + down.x * 8, y: nz.y + down.y * 8, vx: down.x * 110 + r.vel.x * .5 + (Math.random() - .5) * 30, vy: down.y * 110 + r.vel.y * .5 + (Math.random() - .5) * 30, t: 0, life: .2 + Math.random() * .25, s: PX });
    return; }
  const down = { x: -Math.sin(r.rot), y: Math.cos(r.rot) }, nozzle = { x: r.pos.x + down.x * c, y: r.pos.y + down.y * c };
  if (Math.random() < dt * 22 * level * (k || 1)) smoke(nozzle.x + down.x * 18 + (Math.random() - .5) * 6, nozzle.y + down.y * 18 + (Math.random() - .5) * 6, down.x * 30 + r.vel.x * .3 + (Math.random() - .5) * 26, down.y * 30 + r.vel.y * .3 + (Math.random() - .5) * 26, 5 + Math.random() * 6, 1.4 + Math.random() * 1.4, Math.random() < .4);
  if (Math.random() < dt * 14 * level) spawn(nozzle.x + down.x * 6 + (Math.random() - .5) * 6, nozzle.y + down.y * 6 + (Math.random() - .5) * 6, down.x * 60 + r.vel.x * .5 + (Math.random() - .5) * 20, down.y * 60 + r.vel.y * .5 + (Math.random() - .5) * 20, .3, 3, ['#ff9a2a', '#ffd84a'][Math.random() * 2 | 0], false, 1);
}

/* ---------- Flug ---------- */
const zoneR = D => D.R0 * 1.05 + 380 + 60 * Math.min(10, G.planets.length - 1);
function updateFlight(dt) {
  const r = G.rocket, f = G.flight, s = rstats(r), reserve = landReserve(r); f.t += dt;
  if (f.t < 4) launchFx(dt, 'climb', Math.max(0, 1 - f.t / 4), f.t); // Spur nach dem Abheben läuft aus
  f.after = f.t < 2.5 ? (1 - f.t / 2.5) * 1.4 : 0; // Nachbrennen nur optisch
  const powered = G.power > 0, turn = powered ? Number(input.right) - Number(input.left) : 0;
  r.rot += turn * 1.9 * dt;
  if (!powered) { f.dark = (f.dark || 0) + dt; if (!G.warned.p0) { G.warned.p0 = 1; toast('Strom leer – Systeme aus, du gleitest.', 'warn', 4000); Snd.play('power_low', .9) || Snd.bad(); } } else { f.dark = 0; G.warned.p0 = 0; }
  // Solar-Ausleger: Ladung nur nahe einer Sonne
  f.solar = r.up && r.up.sail ? solarGain(r.pos.x, r.pos.y, G.haz) : 0;
  if (f.solar > 0) { const add = Math.min(f.solar * dt, 100 - G.power); if (add > 0) { G.power += add; gainFlow('power', add, { x: r.pos.x, y: r.pos.y - 70 }, 'solar', 1.6); if (Math.random() < dt * 8 * f.solar) { const sd = Math.random() < .5 ? -1 : 1, hw = rocketHalfW(r) + 20; spawn(r.pos.x + Math.cos(r.rot) * hw * sd, r.pos.y + Math.sin(r.rot) * hw * sd, (Math.random() - .5) * 20, (Math.random() - .5) * 20, .5, 3, Math.random() < .5 ? '#ffe45e' : '#fff7c2', false); } }
    if (!f.solarOn) { f.solarOn = 1; toast('Solarladung: Sonne nah – der Ausleger lädt Strom.', 'good', 2600); } } else if (f.solarOn && !f.solar) { f.solarOn = 0; toast('Solarladung beendet – im leeren All lädt der Ausleger nichts.', '', 2600); }
  const usable = r.fuel - reserve; let thr = 0; f.note = '';
  if (!powered) { f.note = 'Strom leer – du gleitest ohne Antrieb'; }
  else if (input.thrust && usable > 0) {
    r.vel.x += Math.sin(r.rot) * s.a * 2.0 * dt; r.vel.y -= Math.cos(r.rot) * s.a * 2.0 * dt;
    r.fuel = Math.max(reserve, r.fuel - s.burn * .72 * dt); thr = 1;
  } else if (input.brake && usable > 0) {
    const sp = Math.hypot(r.vel.x, r.vel.y);
    if (sp > .2) {
      r.fuel = Math.max(reserve, r.fuel - s.burn * .45 * dt);
      const dv = Math.min(sp, 75 * dt);
      r.vel.x -= r.vel.x / sp * dv; r.vel.y -= r.vel.y / sp * dv; thr = .4;
      if (Math.random() < dt * 30) { const k = 20 / sp; spawn(r.pos.x + r.vel.x * k, r.pos.y + r.vel.y * k, r.vel.x * .3, r.vel.y * .3, .5, 4, '#cfe', false); }
    }
  } else if (input.thrust && usable <= 0) { f.note = 'Landereserve gesperrt – kein Schub mehr'; Snd.play('fuel_reserve', .8, 1, 4); }
  r.fuel = Math.max(0, r.fuel); r.flame += ((input.brake && !input.thrust ? 0 : Math.max(thr, f.after || 0)) - r.flame) * Math.min(1, dt * 10);
  { const wantB = powered && input.brake && !input.thrust && usable > 0 && Math.hypot(r.vel.x, r.vel.y) > .5 ? 1 : 0, k = Math.min(1, dt * 10); r.brk = (r.brk || 0) + (wantB - (r.brk || 0)) * k; r.turnJ = (r.turnJ || 0) + (turn - (r.turnJ || 0)) * k;
    const sp = Math.hypot(r.vel.x, r.vel.y) || 1, vx = r.vel.x / sp, vy = r.vel.y / sp, c = Math.cos(r.rot), sn = Math.sin(r.rot); r.brkL = { x: vx * c + vy * sn, y: -vx * sn + vy * c }; }
  Snd.thrust(thr * .5);
  const rawSpeed = Math.hypot(r.vel.x, r.vel.y);
  if (rawSpeed > CFG.VCAP) {
    r.fuel = Math.max(reserve, r.fuel - .9 * dt);
    const limit = r.fuel > reserve ? CFG.CRUISE_SPEED : Math.max(CFG.VCAP, rawSpeed - 90 * dt);
    if (rawSpeed > limit) {
      r.vel.x *= limit / rawSpeed;
      r.vel.y *= limit / rawSpeed;
    }
  }
  r.pos.x += r.vel.x * dt; r.pos.y += r.vel.y * dt;
  const sp = Math.hypot(r.vel.x, r.vel.y); G.stats.dist += sp * dt; if (thr) exhaust(dt, r.flame);
  if (Math.hypot(r.pos.x - f.lastPt.x, r.pos.y - f.lastPt.y) > 80) { G.curPath.push({ x: r.pos.x, y: r.pos.y }); f.lastPt = { x: r.pos.x, y: r.pos.y }; }
  // Planeten
  for (const D of G.field) {
    const dist = Math.hypot(r.pos.x - D.pos.x, r.pos.y - D.pos.y), zone = zoneR(D); D._d = dist;
    if (dist >= zone) D._arm = true;
    if (dist < zone && D._arm) {
      if (orbitOK(sp)) { capture(D); return; }
      f.note = 'Zu schnell für den Orbit (' + spdU(sp) + ' / ' + CFG.VCAP + ')' + (usable > 0 ? ' – bremsen (S)!' : ' – nur Landereserve: Tempo wird gedrosselt'); f.fastIn = D;
      if (!D._fw) { D._fw = 1; toast('Zu schnell für den Orbit von ' + D.name + ': Tempo ' + spdU(sp) + ', der Autopilot übernimmt nur bis ' + CFG.VCAP + '. Bremsen (S)!', 'warn', 3500); Snd.bad(); }
    } else if (dist > zone * 1.2) D._fw = 0;
  }
  // Radar: neue Kontakte melden (Abwechslung auf langen Strecken)
  f.radT = (f.radT || 0) - dt;
  if (f.radT <= 0) {
    f.radT = .5; const nw = sensed().filter(D => !D.seen); nw.forEach(D => { D.seen = 1; G.stats.contacts = (G.stats.contacts || 0) + 1; });
    if (nw.length && f.t > 5) { toast(nw.length > 1 ? nw.length + ' neue Radarkontakte' : 'Neuer Radarkontakt: ' + (nw[0].meteor ? 'Meteorit, ' : '') + sizeName(nw[0].R0) + (nw[0].bohr ? ' · Funkfeuer!' : ''), 'good', 2600); Snd.tone(880, .12, 'sine', .06, 0); setTimeout(() => Snd.tone(1320, .1, 'sine', .05, 0), 130); }
  }
  f.predT -= dt; if (f.predT <= 0) { f.predT = .25; f.pred = predictCourse(r, 90); }
  for (const h of G.haz) {
    const hd = Math.hypot(r.pos.x - h.x, r.pos.y - h.y);
    if (h.type === 'star') {
      if (hd < h.core * 1.1) { sunBurn(); return; }
      const wd = h.core * 1.1 + 650;
      if (hd < wd) { f.note = usable > 0 ? 'Zu nah an der Sonne! Sofort abdrehen und Schub geben' : 'Zu nah an der Sonne! Nur Landereserve – kein Ausweichen mehr möglich'; if (!h.w) { h.w = 1; toast('Warnung: zu nah an der Sonne! Sofort abdrehen.', 'warn', 4000); Snd.bad(); Voice.say('sun', 6000); } } else if (hd > wd + 250) h.w = 0;
    } else if (h.type === 'bh') {
      if (hd < h.r) { const q = 1 - hd / h.r, acc = 130 * q * q + 20 * q; r.vel.x -= (r.pos.x - h.x) / hd * acc * dt; r.vel.y -= (r.pos.y - h.y) / hd * acc * dt; f.note = usable > 0 ? 'Schwarzes Loch! Volle Kraft weg davon' : 'Schwarzes Loch zieht – nur Landereserve, kein Schub möglich'; }
      if (hd < 48) { G.cause = { type: 'bh' }; endGame('hull'); return; }
    } else if (h.type === 'wreck') {
      if (h.taken) continue; h.rot += h.spin * dt;
      if (hd < 210) {
        if (orbitOK(sp)) { h.s = Math.min(1, h.s + dt / 1.8); f.note = 'Wrack wird geborgen …'; if (h.s >= 1) salvage(h); }
        else { h.s = Math.max(0, h.s - dt * .5); f.note = usable > 0 ? 'Wrack in Reichweite – zu schnell, bremsen (S)!' : 'Wrack in Reichweite – zu schnell zum Bergen'; }
        if (!h.w) { h.w = 1; toast('Wrack entdeckt! Langsam heranfliegen zum Bergen.', 'good', 3200); Snd.ok(); }
      } else { h.s = Math.max(0, h.s - dt); if (hd > 700) h.w = 0; }
    } else if (h.type === 'hail') {
      if (hd < h.r + 1100 && hd > h.r - 200) { if (!h.w) { h.w = 1; toast('Warnung: Meteoritenhagel voraus!', 'warn', 3500); Snd.bad(); Voice.say('hail', 6000); } if (hd < h.r) { (G.sfx ||= {}).hail = G.time; if (!f.note) f.note = usable > 0 ? 'Meteoritenhagel! Ausweichen oder abwarten' : 'Meteoritenhagel! Ohne Schub nur abwarten'; } } else if (hd > h.r + 1500) h.w = 0;
      if (hd < h.r + 60) for (let i = h.rocks.length - 1; i >= 0; i--) {
        const k0 = h.rocks[i], kx = h.x + k0.ox, ky = h.y + k0.oy, hr = k0.r + 9; if (Math.abs(r.pos.x - kx) > hr || Math.abs(r.pos.y - ky) > hr || Math.hypot(r.pos.x - kx, r.pos.y - ky) > hr) continue;
        const nx = r.pos.x - kx, ny = r.pos.y - ky, nl = Math.hypot(nx, ny) || 1; let dmg = k0.r < 18 ? 4 : k0.r < 28 ? 9 : 16;
        r.vel.x += nx / nl * (2 + k0.r * .08); r.vel.y += ny / nl * (2 + k0.r * .08);
        for (let q = 0; q < 12; q++) spawn(kx, ky, (Math.random() - .5) * 160 + r.vel.x * .3, (Math.random() - .5) * 160 + r.vel.y * .3, .4 + Math.random() * .6, 3 + Math.random() * 5, q % 2 ? '#8d889e' : '#c7c2d6', false);
        h.rocks.splice(i, 1); dmg = Math.max(1, Math.round(dmg * ((r.up && r.up.shield) ? .25 : (r.up && r.up.armor) ? .6 : 1))); G.hull = Math.max(0, G.hull - dmg); cam.shake = 3 + dmg * .25; Snd.hit(); toast('Meteoriteneinschlag! Rumpf −' + dmg + '%', 'warn', 1400);
        if (G.hull <= 0) { G.cause = { type: 'hail' }; endGame('hull'); return; }
      }
    }
  }
  if (G.mission && G.mission.t === 'dist' && G.stats.dist >= G.mission.goal) missionDone();
  const bodies = G.planets.concat(G.field);
  for (const P of bodies) {
    if (P === curP() && f.t < 6) continue;
    const ex = r.pos.x - P.pos.x, ey = r.pos.y - P.pos.y, d = Math.hypot(ex, ey), rr = P.Rmean + 14;
    if (d < rr) { G.cause = { type: 'impact', name: P.name, sp: spdU(sp), visited: G.planets.includes(P), meteor: P.meteor }; endGame('crash', P); return; }
    const vr = -(ex * r.vel.x + ey * r.vel.y) / (d || 1);
    if (vr > CFG.VCAP * 1.15 && d - rr < vr * 2.6 && d - rr > 0) { if (!P._cw) { P._cw = 1; toast('Warnung: Kollision!', 'warn', 2500); Snd.bad(); Voice.say('collision', 3500); } } else if (P._cw && d - rr > vr * 3.5 + 200) P._cw = 0;
  }
  if (r.fuel < 12 && !G.warned.fuel) { G.warned.fuel = 1; Voice.say('fuel', 8000); } else if (r.fuel > 20) G.warned.fuel = 0;
  f.noFuelT = usable <= 0 && powered ? (f.noFuelT || 0) + dt : Math.max(0, (f.noFuelT || 0) - dt * 2);
  // Verloren erst, wenn kein Orbit mehr erreichbar ist (v0.37): ohne Steuerung (nur Landereserve oder Strom leer) wird die
  // ballistische Bahn 4x pro Sekunde vorausgerechnet. Solange Schub möglich ist oder die Sonne den Ausleger lädt, gilt nichts als verloren.
  const canSteer = powered && usable > 0;
  if (!canSteer && !(f.solar > 0)) {
    f.reachT = (f.reachT || 0) - dt;
    if (f.reachT <= 0 || !f.reach) { f.reachT = .25; f.reach = reachScan(r); f.onCourse = f.reach.state === 'orbit'; }
    f.lostT = f.reach.state === 'none' ? f.lostT + dt : 0;
    if (f.lostT > 2) { G.cause = { type: 'lost', missed: true, power: !powered }; endGame('lost'); return; }
  } else { f.lostT = 0; f.reach = null; }
  if (!f.note) { f.note = courseNote(f, r, usable, sp); if (usable > 0 && usable < 4) f.note += ' · Landereserve naht'; }
}
// Kurze Vorausschau: gerade Flugbahn gegen die (mitlaufenden) Orbitzonen der entdeckten Ziele
function predictCourse(r, T) {
  const vx = r.vel.x, vy = r.vel.y; if (vx * vx + vy * vy < .25) return null; let best = null;
  for (const D of sensed()) {
    const zr = zoneR(D), o = D.orb;
    for (let t = 0; t <= T && (!best || t < best.t); t += .5) {
      const a = o ? o.a0 + o.w * (G.time + t) : 0, px = o ? o.s.x + Math.cos(a) * o.r : D.pos.x, py = o ? o.s.y + Math.sin(a) * o.r : D.pos.y;
      if (Math.hypot(r.pos.x + vx * t - px, r.pos.y + vy * t - py) < zr) { best = { D, t, x: px, y: py, zr }; break; }
    }
  }
  return best;
}
function courseNote(f, r, usable, sp) {
  const pc = f.pred, V = CFG.VCAP;
  if (usable <= 0) { const on = f.onCourse || !!pc; return 'Nur noch Landereserve: kein Schub, keine Bremse' + (sp > V + .5 ? ' – Tempo wird auf ' + V + ' gedrosselt' : '') + (on ? ' · Kurs passt, Autopilot übernimmt im Orbit' : ' · Orbit wird verfehlt'); }
  if (pc) { if (!orbitOK(sp)) return pc.t < (sp - V) / 75 + 4 ? 'Jetzt bremsen (S) – Orbit nur bis Tempo ' + V : 'Kurs passt · vor dem Orbit auf ' + V + ' bremsen'; return 'Kurs passt · gleiten'; }
  if (sensed().length) return 'Orbit wird verfehlt – Kurs korrigieren (A/D drehen, W Schub)';
  return 'Kein Ziel auf dem Radar – Kurs halten oder Richtung wechseln';
}
const REACH = { T: 300, DMAX: 36000, DT: .5 };
function reachScan(r) {
  // Ballistische Vorausschau ohne Eingaben: gerade Bahn + Sog Schwarzer Löcher + automatische Tempodrosselung (wie updateFlight).
  // Ergebnis: orbit (Orbitzone mit Orbittempo erreicht), hazard (Sonne/Schwarzes Loch – eigenes Ende), none (verloren), unknown (Sektoren fehlen noch).
  const W = G.world, res = landReserve(r), sp0 = Math.hypot(r.vel.x, r.vel.y), reach = Math.min(REACH.DMAX, Math.max(sp0, CFG.VCAP) * REACH.T);
  const keys = new Set(); let near = false;
  for (let d = 0; d <= reach + SEC; d += SEC / 2) { const ux = sp0 > .01 ? r.vel.x / sp0 : 0, uy = sp0 > .01 ? r.vel.y / sp0 : 0, x = r.pos.x + ux * d, y = r.pos.y + uy * d;
    const i = Math.floor((x - W.ox) / SEC), j = Math.floor((y - W.oy) / SEC); for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) keys.add((i + di) + ',' + (j + dj));
    if (Math.hypot(x - W.ox, y - W.oy) < CORE_R + 3 * SEC) near = true; if (sp0 <= .01) break; }
  if (near) keys.add('core');
  const miss = [...keys].filter(k => !W.fin.has(k));
  if (miss.length) { const k = miss[0]; finSector(W, k); W.qset.delete(k); return { state: 'unknown', miss: miss.length - 1 }; } // höchstens ein Sektor pro Prüfung
  const bodies = [], haz = [];
  for (const k of keys) { const S = W.fin.get(k); for (const b of S.bodies) if (!b.visited) bodies.push(b); for (const h of S.haz) if (h.type === 'star' || h.type === 'bh') haz.push(h); }
  let x = r.pos.x, y = r.pos.y, vx = r.vel.x, vy = r.vel.y, fuel = r.fuel; const dt = REACH.DT;
  const inside = new Set(bodies.filter(D => !D._arm && Math.hypot(x - D.pos.x, y - D.pos.y) < zoneR(D)));
  for (let t = 0, dist = 0; t <= REACH.T && dist <= REACH.DMAX; t += dt) {
    let sp = Math.hypot(vx, vy);
    for (const D of bodies) {
      const o = D.orb, px = o ? o.s.x + Math.cos(o.a0 + o.w * (G.time + t)) * o.r : D.pos.x, py = o ? o.s.y + Math.sin(o.a0 + o.w * (G.time + t)) * o.r : D.pos.y, d = Math.hypot(x - px, y - py), zr = zoneR(D);
      if (inside.has(D)) { if (d >= zr) inside.delete(D); continue; }
      if (d < D.Rmean + 14) return { state: 'hazard', why: 'impact', D, t };
      if (d < zr && orbitOK(sp)) return { state: 'orbit', D, t };
    }
    for (const h of haz) { const hd = Math.hypot(x - h.x, y - h.y);
      if (h.type === 'star') { if (hd < h.core * 1.1) return { state: 'hazard', why: 'sun', t }; }
      else { if (hd < 48) return { state: 'hazard', why: 'bh', t }; if (hd < h.r) { const q = 1 - hd / h.r, acc = 130 * q * q + 20 * q; vx -= (x - h.x) / hd * acc * dt; vy -= (y - h.y) / hd * acc * dt; } } }
    sp = Math.hypot(vx, vy);
    if (sp > CFG.VCAP) { fuel = Math.max(res, fuel - .9 * dt); const lim = fuel > res ? CFG.CRUISE_SPEED : Math.max(CFG.VCAP, sp - 90 * dt); if (sp > lim) { vx *= lim / sp; vy *= lim / sp; sp = lim; } }
    if (sp < .01 && !haz.some(h => h.type === 'bh' && Math.hypot(x - h.x, y - h.y) < h.r)) break; // steht still, nichts zieht
    x += vx * dt; y += vy * dt; dist += sp * dt;
  }
  return { state: 'none' };
}
function onCourse(r, T) {
  // Trifft die antriebslose (gerade) Flugbahn in den nächsten T Sekunden eine Orbitzone? Umlaufbahnen der Planeten werden mitgerechnet.
  const vx = r.vel.x, vy = r.vel.y; if (vx * vx + vy * vy < .01) return false;
  for (const D of G.field) for (let t = 0; t <= T; t += 1) {
    const o = D.orb, px = o ? o.s.x + Math.cos(o.a + o.w * t) * o.r : D.pos.x, py = o ? o.s.y + Math.sin(o.a + o.w * t) * o.r : D.pos.y;
    if (Math.hypot(r.pos.x + vx * t - px, r.pos.y + vy * t - py) < zoneR(D)) return true;
  }
  return false;
}
function pickPad(P, arr) {
  let best = arr, bs = -1;
  for (let k = 0; k < 40; k++) {
    const dlt = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .12, a = arr + dlt;
    const md = Math.min(...P.deposits.filter(d => d.left > 0).map(d => Math.abs(angDiff(a, d.ang)) * P.Rmean), 999);
    if (md >= 130) return a; if (md > bs) { bs = md; best = a; }
  }
  return best;
}
function capture(D) {
  const r = G.rocket, v0 = { x: r.vel.x, y: r.vel.y }, arr = Math.atan2(r.pos.y - D.pos.y, r.pos.x - D.pos.x);
  setupBase(D, arr); G.paths.push(G.curPath); G.curPath = [];
  const hop = G.flight && G.flight.from ? Math.hypot(D.pos.x - G.flight.from.x, D.pos.y - G.flight.from.y) : 0; G.stats.longHop = Math.max(G.stats.longHop || 0, hop);
  G.world.visited.add(D.id); D.visited = true; G.landInfo = { fuel0: r.fuel, hull0: G.hull, hop }; G.dlg = null; renderTalk();
  G.planets.push(D); G.cur = G.planets.length - 1; G.field = G.field.filter(x => x !== D); G.trail.push({ x: D.pos.x, y: D.pos.y });
  G.det = false; G.detD = 0; G.detHit = null; G.job = null; G.phase = 'landing'; r.vel = { x: 0, y: 0 }; r.flame = 0; G.debris = [];
  const p1 = rocketPose(D, D.padAng, 300).pos;
  G.landing = { stage: 'align', t: 0, tr: 0, TR: clamp(Math.hypot(p1.x - r.pos.x, p1.y - r.pos.y) / 60, 3, 14), v0, p0: { x: r.pos.x, y: r.pos.y }, rot0: r.rot, alt: 300, vr: 0, pulse: 0, cool: 0, leg: 0 };
  missionLanding(D); ensureFromHere(D); logbook(L => { L.worlds++; if (!L.names.includes(D.name)) { L.names.push(D.name); if (L.names.length > 60) L.names.shift(); } L.longHop = Math.max(L.longHop || 0, Math.round(hop)); });
  toast('Planet erreicht – Autopilot übernimmt.', 'good', 3000); Voice.say('autopilot', 3000); Snd.ok(); G.map = false; renderPlanetTex(D);
}
function updateLanding(dt) {
  const r = G.rocket, la = G.landing, P = curP(), s = rstats(r), a = P.padAng, A0 = 300;
  dt *= 4.5;
  la.t += dt;
  if (la.stage === 'align') {
    la.tr += dt / 4.5; const T = la.TR, k = clamp(la.tr / T, 0, 1), s2 = k * k, s3 = s2 * k, pose = rocketPose(P, a, A0);
    const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + k, h01 = -2 * s3 + 3 * s2;
    r.pos.x = h00 * la.p0.x + h10 * T * la.v0.x + h01 * pose.pos.x; r.pos.y = h00 * la.p0.y + h10 * T * la.v0.y + h01 * pose.pos.y;
    r.rot = lerpAng(la.rot0, pose.rot, smooth(Math.min(1, k * 1.15)));
    const fl = k > .3 ? .15 + .55 * Math.sin(Math.min(1, (k - .3) / .7) * PI * .8) : 0; r.flame += (fl - r.flame) * Math.min(1, dt * 10); Snd.thrust(r.flame * .35); if (r.flame > .1) exhaust(dt, r.flame);
    if (k >= 1) { la.stage = 'descend'; la.t = 0; r.vel = { x: 0, y: 0 }; r.flame = 0; }
    return;
  }
  if (la.stage === 'descend') {
    if (!la.said) { la.said = 1; Voice.say('landing', 3000); }
    const vt = clamp(Math.sqrt(2 * 22 * Math.max(la.alt - 2, 0)) * .8, 3.5, 30); la.vr += 9 * dt; let thr = 0;
    if (la.pulse > 0) {
      if (la.vr <= vt * .6) la.pulse = 0; else { la.pulse -= dt; la.vr -= 62 * dt; r.fuel = Math.max(0, r.fuel - s.burn * .5 * dt); thr = 1; }
    } else { la.cool -= dt; if (la.vr > vt + 3 && la.cool <= 0) { la.pulse = .3; la.cool = .12; } }
    r.flame += (thr * .8 - r.flame) * Math.min(1, dt * 18); Snd.thrust(thr * .4);
    if (!la.gear && la.alt < 112) { la.gear = 1; Snd.play('hatch', .5); }
    la.alt -= la.vr * dt; la.leg = smooth((110 - la.alt) / 80);
    const pose = rocketPose(P, a, Math.max(0, la.alt)); r.pos = pose.pos; r.rot = pose.rot; r.leg = la.leg; la.feet = pose.feet;
    if (thr) exhaust(dt, r.flame);
    if (la.alt <= 0) {
      Snd.thrust(0);
      if (la.vr > 12) { endGame('crash', P); return; }
      la.stage = 'touch'; la.t = 0; r.flame = 0; r.leg = 1; cam.shake = 5; Snd.land();
      const sp = P.pos, ps = pose.ps;
      for (let i = 0; i < 26; i++) { const sd = i % 2 ? 1 : -1, tx = -Math.sin(a), ty = Math.cos(a); spawn(sp.x + Math.cos(a) * (ps + 6), sp.y + Math.sin(a) * (ps + 6), tx * sd * (40 + Math.random() * 90), ty * sd * (40 + Math.random() * 90) + Math.cos(a) * 20, 1.4, 6, '#b99b83', false); }
      const wear = 5 + (G.trail.length > 1 ? Math.hypot(P.pos.x - G.trail[G.trail.length - 2].x, P.pos.y - G.trail[G.trail.length - 2].y) / 700 : 0);
      G.hull = Math.max(8, G.hull - wear * (G.rocket.up && G.rocket.up.armor ? .6 : 1));
    }
    return;
  }
  if (la.stage === 'touch') {
    const pose = rocketPose(P, a, 0); r.pos = pose.pos; r.rot = pose.rot;
    if (la.t > 2.2) {
      G.phase = 'exit'; G.landing = null; const pl = G.player; pl.h = 0; pl.vh = 0; pl.land = 0; pl.dir = 1; pl.vis = 1; pl.lock = 1.2; pl.r = surfAt(P, a); pl.ang = a;
      G.stats.planets = G.planets.length; G.warned = {}; G.strandTimer = 0; G.weld.p = 0; G.weld.lock = false;
      P.modules = [{ type: 'hab' }, { type: 'lab', bt: labLayout(G.research).S ? 0 : 1, auto: 1 }]; // Forschungs-Modul hängt an der Basis und baut sich bei der Landung auf P.landed = true;
      const li = G.landInfo || {}, fu = Math.max(0, (li.fuel0 || r.fuel) - r.fuel), hu = Math.max(0, (li.hull0 || G.hull) - G.hull);
      G.landMsg = { t: G.time + 14, txt: gravTxt(P.grav || 1) + ' · Landung: ' + (fu >= .5 ? '−' + Math.round(fu) + ' Treibstoff aus der Landereserve (Tank ' + fuelU(r.fuel) + ')' : 'kein Treibstoff verbraucht') + (hu >= .5 ? ' · Rumpf −' + Math.round(hu) + ' % durch Aufsetzen und Flugstrecke (X an der Rakete repariert)' : ' · Rumpf unbeschädigt') };
      toast('Gelandet auf ' + P.name + ' (' + sizeName(P.R0) + ')' + (P.trait ? ' · ' + TRAITS[P.trait][0] + ': ' + TRAITS[P.trait][1] : '') + '. ' + G.landMsg.txt + '.', 'good', 7000);
      if (P.bohr && !P.bohr.taken) toastLater('Funkfeuer: Auf ' + P.name + ' steht ein verlassenes Bohrfeld – dort lässt sich eine Abbaumaschine bergen (Richtung siehe unten).', 'good', 6000, 7);
    }
  }
}

/* ---------- Partikel ---------- */
/* ---------- Start-Effekte (v0.36): Dampfwalzen, Bodenjets, helle Spur, Glut – planetenlokal ----------
   dust/jet: in Planetenkoordinaten (Winkel a, Höhe h über der Oberfläche) → folgen der Krümmung; trail/ember: Weltkoordinaten. */
const FX_HOT = [255, 176, 90], FX_WARM = [250, 214, 170], FX_GREY = [238, 236, 244], FX_DARK = [150, 150, 184], FX_MAX = 180, FXK = 3.4;
const fxMix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
function fxAdd(p) { const L = G.fx || (G.fx = []); if (L.length >= FX_MAX) { if (p.type === 'ember') return; L.shift(); } L.push(p); }
function fxPos(p) { if (p.P) { const r = surfAt(p.P, p.a) + p.h; return { x: p.P.pos.x + Math.cos(p.a) * r, y: p.P.pos.y + Math.sin(p.a) * r }; } return p; }
function fxUpdate(dt) {
  const L = G.fx; if (!L || !L.length) return;
  for (let i = L.length - 1; i >= 0; i--) {
    const p = L[i]; p.t += dt; if (p.t >= p.life) { L.splice(i, 1); continue; }
    if (p.P) { const R = Math.max(60, surfAt(p.P, p.a) + p.h), g = p.P.grav || 1; p.a += p.vt / R * dt; p.h = Math.max(0, p.h + p.vh * dt);
      if (p.type === 'jet') p.vt *= 1 - 3 * dt; else { p.vt *= 1 - 1.1 * dt; p.vh += (20 / g - 6 * g) * dt * .6; p.s += dt * 5 * FXK * (g < 1 ? 1.15 : 1 / (.5 + .5 * g)); } }
    else { p.x += p.vx * dt; p.y += p.vy * dt; if (p.type === 'trail') { p.vx *= 1 - .6 * dt; p.vy *= 1 - .6 * dt; p.s += dt * 6 * FXK * p.k; } else { p.vx *= .97; p.vy *= .97; } }
  }
}
// Emission beim Start und kurz danach (Höhe über dem Planeten bestimmt Bodennähe)
function launchFx(dt, stage, fl, t) {
  const P = curP(), r = G.rocket, ang = G.launch ? G.launch.ang : P.padAng, alt = Math.hypot(r.pos.x - P.pos.x, r.pos.y - P.pos.y) - surfAt(P, ang) - CFG.LEG - rocketUnitsH(r) * .4;
  const rr = (a, b) => a + Math.random() * (b - a), base = 2 / Math.max(60, P.R0), tint = P.pal.base[2];
  if (alt < 60 * FXK) for (let i = 0; i < 3; i++) if (Math.random() < dt * 60 * fl * Math.max(.2, 1 - alt / (60 * FXK))) { const d = Math.random() < .5 ? -1 : 1; fxAdd({ type: 'dust', P, a: ang + d * rr(4, 10) * FXK / Math.max(60, P.R0), h: rr(0, 6), vt: d * rr(25, 70) * (1 + fl) * FXK * .55, vh: rr(1, 6) * FXK * .4, t: 0, life: rr(2, 4.2), s: rr(3, 6) * FXK, tint }); }
  if ((stage !== 'ignite' || t > 1.0) && alt < 40 * FXK && Math.random() < dt * 160 * fl) { const d = Math.random() < .5 ? -1 : 1; fxAdd({ type: 'jet', P, a: ang + d * rr(3, 8) * FXK / Math.max(60, P.R0), h: rr(0, 4), vt: d * rr(90, 170) * FXK * .55, vh: rr(-1, 3), t: 0, life: rr(.25, .55), s: rr(2, 3.5) * FXK }); }
  const down = { x: -Math.sin(r.rot), y: Math.cos(r.rot) }, c = rocketUnitsH(r) * .4, nz = { x: r.pos.x + down.x * c, y: r.pos.y + down.y * c };
  if (stage !== 'ignite' && alt < 900 && Math.random() < dt * 70) fxAdd({ type: 'trail', x: nz.x + rr(-6, 6), y: nz.y + rr(-6, 6), vx: down.x * rr(24, 50) * FXK * .5 + r.vel.x * .15 + rr(-14, 14) * FXK * .4, vy: down.y * rr(24, 50) * FXK * .5 + r.vel.y * .15 + rr(-14, 14) * FXK * .4, t: 0, life: rr(1.5, 3.2), s: rr(2.5, 5) * FXK, k: 1 });
  if (Math.random() < dt * 90 * fl) fxAdd({ type: 'ember', x: nz.x + rr(-4, 4) + down.x * rr(12, 40), y: nz.y + rr(-4, 4) + down.y * rr(12, 40), vx: down.x * rr(30, 70) * 2 + rr(-9, 9) * 2 + r.vel.x * .5, vy: down.y * rr(30, 70) * 2 + rr(-9, 9) * 2 + r.vel.y * .5, t: 0, life: rr(.25, .55), s: rr(1, 2.2) * PX });
}
// Wolken werden in einen Puffer in Pixelart-Auflösung (1 Puffer-Pixel = PX Welteinheiten) gezeichnet und unscharf-frei hochskaliert: schnell und pixelig
const fxBuf = { cv: document.createElement('canvas') }; fxBuf.cx = fxBuf.cv.getContext('2d');
let fxC = ctx;
function fxDisc(x, y, r, col, a) { const c = fxC; c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(PX, r), 0, TAU); c.fill(); }
function fxDraw(types) {
  const L = G.fx; if (!L || !L.length || !L.some(p => types.includes(p.type))) return;
  const sc = cam.zoom * dpr, pxs = Math.max(1, PX * sc), bw = Math.ceil(cv.width / pxs) + 2, bh = Math.ceil(cv.height / pxs) + 2, B = fxBuf;
  if (B.cv.width !== bw || B.cv.height !== bh) { B.cv.width = bw; B.cv.height = bh; } else { B.cx.setTransform(1, 0, 0, 1, 0, 0); B.cx.clearRect(0, 0, bw, bh); } // erst Transform zurücksetzen, sonst wird nur ein Teil gelöscht und alter Rauch bleibt stehen
  const k = sc / pxs; B.cx.setTransform(k, 0, 0, k, (cv.width / 2 + cam.shift * dpr - cam.x * sc) / pxs, (cv.height / 2 - cam.y * sc) / pxs);
  fxC = B.cx; fxDrawInto(types); fxC = ctx;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; ctx.drawImage(B.cv, 0, 0, bw * pxs, bh * pxs); ctx.restore();
}
function fxDrawInto(types) {
  const L = G.fx; const rgb = c => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  for (const p of L) {
    if (!types.includes(p.type)) continue; const u = p.t / p.life, q = fxPos(p);
    if (p.type === 'ember') { fxDisc(q.x, q.y, p.s * (1 - u * .4), rgb(fxMix([255, 230, 140], [255, 90, 20], u)), 1 - u); continue; }
    if (p.type === 'jet') { const c = rgb(fxMix([255, 244, 200], [255, 120, 30], u)), tx = -Math.sin(p.a) * Math.sign(p.vt), ty = Math.cos(p.a) * Math.sign(p.vt); for (let k = 0; k < 3; k++) fxDisc(q.x - tx * k * p.s * .7, q.y - ty * k * p.s * .7, p.s * (1 - u * .5) * (1 - k * .2), c, (1 - u) * (.9 - k * .2)); continue; }
    if (u > .97) continue;
    let c = u < .07 ? fxMix(FX_HOT, FX_WARM, u / .07) : u < .3 ? fxMix(FX_WARM, FX_GREY, (u - .07) / .23) : fxMix(FX_GREY, FX_DARK, (u - .3) / .7);
    if (p.tint && u > .3) { const tc = hexRGB(p.tint); c = fxMix(c, tc, .1); } // Staub dezent in Planetenfarbe
    const a = p.type === 'dust' ? Math.min(.9, (1 - u) * 1.1) : (1 - u) * .85, s = p.s, n = p.P ? { x: Math.cos(p.a), y: Math.sin(p.a) } : { x: 0, y: -1 }, t = { x: -n.y, y: n.x };
    const at = (dx, dy) => [q.x + t.x * dx + n.x * dy, q.y + t.y * dx + n.y * dy];
    fxDisc(q.x, q.y, s, rgb(c), a); let w = at(-s * .5, -s * .15); fxDisc(w[0], w[1], s * .7, rgb(c), a * .9); w = at(s * .55, -s * .1); fxDisc(w[0], w[1], s * .65, rgb(fxMix(c, [255, 230, 200], .12)), a * .9); w = at(-s * .2, s * .3); fxDisc(w[0], w[1], s * .5, rgb(fxMix(c, [255, 235, 215], .22)), a * .8);
  }
  fxC.globalAlpha = 1;
}
function updateParts(dt) {
  fxUpdate(dt);
  const P = G.planets[G.cur];
  if (G.flyFx) for (let i = G.flyFx.length - 1; i >= 0; i--) { const f = G.flyFx[i]; f.t += dt; if (f.t >= f.dur) G.flyFx.splice(i, 1); }
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i]; p.life -= dt; if (p.life <= 0) { G.parts.splice(i, 1); continue; }
    if (p.grav && P) { const dx = P.pos.x - p.x, dy = P.pos.y - p.y, d = Math.hypot(dx, dy) || 1; p.vx += dx / d * 150 * dt; p.vy += dy / d * 150 * dt; if (d < P.Rcore * .6) { G.parts.splice(i, 1); continue; } }
    if (p.puff) { const k = Math.exp(-1.6 * dt); p.vx *= k; p.vy *= k; }
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  for (let i = G.texts.length - 1; i >= 0; i--) { const t = G.texts[i]; t.life -= dt; t.y -= 22 * dt; if (t.life <= 0) G.texts.splice(i, 1); }
  for (let i = G.debris.length - 1; i >= 0; i--) { const d = G.debris[i]; d.life -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt; if (d.life <= 0) G.debris.splice(i, 1); }
}

/* ---------- Kamera ---------- */
function groundZoom(P, rocket = G.rocket) { const rh = rocketUnitsH(rocket), ext = Math.max(P.Rmean, P.R0 * .55) + rh * .85 + 40; return clamp(.4 * Math.min(W, H) / ext, .2, 2.2); }
function sensed() { const sr = CFG.SENSE * (G.rocket.up && G.rocket.up.radar ? 1.6 : 1); return G.field.filter(D => Math.hypot(G.rocket.pos.x - D.pos.x, G.rocket.pos.y - D.pos.y) - D.Rmean < sr); }
function camGoal() {
  const r = G.rocket, P = curP();
  if (G.map) {
    const pts = G.planets.map(p => p.pos).concat([r.pos]);
    if (G.phase === 'flight') pts.push(...sensed().map(p => p.pos));
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; pts.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
    const sx = Math.max(800, x1 - x0 + 900), sy = Math.max(800, y1 - y0 + 900);
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.min(W * .9 / sx, H * .8 / sy) };
  }
  const rh = rocketUnitsH(r);
  if (G.phase === 'ground' && G.player.tgt && G.player.tgt.kind === 'rocket') G.focusT = G.time + 1.4;
  const focus = G.phase === 'ground' && (G.focusT || 0) > G.time;
  if (focus) {
    const a = P.padAng, pp = surfPoint(a, rh * .3, 0);
    return { x: pp.x, y: pp.y, z: clamp(.42 * Math.min(W, H) / (rh * .7 + 130), groundZoom(P), 1.5) };
  }
  if (G.phase === 'ground' || G.phase === 'exit') return { x: P.pos.x, y: P.pos.y, z: groundZoom(P) };
  // Startkamera: nah an der Rakete (wie die Vorschau), dann weich in die normale Flugkamera
  const lt = G.launchT0 != null ? G.time - G.launchT0 : 99;
  if ((G.phase === 'launch' || G.phase === 'flight') && lt < 7.5) {
    const zc = clamp(.42 * Math.min(W, H) / (rh * .7 + 160), groundZoom(P) * 1.2, 1.3), a = G.launch ? G.launch.ang : P.padAng, gp = surfPoint(a, rh * .45, 0), k = smooth((lt - 2.6) / 4.9);
    const tgt = { x: lerp(gp.x, r.pos.x, .55), y: lerp(gp.y, r.pos.y, .55) };
    const nz = G.phase === 'flight' ? Math.min(clamp(.62 / (1 + Math.hypot(r.vel.x, r.vel.y) / 28), .12, .62), groundZoom(P)) : groundZoom(P);
    return { x: lerp(tgt.x, r.pos.x + r.vel.x * .9, k), y: lerp(tgt.y, r.pos.y + r.vel.y * .9, k), z: Math.exp(lerp(Math.log(zc), Math.log(nz), k)) };
  }
  if (G.phase === 'flight') {
    const sp = Math.hypot(r.vel.x, r.vel.y); let nd = 1e9;
    G.planets.concat(G.field).forEach(B => { nd = Math.min(nd, Math.hypot(r.pos.x - B.pos.x, r.pos.y - B.pos.y) - B.Rmean); });
    const zS = clamp(.62 / (1 + sp / 28), .12, .62), zN = clamp(.4 * Math.min(W, H) / (nd + rh + 260), .12, .62);
    return { x: r.pos.x + r.vel.x * .9, y: r.pos.y + r.vel.y * .9, z: Math.min(zS, zN) }; // v0.37: kein Vorab-Auszoom bei leerem Tank – ausgezoomt wird erst, wenn wirklich verloren
  }

  const dist = Math.hypot(r.pos.x - P.pos.x, r.pos.y - P.pos.y), zG = groundZoom(P), zN = Math.min(zG, .4 * Math.min(W, H) / (dist + rh * .6 + 30));
  return { x: P.pos.x, y: P.pos.y, z: zN };
}
function updateCamera(dt) {
  const g = camGoal();
  if (cam.snap) { cam.x = g.x; cam.y = g.y; cam.zoom = g.z; cam.snap = false; return; }
  const slow = G.phase === 'flight' && G.flight && G.flight.noFuelT > 0, k = 1 - Math.exp(-dt * (slow ? 2.2 : 5)), kz = 1 - Math.exp(-dt * (slow ? .9 : 3.2));
  cam.x += (g.x - cam.x) * k; cam.y += (g.y - cam.y) * k; cam.zoom = Math.exp(Math.log(cam.zoom) + (Math.log(g.z) - Math.log(cam.zoom)) * kz);
}

/* ---------- Ende ---------- */
const REASONS = {
  thirst: ['Verdurstet', 'Dein Durst ist auf null gefallen. Wer nicht rechtzeitig trinkt, stirbt – ob am Boden oder im All.'],
  power: ['Lebenserhaltung ausgefallen', 'Die Energie ist leer. Basis und Raketensysteme sind ausgefallen.'],
  stranded: ['Auf dem Planeten zurückgeblieben', 'Alle nutzbaren Vorräte sind verbraucht – für Wasserstoff, Strom oder Rumpf bleibt nichts mehr für einen Start.'],
  lost: ['Im All verloren', 'Der Treibstoff ist leer und kein Planet liegt auf Kurs – die Rakete treibt ins Leere.'],
  crash: ['Zerschellt', 'Die Rakete ist auf einen Himmelskörper geprallt und zerschellt. Nur bei Tempo 85 oder weniger landet der Autopilot.'],
  sun: ['In der Sonne verglüht', 'Du bist dem Stern zu nah gekommen – die Hitze hat die Rakete zerstört.'],
  hull: ['Rumpfbruch', 'Der Rumpf hat die Belastung nicht überstanden.']
};
const calcScore = () => Math.round((G.planets.length - 1) * 1000 + G.stats.dist / 10 + G.stats.mined * 5 + G.stats.built * 100 + G.stats.cleared * 250 + (G.stats.bonus || 0) + G.planets.slice(1).reduce((a, q) => a + Math.round(q.R0 * 2), 0));
function renderTop(el, data, me) {
  if (!data || !data.top) { el.innerHTML = '<p class="msg">Online-Bestenliste gerade nicht erreichbar – dein lokaler Bestwert bleibt gespeichert.</p>'; return; }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  el.innerHTML = data.top.length ? '<ol>' + data.top.map((e, i) => `<li class="${me && e.n.toLowerCase() === me.toLowerCase() ? 'me' : ''}"><span>${i + 1}.</span><b>${esc(e.n)}</b><span>${e.p} Welten</span><span>${fmt(e.s)}</span></li>`).join('') + '</ol>' + (data.rank && data.rank > 10 ? `<p class="msg">Dein Platz: ${data.rank} von ${data.total}</p>` : '') : '<p class="msg">Noch keine Einträge – sei der Erste!</p>';
}
async function lfApi(body) {
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch('api.php', body ? { method: 'POST', body: JSON.stringify(body), signal: ctl.signal } : { signal: ctl.signal }); clearTimeout(t);
    const j = await r.json(); return r.ok ? j : { err: j.err };
  } catch (e) { return null; }
}
async function submitScore() {
  if (!lastRun || lastRun.submitted) return;
  const name = $('#overName').value.trim().slice(0, 14); if (!name) { $('#overName').focus(); return; } store.set('name', name); const b = $('#oSubmit'); b.disabled = true; b.textContent = 'Sende…'; lastRun.submitted = 'pending';
  const run = lastRun;
  if (!run) return;
  const res = await lfApi({ name, score: run.score, planets: run.planets, dist: run.dist });
  if (run !== lastRun) return;
  if (res && res.err) { $('#overTop').innerHTML = '<p class="msg">' + res.err + '</p>'; b.disabled = false; b.textContent = 'Erneut versuchen'; run.submitted = false; return; }
  renderTop($('#overTop'), res, name); b.textContent = res ? 'Eingetragen ✓' : 'Nicht erreichbar'; b.disabled = !!res; run.submitted = !!res; // nur einmal pro Lauf
}
async function showScores() { setOverlay('scores'); $('#scoresTop').textContent = 'Lade…'; renderTop($('#scoresTop'), await lfApi(null), store.get('name', '')); }
function updateSun(dt) {
  const S = G.sunFx, r = G.rocket; S.t += dt; G.time += dt; driftHazards(dt); orbitPlanets(dt);
  const cols = ['#fffbe0', '#ffd45a', '#ff8a2a', '#e8552b', '#a7a5b8'];
  if (!S.b1 && S.t > .18) { S.b1 = 1; Snd.boom(); cam.shake = 10; for (let i = 0; i < 160; i++) { const a = Math.random() * TAU, sp2 = 80 + Math.random() * 700; spawn(S.x, S.y, Math.cos(a) * sp2, Math.sin(a) * sp2, .6 + Math.random() * 2.2, 3 + Math.random() * 10, cols[i % 5], false); } }
  if (!S.b2 && S.t > .55) { S.b2 = 1; for (let i = 0; i < 120; i++) { const a = Math.random() * TAU, sp2 = 30 + Math.random() * 380; spawn(S.x, S.y, Math.cos(a) * sp2, Math.sin(a) * sp2, 1 + Math.random() * 2.4, 4 + Math.random() * 12, cols[2 + i % 3], false); } }
  updateParts(dt); cam.shake = Math.max(0, cam.shake - dt * 5);
  cam.x += (S.x - cam.x) * Math.min(1, dt * 2); cam.y += (S.y - cam.y) * Math.min(1, dt * 2); cam.zoom *= 1 + dt * .05;
  if (S.t > 3.6) { G.sunFx = null; cam.shake = 0; startSpaceZoom(true, .5); }
}
/* ---------- Verloren-Auszoom (v0.39): Rakete halten -> Auszoom mit Sternstrichen -> neuer Planet fährt von hinten ein ---------- */
const LZ = { HOLD: 2.0, Z0: .3, Z1: 8.4, ZF: .006, END: 8.6 };
const eio3 = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, eio5 = t => t < .5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2;
const lostG = t => { const u = clamp((t - 3.9) / (8.5 - 3.9), 0, 1); return 1 + 13 * Math.pow(1 - eio3(Math.pow(u, .85)), 1.7); }; // Abstand des neuen Planeten zur Kamera (14 = hinter der Kamera, 1 = angehalten)
const LPAL = [['#3a1f5c', '#5b2f8a', '#8a4bd0', '#c9a0ff'], ['#5a2a12', '#8f4a1c', '#d9822b', '#ffd08a'], ['#0f3b44', '#16707a', '#2fc7b5', '#aaf5e6'], ['#40121c', '#7a1f33', '#d1405a', '#ff9aa8'], ['#232a52', '#3a4f9a', '#6f8fe0', '#cfe0ff'], ['#3b3b2a', '#6b6a45', '#b3ad6a', '#efe7a8'], ['#102a18', '#1d5a30', '#43b060', '#b9f0b8']];
function lostSprite(seed, pal, ring) {
  const n = 48, c = document.createElement('canvas'); c.width = c.height = n + (ring ? 24 : 0); const x = c.getContext('2d'), o = ring ? 12 : 0;
  const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v); };
  const vn = (a, b) => { const ia = Math.floor(a), ib = Math.floor(b), fa = a - ia, fb = b - ib, u = fa * fa * (3 - 2 * fa), w = fb * fb * (3 - 2 * fb); return lerp(lerp(h(ia, ib), h(ia + 1, ib), u), lerp(h(ia, ib + 1), h(ia + 1, ib + 1), u), w); };
  if (ring) { x.strokeStyle = 'rgba(220,210,255,.55)'; x.lineWidth = 2; x.beginPath(); x.ellipse(n / 2 + o, n / 2 + o, n / 2 + 10, 9, -.35, Math.PI, TAU); x.stroke(); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const dx = (i + .5 - n / 2) / (n / 2), dy = (j + .5 - n / 2) / (n / 2), d = Math.hypot(dx, dy); if (d > 1) continue;
    const zz = Math.sqrt(1 - d * d), u = dx * 1.4 + seed, v = dy * 1.4; let t = vn(u * 3, v * 3) * .55 + vn(u * 7, v * 7) * .3 + vn(u * 14, v * 14) * .15; if (seed % 3 === 0) t = t * .5 + .5 * vn(v * 2 + seed, u * 9);
    const lit = clamp(.35 + .65 * (-dx * .55 - dy * .45 + zz * .7), 0, 1), k = clamp(t * .6 + lit * .55 - .1, 0, .999); x.fillStyle = pal[Math.floor(k * 4)]; x.fillRect(i + o, j + o, 1, 1);
  }
  if (ring) { x.strokeStyle = 'rgba(220,210,255,.8)'; x.lineWidth = 2; x.beginPath(); x.ellipse(n / 2 + o, n / 2 + o, n / 2 + 10, 9, -.35, 0, Math.PI); x.stroke(); }
  return c;
}
let lostDeco = null;
function buildLostDeco() { // Deko-Planeten in drei Tiefenebenen + Sterne, in "Bildpunkten bei Start-Zoom" (unabhängig von der Spielwelt)
  let seed = 11; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const LAY = [{ f: .35, n: 46, rmin: 3000, rmax: 12000, a: .7, ext: 230000, ex: 20000 }, { f: 1, n: 44, rmin: 500, rmax: 3200, a: 1, ext: 90000, ex: 6000 }, { f: 2.8, n: 26, rmin: 1200, rmax: 3200, a: 1, ext: 60000, ex: 8000 }];
  const NX = W * .15 / (LZ.ZF * 4.5), pl = [];
  LAY.forEach((L, li) => { for (let i = 0; i < L.n; i++) { const px = (rnd() * 2 - 1) * L.ext, py = (rnd() * 2 - 1) * L.ext * .62, pal = LPAL[(rnd() * LPAL.length) | 0], ring = rnd() < .18, sp = lostSprite(i * 7 + li * 131, pal, ring), rr = lerp(L.rmin, L.rmax, Math.pow(rnd(), 1.6)); if (Math.hypot(px, py) < L.ex || Math.hypot(px - NX, py) < L.ex * 1.6) continue; pl.push({ f: L.f, x: px, y: py, r: rr, sp, ring, a: L.a, pal }); } });
  seed = 5; const st = []; for (let i = 0; i < 420; i++) st.push({ x: rnd(), y: rnd(), z: .15 + rnd() * .85, c: rnd() < .15 ? '#7ff5e8' : rnd() < .3 ? '#ffd88a' : '#dfe4ff' });
  pl.sort((a, b) => a.f - b.f); return { pl, st };
}
function lostCam(L) { // Zoom relativ zum Start (1 -> ZF), Mitte = Rakete
  const t = L.t - LZ.HOLD, u = clamp((t - LZ.Z0) / (LZ.Z1 - LZ.Z0), 0, 1); return Math.exp(Math.log(LZ.ZF) * eio5(u));
}
function updateLost(dt) {
  const L = G.lostFx, r = G.rocket, P = L.next.planets[0], menuShift = W * .2, endZoom = groundZoom(P, L.next.rocket); L.t += dt; if (!L.z0) { L.z0 = cam.zoom; L.o = { x: cam.x, y: cam.y }; L.zr = 1; }
  if (L.keep) { updateParts(dt); G.time += dt; driftHazards(dt); orbitPlanets(dt); cam.shake = Math.max(0, cam.shake - dt * 8); } else { r.pos.x += r.vel.x * dt; r.pos.y += r.vel.y * dt; G.parts.length = 0; G.fx = []; } // Trümmer und Glut klingen beim Auszoomen ab
  if (L.delay > 0) { L.delay -= dt; L.t = 0; return; } // kurzer Nachhall vor dem Auszoom
  if (!lostDeco) lostDeco = buildLostDeco();
  const prev = L.zr; L.zr = lostCam(L); L.kz = clamp((prev / L.zr - 1) * (1 / 60 / Math.max(dt, 1e-4)), 0, 2);
  cam.zoom = L.z0 * L.zr; cam.shift = 0; cam.x += (r.pos.x - cam.x) * Math.min(1, dt * 6); cam.y += (r.pos.y - cam.y) * Math.min(1, dt * 6);
  if (L.t - LZ.HOLD > LZ.END) { G = L.next; lostDeco = null; cam.zoom = endZoom; cam.x = P.pos.x; cam.y = P.pos.y; cam.shift = menuShift; cam.snap = false; Music.stop(); setOverlay('menu'); }
}
// Hintergrund beim Auszoom: Sternstriche, Deko-Planeten (Tiefenebenen), Licht des neuen Planeten
function drawLostBg() {
  const L = G.lostFx; if (!L || !lostDeco || L.delay > 0 || !L.z0) return; const t = L.t - LZ.HOLD, zr = L.zr || 1, kz = L.kz || 0, streak = clamp(kz * 14, 0, 1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false; ctx.lineCap = 'butt';
  const ox = (cam.x - L.o.x) * L.z0, oy = (cam.y - L.o.y) * L.z0; // Kamerawandern der Rakete in Bildpunkten
  for (const s of lostDeco.st) { const x = s.x * W, y = s.y * H; ctx.globalAlpha = .4 + .6 * s.z; ctx.strokeStyle = ctx.fillStyle = s.c;
    if (kz > .02) { ctx.lineWidth = 1 + s.z; ctx.beginPath(); ctx.moveTo(x, y); const dx = (x - W / 2) * kz * s.z * 1.4, dy = (y - H / 2) * kz * s.z * 1.4, hh = Math.hypot(dx, dy) || 1, ml = Math.min(hh, 420); ctx.lineTo(x + dx / hh * ml, y + dy / hh * ml); ctx.stroke(); } }
  ctx.globalAlpha = 1;
  const scrOf = (p, z) => ({ x: W / 2 + (p.x - ox) * z * p.f, y: H / 2 + (p.y - oy) * z * p.f, r: p.r * z * p.f }), zNext = Math.max(zr * .985, LZ.ZF);
  for (const p of lostDeco.pl) {
    const a = scrOf(p, zr), m = Math.max(a.r * 1.6, 60); if (a.x < -m - 400 || a.x > W + m + 400 || a.y < -m - 400 || a.y > H + m + 400) continue;
    const b = scrOf(p, zr / (1 + kz)), dx = a.x - b.x, dy = a.y - b.y, dist = Math.hypot(dx, dy), copies = dist > 6 ? Math.min(9, Math.ceil(dist / Math.max(6, a.r * .45))) : 1;
    for (let k = copies - 1; k >= 0; k--) { const q = k / copies, x = a.x - dx * q * 2.2, y = a.y - dy * q * 2.2; ctx.globalAlpha = p.a * (k === 0 ? 1 : .5 * (1 - q)); const rr = a.r;
      if (rr < 1.5) { ctx.fillStyle = p.pal[2]; ctx.fillRect(x - 1, y - 1, 2, 2); } else { const sz = rr * 2 * (p.ring ? 1.5 : 1); ctx.drawImage(p.sp, x - sz / 2, y - sz / 2, sz, sz); } }
    ctx.globalAlpha = 1;
  }
  { const k = clamp((t - 3.0) / 1.6, 0, 1) * (1 - clamp((t - 6.4) / 1.2, 0, 1)); if (k > 0) { const gg = ctx.createRadialGradient(W * 1.15, H * .5, 0, W * 1.15, H * .5, W * .75); gg.addColorStop(0, 'rgba(60,240,225,' + (.42 * k) + ')'); gg.addColorStop(1, 'rgba(60,240,225,0)'); ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H); } }
  if (streak > .05) { const v = ctx.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, H * .9); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(8,4,24,' + (.55 * streak) + ')'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); }
  ctx.imageSmoothingEnabled = true;
}
// Der neue Planet fährt aus Kamerarichtung hinein: Bildschirmposition/-größe statt Weltposition
function lostNewPlanetView(L, st) {
  const endZoom = groundZoom(st, L.next.rocket), g = lostG(L.t - LZ.HOLD), xe = W / 2 + W * .2, ye = H / 2, re = st.Rmean * endZoom;
  return { x: xe + W * .24 * (g - 1), y: ye + H * .02 * (g - 1), r: re * g };
}
function drawLostTexts() {
  const L = G.lostFx; if (!L || L.delay > 0 || !L.z0) return; const t = L.t - LZ.HOLD, fa = (t0, t1, t2, t3) => clamp(Math.min((t - t0) / (t1 - t0), (t3 - t) / (t3 - t2)), 0, 1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = 'bold ' + Math.round(H * .05) + 'px "Courier New",Consolas,monospace';
  let al = fa(-1.6, -1.0, 0, .7); if (al > 0) { ctx.globalAlpha = al; ctx.fillStyle = '#ff9a8a'; ctx.shadowColor = '#ff5a4a'; ctx.shadowBlur = 14; ctx.fillText('VERLOREN', W / 2, H * .16); ctx.shadowBlur = 0; }
  al = fa(6.6, 7.2, 7.5, 8.1); if (al > 0) { ctx.globalAlpha = al; ctx.fillStyle = '#4ff5e4'; ctx.shadowColor = '#4ff5e4'; ctx.shadowBlur = 14; ctx.fillText('NEUER PLANET GEFUNDEN', W / 2, H * .14); ctx.shadowBlur = 0; }
  ctx.globalAlpha = 1;
}
function snapRun() {
  const r = G.rocket;
  return { paths: G.paths.concat([G.curPath]).map(p => p.map(q => [Math.round(q.x), Math.round(q.y)])), vis: G.planets.map((p, i) => ({ x: p.pos.x, y: p.pos.y, R: p.R0, n: p.name, i })), field: G.field.map(p => [Math.round(p.pos.x), Math.round(p.pos.y), p.meteor ? 1 : 0]), stars: G.haz.filter(h => h.type === 'star').map(h => ({ x: h.x, y: h.y, core: h.core, o: h.orbits })), end: { x: r.pos.x, y: r.pos.y } };
}
function drawOverMap() {
  const cvm = $('#overMap'), run = lastRun; if (!cvm || !run || !run.snap) return; const sn = run.snap, c = cvm.getContext('2d'), w = cvm.width, h = cvm.height;
  c.clearRect(0, 0, w, h); c.fillStyle = '#0b0820'; c.fillRect(0, 0, w, h);
  const pts = [].concat(...sn.paths).map(p => ({ x: p[0], y: p[1] })).concat(sn.vis.map(p => ({ x: p.x, y: p.y })), [sn.end]);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; pts.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
  const pad = 1500; x0 -= pad; x1 += pad; y0 -= pad; y1 += pad; const k = Math.min(w / (x1 - x0), h / (y1 - y0)), ox = (w - (x1 - x0) * k) / 2, oy = (h - (y1 - y0) * k) / 2, X = v => ox + (v - x0) * k, Y = v => oy + (v - y0) * k;
  c.strokeStyle = 'rgba(190,205,255,.12)'; c.lineWidth = 1; sn.stars.forEach(s => s.o.forEach(o => { c.beginPath(); c.arc(X(s.x), Y(s.y), o * k, 0, TAU); c.stroke(); }));
  sn.field.forEach(f => { c.fillStyle = f[2] ? '#7a6a5a' : '#4a4670'; c.fillRect(X(f[0]) - 1, Y(f[1]) - 1, 2, 2); });
  sn.stars.forEach(s => { c.fillStyle = '#ffc24a'; c.beginPath(); c.arc(X(s.x), Y(s.y), Math.max(3, s.core * k), 0, TAU); c.fill(); });
  c.strokeStyle = '#ffb454'; c.lineWidth = 2; c.setLineDash([6, 5]); sn.paths.forEach(p => { if (p.length < 1) return; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(X(q[0]), Y(q[1])) : c.moveTo(X(q[0]), Y(q[1]))); c.stroke(); }); c.setLineDash([]);
  c.font = '11px monospace'; sn.vis.forEach(p => { c.fillStyle = p.i ? '#43e0c8' : '#f6e9cf'; c.beginPath(); c.arc(X(p.x), Y(p.y), Math.max(4, p.R * k), 0, TAU); c.fill(); c.fillStyle = '#fff'; c.fillText(p.i ? p.i : 'START', X(p.x) + 7, Y(p.y) - 6); });
  c.strokeStyle = '#ff6b57'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(sn.end.x) - 5, Y(sn.end.y) - 5); c.lineTo(X(sn.end.x) + 5, Y(sn.end.y) + 5); c.moveTo(X(sn.end.x) + 5, Y(sn.end.y) - 5); c.lineTo(X(sn.end.x) - 5, Y(sn.end.y) + 5); c.stroke();
  const m = Math.floor(run.time / 60), sec = String(run.time % 60).padStart(2, '0');
  $('#overLegend').innerHTML = `Flugzeit <b>${m}:${sec}</b> · Welten <b>${run.planets}</b> · Distanz <b>${fmt(run.dist)} km</b><br>` + sn.vis.map(p => `<span><b>${p.i || 'S'}</b> ${p.i ? p.n + ' (' + sizeName(p.R) + ')' : 'Start'}</span>`).join(' · ') + '<br><i>✕ = Ende des Fluges</i>';
}
function sunBurn() {
  const r = G.rocket, cols = ['#fffbe0', '#ffd45a', '#ff8a2a', '#e8552b', '#a7a5b8'];
  for (let i = 0; i < 260; i++) { const a = Math.random() * TAU, sp2 = 40 + Math.random() * 520; spawn(r.pos.x, r.pos.y, Math.cos(a) * sp2, Math.sin(a) * sp2, .3 + Math.random() * 2.4, 3 + Math.random() * 12, cols[i % cols.length], false); }
  cam.shake = 14; Snd.boom(); r.vel.x = 0; r.vel.y = 0; G.sunFx = { t: 0, x: r.pos.x, y: r.pos.y }; endGame('sun');
}
function runSummary(key, rec, recHop) {
  const c = G.cause || {}, n = G.planets.length, out = [], V = CFG.VCAP;
  out.push(n > 1 ? (n - 1) + (n > 2 ? ' Welten' : ' Welt') + ' erreicht, zuletzt ' + G.planets[n - 1].name : G.phase === 'ground' ? 'Rubra nicht verlassen' : 'noch keine neue Welt erreicht');
  if (key === 'crash') out.push(c.type === 'impact' ? 'Aufprall auf ' + c.name + ' mit Tempo ' + c.sp + (c.visited ? ' (besuchte Welten sind kein Landeziel mehr)' : c.sp > V ? ' (Autopilot nur bis ' + V + ')' : ' (Orbitzone nicht von außen angeflogen)') : 'Landung misslungen');
  else if (key === 'lost') { if (c.passed) out.push(c.passed + ' passiert'); out.push(c.power ? 'Strom im All leer' : 'Orbit verfehlt · Landereserve erreicht'); }
  else if (key === 'sun') out.push('in der Sonne verglüht');
  else if (key === 'hull') out.push(c.type === 'bh' ? 'vom Schwarzen Loch zerrissen' : c.type === 'hail' ? 'Rumpfbruch im Meteoritenhagel' : 'Rumpfbruch');
  else if (key === 'power') out.push('Strom am Boden leer');
  else if (key === 'stranded') out.push('Vorräte auf ' + curP().name + ' aufgebraucht');
  const finds = []; if (G.stats.bohr) finds.push('Bohrfeld geborgen'); if (G.stats.wrecks) finds.push(G.stats.wrecks + (G.stats.wrecks > 1 ? ' Wracks' : ' Wrack') + ' geborgen'); if (G.stats.cleared) finds.push(G.stats.cleared + (G.stats.cleared > 1 ? ' Welten' : ' Welt') + ' leergeräumt');
  if (finds.length) out.push('Fund: ' + finds.join(', '));
  if (recHop) out.push('Rekord: längster Sprung ' + fmt(G.stats.longHop) + ' km');
  if (rec.length) out.push(rec.join(', '));
  return out.join(' · ');
}
function endGame(key, impactPlanet) {
  if (G.over) return; G.over = key; Snd.thrust(0);
  if (!impactPlanet) Snd.bad();
  const reached = G.planets.length, dist = Math.round(G.stats.dist), score = calcScore(); lastRun = { score, planets: reached, dist, time: Math.round(G.time), snap: snapRun() }; const best = store.get('best', { planets: 0, dist: 0, runs: 0, score: 0 });
  const rec = [reached > Math.max(1, best.planets) ? 'Neuer Bestwert: Planeten' : '', dist > best.dist ? 'Neuer Bestwert: Distanz' : '', score > (best.score || 0) ? 'Neuer Bestwert: Punkte' : ''].filter(Boolean);
  const LB = logbook(), recHop = (G.stats.longHop || 0) > (LB.longHop || 0) - 1 && G.stats.longHop > 0;
  logbook(L => { L.runs++; L.longest = Math.max(L.longest || 0, dist); });
  if (key === 'lost' && !(G.cause && G.cause.passed)) { let nb = null, nd = 9000; for (const B of G.field) { const d = Math.hypot(B.pos.x - G.rocket.pos.x, B.pos.y - G.rocket.pos.y); if (d < nd) { nd = d; nb = B; } } G.cause = Object.assign({ type: 'lost', missed: true }, G.cause || {}, nb ? { passed: nb.name } : {}); }
  lastRun.title = REASONS[key][0]; lastRun.sum = runSummary(key, [], recHop); lastRun.rec = rec.join(', '); lastRun.fresh = true;
  setTimeout(() => Prof.sync('run'), 0); const nb = { planets: Math.max(best.planets, reached), dist: Math.max(best.dist, dist), score: Math.max(best.score || 0, score), runs: best.runs + 1 }; store.set('best', nb);
  $('#overTitle').textContent = REASONS[key][0]; $('#overReason').textContent = REASONS[key][1];
  $('#overStats').innerHTML = `<div><b>${fmt(score)}</b><span>Punkte</span></div><div><b>${reached}</b><span>Erreichte Planeten</span></div><div><b>${fmt(dist)} km</b><span>Distanz</span></div><div><b>${fmt(nb.score)}</b><span>Bestwert</span></div>`;
  $('#overRecord').textContent = rec.join(' · '); $('#overSum').textContent = lastRun.sum; $('#overName').value = store.get('name', ''); $('#overTop').innerHTML = ''; const sb = $('#oSubmit'); sb.disabled = false; sb.textContent = 'Eintragen'; lastRun.submitted = false;
  if (impactPlanet) { beginCrash(impactPlanet); return; }
  const ended = G;
  // Enden im freien All bekommen den langsamen Auszoom bis ins Hauptmenü: verloren (Tank/Strom leer), Rumpfbruch im Flug (Schwarzes Loch, Hagel); die Sonne startet ihn nach ihrer Explosion
if (key === 'sun') { for (const id of ['#hud', '#flightHud', '#toast', '#prompt', '#hint']) $(id).classList.add('hidden'); $('#mission').style.display = 'none'; }
  if (key === 'lost') { startSpaceZoom(false, 0); return; }
  if (key === 'hull' && G.phase === 'flight') { const r = G.rocket, cols = ['#fff6d8', '#ffc46e', '#ff792e', '#b63d2b', '#a7a5b8']; for (let i = 0; i < 180; i++) { const a = Math.random() * TAU, sp = 30 + Math.random() * 420; spawn(r.pos.x, r.pos.y, Math.cos(a) * sp, Math.sin(a) * sp, .5 + Math.random() * 2.4, 3 + Math.random() * 10, cols[i % 5], false); } Snd.boom(); cam.shake = 10; r.vel = { x: 0, y: 0 }; startSpaceZoom(true, 1.6); return; }
  // Kein Auszoom und keine Namenseingabe: nach kurzer Endsequenz direkt ins Hauptmenü auf den Startplaneten des nächsten Laufs
  if (key !== 'sun') setTimeout(() => { if (G === ended && G.over && !G.crash && !G.lostFx) toMenuNextRun(); }, 1800);
  if (rec.length) setTimeout(() => Snd.play('highscore', .8), 1300);
  setOverlay(null);
}

function startSpaceZoom(keep, delay) {
  const r0 = G.rocket, NP = PALS.length - 1, pal0 = (G.planets[0].palIdx % NP + 1 + Math.floor(Math.random() * (NP - 1))) % NP, ang0 = Math.random() * TAU;
  G.lostFx = { t: 0, keep, delay: delay || 0, next: makeRun({ x: r0.pos.x + Math.cos(ang0) * 4200, y: r0.pos.y + Math.sin(ang0) * 4200 }, pal0) }; G.map = false; setOverlay(null);
  for (const id of ['#hud', '#flightHud', '#toast', '#prompt', '#hint']) $(id).classList.add('hidden'); $('#mission').style.display = 'none';
}
function toMenuNextRun() {
  const r0 = G.rocket, NP = PALS.length - 1, pal = (G.planets[0].palIdx % NP + 1 + Math.floor(Math.random() * (NP - 1))) % NP;
  G = makeRun({ x: r0.pos.x + 6000, y: r0.pos.y }, pal); cam.x = G.planets[0].pos.x; cam.y = G.planets[0].pos.y; cam.snap = true; Music.stop(); setOverlay('menu');
}
function beginCrash(planet) {
  const r = G.rocket;
  const nx = r.pos.x - planet.pos.x, ny = r.pos.y - planet.pos.y;
  const normal = Math.atan2(ny, nx);
  const x = r.pos.x, y = r.pos.y, zoom = Math.max(.58, cam.zoom);
  const NP = PALS.length - 1, pal = (G.planets[0].palIdx % NP + 1 + Math.floor(Math.random() * (NP - 1))) % NP;
  const next = makeRun({ x: x - W / zoom - 360, y }, pal);
  G.crash = { t: 0, x, y, zoom, planet, next, from: { x: cam.x, y: cam.y, zoom: cam.zoom } };
  G.map = false;
  showHint(99);
  for (const id of ['#hud', '#flightHud', '#touch', '#prompt', '#toast']) $(id).classList.add('hidden');
  Snd.boom();

  const sprite = r.sprite || buildRocketSprite(r);
  G.debris = sprite.fragments.map(rect => {
    const angle = normal + (Math.random() - .5) * 2.8;
    const speed = 140 + Math.random() * 235;
    const w = rect.w * PX, h = rect.h * PX;
    const dx = (rect.x - sprite.CX) * PX + w / 2;
    const dy = (rect.y - sprite.H * .6) * PX + h / 2;
    return {
      rect, sprite: sprite.canvas, w, h, life: 6,
      x: x + dx * Math.cos(r.rot) - dy * Math.sin(r.rot),
      y: y + dx * Math.sin(r.rot) + dy * Math.cos(r.rot),
      vx: Math.cos(angle) * speed + r.vel.x * .16, vy: Math.sin(angle) * speed + r.vel.y * .16,
      rot: r.rot, vr: (Math.random() < .5 ? -1 : 1) * (1.4 + Math.random() * 4)
    };
  });
  const colors = ['#fff6d8', '#ffc46e', '#ff792e', '#b63d2b', '#a7a5b8'];
  for (let i = 0; i < 220; i++) {
    const angle = normal + (Math.random() - .5) * 3.5;
    const speed = 45 + Math.random() * 660;
    spawn(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, .25 + Math.random() * 2.6,
      3 + Math.random() * 12, colors[i % colors.length], false);
  }
}

function updateCrash(dt) {
  const c = G.crash;
  c.t += dt;
  updateParts(dt);
  const hold = smooth(c.t / .32);
  const pan = smooth((c.t - .95) / 2.45);
  const P = c.next.planets[0], menuShift = W * .2;
  const endZoom = groundZoom(P, c.next.rocket);
  cam.shake = 14 * Math.max(0, 1 - c.t / .65);
  cam.zoom = lerp(lerp(c.from.zoom, c.zoom, hold), endZoom, pan);
  cam.x = lerp(lerp(c.from.x, c.x, hold), P.pos.x - menuShift / endZoom, pan);
  cam.y = lerp(lerp(c.from.y, c.y, hold), P.pos.y, pan);
  if (c.t < 3.4) return;

  G = c.next;
  cam.x = P.pos.x;
  cam.shift = menuShift;
  cam.snap = false;
  Music.stop();
  setOverlay('menu');
}

function drawCrash(c, z) {
  ctx.imageSmoothingEnabled = false;
  for (const d of G.debris) {
    const { x, y, w, h } = d.rect;
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
    ctx.drawImage(d.sprite, x, y, w, h, -d.w / 2, -d.h / 2, d.w, d.h);
    ctx.restore();
  }
  const t = c.t;
  if (t >= 1.15) return;
  glow(c.x, c.y, 90 + t * 280, '255,105,24', .7 * (1 - t / 1.15));
  glow(c.x, c.y, 68 + t * 85, '255,239,182', .95 * Math.max(0, 1 - t / .32));
  ctx.strokeStyle = 'rgba(255,195,118,' + (.75 * (1 - t / 1.15)) + ')';
  ctx.lineWidth = 3 / z; ctx.beginPath(); ctx.arc(c.x, c.y, 25 + t * 430, 0, TAU); ctx.stroke();
}

/* ---------- Darstellung ---------- */
function paintIcons() { document.querySelectorAll('canvas[data-ic]').forEach(c => drawIcon(c.getContext('2d'), c.dataset.ic)); }
paintIcons();
function resize() { dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
function drawBg() {
  const w = cv.width, h = cv.height; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true;
  { const gr = ctx.createLinearGradient(0, 0, w * .4, h); gr.addColorStop(0, '#190838'); gr.addColorStop(.55, '#220a4a'); gr.addColorStop(1, '#11052b'); ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h); }
  const cx = G ? cam.x : performance.now() * .004, cy = G ? cam.y : 0, z = G ? cam.zoom : .6;
  const tile = (t, f, scale, alpha, mode) => {
    const sz = t.width * scale * dpr, ox = -((cx * z * f * dpr) % sz + sz) % sz, oy = -((cy * z * f * dpr) % sz + sz) % sz;
    ctx.globalAlpha = alpha; ctx.globalCompositeOperation = mode || 'source-over';
    for (let x = ox - sz; x < w; x += sz) for (let y = oy - sz; y < h; y += sz) ctx.drawImage(t, x, y, sz, sz);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  };
  ctx.imageSmoothingEnabled = false;
  [[bg.t1, .05], [bg.t2, .11], [bg.t3, .2]].forEach(([t, f]) => {
    const sz = t.width * dpr, ox = -((cx * z * f * dpr) % sz + sz) % sz, oy = -((cy * z * f * dpr) % sz + sz) % sz;
    ctx.globalAlpha = f < .1 ? .9 : f < .15 ? .85 : .8;
    for (let x = ox - sz; x < w; x += sz) for (let y = oy - sz; y < h; y += sz) ctx.drawImage(t, x, y, sz, sz);
    ctx.globalAlpha = 1;
  });
  tile(bg.cs, .08, 1, .8, 'source-over'); tile(bg.cs, .16, 1, .75, 'source-over');
  // einzelne blinkende Sterne (jeder mit eigenem Takt), die übrigen leuchten dauerhaft
  if (!bg.tw) { const rr = mulberry32(555); bg.tw = Array.from({ length: 90 }, (_, i) => ({ u: rr(), v: rr(), ph: rr() * TAU, sp: 1.2 + rr() * 4.5, f: [.05, .11, .2][i % 3], big: i % 6 === 0, col: ['255,255,255', '200,220,255', '255,230,200'][i % 3] })); }
  for (const q of bg.tw) {
    const a = Math.pow(.5 + .5 * Math.sin(animT * q.sp + q.ph), 3), sx = ((q.u * w - cx * z * q.f * dpr) % w + w) % w, sy = ((q.v * h - cy * z * q.f * dpr) % h + h) % h, d = dpr;
    ctx.fillStyle = `rgba(${q.col},${.15 + .85 * a})`; ctx.fillRect(sx, sy, 2 * d, 2 * d);
    if (q.big && a > .2) { ctx.fillStyle = `rgba(${q.col},${.6 * a})`; ctx.fillRect(sx - 3 * d, sy + .5 * d, 8 * d, d); ctx.fillRect(sx + .5 * d, sy - 3 * d, d, 8 * d); }
  }
  // Sternschnuppen
  if (Math.random() < .004 && shoots.length < 2) shoots.push({ x: Math.random() * w, y: Math.random() * h * .5, vx: (300 + Math.random() * 300) * dpr * (Math.random() < .5 ? 1 : -1), vy: (120 + Math.random() * 160) * dpr, t: 0 });
  for (let i = shoots.length - 1; i >= 0; i--) { const q = shoots[i]; q.t += 1 / 60; q.x += q.vx / 60; q.y += q.vy / 60; if (q.t > 1.1) { shoots.splice(i, 1); continue; }
    const gr = ctx.createLinearGradient(q.x, q.y, q.x - q.vx * .12, q.y - q.vy * .12); gr.addColorStop(0, `rgba(255,255,255,${1 - q.t / 1.1})`); gr.addColorStop(1, 'rgba(180,200,255,0)'); ctx.strokeStyle = gr; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * .12, q.y - q.vy * .12); ctx.stroke(); }
  // Geschwindigkeit im Flug: feine Staubstreifen
  if (G && G.phase === 'flight') { const r = G.rocket, sp = Math.hypot(r.vel.x, r.vel.y); if (sp > 25) { ctx.strokeStyle = 'rgba(200,215,255,.22)'; ctx.lineWidth = dpr; const L = Math.min(40, sp * .22) * dpr * z * 1.6, dx = -r.vel.x / sp, dy = -r.vel.y / sp; ctx.beginPath();
    for (let i = 0; i < 26; i++) { const px = ((i * 977 + (cx * z * .55 * dpr)) % w + w) % w, py = ((i * 613 + (cy * z * .55 * dpr)) % h + h) % h; ctx.moveTo(px, py); ctx.lineTo(px + dx * L, py + dy * L); } ctx.stroke(); } }
}
function drawStar(h, z) {
  const t = animT, c = h.col, core = h.core;
  ctx.save(); ctx.lineWidth = 1.5 / z; ctx.setLineDash([14 / z, 18 / z]); ctx.strokeStyle = 'rgba(190,205,255,.07)';
  const dr = Math.hypot(G.rocket.pos.x - h.x, G.rocket.pos.y - h.y);
  for (const o of h.orbits) { if (Math.abs(dr - o) > 700 || G.phase !== 'flight') continue; ctx.beginPath(); ctx.arc(h.x, h.y, o, 0, TAU); ctx.stroke(); }
  ctx.setLineDash([]); ctx.restore();
  glow(h.x, h.y, core * 4.2, c[3], .22 + .04 * Math.sin(t * 1.3)); glow(h.x, h.y, core * 2.3, c[3], .4);
  const g = ctx.createRadialGradient(h.x, h.y, core * .1, h.x, h.y, core); g.addColorStop(0, c[0]); g.addColorStop(.55, c[1]); g.addColorStop(1, c[2]);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, core, 0, TAU); ctx.fill();
  const st = h.st;
  if (st.sp) { ctx.save(); ctx.beginPath(); ctx.arc(h.x, h.y, core, 0, TAU); ctx.clip();
    for (let k = 0; k < st.sp; k++) { const a = k * 2.4 + h.seed + t * .05, rr = core * (.25 + .55 * ((k * 37 + h.seed * 11) % 10) / 10); ctx.fillStyle = 'rgba(120,40,0,.22)'; ctx.beginPath(); ctx.arc(h.x + Math.cos(a) * rr, h.y + Math.sin(a) * rr, core * (.06 + .05 * (k % 3)), 0, TAU); ctx.fill(); }
    ctx.restore(); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let k = 0; k < st.fl; k++) { const a = t * .12 * st.pf + k * TAU / st.fl + h.seed, len = .3 + .25 * Math.sin(t * 1.1 * st.pf + k * 2); ctx.strokeStyle = `rgba(${c[3]},${.28 + .2 * Math.sin(t * 1.7 + k)})`; ctx.lineWidth = core * .09; ctx.beginPath(); ctx.arc(h.x, h.y, core * 1.07 + core * .05 * Math.sin(t * st.pf + k), a, a + len); ctx.stroke(); }
  for (let k = 0; k < st.ray; k++) { const a = t * .08 * st.pf + k * TAU / st.ray + h.seed, L = core * (1.9 + .8 * Math.sin(t * 1.3 * st.pf + k * 1.7)); const g2 = ctx.createLinearGradient(h.x, h.y, h.x + Math.cos(a) * L, h.y + Math.sin(a) * L); g2.addColorStop(0, `rgba(${c[3]},.45)`); g2.addColorStop(1, `rgba(${c[3]},0)`); ctx.strokeStyle = g2; ctx.lineWidth = core * .07; ctx.beginPath(); ctx.moveTo(h.x + Math.cos(a) * core, h.y + Math.sin(a) * core); ctx.lineTo(h.x + Math.cos(a) * L, h.y + Math.sin(a) * L); ctx.stroke(); }
  ctx.restore();
  if (G.phase === 'flight' && Math.hypot(G.rocket.pos.x - h.x, G.rocket.pos.y - h.y) < core * 1.1 + 900) { ctx.save(); ctx.setLineDash([10 / z, 12 / z]); ctx.lineWidth = 1.5 / z; ctx.strokeStyle = 'rgba(255,90,70,.2)'; ctx.beginPath(); ctx.arc(h.x, h.y, core * 1.1 + 650, 0, TAU); ctx.stroke(); ctx.restore(); }
}
function salvage(h) {
  h.taken = true; const L = h.loot, r = G.rocket, cap = rstats(r).cap, parts = [];
  let oy = 0; for (const k of ['metal', 'cells', 'gold', 'rare']) if (L[k]) { G.inv[k] += L[k]; parts.push(L[k] + ' ' + RES_N[k]); gain(k, L[k], { x: h.x, y: h.y - 60 - oy }, { src: 'wreck', gap: 120 }); oy += 26; }
  const add = Math.min(L.fuel, cap - r.fuel); if (add > .5) { r.fuel += add; parts.push(Math.round(add) + ' Treibstoff'); gain('fuel', add, { x: h.x, y: h.y - 60 - oy }, { src: 'wreck', gap: 120 }); }
  G.stats.bonus += 80; G.stats.wrecks = (G.stats.wrecks || 0) + 1; Snd.build(); Snd.ok(); cam.shake = 1.5;
  toast('Wrack geborgen: ' + parts.join(', '), 'good', 4500); missionEvent('wreck', h); logbook(L => { L.wrecks++; });
  for (let i = 0; i < 16; i++) spawn(h.x + (Math.random() - .5) * 80, h.y + (Math.random() - .5) * 40, (Math.random() - .5) * 120, (Math.random() - .5) * 120, .8, 3 + (Math.random() * 3 | 0), Math.random() < .5 ? '#ffd24a' : '#9aa3b5', true);
}
function drawBohr(ctx, taken, t) {
  const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  R(-26, -2, 52, 2, '#4a3f3a'); R(-22, -30, 3, 28, '#6c5d58'); R(-24, -32, 14, 3, '#8a5a3a'); R(-16, -22, 3, 20, '#5a4a44'); R(-20, -10, 12, 2, '#4a3f3a'); // umgekippter Bohrturm
  R(8, -6, 16, 4, '#3d3640'); R(12, -9, 6, 3, '#5e5560'); for (let i = 0; i < 4; i++) R(-6 + i * 4, -3, 3, 1, '#2a2230');
  if (!taken) { R(-1, -28, 2, 26, '#6c5d58'); R(-6, -28, 12, 4, '#a65b2e'); R(-4, -22, 8, 5, '#d0c6b4'); R(-3, -16, 6, 12, '#7a7f92'); R(-8, -9, 4, 4, '#23273a'); // die intakte Maschine
    R(4, -44, 2, 16, '#9aa3b5'); const on = Math.sin(t * 6) > 0; R(2, -48, 6, 4, on ? '#ff6b57' : '#5a2020'); if (on) { ctx.save(); ctx.globalAlpha = .3; R(-2, -52, 14, 12, '#ff6b57'); ctx.restore(); } }
}
function drawWreck(h) {
  const R = (x, y, w, hh, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, hh); };
  ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.rot); ctx.scale(2.2, 2.2);
  if (h.taken) ctx.globalAlpha = .55;
  if (h.v === 0) { R(-60, -14, 78, 28, '#6a7183'); R(-60, -14, 78, 5, '#9aa3b5'); R(18, -10, 26, 20, '#565d70'); R(44, -4, 14, 8, '#3d4254'); R(-48, -4, 14, 8, '#12101e'); R(-24, -4, 10, 8, '#12101e'); R(-66, -22, 12, 44, '#4a5062'); R(-30, 14, 6, 22, '#4a5062'); R(8, -26, 4, 14, '#3d4254'); }
  else if (h.v === 1) { R(-50, -22, 56, 44, '#7a6f78'); R(-50, -22, 56, 6, '#b4a8b2'); R(6, -14, 30, 28, '#5e5560'); R(-40, -10, 12, 12, '#161222'); R(-20, -10, 12, 12, '#2a3550'); R(-70, -8, 20, 16, '#3d3640'); R(36, 14, 22, 5, '#3d3640'); R(-14, -34, 3, 12, '#4a4150'); }
  else { R(-64, -10, 100, 20, '#5d6a7a'); R(-64, -10, 100, 4, '#93a3b6'); R(36, -6, 20, 12, '#434e5c'); R(-20, -26, 10, 16, '#434e5c'); R(-46, 10, 30, 14, '#434e5c'); R(-34, -4, 8, 6, '#0f0d18'); R(0, -4, 8, 6, '#0f0d18'); R(-70, -4, 6, 8, '#2c3440'); }
  ctx.restore();
  if (!h.taken && Math.sin(G.time * 4 + h.x) > .2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(h.x, h.y, 2, h.x, h.y, 220); g.addColorStop(0, 'rgba(255,200,90,.5)'); g.addColorStop(1, 'rgba(255,200,90,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, 220, 0, TAU); ctx.fill(); ctx.restore(); }
  if (!h.taken && Math.random() < .08) spawn(h.x + (Math.random() - .5) * 60, h.y + (Math.random() - .5) * 30, (Math.random() - .5) * 40, (Math.random() - .5) * 40, .3, 2, '#9ae6ff', true);
  if (h.s > 0 && !h.taken && G.phase === 'flight') { const r = G.rocket; ctx.save(); ctx.strokeStyle = 'rgba(120,230,255,.75)'; ctx.lineWidth = 3 + h.s * 3; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -G.time * 60; ctx.beginPath(); ctx.moveTo(r.pos.x, r.pos.y); ctx.lineTo(h.x, h.y); ctx.stroke(); ctx.restore(); }
}
function drawHazards(z, inView) {
  for (const h of G.haz) {
    if (h.type === 'star') { if (inView(h, h.orbitR)) drawStar(h, z); continue; }
    if (!inView(h, h.r)) continue;
    if (h.type === 'wreck') { drawWreck(h); continue; }
    if (h.type === 'bh') { const g = ctx.createRadialGradient(h.x, h.y, 20, h.x, h.y, h.r); g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(.12, 'rgba(10,0,30,.55)'); g.addColorStop(1, 'rgba(60,20,120,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, TAU); ctx.fill(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(h.x, h.y, 40, 0, TAU); ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,170,90,.8)'; ctx.beginPath(); ctx.arc(h.x, h.y, 52, animT, animT + 4.4); ctx.stroke(); ctx.strokeStyle = 'rgba(180,120,255,.6)'; ctx.beginPath(); ctx.arc(h.x, h.y, 70, -animT * .7, -animT * .7 + 3.6); ctx.stroke(); }
    else for (const k of h.rocks) {
      ctx.save(); ctx.translate(h.x + k.ox, h.y + k.oy); ctx.rotate(k.rot + animT * (h.type === 'dust' ? .3 : .1));
      if (h.type === 'dust') { ctx.fillStyle = k.tone < .5 ? '#625e70' : '#847f95'; ctx.fillRect(-k.r, -k.r * .8, k.r * 2, k.r * 1.6); }
      else { ctx.fillStyle = '#6f6a7c'; ctx.beginPath(); for (let q = 0; q < 8; q++) { const a = q / 8 * TAU, rr = k.r * (.78 + .22 * Math.sin(k.rot * 7 + q * 2.3)); q ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#8d889e'; ctx.fillRect(-k.r * .6, -k.r * .55, k.r * .9, k.r * .35); ctx.fillStyle = '#4b4658'; ctx.fillRect(-k.r * .1, k.r * .1, k.r * .5, k.r * .4); }
      ctx.restore();
    }
  }
}
function ringParts(P) {
  if (P.ring.pp) return P.ring.pp; const rnd = mulberry32(P.seed * 7 + 3), pp = [], bands = [[.9, 1.02], [1.06, 1.16], [1.2, 1.3]];
  for (let i = 0; i < 1300; i++) { const bd = bands[i % 3], k = bd[0] + rnd() * (bd[1] - bd[0]), r = P.R0 * P.ring.w * k / 1.1; pp.push({ a: rnd() * TAU, r, w: .16 / Math.pow(k, 1.5) * (.9 + rnd() * .2), s: .8 + rnd() * 1.2, l: rnd() < .25 }); }
  return P.ring.pp = pp;
}
function drawRing(P, front, z) {
  const pp = ringParts(P), cs = Math.cos(P.ring.tilt), sn = Math.sin(P.ring.tilt), u = Math.max(1.4 / (z || .5), P.R0 * .011);
  ctx.save(); ctx.translate(P.pos.x, P.pos.y); ctx.fillStyle = P.ring.col;
  for (const q of pp) {
    const a = q.a + animT * q.w, sa = Math.sin(a); if ((sa > 0) !== front) continue;
    const x = Math.cos(a) * q.r, y = sa * q.r * .3, px = x * cs - y * sn, py = x * sn + y * cs, d = u * q.s;
    ctx.globalAlpha = q.l ? 1 : front ? .85 : .55; ctx.fillRect(px - d / 2, py - d / 2, d, d);
  }
  ctx.restore();
}
const ringLate = [];
function drawPlanet(P, z) {
  { const col = P.pal.base[3], rr = P.Rmean * 1.5, gh = ctx.createRadialGradient(P.pos.x, P.pos.y, P.Rmean * .85, P.pos.x, P.pos.y, rr); const gs = P.total ? Math.max(0, 1 - P.done / P.total) : 1; gh.addColorStop(0, col + Math.round(0x55 * gs).toString(16).padStart(2, '0')); gh.addColorStop(1, col + '00'); ctx.fillStyle = gh; ctx.beginPath(); ctx.arc(P.pos.x, P.pos.y, rr, 0, TAU); ctx.fill(); }
  if (P.ring) drawRing(P, false, z);
  drawPlanetBody(P, z);
  if (P.ring) { if (G && P === curP() && (G.phase === 'ground' || G.phase === 'exit' || G.phase === 'launch' || G.phase === 'landing')) ringLate.push([P, z]); else drawRing(P, true, z); }
}
let texBudget = 1;
function drawPlanetBody(P, z) {
  if (P.dirty && !P.tex.albedo && texBudget <= 0 && G && P !== curP()) { ctx.fillStyle = P.pal.base[1]; ctx.beginPath(); ctx.arc(P.pos.x, P.pos.y, P.Rmean, 0, TAU); ctx.fill(); return; } // Textur folgt im nächsten Bild (Arbeit pro Bild begrenzt)
  if (P.dirty) { if (!P.tex.albedo) texBudget--; renderPlanetTex(P); } const S = P.tex.S * TEX_T;
  ctx.imageSmoothingEnabled = z < .45; const sat = P.total ? 1 - P.done / P.total : 1; if (sat < .99) ctx.filter = `saturate(${(sat * 100).toFixed(0)}%) brightness(${(70 + 30 * sat).toFixed(0)}%)`; ctx.drawImage(P.tex.canvas, P.pos.x - S / 2, P.pos.y - S / 2, S, S); ctx.filter = 'none';
}
// Forschungs-Modul: Hauptblock + Anbauten stehen je einzeln auf der Krümmung. Landung → Aufbau mit Gerüst; laufende Forschung → neue Stufe wächst im Gerüst über den alten Block
function drawLabAt(P, m) {
  const j = G.job && G.job.kind === 'res' ? G.job : null, lv = G.research || {}, t = animT, a0 = modAng(m), R = Math.max(70, P.Rmean);
  const segs = Yx => [{ sel: 'body', off: Yx.bw / 2, hw: Yx.bw }].concat(Yx.parts.map(q => ({ sel: q.k, off: q.x + q.w / 2, hw: q.w })));
  const each = (lvx, fn) => { for (const g of segs(labLayout(lvx))) { const a = a0 + g.off * 2 / R, rr = surfAvg(P, a, g.hw, 5) - 1; ctx.save(); ctx.translate(P.pos.x + Math.cos(a) * rr, P.pos.y + Math.sin(a) * rr); ctx.rotate(a + PI / 2); fn(g); ctx.restore(); } };
  const plain = lvx => each(lvx, g => drawLab(ctx, lvx, t, g.sel));
  const built = (lvx, bt) => { const Yx = labLayout(lvx), H = 2 * (Yx.bh + 2 + 30); each(lvx, g => { ctx.save(); ctx.beginPath(); ctx.rect(-g.hw - 20, -H * bt, g.hw * 2 + 40, H * bt + 6); ctx.clip(); drawLab(ctx, lvx, t, g.sel); ctx.restore(); if (g.sel === 'body') endScaffold(ctx, bt, H, g.hw + 2); }); };
  if (j) { plain(lv); if (j.obj.bt > 0) built(Object.assign({}, lv, { [j.type]: (lv[j.type] || 0) + 1 }), Math.min(1, j.obj.bt)); }
  else if (!done_(m)) built(lv, m.bt);
  else plain(lv);
}
function drawRocketAt(r, pos, rot, o) {
  const H2 = rocketUnitsH(r), c = H2 * .4; ctx.save(); ctx.translate(pos.x, pos.y); ctx.rotate(rot); if (o.icon > 1) ctx.scale(o.icon, o.icon); ctx.translate(0, c);
  if (o.flame > 0) drawFlame(ctx, r, o.flame, animT);
  if (G.phase === 'flight' && (r.brk > .05 || Math.abs(r.turnJ) > .05)) drawJets(ctx, r, H2, animT);
  if (o.leg > 0) drawLegs(ctx, r, o.leg, o.feet);
  drawRocketBody(ctx, r);
  if (r.up && r.up.sail && r !== (G.lostFx && G.lostFx.next.rocket)) drawWings(ctx, r, H2);
  if (r.up && r.up.shield && G.phase === 'flight') { const hw = rocketHalfW(r), pu = .5 + .5 * Math.sin(animT * 5), g = ctx.createRadialGradient(0, -H2 * .45, hw * .4, 0, -H2 * .45, H2 * .75); g.addColorStop(0, 'rgba(120,220,255,0)'); g.addColorStop(.8, `rgba(120,220,255,${.10 + .08 * pu})`); g.addColorStop(1, `rgba(190,240,255,${.35 + .2 * pu})`); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -H2 * .45, hw * 1.7, H2 * .75, 0, PI, TAU); ctx.fill(); ctx.strokeStyle = `rgba(190,240,255,${.5 + .3 * pu})`; ctx.lineWidth = 2; ctx.stroke(); }
  ctx.restore();
}
// Solar-Ausleger: Paneele klappen im Flug aus, leuchten bei Ladung
function drawWings(c, r, H2) {
  const want = G.phase === 'flight' ? 1 : 0; r.wing = (r.wing || 0) + (want - (r.wing || 0)) * .08; const k = r.wing; if (k < .03) return;
  const hw = rocketHalfW(r), y = -H2 * .52, L = 40 * k, sol = G.flight && G.flight.solar || 0;
  for (const sd of [-1, 1]) {
    c.fillStyle = '#8f99a8'; c.fillRect(sd < 0 ? -hw - 6 : hw, y - 1, 6, 3); // Strebe
    for (let i = 0; i < 3; i++) { const x0 = sd < 0 ? -hw - 6 - (i + 1) * L / 3 : hw + 6 + i * L / 3, w = L / 3 - 1; if (w < 1) continue;
      c.fillStyle = '#1c2f6e'; c.fillRect(x0, y - 9, w, 18); c.fillStyle = '#27408f'; c.fillRect(x0 + 1, y - 8, w - 2, 16); c.fillStyle = '#5f82e0'; for (let q = 2; q < w - 1; q += 4) c.fillRect(x0 + q, y - 8, 1, 16); c.fillRect(x0 + 1, y, w - 2, 1); }
    if (sol > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(.55, sol * .25) * (.75 + .25 * Math.sin(animT * 6)); c.fillStyle = '#ffe45e'; c.fillRect(sd < 0 ? -hw - 6 - L : hw + 6, y - 10, L, 20); c.restore(); }
  }
}
function drawGroundFire(P, la, t) {
  const ft = la.ft || 0, spread = Math.min(PI * .985, ft * .85), decay = clamp(1 - (ft - 4.2) / 3.5, 0, 1); if (decay <= 0) return;
  const step = 12 / Math.max(80, P.Rmean), n = Math.floor(spread / step);
  for (const sd of [-1, 1]) for (let k = 0; k <= n; k++) {
    const da = k * step, ang = la.ang + sd * da, f = k / Math.max(1, n), near = 1 - da / PI, flick = .7 + .3 * Math.sin(t * 40 + k * 1.7 + sd);
    const h = (46 + 44 * near) * (1 - .5 * f) * flick * decay * (k === n ? .7 : 1); if (h < 3) continue;
    const rr = surfAt(P, ang) - 2; ctx.save(); ctx.translate(P.pos.x + Math.cos(ang) * rr, P.pos.y + Math.sin(ang) * rr); ctx.rotate(ang + PI / 2 + sd * .95);
    const w = 11 * (.6 + .4 * near);
    [['#e8552b', 1, 1], ['#ffb347', .7, .72], ['#fff3b0', .4, .42]].forEach(([c, ws, hs]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-w * ws, 0); ctx.lineTo(w * ws, 0); ctx.lineTo(0, -h * hs); ctx.closePath(); ctx.fill(); });
    ctx.restore();
  }
  const gp = { x: P.pos.x + Math.cos(la.ang) * P.Rmean, y: P.pos.y + Math.sin(la.ang) * P.Rmean }; glow(gp.x, gp.y, 140 + spread * 120, '255,150,60', .35 * decay);
}
function glow(x, y, rad, col, a) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); ctx.restore(); }
function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); drawBg();
  if (!G) return;
  if (G.lostFx) drawLostBg();
  const sc = cam.zoom * dpr, shx = (Math.random() - .5) * cam.shake * dpr, shy = (Math.random() - .5) * cam.shake * dpr;
  ctx.setTransform(sc, 0, 0, sc, cv.width / 2 + cam.shift * dpr - cam.x * sc + shx, cv.height / 2 - cam.y * sc + shy);
  const z = cam.zoom, P = curP(), r = G.rocket, inView = (p, rad) => Math.abs(p.x - cam.x) - rad < W / 2 / z && Math.abs(p.y - cam.y) - rad < H / 2 / z;
  ctx.lineWidth = 2 / z; ctx.strokeStyle = 'rgba(255,200,140,.28)'; ctx.setLineDash([10 / z, 12 / z]);
  if (false) G.paths.concat([G.curPath]).forEach((pts, i) => { if (pts.length < 1) return; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); pts.forEach(p => ctx.lineTo(p.x, p.y)); if (i < G.paths.length && G.trail[i + 1]) ctx.lineTo(G.trail[i + 1].x, G.trail[i + 1].y); else if (G.phase === 'flight' || G.phase === 'launch') ctx.lineTo(r.pos.x, r.pos.y); ctx.stroke(); });
  ctx.setLineDash([]);
  const bodies = G.crash ? [...new Set(G.planets.concat(G.crash.planet))]
    : G.phase === 'flight' || G.phase === 'launch' ? G.planets.concat(G.field) : G.planets.concat(G.field.filter(B => !G.planets.includes(B)));
  bodies.forEach(B => { if (B.Rmean * z > 4 && inView(B.pos, B.Rmean * 1.2)) drawPlanet(B, z); });
  drawHazards(z, inView);
  if (G.phase === 'flight' && !G.crash) {
    sensed().forEach(D => { const dd = D._d || 1e9; if (dd < zoneR(D) * 1.3) { ctx.lineWidth = 1.5 / z; ctx.setLineDash([16 / z, 12 / z]); ctx.strokeStyle = 'rgba(255,180,84,.16)'; ctx.beginPath(); ctx.arc(D.pos.x, D.pos.y, zoneR(D), 0, TAU); ctx.stroke(); ctx.setLineDash([]); } });
    const sp = Math.hypot(r.vel.x, r.vel.y), pc = G.flight && G.flight.pred;
    if (sp > 1) { // Flugbahn (Bewegungsrichtung) – grün: Orbit wird erreicht, gelb: erreicht, aber zu schnell, grau: verfehlt
      const T = pc ? pc.t : 30, col = pc ? (orbitOK(sp) ? '125,255,176' : '255,200,80') : '200,200,230';
      ctx.fillStyle = `rgba(${col},.75)`; const st = Math.max(1, T / 24);
      for (let t = 1; t <= T; t += st) { const k = 1 - t / (T + 6); ctx.globalAlpha = .35 + .6 * k; const d = (3 + 2 * k) / z; ctx.fillRect(r.pos.x + r.vel.x * t - d / 2, r.pos.y + r.vel.y * t - d / 2, d, d); }
      ctx.globalAlpha = 1;
      if (pc) { ctx.lineWidth = 2 / z; ctx.strokeStyle = `rgba(${col},.55)`; ctx.setLineDash([12 / z, 10 / z]); ctx.beginPath(); ctx.arc(pc.x, pc.y, pc.D.Rmean, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(r.pos.x + r.vel.x * pc.t, r.pos.y + r.vel.y * pc.t, 10 / z, 0, TAU); ctx.stroke(); }
    }
    { const L = rocketUnitsH(r) * .9 + 26 / z; ctx.lineWidth = 2 / z; ctx.strokeStyle = 'rgba(246,233,207,.55)'; ctx.beginPath(); ctx.moveTo(r.pos.x + Math.sin(r.rot) * L * .6, r.pos.y - Math.cos(r.rot) * L * .6); ctx.lineTo(r.pos.x + Math.sin(r.rot) * L * 1.25, r.pos.y - Math.cos(r.rot) * L * 1.25); ctx.stroke(); }
  }
  fxDraw(['dust', 'trail', 'jet']);
  if (P.Rmean * z > 20) {
    P.deposits.forEach(d => { if (!depVisible(P, d)) return; const rr = surfAt(P, d.ang) - 2; ctx.save(); ctx.translate(P.pos.x + Math.cos(d.ang) * rr, P.pos.y + Math.sin(d.ang) * rr); ctx.rotate(d.ang + PI / 2); if (d.rig) { const bu = !done_(d); if (bu) scaffold(ctx, d.bt, 34); drawRig(ctx, d, animT, done_(d) ? rigState(d) : 'nopow'); if (bu) endScaffold(ctx, d.bt, 34, 14); } if (d.flag) { if (d.rig) { ctx.save(); ctx.translate(-17, 0); drawFlag(ctx, d, animT, d.left <= 0); ctx.restore(); } else drawFlag(ctx, d, animT, d.left <= 0); } drawPile(ctx, d, animT, P.grav || 1); ctx.restore(); });
    if (P.bohr) { const b = P.bohr, rr = surfAt(P, b.ang) - 2; ctx.save(); ctx.translate(P.pos.x + Math.cos(b.ang) * rr, P.pos.y + Math.sin(b.ang) * rr); ctx.rotate(b.ang + PI / 2); drawBohr(ctx, b.taken, animT); ctx.restore(); }
    if (G.ping && animT - G.ping.t < 1.1 && P === curP()) { const k = (animT - G.ping.t) / 1.1, pr = 40 + k * 720, pp = depWorldAng(P, G.ping.ang); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(125,255,176,${.7 * (1 - k)})`; ctx.lineWidth = 3 / z + 1; ctx.beginPath(); ctx.arc(pp.x, pp.y, pr, 0, TAU); ctx.stroke(); ctx.strokeStyle = `rgba(125,255,176,${.35 * (1 - k)})`; ctx.beginPath(); ctx.arc(pp.x, pp.y, pr * .62, 0, TAU); ctx.stroke(); ctx.restore(); }
    P.modules.forEach(m => { const a = modAng(m), rr = surfAvg(P, a, 18, 5) - 1; ctx.save(); ctx.translate(P.pos.x + Math.cos(a) * rr, P.pos.y + Math.sin(a) * rr); ctx.rotate(a + PI / 2); if (m.type === 'lab') { ctx.restore(); drawLabAt(P, m); return; } const bu = !done_(m); if (bu) scaffold(ctx, m.bt, 56); drawModule(ctx, m.type, animT + Math.sin(animT * 23) * .15 + Math.sin(animT * 7.3) * .2, m.type === 'drill' && G.player.mining); if (bu) endScaffold(ctx, m.bt, 56, 30); const lv = m.type !== 'hab' ? resLv(m.type) : 0; if (lv && !bu) for (let q = 0; q < lv; q++) { ctx.fillStyle = '#12062b'; ctx.fillRect(-lv * 4 + q * 8 - 1, -66, 7, 7); ctx.fillStyle = q < lv ? '#ffb454' : '#3a1f73'; ctx.fillRect(-lv * 4 + q * 8, -65, 5, 5); } ctx.restore(); });
  }
  if (G.lostFx && G.lostFx.z0 && G.lostFx.delay <= 0) { // v0.39: neuer Planet in Bildschirmraum (kommt von hinten an der Kamera vorbei, bleibt rechts vorne stehen)
    const L = G.lostFx, st = L.next.planets[0], v = lostNewPlanetView(L, st);
    if (v.x - v.r * 1.6 < W && v.x + v.r * 1.6 > 0) { const zN = v.r / st.Rmean, sc = zN * dpr; ctx.save(); ctx.setTransform(sc, 0, 0, sc, v.x * dpr - st.pos.x * sc, v.y * dpr - st.pos.y * sc); drawCrashDestination(L.next, st, zN); ctx.restore(); }
  }
  if (G.crash) {
    const next = G.crash.next, start = next.planets[0];
    if (inView(start.pos, start.Rmean * 1.5)) drawCrashDestination(next, start, z);
    drawCrash(G.crash, z);
  }
  // Mindestgröße (30 px) nur im normalen Flug; im Auszoom maßstabsgetreu wie die Planeten (Übergang in 1,2 s), winzig → zusätzlicher Leuchtpunkt
  const iconFl = Math.max(1, 30 / (rocketUnitsH(r) * z)), L = G.lostFx;
  if (L && L.icon0 == null) L.icon0 = G.lastIcon || 1;
  const icon = L ? 1 + (L.icon0 - 1) * (1 - smooth(Math.min(1, Math.max(0, L.t - LZ.HOLD) / 3.5))) : iconFl; if (!L) G.lastIcon = iconFl;
  if (L) { L.iconNow = icon; L.dot = rocketUnitsH(r) * z * icon < 4; }
  if (G.phase === 'ground' || G.phase === 'exit') { const pose = rocketPose(P, P.padAng, 0); drawRocketAt(r, pose.pos, pose.rot, { leg: 1, feet: pose.feet, flame: 0, icon: 1 }); }
  else if (!G.crash && G.phase === 'landing') drawRocketAt(r, r.pos, r.rot, { leg: r.leg, feet: G.landing.feet, flame: r.flame, icon });
  else if (!G.crash && G.over !== 'sun' && !(G.over === 'hull' && G.lostFx)) {
    { // Flammenlicht auf Boden und Rakete, skaliert mit Nähe zum Planeten
      const alt = Math.hypot(r.pos.x - P.pos.x, r.pos.y - P.pos.y) - P.Rmean, near = clamp(1 - alt / 420, 0, 1), fl = Math.min(1, r.flame);
      if (fl > .05 && near > 0 && (G.phase === 'launch' || G.phase === 'flight')) { const a = G.launch ? G.launch.ang : P.padAng, b = { x: P.pos.x + Math.cos(a) * (surfAt(P, a) + 4), y: P.pos.y + Math.sin(a) * (surfAt(P, a) + 4) }; glow(b.x, b.y, 120 + 160 * fl, '255,140,50', .3 * fl * near); glow(r.pos.x, r.pos.y, rocketUnitsH(r) * .8, '255,170,90', .22 * fl * near); } }
    { const alt = Math.hypot(r.pos.x - P.pos.x, r.pos.y - P.pos.y) - P.Rmean; FLAME_EX = G.phase === 'launch' || G.phase === 'flight' ? clamp(alt / 520, 0, 1) : .35; }
    drawRocketAt(r, r.pos, r.rot, { leg: r.leg, feet: G.phase === 'launch' ? rocketPose(curP(), G.launch.ang, Math.max(0, Math.hypot(r.pos.x - P.pos.x, r.pos.y - P.pos.y) - P.Rmean - 10 - rocketUnitsH(r) * .4)).feet : null, flame: r.flame, icon });
    if (L && L.dot) { const k = 1 / z; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,220,170,${.55 + .25 * Math.sin(animT * 4)})`; ctx.beginPath(); ctx.arc(r.pos.x, r.pos.y, 2.2 * k, 0, TAU); ctx.fill(); ctx.restore(); } // nur Zusatz: Leuchtpunkt, Rakete bleibt maßstabsgetreu
  }
  if (G.player.vis && (G.phase === 'ground' || G.phase === 'exit') && P.Rmean * z > 20) {
    const pl = G.player, ph = pl.h || 0; ctx.save(); ctx.translate(P.pos.x + Math.cos(pl.ang) * (pl.r + ph), P.pos.y + Math.sin(pl.ang) * (pl.r + ph)); ctx.rotate(pl.ang + PI / 2);
    { const g = P.grav || 1, base = 1 + .12 * clamp(g - 1, -.7, 1.5), v0 = Math.sqrt(2 * JUMP.A1 * g * jumpH(g)) || 1, st = ph > 0 ? 1 + .14 * clamp(Math.abs(pl.vh || 0) / v0, 0, 1) / Math.max(.6, g) : 1, la = pl.land || 0;
      const sy = (1 / base) * st * (1 - .28 * la), sx = base / st * (1 + .22 * la); ctx.scale(sx, sy); } // schwer = gequetscht, leicht = gestreckt, Landung federt
    const fr = astroPose(pl), dir = pl.dir; pl.pose = fr; if (!pl.walk && !pl.mining && !pl.welding && !(ph > 0)) ctx.translate(0, Math.sin(animT * 2.2) * -.8 - .8);
    if (pl.mining) { ctx.save(); ctx.scale(dir, 1); const sw = Math.sin(pl.t * 18) * .7 - .6; ctx.translate(8, -16); ctx.rotate(sw); ctx.fillStyle = '#6c5d58'; ctx.fillRect(0, -2, 14, 3); ctx.fillStyle = '#cfc9de'; ctx.fillRect(10, -7, 4, 11); ctx.restore(); }
    if (pl.welding) { // Werkzeug wechselt: Schweißen, Hämmern, Schrauben, Bohren, Flexen
      const st = weldStyle(), tt = animT; ctx.save(); ctx.scale(dir, 1);
      const Rc = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
      if (st === 0) { Rc(6, -22, 8, 5, '#39343f'); Rc(12, -24, 16, 3, '#6c6a78'); Rc(27, -25, 4, 5, '#ff8c3a'); }
      else if (st === 1) { ctx.translate(12, -22); ctx.rotate(-.9 + (Math.sin(tt * 10) * .5 + .5) * 1.2); Rc(0, -1, 17, 2, '#8a5a3a'); Rc(14, -6, 7, 11, '#8f99a8'); Rc(14, -6, 7, 2, '#cdd6e2'); }
      else if (st === 2) { Rc(6, -23, 7, 5, '#c9482a'); Rc(12, -22, 14, 2, '#9aa3b5'); ctx.save(); ctx.translate(26, -21); ctx.rotate(tt * 14); Rc(-1, -3, 2, 6, '#e8edf5'); ctx.restore(); }
      else if (st === 3) { const j = Math.sin(tt * 40) * .8; Rc(6, -26 + j, 12, 8, '#e0a020'); Rc(8, -28 + j, 6, 2, '#39343f'); Rc(17, -23 + j, 12, 2, '#cfc9de'); Rc(21, -24 + j, 1, 1, '#6c6a78'); }
      else { Rc(6, -25, 12, 7, '#2f8f5a'); Rc(10, -27, 6, 2, '#39343f'); Rc(18, -23, 5, 2, '#9aa3b5'); ctx.save(); ctx.translate(26, -22); ctx.fillStyle = '#d6dbe6'; ctx.fillRect(-1, -6, 2, 12); ctx.globalAlpha = .45; ctx.fillRect(-4, -5, 8, 10); ctx.restore(); }
      if (st === 0 || st === 4) Rc(-9, -38, 8, 6, '#2b2f5c');
      ctx.restore();
    }
    drawAstro(ctx, fr, dir);
    if (pl.welding && (weldStyle() === 0 || weldStyle() === 4)) { ctx.save(); ctx.scale(dir, 1); ctx.fillStyle = '#1b1530'; ctx.fillRect(-10, -33, 22, 8); ctx.fillStyle = '#5ec8ff'; ctx.fillRect(-2, -31, 12, 3); ctx.restore(); }
    ctx.restore();
    if (pl.welding) { const tip = weldTip(pl), fl = .6 + Math.random() * .4, st = weldStyle(), rgb = ['170,225,255', '255,225,150', '230,235,255', '200,190,170', '255,170,80'][st]; if (st === 1 && Math.sin(G.time * 10) > .6) glow(tip.x, tip.y, 90, '255,220,150', .8); if (st === 0 || st === 4) { glow(tip.x, tip.y, (st === 0 ? 70 : 54) * fl, rgb, .9); glow(tip.x, tip.y, 24, '255,255,255', .9 * fl); ctx.fillStyle = '#fff'; ctx.fillRect(tip.x - 3, tip.y - 3, 6, 6); } else if (st === 3) glow(tip.x, tip.y, 18, rgb, .4); }
    if (pl.drinking) { ctx.fillStyle = '#9be8ff'; for (let i = 0; i < 3; i++) { const q = (G.time * 3 + i / 3) % 1; ctx.globalAlpha = 1 - q; const px = P.pos.x + Math.cos(pl.ang) * (pl.r + 36 + q * 14), py = P.pos.y + Math.sin(pl.ang) * (pl.r + 36 + q * 14); ctx.fillRect(px - 2, py - 2, 4, 4); } ctx.globalAlpha = 1; }
  }
  for (const [Q, zz] of ringLate) drawRing(Q, true, zz); ringLate.length = 0; ctx.globalAlpha = 1;
  if (G.sunFx) { const S = G.sunFx, t = S.t; if (t < 1.4) { glow(S.x, S.y, 120 + t * 900, '255,200,90', clamp(1 - t / 1.4, 0, 1) * .9); glow(S.x, S.y, 60 + t * 300, '255,255,240', clamp(1 - t / .6, 0, 1)); } ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let k = 0; k < 2; k++) { const tt = t - k * .25; if (tt > 0 && tt < 1.8) { ctx.strokeStyle = `rgba(255,${170 - k * 50},80,${(1 - tt / 1.8) * .8})`; ctx.lineWidth = 10 * (1 - tt / 1.8) + 2; ctx.beginPath(); ctx.arc(S.x, S.y, tt * 1100, 0, TAU); ctx.stroke(); } } ctx.restore(); }
  if (G.flyFx && G.flyFx.length && G.phase !== 'flight') { const pl = G.player, tp = surfPoint(pl.ang, 20, 0); for (const f of G.flyFx) { if (f.t < 0) continue; const k = smooth(f.t / f.dur), x = lerp(f.x, tp.x, k), y = lerp(f.y, tp.y, k) - Math.sin(k * PI) * 26, sc = 1 - .75 * k; ctx.save(); ctx.translate(x, y); ctx.rotate(f.rot + k * 3); ctx.scale(sc, sc); ctx.globalAlpha = 1 - .4 * k; drawPileItem(ctx, f.type, 0, 0, 0); ctx.restore(); } ctx.globalAlpha = 1; }
  fxDraw(['ember']);
  G.parts.forEach(p => { if (p.puff) { const k = 1 - p.life / p.max, rr = p.size * (.6 + k * 1.9); ctx.globalAlpha = clamp(p.life / p.max * 1.1, 0, .85) * (k < .1 ? k * 10 : 1); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, TAU); ctx.fill(); ctx.globalAlpha *= .55; ctx.fillStyle = 'rgba(255,248,230,1)'; ctx.beginPath(); ctx.arc(p.x - rr * .25, p.y - rr * .25, rr * .55, 0, TAU); ctx.fill(); return; } ctx.globalAlpha = clamp(p.life / p.max * 1.4, 0, 1); ctx.fillStyle = p.col; const s = p.size * (.5 + .5 * p.life / p.max); ctx.fillRect(Math.round(p.x / 2) * 2 - s / 2, Math.round(p.y / 2) * 2 - s / 2, s, s); }); ctx.globalAlpha = 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  
  if (G.launch && G.launch.flash) { const k = (animT - G.launch.flash) / .25; if (k < 1) { ctx.fillStyle = `rgba(255,220,160,${.25 * (1 - k)})`; ctx.fillRect(0, 0, W, H); } }
  const pl = G.player, ringAt = (wx, wy, frac, col) => { const sx = W / 2 + cam.shift + (wx - cam.x) * z, sy = H / 2 + (wy - cam.y) * z - 54 * z; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.arc(sx, sy, 14, 0, TAU); ctx.stroke(); ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(sx, sy, 14, -PI / 2, -PI / 2 + TAU * frac); ctx.stroke(); };
  if (G.phase === 'ground' && pl.welding) { const w = surfPoint(pl.ang, 0, 0); ringAt(w.x, w.y, G.weld.p, '#7fd8ff'); }
  drawDepCallout(P, z);
  G.texts.forEach(t => { const sx = W / 2 + cam.shift + (t.x - cam.x) * z, sy = H / 2 + (t.y - cam.y) * z; ctx.globalAlpha = clamp(t.life, 0, 1); ctx.font = 'bold 14px "Courier New",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#12062b'; ctx.fillText(t.txt, sx + 1, sy + 1); ctx.fillStyle = t.col; ctx.fillText(t.txt, sx, sy); }); ctx.globalAlpha = 1;
  const marks = G.planets.map(B => ({ B, old: true }));
  if (G.phase === 'flight') marks.push(...G.field.map(B => ({ B, old: false })));
  if (!G.lostFx && !(G.flight && G.flight.noFuelT > 0)) marks.forEach(({ B, old }) => {
    const sr = B.Rmean * z; if (sr > 7) return; const sx = W / 2 + cam.shift + (B.pos.x - cam.x) * z, sy = H / 2 + (B.pos.y - cam.y) * z; if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) return;
    ctx.strokeStyle = old ? 'rgba(241,231,255,.7)' : '#ffb454'; ctx.fillStyle = old ? B.pal.base[2] : '#ffb454'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(sx, sy, 8, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(sx, sy, 3.2, 0, TAU); ctx.fill();
    ctx.font = '11px "Courier New",monospace'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(241,231,255,.85)'; ctx.fillText(old ? 'WELT ' + (G.planets.indexOf(B) + 1) + ' · ' + B.name : '? ' + sizeName(B.R0).toUpperCase(), sx + 13, sy + 4);
  });
  if (G && G.lostFx) drawLostTexts();
}
/* Fundstellen-Schild im Panel-Stil: Ressourcen-Icon, Restmenge, Fortschrittsbalken; liegt immer außerhalb von Astronaut/Maschine */
const _icC = {};
function icCanvas(k) { if (!_icC[k]) { const c = document.createElement('canvas'); c.width = c.height = 16; drawIcon(c.getContext('2d'), k); _icC[k] = c; } return _icC[k]; }
function bevel(c, x, y, w, h, k) { c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h - k); c.lineTo(x + w - k, y + h); c.lineTo(x, y + h); c.lineTo(x, y + k); c.closePath(); }
// Bildschirmbereiche der HUD-Panels (alle 0,5 s gelesen, nicht pro Bild)
let _hr = null, _hrT = -9;
function hudRects() { 
  if (animT - _hrT < .5 && _hr) return _hr; _hrT = animT; _hr = [];
  for (const sel of ['#status', '#goals', '#inv', '#topBtns', '#flightHud', '#actBar', '#startBtn', '#sideNav', '#logo', '#touch .tgrp.right', '#touch .tgrp.left']) { const e = $(sel); if (!e || e.classList.contains('hidden') || e.offsetParent === null && getComputedStyle(e).position !== 'fixed') continue; const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) _hr.push(r); }
  return _hr;
}
function drawDepCallout(P, z) {
  const ad = G.activeDep; if (!ad || !(G.phase === 'ground' || G.phase === 'exit') || !(ad.left > 0 || ad.pile > 0) || P.Rmean * z <= 20 || G.dlg) return;
  const toS = w => ({ x: W / 2 + cam.shift + (w.x - cam.x) * z, y: H / 2 + (w.y - cam.y) * z });
  const s0 = toS(surfPoint(ad.ang, 6, 0)), n = { x: Math.cos(ad.ang), y: Math.sin(ad.ang) }, pl = G.player, ps = toS(surfPoint(pl.ang, 16, 0));
  const UI = '600 13px Bahnschrift, "Roboto Condensed", "Arial Narrow", "Segoe UI", sans-serif', UIs = '500 11px Bahnschrift, "Roboto Condensed", "Arial Narrow", "Segoe UI", sans-serif';
  const working = ad.rig && done_(ad), st = working ? rigState(ad) : '', title = (working ? 'Abbaumaschine · ' : '') + RES_N[ad.type] + (working ? '' : '-Vorkommen');
  const sub = 'noch ' + ad.left + ' im Boden' + (working ? (st === 'full' ? ' · Puffer voll' : st === 'empty' ? ' · erschöpft' : st === 'nopow' ? ' · kein Strom' : '') : ad.hand ? ' · von Hand' : ' · ' + TIER_N[richTier(ad)]) + (ad.pile > 0 ? ' · Stapel ' + ad.pile : '');
  ctx.save(); ctx.font = UI; const w = Math.max(150, Math.ceil(Math.max(ctx.measureText(title).width, (ctx.font = UIs, ctx.measureText(sub).width)) + 48)), h = 44;
  // Abstand: über Maschine und Astronaut hinaus (beide stehen auf der Fundstelle), dann Panel-Ausdehnung entlang der Normalen
  const clear = Math.max(58, 52 * z + 30), rects = hudRects(), aw = 26 + 36 * z, ah = 26 + 40 * z;
  const hit = (cx, cy) => rects.some(r => cx + w / 2 > r.left - 6 && cx - w / 2 < r.right + 6 && cy + h / 2 > r.top - 6 && cy - h / 2 < r.bottom + 6) || cx - w / 2 < 6 || cx + w / 2 > W - 6 || cy - h / 2 < 6 || cy + h / 2 > H - 6;
  const onAstro = (cx, cy) => Math.abs(cx - ps.x) < w / 2 + aw / 2 && Math.abs(cy - ps.y) < h / 2 + ah / 2;
  // Kandidaten: außen über der Fundstelle, dann schräg links/rechts, dann seitlich – der erste freie Platz gewinnt
  const cands = [[0, 1], [-.6, 1], [.6, 1], [0, 1.6], [-1.1, 1.2], [1.1, 1.2], [-1.57, 1.3], [1.57, 1.3], [-1.57, .9], [1.57, .9], [-2.2, 1.2], [2.2, 1.2], [PI, 1], [-2.7, 1], [2.7, 1], [PI, 1.5], [-2.2, 1.8], [2.2, 1.8]].map(([rot, k]) => {
    const dx = n.x * Math.cos(rot) - n.y * Math.sin(rot), dy = n.x * Math.sin(rot) + n.y * Math.cos(rot), ext = Math.abs(dx) * w / 2 + Math.abs(dy) * h / 2;
    return { cx: s0.x + dx * (clear * k + ext), cy: s0.y + dy * (clear * k + ext), dx, dy, ext }; });
  let best = cands.find(c => !hit(c.cx, c.cy) && !onAstro(c.cx, c.cy)) || cands.find(c => !hit(c.cx, c.cy));
  if (best) best.fb = onAstro(best.cx, best.cy); else { const c = cands[0]; best = { ...c, cx: clamp(c.cx, w / 2 + 8, W - w / 2 - 8), cy: clamp(c.cy, h / 2 + 8, H - h / 2 - 8), fb: true }; }
  const { cx, cy } = best, n2 = { x: best.dx, y: best.dy }, ext = best.ext;
  ctx.globalAlpha = best.fb && onAstro(cx, cy) ? .55 : 1;
  const col = RES_COL[ad.type], ex = cx - n2.x * ext, ey = cy - n2.y * ext, b = 9, br = 13;
  // Zielklammern um die Fundstelle + Leitlinie
  ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.shadowColor = '#ff9a2a'; ctx.shadowBlur = 6;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(s0.x + sx * br, s0.y + sy * (br - b)); ctx.lineTo(s0.x + sx * br, s0.y + sy * br); ctx.lineTo(s0.x + sx * (br - b), s0.y + sy * br); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,190,120,.75)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(s0.x + n2.x * (br + 4), s0.y + n2.y * (br + 4)); ctx.lineTo(ex, ey); ctx.stroke();
  // Panel
  const x = Math.round(cx - w / 2), y = Math.round(cy - h / 2), g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, 'rgba(44,18,90,.94)'); g.addColorStop(1, 'rgba(12,5,30,.94)');
  ctx.shadowBlur = 10; bevel(ctx, x, y, w, h, 9); ctx.fillStyle = g; ctx.fill(); ctx.shadowBlur = 0;
  const sg = ctx.createLinearGradient(x, y, x + w, y + h); sg.addColorStop(0, '#ffe2a6'); sg.addColorStop(.3, '#ff9a2a'); sg.addColorStop(.7, '#6a35b0'); sg.addColorStop(1, '#ff9a2a'); ctx.strokeStyle = sg; ctx.lineWidth = 2; bevel(ctx, x + 1, y + 1, w - 2, h - 2, 8); ctx.stroke();
  ctx.imageSmoothingEnabled = false; ctx.drawImage(icCanvas(ad.type), x + 9, y + 10, 22, 22);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff3df'; ctx.font = UI; ctx.fillText(title, x + 38, y + 18); ctx.fillStyle = '#c9b8f0'; ctx.font = UIs; ctx.fillText(sub, x + 38, y + 32);
  const pf = working || ad.hand ? nextStack(ad) : null;
  if (pf != null && ad.left > 0) { const bx = x + 38, bw = w - 48, by = y + h - 8; ctx.fillStyle = '#160733'; ctx.fillRect(bx, by, bw, 4); ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 6; ctx.fillRect(bx, by, Math.max(1, bw * pf), 4); ctx.shadowBlur = 0; }
  ctx.restore();
}
function drawCrashDestination(run, P, z) {
  drawPlanet(P, z);
  for (const d of P.deposits) {
    if (d.left <= 0 || !depVisible(P, d)) continue;
    const r = surfAt(P, d.ang) - 2;
    ctx.save(); ctx.translate(P.pos.x + Math.cos(d.ang) * r, P.pos.y + Math.sin(d.ang) * r);
    ctx.rotate(d.ang + PI / 2); if (d.rig) { const bu = !done_(d); if (bu) scaffold(ctx, d.bt, 34); drawRig(ctx, d, animT, 'work'); if (bu) endScaffold(ctx, d.bt, 34, 14); } ctx.restore();
  }
  const a = P.padAng + (rocketHalfW(run.rocket) + 66) / P.Rmean;
  const radius = surfAvg(P, a, 18, 5) - 1;
  ctx.save(); ctx.translate(P.pos.x + Math.cos(a) * radius, P.pos.y + Math.sin(a) * radius);
  ctx.rotate(a + PI / 2); drawModule(ctx, 'hab', animT, false); ctx.restore();
  const pose = rocketPose(P, P.padAng, 0, run.rocket);
  drawRocketAt(run.rocket, pose.pos, pose.rot, { leg: 1, feet: pose.feet, flame: 0, icon: 1 });
  const pl = run.player;
  ctx.save(); ctx.translate(P.pos.x + Math.cos(pl.ang) * pl.r, P.pos.y + Math.sin(pl.ang) * pl.r);
  ctx.rotate(pl.ang + PI / 2); drawAstro(ctx, 'idle', pl.dir); ctx.restore();
}
/* Pixel-Titel */
const GLYPH = {
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'], A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'], T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'], I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'], H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001']
};
function drawTitle() {
  const c = $('#titleCv'), x = c.getContext('2d'), txt = 'LAST FLIGHT', ps = 6, gw = 5 * ps + ps; x.clearRect(0, 0, c.width, c.height); let ox = 8;
  const cols = ['#fff3c4', '#ffd08a', '#ffb454', '#e8782a', '#c4521d', '#8f3415', '#5a1d10'];
  for (const ch of txt) {
    if (ch === ' ') { ox += gw; continue; }
    const g = GLYPH[ch];
    g.forEach((row, j) => [...row].forEach((v, i) => { if (v === '1') { x.fillStyle = '#12062b'; x.fillRect(ox + i * ps + 4, 12 + j * ps + 4, ps, ps); } }));
    g.forEach((row, j) => [...row].forEach((v, i) => { if (v === '1') { x.fillStyle = cols[j]; x.fillRect(ox + i * ps, 12 + j * ps, ps, ps); } }));
    ox += gw;
  }
}

/* ---------- HUD ---------- */
const navCtx = $('#nav').getContext('2d');
/* HUD schreibt nur bei Änderung ins DOM (kein Layout-Thrashing) */
const _el = {}, _hv = new Map();
const E_ = s => _el[s] || (_el[s] = $(s));
function setT(s, v) { const e = E_(s), k = 't' + s; v = String(v); if (_hv.get(k) !== v) { _hv.set(k, v); e.textContent = v; } }
function setH(s, v) { const e = E_(s), k = 'h' + s; if (_hv.get(k) !== v) { _hv.set(k, v); e.innerHTML = v; } }
function setC(s, c, on) { const e = E_(s), k = 'c' + s + c; on = !!on; if (_hv.get(k) !== on) { _hv.set(k, on); e.classList.toggle(c, on); } }
function setW(s, v) { const e = E_(s), k = 'w' + s; v = clamp(v, 0, 100).toFixed(1) + '%'; if (_hv.get(k) !== v) { _hv.set(k, v); e.style.width = v; } }
function setL(s, v) { const e = E_(s), k = 'l' + s; v = clamp(v, 0, 100).toFixed(1) + '%'; if (_hv.get(k) !== v) { _hv.set(k, v); e.style.left = v; } }
function setBar(id, v, max, low) { setW(id + ' .bar i', v / max * 100); setT(id + ' b', Math.round(v)); setC(id, 'low', v < low); }
// Hinweisfeld als Aktionsleiste: Zeilen ohne Taste = Info, Zeilen mit Tasten = einzelne Aktionen
function fmtPrompt(html) {
  if (!html) return ''; const info = [], acts = [];
  for (const line of html.split('<br>')) {
    if (!line.includes('<kbd>')) { info.push(line); continue; }
    line.split(/\s·\s(?=<kbd>)/).forEach(c => acts.push(c.trim()));
  }
  return (info.length ? '<span class="pinfo">' + info.join('<br>') + '</span>' : '') + (acts.length ? '<span class="acts">' + acts.map(a => '<span class="act">' + a + '</span>').join('') + '</span>' : '');
}
const esc_ = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const kmT = v => (v / 1000).toFixed(1).replace('.', ',').replace('-', '−');
let portraitDone = false;
function drawPortrait() { if (portraitDone) return; const c = $('#portrait'); if (!c || typeof ASTRO_HEAD === 'undefined') return; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(spriteFrom(ASTRO_HEAD, ASTRO_PAL), 0, 0); portraitDone = true; }
// Missionsziele: nur echte Aufträge und Zustände
function goalsHud(fl) {
  const m = G.mission, P = curP(), r = G.rocket, li = [];
  const mt = m ? m.text : '–', mn = m ? (m.t === 'land' ? (m.got || 0) + '/' + m.cnt : m.t === 'dist' ? fmt(Math.min(G.stats.dist, m.goal) / 1000) + '/' + fmt(m.goal / 1000) + ' Tkm' : '+' + m.pts) : '';
  li.push({ id: 'gMission', txt: '<span id="mission">' + esc_('Auftrag: ' + mt) + '</span>', em: mn });
  if (!fl) {
    const pr = launchProblems(), need = launchMin(r), fu = fuelU(r.fuel);
    li.push({ txt: '<span>Rakete startbereit</span>', em: pr.length ? (fu < need ? 'Tank ' + fu + '/' + need : G.hull < 25 ? 'Rumpf ' + Math.round(G.hull) + ' %' : 'Strom') : 'bereit', done: !pr.length });
    li.push({ txt: '<span>' + esc_('Welt abbauen – Belohnung: ' + (P.reward === 'machine' ? 'Abbaumaschine' : 'Reservetank')) + '</span>', em: Math.floor(100 * P.done / P.total) + ' %', done: !!P.cleared });
    if (P.bohr) li.push({ txt: '<span>Bohrfeld bergen</span>', em: P.bohr.taken ? 'geborgen' : 'Funkfeuer', done: P.bohr.taken });
  } else if (G.phase === 'flight') {
    const f = G.flight, sp = Math.hypot(r.vel.x, r.vel.y), usable = r.fuel - landReserve(r), pc = f && f.pred;
    li.push({ txt: '<span>Orbit erreichen (≤ ' + CFG.VCAP + ')</span>', em: pc ? (orbitOK(sp) ? 'Kurs passt' : 'zu schnell') : 'verfehlt', done: !!pc && orbitOK(sp), warn: !!pc && !orbitOK(sp) });
    li.push({ txt: '<span>Landereserve nicht anrühren</span>', em: usable > 0 ? fuelU(usable) + ' frei' : 'nur Reserve', done: usable > 4, warn: usable <= 0 });
  } else li.push({ txt: '<span>Autopilot landet rückwärts</span>', em: 'läuft', done: true });
  setH('#goalList', li.map(g => `<li${g.id ? ' id="' + g.id + '"' : ''} class="${g.done ? 'done' : ''}${g.warn ? ' warn' : ''}"><i class="cb"></i>${g.txt}<em>${g.em}</em></li>`).join(''));
}
function startHud() {
  const show = G.phase === 'ground' && !G.dlg && !G.fetch && !G.over && overlay !== 'menu'; let at = false, ready = false;
  if (show) { at = !!(G.player.tgt && G.player.tgt.kind === 'rocket'); ready = !launchProblems().length; }
  const vis = show && (ready || at);
  setC('#startBtn', 'hidden', !vis); if (!vis) return;
  setC('#startBtn', 'ready', ready && at); setC('#startBtn', 'away', !at);
  const r = G.rocket; setT('#startSub', !ready ? 'Tank ' + fuelU(r.fuel) + ' / ' + launchMin(r) : at ? 'ins Ungewisse' : 'zur Rakete gehen');
}
function actTitle(fl) {
  if (fl) return G.phase === 'landing' ? 'Autopilot · Landung' : G.phase === 'launch' ? 'Startsequenz' : 'Flug ins Ungewisse';
  if (G.dlg) return 'Entscheidung';
  if (G.fetch) return 'Maschinen holen';
  const t = G.player.tgt, P = curP();
  if (t && t.kind === 'rocket') return 'Rakete · Startvorbereitung';
  if (t && t.kind === 'hab') return 'Basis-Container';
  if (t && t.kind === 'bohr') return 'Verlassenes Bohrfeld';
  if (t && t.kind === 'pile') return 'Stapel · ' + RES_N[t.d.type];
  if (t && t.kind === 'dep') return t.d.rig ? 'Abbaumaschine · ' + RES_N[t.d.type] : RES_N[t.d.type] + '-Vorkommen gefunden';
  return G.det ? 'Detektor aktiv · Signal suchen' : 'Planet erkunden';
}
function updateHud() {
  if (!G || G.crash) return; const r = G.rocket, P = curP(), fl = G.phase === 'launch' || G.phase === 'flight' || G.phase === 'landing', s = rstats(r);
  setBar('#mWater', G.water, CFG.WATER_CAP, 15); setBar('#mPower', G.power, 100, 20); setBar('#mHull', G.hull, 100, 25); setBar('#mFuel', r.fuel, s.cap, landReserve(r) + 4); $('#mFuel b').textContent = fuelU(r.fuel);
  goalsHud(fl); startHud(); drawPortrait(); setC('#hud', 'fly', fl); setT('#actTitle', actTitle(fl)); setC('#btnSound', 'off', Snd.muted);
  setT('#iIce', G.inv.ice); setT('#iMetal', G.inv.metal); setT('#iCell', G.inv.cells); setT('#iGold', G.inv.gold); setT('#iMach', G.machines); setT('#iRare', G.inv.rare); setT('#iScore', fmt(calcScore()));
  setT('#stWorld', 'Welt ' + (G.cur + 1) + ' · ' + P.name); setT('#stage', fl ? (G.phase === 'landing' ? 'Landeanflug' : 'Flug ins Ungewisse') : String((P.grav || 1).toFixed(2)).replace(/0$/, '').replace('.', ',') + ' g · ' + sizeName(P.R0) + (P.trait ? ' · ' + TRAITS[P.trait][0] : '') + ' · Abbau ' + Math.floor(100 * P.done / P.total) + ' %'); setW('#stMine', 100 * P.done / P.total);
  setC('#flightHud', 'hidden', !!G.lostFx); setC('#flightHud', 'ground', !fl);
  { const W = G.world, px = fl ? r.pos.x : G.planets[G.cur].pos.x, py = fl ? r.pos.y : G.planets[G.cur].pos.y, i = Math.floor((px - W.ox) / SEC), j = Math.floor((py - W.oy) / SEC);
    setT('#rCoords', (fl ? '' : gravTxt(G.planets[G.cur].grav || 1) + '\n') + 'X ' + kmT(px - W.ox) + '  Y ' + kmT(py - W.oy) + ' Tkm\nSektor ' + i + ' | ' + j); }
  if (!fl) { setT('#fDist', P.name + ' · Welt ' + (G.cur + 1) + ' / ?'); drawNav(); }
  const t = $('#touch'); t.classList.toggle('flight', G.phase === 'flight'); t.classList.toggle('ground', G.phase !== 'flight');
  if (fl) {
    const res = landReserve(r), sp = Math.hypot(r.vel.x, r.vel.y), f = G.flight;
    setW('#flightHud .bar.fuel i', r.fuel / s.cap * 100); setL('#flightHud .bar.fuel u', res / s.cap * 100); setC('#flightHud .bar.fuel', 'low', r.fuel - res < 4);
    setT('#fFuel', fuelU(r.fuel) + '/' + s.cap);
    const smax = Math.max(120, CFG.VCAP * 3); setW('#flightHud .bar.speed i', sp / smax * 100); setL('#flightHud .bar.speed u', CFG.VCAP / smax * 100); setC('#flightHud .bar.speed', 'over', sp > CFG.VCAP);
    setT('#fSpeed', spdU(sp) + ' / ' + CFG.VCAP);
    { const net = (f && f.solar || 0) - CFG.DP_F, pw = Math.round(G.power), el = $('#fPow');
      const pt = pw + (net >= 0 ? ' ▲ +' : ' ▼ −') + String(Math.abs(net).toFixed(1)).replace('.', ',') + '/s' + (f && f.solar ? ' · Solarladung' : (r.up && r.up.sail ? ' · Ausleger ohne Licht' : '')) + (net < 0 ? ' · reicht ~' + Math.max(0, Math.floor(G.power / -net)) + ' s' : ''); setT('#fPow', pt);
      setC('#fPow', 'sol', !!(f && f.solar)); setC('#fPow', 'low', G.power < 20); }
    { const dev = sp > 3 ? Math.round(Math.abs(angDiff(Math.atan2(r.vel.x, -r.vel.y), ((r.rot % TAU) + TAU) % TAU)) * 180 / PI) : null; setT('#fHead', dev == null ? 'Nase ▲ · noch kein Kurs' : dev < 8 ? 'Nase zeigt in Flugrichtung' : dev > 172 ? 'Nase gegen die Flugrichtung' : 'Nase ' + dev + '° neben dem Kurs'); }
    if (G.phase === 'landing') { setT('#fDist', G.landing.stage === 'align' ? 'Autopilot: Ausrichtung' : 'Autopilot: Landung'); setT('#fNote', 'Autopilot übernimmt'); }
    else if (f) {
      const n = G.phase === 'flight' ? sensed().reduce((nearest, D) =>
        !nearest || D._d - zoneR(D) < nearest._d - zoneR(nearest) ? D : nearest, null) : null;
      setT('#fDist', f.noFuelT > 0 ? 'Kein Antrieb – Kurs nicht mehr änderbar' : n ? n.name + (n.bohr ? ' (Funkfeuer)' : '') + ' · Orbit in ' + fmt(Math.max(0, n._d - zoneR(n))) + ' km'
        : G.phase === 'launch' ? 'Startsequenz' : 'Kein Signal');
      setT('#fNote', f.note || (G.phase === 'launch' ? 'Zündung' : 'Flug ins Ungewisse'));
    }
    drawNav();
  }
  // Boden: Kontext-Panel rechts (Aktionskarten) · Flug: Kurshinweis + Flugtasten unten
  let html = '';
  if ((G.phase === 'ground' || G.phase === 'exit') && overlay !== 'menu' && !G.dlg) { const m = ctxModel(); if (G.landMsg && G.time < G.landMsg.t) m.note.unshift('<i>' + G.landMsg.txt + '</i>'); html = renderCtx(m); }
  setH('#prompt', html); setC('#prompt', 'hidden', !html); setC('#rcol', 'busy', !!html);
  let fk = '';
  if (G.phase === 'flight' && overlay !== 'menu' && !G.dlg) { const usable = G.rocket.fuel - landReserve(G.rocket); fk = fmtPrompt(G.power <= 0 ? 'Strom leer – Steuerung aus · <kbd>M</kbd>Übersicht' : '<kbd>A</kbd>/<kbd>D</kbd>drehen · ' + (usable > 0 ? '<kbd>W</kbd>Schub · <kbd>S</kbd>bremsen' : 'Schub und Bremse gesperrt (Landereserve)') + ' · <kbd>M</kbd>' + (G.map ? 'Übersicht schließen' : 'Übersicht')); }
  setH('#fkeys', fk); setC('#fkeys', 'hidden', !fk);
  setC('#actBar', 'hidden', !!G.dlg || !fl);
}
/* ---------- Kontext-Panel: geordnete Aktionskarten (Taste · Titel · Wirkung/Kosten · Fortschritt) ---------- */
const pct = v => clamp(v, 0, 1) * 100;
function cpCard(key, title, sub, o = {}) {
  return `<div class="card${o.dim ? ' dim' : ''}${o.act ? ' act' : ''}"><kbd>${key}</kbd><div class="cbody"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}${o.why ? `<small class="why">${o.why}</small>` : ''}${o.prog != null ? `<div class="hp"><i style="width:${pct(o.prog).toFixed(0)}%"></i></div>` : ''}</div></div>`;
}
function cpBar(label, v, max, txt, marks, cls) {
  return `<div class="cpbar ${cls || ''}"><span>${label}</span><div class="bar"><i style="width:${pct(v / max).toFixed(1)}%"></i>${(marks || []).map(m => `<u class="${m.c}" style="left:${pct(m.v / max).toFixed(1)}%"></u>`).join('')}</div><b>${txt}</b></div>`;
}
const chip = (name, have, need) => `<span class="${have >= need ? 'ok' : 'miss'}">${name} ${need}${have >= need ? ' ✓' : ' (hast ' + Math.floor(have) + ')'}</span>`;
function renderCtx(m) {
  return `<div class="cp-head"><b>${m.head}</b>${m.st ? `<span class="st ${m.stCls || ''}">${m.st}</span>` : ''}</div>` + (m.note.length ? `<div class="cp-note">${m.note.join('<br>')}</div>` : '') + m.bars.join('') + (m.cards.length ? `<div class="cards">${m.cards.join('')}</div>` : '') + (m.foot ? `<div class="cp-foot">${m.foot}</div>` : '');
}
function ctxModel() {
  const t2 = G.player.tgt, Pn = curP(), pl = G.player, m = { head: actTitle(false), st: '', stCls: '', note: [], bars: [], cards: [], foot: '' };
  if (G.job && G.job.kind === 'res') { const R = RESEARCH[G.job.type], n = resLv(G.job.type) + 1; m.head = 'Forschung · ' + R.name; m.st = 'Stufe ' + ROMAN[n] + ' läuft'; m.stCls = 'ok'; m.bars.push(cpBar('Fortschritt', G.job.t, G.job.dur, Math.floor(100 * clamp(G.job.t / G.job.dur, 0, 1)) + ' %', [], 'tank')); m.note.push('danach auf jeder Welt: ' + R.txt(R.eff[n - 1])); return m; }
  const dn = d => RES_N[d.type] + '-Vorkommen: ' + TIER_N[richTier(d)] + ', noch ' + d.left + ' im Boden';
  if (G.fetch) { m.st = G.fetch.list.length + ' übrig'; m.note.push('Der Astronaut sammelt die Stapel ein.'); m.cards.push(cpCard('A/D', 'Abbrechen', 'laufen bricht das Einsammeln ab')); return m; }
  if (t2 && t2.kind === 'rocket') {
    const r2 = G.rocket, s2 = rstats(r2), need = launchMin(r2), res2 = landReserve(r2), chk = buildCheck(), fu = fuelU(r2.fuel), full = r2.fuel >= s2.cap - .01, pr = launchProblems();
    m.st = !pr.length ? 'startbereit' : fu < need ? 'noch ' + (need - fu) + ' bis zum Start' : G.hull < 25 ? 'Rumpf zu schwach' : 'Strom für den Start fehlt'; m.stCls = pr.length ? 'miss' : 'ok';
    m.bars.push(cpBar('Tank', r2.fuel, s2.cap, `${fu} / ${s2.cap}`, [{ v: need, c: 'mstart' }, { v: res2, c: 'mres' }], 'tank'));
    m.bars.push(`<small class="cp-sub">Start ab ${need} (darin ${res2} Landereserve)</small>`);
    m.bars.push(cpBar('Rumpf', G.hull, 100, Math.round(G.hull) + ' %', [{ v: 25, c: 'mstart' }], 'hull'));
    const noW = G.water < CFG.FUEL_WATER, noP = G.power < CFG.FUEL_POWER + CFG.LAUNCH_POWER + 2;
    m.cards.push(cpCard('E', 'Tanken', full ? 'Tank voll' : `${CFG.FUEL_WATER} Wasser + ${String(CFG.FUEL_POWER).replace('.', ',')} Strom je Einheit · ${chip('Wasser', Math.floor(G.water), CFG.FUEL_WATER)} ${chip('Strom', Math.floor(G.power), Math.ceil(CFG.FUEL_POWER + CFG.LAUNCH_POWER + 2))}`,
      { dim: full || noW || noP, why: full ? '' : noW ? 'Wasser fehlt – Eis am Container schmelzen' : noP ? 'Strom fehlt (Startstrom bleibt reserviert)' : '', act: pl.fueling, prog: pl.fueling ? r2.fuel / s2.cap : null }));
    m.cards.push(cpCard('X', 'Rumpf reparieren', `Rumpf ${Math.round(G.hull)} % · 1 Metall = +${CFG.METAL_HULL} % · ${chip('Metall', G.inv.metal, 1)}`,
      { dim: G.hull >= 100 || G.inv.metal < 1, why: G.hull >= 100 ? 'Rumpf voll' : G.inv.metal < 1 ? 'fehlt: 1 Metall' : '', act: input.alt && G.hull < 100 && G.inv.metal > 0, prog: input.alt && G.hull < 100 ? (G.acc.rep || 0) / .7 : null }));
    if (r2.lvl >= MAXLVL || r2.lvl >= capLvl()) m.cards.push(cpCard('R', 'Tank ausbauen', '', { dim: true, why: chk.bad[0] }));
    else { const e = upgradeEffect(), c = chk.c; m.cards.push(cpCard('R', `Tank ausbauen ${e.cap0} → ${e.cap1}`, `leer, erst tanken${e.eng ? ', stärkeres Triebwerk' : ''} · Reichweite ~${e.km1 - e.km0 < 300 ? kmR(e.km1) + ' km (Grenze: Strom im Flug' + (G.rocket.up.sail ? '; der Solar-Ausleger hebt sie nahe Sonnen an' : '') + ')' : kmR(e.km0) + ' → ' + kmR(e.km1) + ' km'}<br>${chip('Metall', G.inv.metal, c.metal)} ${chip('Wasser', Math.floor(G.water), c.water + 1)} ${chip('Strom', Math.floor(G.power), c.power + CFG.LAUNCH_POWER + 2)}`,
      { dim: !chk.ok, why: chk.ok ? '' : chk.bad[0], act: G.weld.act, prog: G.weld.p > 0 ? G.weld.p : null })); }
    m.cards.push(cpCard('F', 'Start', G.jumpHint ? `<i>${G.jumpHint}</i>` : 'ins Ungewisse', { dim: !!pr.length, why: pr.length ? pr[0] : '' }));
    return m;
  }
  if (t2 && t2.kind === 'hab') {
    m.st = 'Versorgung'; m.bars.push(cpBar('Wasser', G.water, CFG.WATER_CAP, Math.round(G.water) + ' / ' + CFG.WATER_CAP, [], 'water'), cpBar('Strom', G.power, 100, Math.round(G.power) + ' %', [], 'power'));
    const canI = G.inv.ice > 0 && G.water <= CFG.WATER_CAP - CFG.ICE_WATER, canC = G.inv.cells > 0 && G.power <= 100 - CFG.CELL_POWER * .6;
    m.cards.push(cpCard('E', 'Eis → Wasser', `1 Eis = +${CFG.ICE_WATER} Wasser · ${chip('Eis', G.inv.ice, 1)}`, { dim: !canI, why: canI ? '' : G.inv.ice < 1 ? 'kein Eis im Gepäck' : 'Wassertank voll', act: pl.supply && canI }));
    m.cards.push(cpCard('E', 'Uran → Strom', `1 Uran = +${CFG.CELL_POWER} Strom · ${chip('Uran', G.inv.cells, 1)}`, { dim: !canC, why: canC ? '' : G.inv.cells < 1 ? 'kein Uran im Gepäck' : 'Strom fast voll', act: pl.supply && canC }));
    m.foot = 'E halten: beides gleichzeitig'; return m;
  }
  if (t2 && t2.kind === 'bohr') { m.st = 'Funkfeuer'; m.note.push('Eine intakte Abbaumaschine steht noch hier.'); m.cards.push(cpCard('E', 'Maschine bergen', 'halten · +1 Abbaumaschine, +5 Metall', { act: Pn.bohr.hold > 0, prog: Pn.bohr.hold > 0 ? Pn.bohr.hold / 1.6 : null })); return m; }
  if (t2 && (t2.kind === 'dep' || t2.kind === 'pile')) {
    const d = t2.d, cap = PILE_CAP[d.type];
    if (d.rig) {
      const unr = G.job && G.job.kind === 'unrig' && G.job.obj === d; m.st = unr ? 'wird abgebaut' : ST_TXT[rigState(d)]; m.stCls = rigState(d) === 'work' ? 'ok' : 'miss';
      m.note.push(dn(d)); m.bars.push(cpBar('Puffer', d.pile, cap, d.pile + ' / ' + cap, [], 'res-' + d.type));
      if (d.left > 0 && done_(d)) m.bars.push(cpBar('Stapel', nextStack(d), 1, 'nächster Stapel ' + Math.floor(nextStack(d) * 100) + ' %', [], 'res-' + d.type));
      if (d.pile > 0) m.note.push(`Stapel ${d.pile} ${RES_N[d.type]} – hinlaufen sammelt ihn ein`);
      m.cards.push(cpCard('G', 'Maschine abbauen', 'halten · kommt ins Gepäck, der Stapel bleibt liegen', { act: unr || G.rigHold > 0, prog: unr ? 1 - d.bt : G.rigHold > 0 ? G.rigHold / .9 : null }));
      return m;
    }
    if (t2.kind === 'pile') { m.st = d.pile + ' ' + RES_N[d.type]; m.note.push('Stapel – wird beim Hinlaufen eingesammelt'); return m; }
    m.st = G.detHit === d ? 'Fündig!' : 'Fähnchen'; m.stCls = 'ok'; m.note.push((G.detHit === d ? 'Fündig! ' : 'Fähnchen · ') + dn(d));
    const cst = RIG[d.type].cost, canB = G.machines > 0 || canPay(cst);
    m.cards.push(cpCard('G', G.machines > 0 ? 'Abbaumaschine aufstellen' : 'Abbaumaschine bauen', G.machines > 0 ? `aus dem Gepäck · ${G.machines} dabei` : 'Kosten: ' + Object.keys(cst).map(k => chip(RES_N[k], G.inv[k], cst[k])).join(' '), { dim: !canB, why: canB ? '' : 'Material fehlt – oder von Hand abbauen' }));
    m.cards.push(cpCard('E', 'Von Hand abbauen', 'halten · langsam, direkt ins Gepäck', { act: pl.mining, prog: d.hand ? nextStack(d) : null }));
    return m;
  }
  // nichts in Reichweite
  m.st = G.det ? 'Signal suchen' : ''; m.head = G.det ? 'Detektor aktiv' : 'Planet erkunden';
  m.cards.push(cpCard('Q', G.det ? 'Detektor aus' : 'Detektor an', G.det ? 'je schneller das Piepen, desto näher die Fundstelle' : 'verborgene Vorkommen suchen – Fund bekommt ein Fähnchen'));
  m.cards.push(cpCard('B', 'Forschung', 'Technologien mit Stufen – gelten auf jeder Welt'));
  m.cards.push(cpCard('␣', 'Springen', gravTxt(Pn.grav || 1)));
  if (G.machines) m.note.push('Gepäck: ' + G.machines + ' Abbaumaschine' + (G.machines > 1 ? 'n' : ''));
  const working = Pn.deposits.filter(d => d.rig && done_(d) && rigState(d) === 'work').length;
  if (working) m.note.push(working + (working > 1 ? ' Maschinen fördern' : ' Maschine fördert') + ' – such derweil weitere Vorkommen, bau von Hand ab oder bereite die Rakete vor');
  if (Pn.bohr && !Pn.bohr.taken) { const R = Math.max(60, G.player.r), da = angDiff(G.player.ang, Pn.bohr.ang); m.note.push('Funkfeuer: verlassenes Bohrfeld ' + (da > 0 ? '<kbd>D</kbd>► ' : '◄<kbd>A</kbd> ') + Math.round(Math.abs(da) * R / 10) + ' m'); }
  return m;
}
function drawNav() {
  if (G.phase === 'ground' || G.phase === 'exit') { drawPlanetRadar(); return; }
  const c = navCtx, S = 264, h = S / 2, r = G.rocket;
  c.clearRect(0, 0, S, S); { const g = c.createRadialGradient(h, h, 10, h, h, h); g.addColorStop(0, 'rgba(40,18,80,.65)'); g.addColorStop(1, 'rgba(10,4,26,.95)'); c.fillStyle = g; } c.beginPath(); c.arc(h, h, h - 2, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,154,42,.18)'; c.lineWidth = 1.5; for (const rr of [40, 70, 102]) { c.beginPath(); c.arc(h, h, rr, 0, TAU); c.stroke(); } c.beginPath(); c.moveTo(h, 8); c.lineTo(h, S - 8); c.moveTo(8, h); c.lineTo(S - 8, h); c.stroke();
  c.strokeStyle = 'rgba(255,154,42,.4)'; c.lineWidth = 1; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.moveTo(h + Math.cos(a) * 94, h + Math.sin(a) * 94); c.lineTo(h + Math.cos(a) * 110, h + Math.sin(a) * 110); c.stroke(); }
  const arrow = (a, len, col, w) => { c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(h, h); c.lineTo(h + Math.sin(a) * len, h - Math.cos(a) * len); c.stroke(); const ex = h + Math.sin(a) * len, ey = h - Math.cos(a) * len; c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex - Math.sin(a - .4) * 14, ey + Math.cos(a - .4) * 14); c.lineTo(ex - Math.sin(a + .4) * 14, ey + Math.cos(a + .4) * 14); c.closePath(); c.fill(); };
  if (G.phase === 'flight' && !(G.flight && G.flight.noFuelT > 0)) sensed().forEach(D => { const b = Math.atan2(D.pos.x - r.pos.x, -(D.pos.y - r.pos.y)), rad = 3 + clamp(D.R0 / 60, 1, 8); c.fillStyle = '#ffb454'; c.beginPath(); c.arc(h + Math.sin(b) * 102, h - Math.cos(b) * 102, rad, 0, TAU); c.fill(); });
  if (G.phase === 'flight') { const sr = CFG.SENSE * (r.up && r.up.radar ? 1.6 : 1); G.haz.forEach(q => { if (q.type !== 'wreck' || q.taken) return; const d = Math.hypot(q.x - r.pos.x, q.y - r.pos.y); if (d > sr) return; const b = Math.atan2(q.x - r.pos.x, -(q.y - r.pos.y)), rr = 34 + 68 * d / sr; c.fillStyle = '#9ae6ff'; c.fillRect(h + Math.sin(b) * rr - 3, h - Math.cos(b) * rr - 3, 6, 6); }); }
  const sp = Math.hypot(r.vel.x, r.vel.y);
  if (sp > .5) { const va = Math.atan2(r.vel.x, -r.vel.y); arrow(va, clamp(sp / 120, .12, 1) * 96, sp > CFG.VCAP ? '#ff6b57' : '#43e0c8', 4); c.strokeStyle = '#43e0c8'; c.lineWidth = 2; const ra = va + PI, rx = h + Math.sin(ra) * 80, ry = h - Math.cos(ra) * 80; c.beginPath(); c.arc(rx, ry, 8, 0, TAU); c.moveTo(rx - 5, ry - 5); c.lineTo(rx + 5, ry + 5); c.moveTo(rx + 5, ry - 5); c.lineTo(rx - 5, ry + 5); c.stroke(); }
  c.save(); c.translate(h, h); c.rotate(r.rot); c.fillStyle = '#f6e9cf'; c.beginPath(); c.moveTo(0, -30); c.lineTo(13, 18); c.lineTo(0, 10); c.lineTo(-13, 18); c.closePath(); c.fill(); c.restore();
}

// Bodenradar: der Planet als Ring mit Rakete, Container, Maschinen, Stapel, Fundstelle, Bohrfeld und Astronaut (echte Winkel)
function drawPlanetRadar() {
  const c = navCtx, S = 264, h = S / 2, P = curP(), pl = G.player, R0 = 70, at = a => [h + Math.cos(a) * R0, h + Math.sin(a) * R0];
  c.clearRect(0, 0, S, S);
  const g = c.createRadialGradient(h, h, 10, h, h, h); g.addColorStop(0, 'rgba(40,18,80,.65)'); g.addColorStop(1, 'rgba(10,4,26,.95)'); c.fillStyle = g; c.beginPath(); c.arc(h, h, h - 2, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,154,42,.18)'; c.lineWidth = 1.5; for (const rr of [40, 100, 124]) { c.beginPath(); c.arc(h, h, rr, 0, TAU); c.stroke(); }
  c.beginPath(); c.moveTo(h, 8); c.lineTo(h, S - 8); c.moveTo(8, h); c.lineTo(S - 8, h); c.stroke();
  const sw = (animT * .9) % TAU, sg = c.createConicGradient ? c.createConicGradient(sw - .9, h, h) : null;
  if (sg) { sg.addColorStop(0, 'rgba(255,154,42,0)'); sg.addColorStop(.14, 'rgba(255,154,42,.28)'); sg.addColorStop(.145, 'rgba(255,154,42,0)'); c.fillStyle = sg; c.beginPath(); c.arc(h, h, 124, 0, TAU); c.fill(); }
  c.fillStyle = P.pal.base[1]; c.beginPath(); c.arc(h, h, R0 - 6, 0, TAU); c.fill(); c.strokeStyle = P.pal.base[3]; c.lineWidth = 3; c.beginPath(); c.arc(h, h, R0 - 6, 0, TAU); c.stroke();
  const dot = (a, col, sz, out) => { const [x, y] = [h + Math.cos(a) * (R0 + (out || 8)), h + Math.sin(a) * (R0 + (out || 8))]; c.fillStyle = col; c.fillRect(x - sz / 2, y - sz / 2, sz, sz); return [x, y]; };
  for (const d of P.deposits) {
    if (d.flag) { const x = h + Math.cos(d.ang) * (R0 + 6), y = h + Math.sin(d.ang) * (R0 + 6); c.save(); c.translate(x, y); c.rotate(d.ang + PI / 2); c.globalAlpha = d.left > 0 ? 1 : .4; c.fillStyle = '#cfc9de'; c.fillRect(-1, -14, 2, 14); c.fillStyle = d.left > 0 ? RES_COL[d.type] : '#7a7488'; c.fillRect(1, -14, 9, 6); c.restore(); }
    if (d.rig) dot(d.ang, '#7dffb0', 9); if (d.pile > 0) dot(d.ang + 26 / Math.max(60, P.Rmean), RES_COL[d.type], 7, 20); }
  const ad = G.activeDep; if (ad && (ad.left > 0 || ad.pile > 0)) { const [x, y] = [h + Math.cos(ad.ang) * (R0 + 10), h + Math.sin(ad.ang) * (R0 + 10)]; c.strokeStyle = RES_COL[ad.type]; c.lineWidth = 2; c.strokeRect(x - 8, y - 8, 16, 16); }
  if (P.bohr && !P.bohr.taken && Math.sin(animT * 6) > -.3) dot(P.bohr.ang, '#ff6b57', 10);
  if (hasHab()) dot(modAng(), '#ffc65c', 8);
  { const [x, y] = at(P.padAng); c.save(); c.translate(h + Math.cos(P.padAng) * (R0 + 14), h + Math.sin(P.padAng) * (R0 + 14)); c.rotate(P.padAng + PI / 2); c.fillStyle = '#f6e9cf'; c.beginPath(); c.moveTo(0, -12); c.lineTo(7, 8); c.lineTo(-7, 8); c.closePath(); c.fill(); c.restore(); }
  c.save(); c.translate(h + Math.cos(pl.ang) * (R0 + 26), h + Math.sin(pl.ang) * (R0 + 26)); c.rotate(pl.ang + PI / 2); c.fillStyle = '#ffb454'; c.shadowColor = '#ff9a2a'; c.shadowBlur = 10; c.beginPath(); c.moveTo(0, -11); c.lineTo(9, 9); c.lineTo(0, 4); c.lineTo(-9, 9); c.closePath(); c.fill(); c.restore();
}

/* ---------- Profil speichern (v0.38): Konto (Nickname + Passwort) oder Speichercode; localStorage bleibt Quelle, Server ist nur Sync ---------- */
const Prof = {
  busy: false, msg: '', kind: '',
  acct() { return store.get('acct', null); }, code() { return store.get('scode', null); },
  local() { return { v: 1, name: store.get('name', ''), best: store.get('best', { planets: 0, dist: 0, score: 0, runs: 0 }), log: logbook(), settings: { vol: Music.vol, sfxv: Snd.v, mute: !!Snd.muted }, t: +store.get('pt', 0) || 0 }; },
  apply(p) { // zusammengeführtes Profil vom Server übernehmen
    if (!p || typeof p !== 'object') return;
    if (p.best) store.set('best', Object.assign({ planets: 0, dist: 0, score: 0, runs: 0 }, store.get('best', {}), p.best));
    if (p.log) logbook(L => { Object.assign(L, p.log); });
    const pt = store.get('pt', 0);
    if (p.name) store.set('name', p.name);
    const st = p.settings || {};
    if (typeof st.vol === 'number') Music.set(st.vol);
    if (typeof st.sfxv === 'number') Snd.setV(st.sfxv);
    if (typeof st.mute === 'boolean' && st.mute !== !!Snd.muted) Snd.toggle();
    store.set('pt', Math.max(+pt || 0, +p.t || 0)); renderVol(); if (overlay === 'menu') renderMenu();
  },
  async api(body, tok) {
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 7000), h = { 'Content-Type': 'application/json' }; if (tok) h['X-LF-Token'] = tok;
      const r = await fetch('profile.php', { method: 'POST', headers: h, body: JSON.stringify(body), signal: ctl.signal }); clearTimeout(t);
      let j = null; try { j = await r.json(); } catch (e) { }
      if (!j) return { err: 'Profil-Server nicht erreichbar – lokal gespeichert.', net: true };
      return r.ok ? j : Object.assign({ err: 'Fehler ' + r.status }, j, { status: r.status });
    } catch (e) { return { err: 'Profil-Server nicht erreichbar – lokal gespeichert.', net: true }; }
  },
  async sync(why) { // automatisch nach Lauf-Ende, beim Schließen des Profils und beim Start; blockiert nie das Spiel
    const a = this.acct(), c = this.code(); if (!a && !c) return null;
    const r = a ? await this.api({ act: 'save', profile: this.local() }, a.token) : await this.api({ act: 'code_save', code: c.code, profile: this.local() });
    if (r && !r.err) { this.apply(r.profile); if (a) store.set('acct', Object.assign(a, { saved: r.saved })); else store.set('scode', Object.assign(c, { saved: r.saved })); }
    else if (r && r.auth === false && a) { store.set('acct', null); this.note('Sitzung abgelaufen – bitte neu anmelden.', 'err'); }
    if (overlay === 'profile') renderProfile(); return r;
  },
  note(m, k) { this.msg = m; this.kind = k || ''; if (overlay === 'profile') renderProfile(); }
};
const fmtSaved = s => s ? new Date(s * 1000).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'noch nie';
function renderProfile() {
  const a = Prof.acct(), c = Prof.code();
  $('#profStatus').textContent = a ? 'Angemeldet als ' + a.nick + ' · zuletzt gespeichert ' + fmtSaved(a.saved) : c ? 'Speichercode ' + c.code + ' · zuletzt gespeichert ' + fmtSaved(c.saved) : 'Nicht angemeldet – Profil nur auf diesem Gerät';
  setC('#profForm', 'hidden', !!a); setC('#profLogin', 'hidden', !!a); setC('#profReg', 'hidden', !!a); setC('#profOut', 'hidden', !a);
  $('#profNewCode').textContent = a ? 'Speichercode für dieses Konto erzeugen' : 'Speichercode erzeugen';
  const m = $('#profMsg'); m.textContent = Prof.msg; m.className = 'prof-msg ' + Prof.kind;
  ['#profLogin', '#profReg', '#profOut', '#profNewCode', '#profLoad'].forEach(s => { $(s).disabled = Prof.busy; });
}
async function profDo(fn) { if (Prof.busy) return; Prof.busy = true; Prof.note('Moment …', ''); try { await fn(); } finally { Prof.busy = false; renderProfile(); setSel('profile', selIdx.profile || 0); } }
function profAuth(act) {
  const nick = $('#profNick').value.trim(), pw = $('#profPw').value;
  if (nick.length < 3) { Prof.note('Nickname: 3–14 Zeichen.', 'err'); $('#profNick').focus(); return; }
  if (pw.length < 8) { Prof.note('Passwort: mindestens 8 Zeichen.', 'err'); $('#profPw').focus(); return; }
  profDo(async () => {
    const r = await Prof.api({ act, nick, pw, profile: Prof.local() });
    if (r.err) { Prof.note(r.err, 'err'); Snd.bad(); return; }
    store.set('acct', { token: r.token, nick: r.nick, saved: r.saved }); store.set('scode', null); Prof.apply(r.profile); $('#profPw').value = '';
    Prof.note(act === 'register' ? 'Konto angelegt – dein Profil wird jetzt automatisch gesichert.' : 'Angemeldet – Profil zusammengeführt.', 'ok'); Snd.ok();
  });
}
$('#profLogin').onclick = () => profAuth('login'); $('#profReg').onclick = () => profAuth('register');
$('#profOut').onclick = () => profDo(async () => { const a = Prof.acct(); await Prof.sync('logout'); if (a) await Prof.api({ act: 'logout' }, a.token); store.set('acct', null); Prof.note('Abgemeldet. Dein Profil bleibt auf diesem Gerät.', 'ok'); });
$('#profNewCode').onclick = () => profDo(async () => {
  const a = Prof.acct(), r = await Prof.api({ act: 'code_new', profile: Prof.local() }, a && a.token);
  if (r.err) { Prof.note(r.err, 'err'); Snd.bad(); return; }
  if (!a) store.set('scode', { code: r.code, saved: r.saved });
  const el = $('#profCode'); el.innerHTML = r.code + '<small>Notieren! Der Code wird nur jetzt angezeigt' + (a ? ' und lädt dieses Konto auf jedem Gerät.' : ' – damit lädst du dein Profil auf jedem Gerät.') + '</small>'; el.classList.remove('hidden');
  Prof.note('Speichercode erzeugt.', 'ok'); Snd.ok();
});
$('#profLoad').onclick = () => {
  const code = $('#profCodeIn').value.trim(); if (code.replace(/[\s-]/g, '').length !== 12) { Prof.note('Der Speichercode hat 12 Zeichen (z. B. ABCD-EFGH-JKMN).', 'err'); $('#profCodeIn').focus(); return; }
  profDo(async () => {
    const r = await Prof.api({ act: 'code_load', code, profile: Prof.local() });
    if (r.err) { Prof.note(r.err, 'err'); Snd.bad(); return; }
    Prof.apply(r.profile); if (!Prof.acct() && !r.linked) store.set('scode', { code: code.toUpperCase().replace(/[\s-]/g, '').replace(/(.{4})(?=.)/g, '$1-'), saved: r.saved });
    $('#profCodeIn').value = ''; Prof.note('Profil geladen' + (r.nick ? ' (Konto ' + r.nick + ' – zum dauerhaften Sync dort anmelden)' : '') + ' und zusammengeführt.', 'ok'); Snd.ok();
  });
};
$('#mProfile').onclick = () => { Prof.msg = ''; $('#profCode').classList.add('hidden'); setOverlay('profile'); };
$('#profClose').onclick = () => { setOverlay('menu'); Prof.sync('close'); };

/* ---------- Oberflächen: Overlays ---------- */
const OVERLAYS = ['menu', 'pause', 'over', 'howto', 'scores', 'build', 'logbook', 'profile'];
let howBack = 'menu', logBack = 'menu'; const selIdx = {};
const liveOverlay = () => !!(G && !G.over && (G.phase === 'ground' || G.phase === 'exit') && !G.dlg && (overlay === 'build' || (overlay === 'howto' && howBack === 'game') || (overlay === 'logbook' && logBack === 'game')));
function listItems(name) { return [...document.querySelectorAll('#' + name + ' .opt:not(.hidden)')]; }
function setSel(name, i) { const it = listItems(name); if (!it.length) return; selIdx[name] = (i + it.length) % it.length; it.forEach((b, j) => b.classList.toggle('sel', j === selIdx[name])); }
document.getElementById('ver').textContent = 'Last Flight ' + VERSION;
function setOverlay(name) {
  overlay = name; if (name === 'over') drawOverMap(); OVERLAYS.forEach(o => $('#' + o).classList.toggle('hidden', o !== name));
  $('#hud').classList.toggle('hidden', !(G && name !== 'menu' && name !== 'howto' && name !== 'profile' && !(name === 'over' && !G.over)));
  $('#mission').style.display = $('#hud').classList.contains('hidden') ? 'none' : '';
  const isTouch = ('ontouchstart' in window) || matchMedia('(pointer:coarse)').matches; document.body.classList.toggle('touch', !!isTouch);
  $('#touch').classList.toggle('hidden', !(isTouch && G && !name));
  if (name === 'menu') { $('#flightHud').classList.add('hidden'); renderMenu(); }
  if (name === 'build') renderBuild();
  if (name === 'logbook') renderLog();
  if (name === 'profile') renderProfile();
  if (name) setSel(name, 0);
  if (name !== null) { input.actEdge = input.boardEdge = input.cycEdge = input.altEdge = input.fuelkEdge = input.rigEdge = input.jumpEdge = false; Object.keys(keyState).forEach(k => keyState[k] = false); Object.keys(touchState).forEach(k => touchState[k] = false); recomputeInput(); Snd.thrust(0); }
}

/* ---------- Bauen-Menü: Basis + Werkstatt ---------- */
const RES_N = { metal: 'Metall', cells: 'Uran', gold: 'Gold', rare: 'Seltene Erden', ice: 'Eis' };
const canPay = c => Object.keys(c).every(k => G.inv[k] >= c[k]);
const costTxt = c => Object.keys(c).map(k => `<span class="${G.inv[k] >= c[k] ? 'ok' : 'miss'}">${RES_N[k]} ${c[k]}</span>`).join(' · ');
let buildTab = 0;
const hasUpg = t => !!G.rocket.up[t];
function renderBuild() {
  if (!G) return; const box = $('#buildList'), keepScroll = $('#build .build-panel') ? $('#build .build-panel').scrollTop : 0; box.innerHTML = '';
  const tabs = document.createElement('div'); tabs.className = 'btabs';
  const arrow = (txt, d) => { const a = document.createElement('button'); a.className = 'barrow'; a.textContent = txt; a.onclick = () => { buildTab = (buildTab + 2 + d) % 2; selIdx.build = 0; renderBuild(); Snd.ok(); }; return a; };
  tabs.appendChild(arrow('◄', -1));
  ['Forschung', 'Schiffsteile'].forEach((n, i) => { const s = document.createElement('button'); s.className = 'btab' + (i === buildTab ? ' on' : ''); s.textContent = n; s.onclick = () => { if (buildTab !== i) { buildTab = i; selIdx.build = 0; renderBuild(); Snd.ok(); } }; tabs.appendChild(s); });
  tabs.appendChild(arrow('►', 1));
  const hint = document.createElement('span'); hint.className = 'bhint'; hint.textContent = buildTab === 0 ? 'gilt auf jeder Welt' : 'Teile der Rakete'; tabs.appendChild(hint); box.appendChild(tabs);
  const inv = document.createElement('div'); inv.className = 'binv';
  for (const k of ['metal', 'ice', 'cells', 'gold', 'rare']) { const s = document.createElement('span'); s.className = 'slot r-' + k; s.title = RES_N[k]; s.appendChild(iconCanvas(k, 20)); const b = document.createElement('b'); b.textContent = G.inv[k]; s.appendChild(b); inv.appendChild(s); }
  box.appendChild(inv);
  // Karte: Klick wählt an, zweiter Klick oder „Erforschen“ startet; nicht bezahlbar → zeigt, was fehlt
  const add = (thumb, label, info, cost, state, fn, reqTxt, goTxt) => {
    const b = document.createElement('button'); b.className = 'opt bopt' + (state === 'done' ? ' done' : state === 'can' ? ' can' : ' no'); b.dataset.state = state;
    const th = document.createElement('div'); th.className = 'bth'; th.appendChild(thumb); b.appendChild(th);
    const tx = document.createElement('div'); tx.className = 'btx'; tx.innerHTML = `<b>${label}</b><small>${info}</small>`;
    const cs = document.createElement('div'); cs.className = 'bcost';
    if (state === 'done') cs.innerHTML = '<span class="ok">✔ ' + (buildTab === 0 ? 'höchste Stufe' : 'vorhanden') + '</span>';
    else { if (state === 'poor' && !reqTxt) reqTxt = missTxt(cost); for (const k in cost) { const sp = document.createElement('span'); sp.className = 'cst' + (G.inv[k] >= cost[k] ? ' ok' : ' miss'); sp.appendChild(iconCanvas(k, 16)); sp.appendChild(document.createTextNode(cost[k])); cs.appendChild(sp); } if (reqTxt) { const r = document.createElement('span'); r.className = 'miss rq'; r.textContent = reqTxt; cs.appendChild(r); } }
    tx.appendChild(cs); b.appendChild(tx);
    if (state !== 'done') { const go = document.createElement('span'); go.className = 'bgo'; go.textContent = goTxt; b.appendChild(go); }
    b._act = () => { if (state === 'can') fn(); else if (state !== 'done') { toast(label.replace(/<[^>]+>/g, '') + ' – ' + (reqTxt || 'nicht möglich'), 'warn', 3000); Snd.bad(); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); } };
    b.onclick = e => { if (e.target.closest('.bgo') || b.classList.contains('armed')) { b._act(); return; } box.querySelectorAll('.armed').forEach(q => q.classList.remove('armed')); b.classList.add('armed'); const it = listItems('build'); setSel('build', it.indexOf(b)); Snd.tone(520, .03, 'square', .03); };
    box.appendChild(b);
  };
  if (buildTab === 0) {
    for (const t of ['solar', 'gen', 'wat', 'cfab', 'drill', 'fab']) {
      const R = RESEARCH[t], n = resLv(t), max = R.cost.length, c = resCost(t), cur = n ? R.txt(R.eff[n - 1]) : 'noch nicht erforscht', nxt = n < max ? R.txt(R.eff[n]) : '';
      const label = `${R.name} · Stufe ${n ? ROMAN[n] : '–'}${n < max ? ' → ' + ROMAN[n + 1] : ''}`, info = `jetzt: ${cur}${nxt ? '<br>nächste: <span class="nx">' + nxt + '</span>' : ''} · Dauer ${String(resTime(n + 1)).replace('.', ',')} s`;
      add(moduleThumb(t), label, info, c || {}, n >= max ? 'done' : G.job ? 'busy' : canPay(c) ? 'can' : 'poor', () => buildModule(t), G.job && n < max ? 'gerade läuft schon eine Arbeit' : '', 'Erforschen');
    }
  } else {
    for (const t in UPG) {
      const u = UPG[t], done = hasUpg(t), miss = u.req.filter(q => !hasUpg(q));
      const th = document.createElement('div'); th.appendChild(iconCanvas(t, 44));
      const reqTxt = !hasMod('fab') ? 'Forschung nötig: Werkstatt' : miss.length ? 'Benötigt: ' + miss.map(q => UPG[q].name).join(' + ') : '';
      add(th.firstChild, u.name, u.info + (u.req.length ? ' · Voraussetzung: ' + u.req.map(q => UPG[q].name).join(', ') : ''), u.cost, done ? 'done' : reqTxt ? 'lock' : canPay(u.cost) ? 'can' : 'poor', () => craftUpgrade(t), reqTxt, 'Fertigen');
    }
  }
  const cl = document.createElement('button'); cl.className = 'opt'; cl.textContent = 'Schließen'; cl.onclick = () => setOverlay(null); box.appendChild(cl);
  setSel('build', Math.min(selIdx.build || 0, listItems('build').length - 1));
  if ($('#build .build-panel')) $('#build .build-panel').scrollTop = keepScroll;
}
function payCost(c) { for (const k in c) G.inv[k] -= c[k]; }
function resCost(t) { const R = RESEARCH[t], n = resLv(t); return n < R.cost.length ? R.cost[n] : null; }
function buildModule(t) { // Forschung starten (Name aus Kompatibilitätsgründen)
  if (G.job) { toast('Erst die laufenden Arbeiten abschließen.', 'warn', 2200); Snd.bad(); return false; }
  const c = resCost(t); if (!c) return false; if (!canPay(c)) { toast(RESEARCH[t].name + ': ' + missTxt(c), 'warn', 3000); Snd.bad(); return false; }
  payCost(c); const n = resLv(t) + 1, hab = P_hab(); startJob('res', t, { bt: 0 }, () => labAng(), 40, resTime(n)); setOverlay(null); return true;
}
const P_hab = () => curP().modules.find(m => m.type === 'hab');
const missTxt = c => { const m = Object.keys(c).filter(k => G.inv[k] < c[k]).map(k => (c[k] - G.inv[k]) + ' ' + RES_N[k]); return m.length ? 'fehlt: ' + m.join(', ') : ''; };
function craftUpgrade(t) {
  const u = UPG[t]; if (G.rocket.up[t] || !hasMod('fab') || u.req.some(q => !G.rocket.up[q])) return; if (!canPay(u.cost)) { toast(u.name + ': ' + missTxt(u.cost), 'warn', 3000); Snd.bad(); return; }
  payCost(u.cost); G.rocket.up[t] = 1; G.rocket.sprite = null; syncRocket(G.rocket); G.stats.built++; G.stats.bonus += 120; Snd.build(); Snd.ok(); logbook(L => { L.parts++; });
  toast(u.name + ' gefertigt: ' + u.info, 'good', 4500); renderBuild();
}
function openBuild() { if (G && G.phase === 'ground' && !overlay) { buildTab = 0; selIdx.build = 0; setOverlay('build'); } }
function renderVol() { const t = 'Musik: ' + Math.round(Music.vol * 100) + ' %'; ['#mVol', '#pVol'].forEach(s => { const e = $(s); if (e) e.textContent = t; }); const u = 'Effekte: ' + Math.round(Snd.v * 100) + ' %'; ['#mSfx', '#pSfx'].forEach(s => { const e = $(s); if (e) e.textContent = u; }); }
function renderMenu() {
  renderVol();
  $('#mLastRun').classList.toggle('hidden', !lastRun);
  const b = store.get('best', null); $('#mScores').innerHTML = b ? `BESTWERT <b>${fmt(b.score || 0)}</b> · <b>${b.planets}</b> WELTEN · <b>${fmt(b.dist)}</b> KM` : 'NOCH KEIN FLUG';
  const fresh = lastRun && lastRun.fresh; $('#mSum').classList.toggle('hidden', !fresh); $('#mNameRow').classList.toggle('hidden', !fresh); $('#overTop').classList.toggle('hidden', !fresh);
  if (fresh && !lastRun.submitted && !$('#overName').value) $('#overName').value = store.get('name', ''); if (fresh) $('#mSum').textContent = 'Letzter Flug – ' + lastRun.title + ': ' + lastRun.sum + (lastRun.rec ? ' · ' + lastRun.rec : ''); $('#mPlay').textContent = fresh ? 'Neustart' : 'Start';
  $('#mSound').textContent = 'Ton: ' + (Snd.muted ? 'aus' : 'an'); setC('#btnSound', 'off', Snd.muted);
}
const HINTS = ['A / D laufen · Leertaste springen · Q Detektor auspacken (Signal suchen) · G Abbaumaschine aufstellen · Stapel: einfach hinlaufen · E von Hand abbauen · B Forschung', 'Container: E versorgen · Rakete: E tanken, R Tank ausbauen, X reparieren · F startet ins Unbekannte'];
function showHint(i) { clearTimeout(showHint.h); const h = $('#hint'); if (i >= HINTS.length) { h.classList.add('hidden'); return; } h.textContent = HINTS[i]; h.classList.remove('hidden'); h.style.animation = 'none'; h.offsetWidth; h.style.animation = ''; showHint.h = setTimeout(() => showHint(i + 1), 7000); }
function dissolveMenu() {
  const box = $('.menu-box'), rc = box.getBoundingClientRect(), c = document.createElement('canvas'); c.id = 'fx'; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
  const x = c.getContext('2d'), cols = ['#f6e9cf', '#ffb454', '#ffd08a', '#a893d6', '#5a35a0', '#e8782a'], ps = [], S = 7;
  for (let yy = rc.top; yy < rc.bottom; yy += S) for (let xx = rc.left; xx < rc.right; xx += S) if (Math.random() < .42) { const a = Math.random() * TAU, sp = 40 + Math.random() * 160; ps.push({ x: xx, y: yy, vx: Math.cos(a) * sp + 30, vy: Math.sin(a) * sp - 20, c: cols[Math.random() * cols.length | 0], l: .4 + Math.random() * .25 }); }
  const t0 = performance.now();
  (function f(t) { const e = (t - t0) / 1000; x.clearRect(0, 0, c.width, c.height); let alive = false; ps.forEach(p => { const k = e / p.l; if (k >= 1) return; alive = true; x.globalAlpha = 1 - k; x.fillStyle = p.c; x.fillRect(Math.round((p.x + p.vx * e) / 2) * 2, Math.round((p.y + p.vy * e) / 2) * 2, S - 2, S - 2); }); if (alive) requestAnimationFrame(f); else c.remove(); })(t0);
}
function renderLog() {
  const L = logbook(), b = store.get('best', { planets: 0, dist: 0, score: 0 }), row = (k, v) => `<span>${k}</span><b>${v}</b>`;
  $('#logBody').innerHTML = row('Flüge', L.runs) + row('Besuchte Welten (gesamt)', L.worlds) + row('Leergeräumte Welten', L.cleared) + row('Geborgene Wracks', L.wrecks) + row('Geborgene Bohrfelder', L.bohr) + row('Gebaute Schiffsteile', L.parts) + row('Längster Sprung', fmt(L.longHop || 0) + ' km') + row('Längste Reise', fmt(L.longest || 0) + ' km') + row('Bestwert', fmt(b.score || 0) + ' Punkte · ' + b.planets + ' Welten') + `<div class="names">${L.names.length ? 'Zuletzt besucht: ' + L.names.slice(-24).join(', ') : 'Noch keine Welt außer Rubra besucht.'}</div>`;
}
function startGame() {
  if (lastRun) lastRun.fresh = false;
  Snd.init(); if (!G || G.time > 0 || G.over) newGame();
  dissolveMenu(); setOverlay(null); Music.start(); showHint(0);
}
/* ---------- Musik ---------- */
const Music = {
  a: null, last: null, vol: clamp(+store.get('vol', .1), 0, 1),
  set(v) { this.vol = clamp(Math.round(v * 10) / 10, 0, 1); store.set('vol', this.vol); if (this.a && !this.fading) this.a.volume = this.vol; renderVol(); },
  start() { this.stop(); const list = (typeof LF_TRACKS !== 'undefined' && LF_TRACKS) || []; if (!list.length) return; this.next(); },
  next() {
    const list = LF_TRACKS.filter(t => typeof t === 'string' && t); if (!list.length) return;
    let src = list[Math.random() * list.length | 0]; if (list.length > 1 && src === this.last) src = list[(list.indexOf(src) + 1) % list.length]; this.last = src;
    try {
      const a = new Audio(src); this.a = a; a.volume = 0; a.muted = !!Snd.muted; a.addEventListener('error', () => { if (this.a === a) this.a = null; }); a.addEventListener('ended', () => { if (this.a === a && G && !G.over) this.next(); });
      const p = a.play(); if (p && p.catch) p.catch(() => { if (this.a === a) this.a = null; });
      const t0 = performance.now(); (function f(t) { if (Music.a !== a) return; const k = clamp((t - t0) / 3000, 0, 1); Music.fading = k < 1; a.volume = Music.vol * k; if (k < 1) requestAnimationFrame(f); })(t0);
    } catch (e) { this.a = null; }
  },
  stop() { if (this.a) { try { this.a.pause(); } catch (e) {} this.a = null; } },
  sync() { if (this.a) this.a.muted = !!Snd.muted; }
};

/* ---------- Eingabe-Anbindung ---------- */
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (G?.crash) return;
  const k = e.key;
  if (e.target && e.target.tagName === 'INPUT') { if (k === 'Enter') { const t = e.target.dataset.enter; $(t ? '#' + t : '#oSubmit').click(); } else if (k === 'Escape' && overlay === 'profile') e.target.blur(); return; } // Eingabefelder lösen keine Spieltasten aus
  if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(k)) e.preventDefault();
  Snd.init();
  if (G && G.dlg && !overlay) { if (!e.repeat) talkKey(k); return; }
  if (overlay) {
    if (overlay === 'over' && !lastRun) return;
    const lst = listItems(overlay);
    if (overlay === 'build' && ['a', 'A', 'd', 'D', 'ArrowLeft', 'ArrowRight'].includes(k)) { buildTab ^= 1; selIdx.build = 0; renderBuild(); Snd.ok(); return; }
    if (k === 'w' || k === 'W' || k === 'ArrowUp' || (overlay === 'over' && (k === 'a' || k === 'A' || k === 'ArrowLeft'))) setSel(overlay, (selIdx[overlay] || 0) - 1);
    else if (k === 's' || k === 'S' || k === 'ArrowDown' || (overlay === 'over' && (k === 'd' || k === 'D' || k === 'ArrowRight'))) setSel(overlay, (selIdx[overlay] || 0) + 1);
    else if ((overlay === 'menu' || overlay === 'pause') && listItems(overlay)[selIdx[overlay] || 0].id.endsWith('Vol') && ['a', 'A', 'd', 'D', 'ArrowLeft', 'ArrowRight'].includes(k)) Music.set(Music.vol + (k === 'a' || k === 'A' || k === 'ArrowLeft' ? -.1 : .1));
    else if (k === 'Enter' || k === ' ') { const b = lst[selIdx[overlay] || 0]; if (b && !b.disabled) { if (b._act) b._act(); else b.click(); } }
    else if ((k === 'b' || k === 'B') && overlay === 'build') setOverlay(null);
    else if (k === 'Escape') { if (overlay === 'profile') $('#profClose').click(); else if (overlay === 'logbook') $('#logClose').click(); else if (overlay === 'build') setOverlay(null); else if (overlay === 'pause') $('#pResume').click(); else if (overlay === 'scores') $('#scoresClose').click(); else if (overlay === 'howto') $('#howClose').click(); }
    else if ((k === 'p' || k === 'P') && overlay === 'pause') $('#pResume').click();
    return;
  }
  if ((k === 'b' || k === 'B') && G && !e.repeat) { openBuild(); return; }
  if (k === 'Escape' || k === 'p' || k === 'P') { setOverlay('pause'); return; }
  if ((k === 'm' || k === 'M') && G) { if (G.phase === 'flight') { G.map = !G.map; toast(G.map ? 'Übersicht: Route, besuchte Welten und Radarkontakte – M schließt.' : 'Übersicht aus.', '', 2200); } else toast('Die Übersicht (M) gibt es nur im Flug – am Boden zeigt das Radar unten links den Planeten.', '', 2600); return; }
  if (!e.repeat) keyState[k.length === 1 ? k.toLowerCase() : k] = true; recomputeInput();
});
addEventListener('keyup', e => { const k = e.key; keyState[k.length === 1 ? k.toLowerCase() : k] = false; recomputeInput(); });
addEventListener('blur', () => { Object.keys(keyState).forEach(k => keyState[k] = false); recomputeInput(); if (G && (!overlay || liveOverlay()) && !G.over) setOverlay('pause'); });
document.querySelectorAll('#touch button').forEach(b => {
  const k = b.dataset.k, on = e => { e.preventDefault(); touchState[k] = true; b.classList.add('on'); Snd.init(); recomputeInput(); }, off = e => { e.preventDefault(); touchState[k] = false; b.classList.remove('on'); recomputeInput(); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); b.addEventListener('contextmenu', e => e.preventDefault());
});
document.addEventListener('mouseover', e => { const b = e.target.closest && e.target.closest('.opt'); if (!b) return; const scr = b.closest('.screen'); if (!scr) return; const i = listItems(scr.id).indexOf(b); if (i >= 0) setSel(scr.id, i); });
$('#mPlay').onclick = startGame; $('#mScoresBtn').onclick = showScores; $('#scoresClose').onclick = () => setOverlay('menu'); $('#oSubmit').onclick = submitScore;
$('#mLastRun').onclick = () => { if (lastRun) setOverlay('over'); };
$('#mLogBtn').onclick = () => { logBack = 'menu'; setOverlay('logbook'); }; $('#logClose').onclick = () => setOverlay(logBack === 'game' && G && !G.over ? null : 'menu');
$('#prompt').addEventListener('click', () => { if (matchMedia('(max-width:860px),(max-height:480px)').matches) { $('#prompt').classList.toggle('open'); hudRects && (_hrT = -9); } });
$('#btnLog').onclick = () => { if (G && !overlay) { logBack = 'game'; setOverlay('logbook'); } };
const openHowIngame = () => { if (G && !overlay) { howBack = 'game'; setOverlay('howto'); } };
$('#btnHow').onclick = openHowIngame; $('#btnHelp').onclick = openHowIngame;
$('#btnSet').onclick = () => { if (G && !overlay) { setOverlay('pause'); setSel('pause', listItems('pause').findIndex(b => b.id === 'pVol')); } };
$('#startBtn').onclick = () => { if (!G || overlay || G.phase !== 'ground' || G.dlg) return; if (G.player.tgt && G.player.tgt.kind === 'rocket') tryLaunch(); else { toast('Erst zur Rakete gehen – dort startet F oder dieser Knopf.', 'warn', 2600); Snd.bad(); } };
$('#talkOpts').addEventListener('pointerdown', e => { const l = e.target.closest('.tline'); if (!l || !G || !G.dlg) return; e.preventDefault(); e.stopPropagation(); talkAnswer(+l.dataset.i); });
$('#talkOpts').addEventListener('mousemove', e => { const l = e.target.closest('.tline'); if (!l || !G || !G.dlg || G.dlg.sel === +l.dataset.i) return; G.dlg.sel = +l.dataset.i; renderTalk(); });
$('#mHow').onclick = () => { howBack = 'menu'; setOverlay('howto'); };
$('#pHow').onclick = () => { howBack = 'pause'; setOverlay('howto'); };
$('#howClose').onclick = () => { setOverlay(howBack === 'pause' ? 'pause' : howBack === 'game' && G && !G.over ? null : 'menu'); };
$('#mSound').onclick = $('#btnSound').onclick = () => { Snd.init(); Snd.toggle(); Music.sync(); renderMenu(); };
$('#btnPause').onclick = () => { if (G && !overlay) setOverlay('pause'); };
$('#btnBuild').onclick = openBuild;
$('#tBuild').addEventListener('pointerdown', e => { e.preventDefault(); openBuild(); });
$('#howX').onclick = () => $('#howClose').click();
$('#buildX').onclick = () => setOverlay(null); $('#build').addEventListener('pointerdown', e => { if (e.target.id === 'build') setOverlay(null); });
$('#mSfx').onclick = $('#pSfx').onclick = () => { const o = [.05, .1, .25, .5, 1, 0], i = o.findIndex(x => Math.abs(x - Snd.v) < .001); Snd.setV(o[(i + 1) % o.length]); renderVol(); Snd.ok(); };
$('#mVol').onclick = $('#pVol').onclick = () => Music.set(Music.vol >= .95 ? 0 : Music.vol + .1);
$('#pResume').onclick = () => setOverlay(null);
$('#pRestart').onclick = () => { newGame(); setOverlay(null); Music.start(); showHint(0); };
$('#pMenu').onclick = () => { newGame(); setOverlay('menu'); Music.stop(); };
$('#oRestart').onclick = startGame;
$('#oMenu').onclick = () => { if (G.over) newGame(); setOverlay('menu'); Music.stop(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && G && !overlay && !G.over) setOverlay('pause'); });
addEventListener('resize', resize);

/* ---------- Hauptschleife ---------- */
function updateAudio() {
  if (!Snd.ctx) return; const live = G && !overlay && !G.over && !G.crash && !G.lostFx, ph = G && G.phase, t = G ? G.time : 0, rec = k => G && G.sfx && t - (G.sfx[k] ?? -9) < .2;
  const wst = G ? weldStyle() : 0, ww = live && rec('weld'), onG = live && (ph === 'ground' || ph === 'exit');
  Snd.loopLevel('weld_loop', ww && wst === 0 ? 1 : 0, .9); Snd.loopLevel('screw_loop', ww && wst === 2 ? 1 : 0, .9); Snd.loopLevel('drill_loop', ww && wst === 3 ? 1 : 0, .9); Snd.loopLevel('flex_loop', ww && wst === 4 ? 1 : 0, .9);
  Snd.loopLevel('fuel_loop', live && rec('fuel') ? 1 : 0, .8);
  Snd.loopLevel('gen_loop', onG && hasMod('gen') ? .35 : 0, .8); Snd.loopLevel('conv_loop', onG && curP().deposits.some(d => d.rig && done_(d) && d.left > 0) && G.power > 5 ? .4 : 0, .7);
  Snd.loopLevel('wind_loop', live && (ph === 'ground' || ph === 'exit') ? 1 : 0, .3); Snd.loopLevel('space_loop', (live && (ph === 'flight' || ph === 'launch' || ph === 'landing')) || (G && G.lostFx) ? 1 : 0, .35);
  Snd.loopLevel('asteroid', live && rec('hail') ? 1 : 0, .35); if (!live && !(G && G.crash)) Snd.thrust(0);
}
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.opt, button')) { Snd.init(); Snd.play('ui_click', .6); } });
function frame(t) {
  const dt = Math.min(.12, (t - lastT) / 1000 || 0); lastT = t;
  animT += dt; texBudget = 1; if (G && G.world) G.world.budget = 1; cam.shift += ((overlay === 'menu' ? W * .2 : 0) - cam.shift) * (1 - Math.exp(-dt * (overlay === 'menu' ? 20 : 2.5)));
  if (!manual) { const steps = Math.max(1, Math.ceil(dt * 60)); for (let i = 0; i < steps; i++) update(dt / steps); }
  if (G && overlay === 'menu') updateCamera(dt);
  updateAudio(); render(); placeTalk(); hudT += dt; if (hudT > .05) { hudT = 0; updateHud(); }
  requestAnimationFrame(frame);
}
function step(sec) { let n = Math.round(sec * 60); while (n-- > 0) { if (G && G.world) G.world.budget = 1; update(1 / 60); if (!G || (G.over && !G.crash && !G.sunFx && !G.lostFx)) break; } updateHud(); }
window.LF = { startSpaceZoom: (k, d) => startSpaceZoom(k, d),
  get G() { return G; }, Music, input, keyState, cam, step, set manual(v) { manual = v; }, newGame, setOverlay, startGame, Snd, tryLaunch, buildCheck, buildModule, placeRig, capLvl, rigState,
  get overlay() { return overlay; }, rstats, landReserve, zoneR, CFG, render, renderPlanetTex, updateHud,
  // v0.28: Welt/Reichweite
  setupBase: (P, a) => setupBase(P, a), baseArc: P => baseArc(P), baseMods: P => baseMods(P), hopNeed, reachFor, prepOf, hopDist, natNear, natSector, finSector, routeTargets, planBridges, refreshActive, worldTick, pseudoRocket, descC, fuelU, launchMin, orbitOK, spdU,
  predictCourse, jumpHint, solarGain, routeSolarE, gain, talk, talkKey, talkAnswer, get gainLog() { return gain.log || []; }, upgradeEffect, buildCheck, logbook, startFetch, checkCleared, SEC, CORE_R, get lastRun() { return lastRun; },
  hudRects: () => hudRects(), gravOf, jumpH, JUMP, sensed: () => sensed(), onCourse: (r, T) => onCourse(r, T), reachScan: r => reachScan(r || G.rocket), REACH, rocketH: r => rocketUnitsH(r || G.rocket), modAng: m => modAng(m), labAng: () => labAng(), capture: D => capture(D), endGame: (k, p) => endGame(k, p), ensureFromHere: P => ensureFromHere(P)
};
drawTitle(); resize(); newGame(); setOverlay('menu'); requestAnimationFrame(frame); Prof.sync('start'); // Profil beim Start mit dem Server abgleichen (falls angemeldet / Code vorhanden)
