'use strict';
/* Last Flight – Spiellogik, Darstellung, Oberfläche */
const CFG = {
  LAUNCH_SPEED: 65, VCAP: 85, CRUISE_SPEED: 165, ICE_WATER: 30, CELL_POWER: 35, METAL_HULL: 8,
  FUEL_WATER: 5, FUEL_POWER: .9, WATER_CAP: 200,
  DT_G: .34, DP_G: .2, DT_F: .3, DP_F: .5, LAUNCH_POWER: 20, LEG: 10, D0: 1750, DGROW: 1.15, SENSE: 6000
};
const ICE_FUEL = CFG.ICE_WATER / CFG.FUEL_WATER;
const cv = $('#game'), ctx = cv.getContext('2d');
let W = innerWidth, H = innerHeight, dpr = 1;
let G = null, overlay = 'menu', manual = false, lastT = 0, introPage = 0, hudT = 0, animT = 0;
const cam = { x: 0, y: 0, zoom: 1, shake: 0, snap: true, shift: 0 };
const bg = { t1: makeStarTile(512, 90, 1, 2, '200,190,255'), t2: makeStarTile(512, 50, 2, 2, '230,220,255'), t3: makeStarTile(512, 22, 3, 3, '255,255,255'), cs: makeColorStarTile(512, 34, 9) };
const shoots = [];
const VERSION = 'v0.27 · 04.12.2026';
let lastRun = null;

/* ---------- Raketenwerte ---------- */
function rstats(r) { const u = r.up || {}, m = 1 + .12 * (r.tanks + r.hull) + .1 * r.engine; return { m, a: 36 * (1 + .3 * r.engine) * (u.ion ? 1.25 : 1) / m, burn: 7 * (u.ion ? .8 : 1), cap: 40 + 32 * (r.tanks - 1) }; }
const landReserve = r => Math.ceil(7 + 1.5 * rstats(r).m);
function syncRocket(r) {
  const key = r.tanks + ':' + r.hull + ':' + r.engine + ':' + r.qc + ':' + tankFillsQ(r).join(',') + ':' + Object.keys(r.up || {}).join('');
  if (r.skey !== key) { r.skey = key; r.sprite = null; }
}

/* ---------- Bauen (Schweißen): die Rakete wächst Schritt für Schritt ---------- */
const MAXLVL = 20, STEP_T = .9;
const capLvl = () => Math.min(MAXLVL, 4 + 3 * (G.planets.length - 1) + (hasMod('fab') ? 3 : 0));
const stepCost = r => ({ metal: 4 + Math.floor(r.lvl / 2), water: 2 + Math.floor(r.lvl / 3), power: 4 + Math.floor(r.lvl / 2) });
function growRocket(r) {
  r.lvl++; r.parts.push({ t: 'tank', q: ++r.qc }); r.tanks++;
  r.engine = Math.min(4, Math.floor(r.lvl / 4)); r.sprite = null; syncRocket(r);
}
function buildCheck() {
  const r = G.rocket, c = stepCost(r), bad = [];
  if (r.lvl >= MAXLVL) return { ok: false, bad: ['Maximale Größe'], c };
  if (r.lvl >= capLvl()) return { ok: false, bad: ['Größer geht erst nach neuen Welten / mit Werkstatt'], c };
  if (G.inv.metal < c.metal) bad.push('Metall');
  if (G.water < c.water + 1) bad.push('Wasser');
  if (G.power < c.power + CFG.LAUNCH_POWER + 2) bad.push('Strom');
  return { ok: !bad.length, bad, c };
}

/* ---------- Spielstart ---------- */
function curP() { return G.planets[G.cur]; }
function makeRun(pos = { x: 0, y: 0 }, pal = 0) {
  const seed = (Math.random() * 1e9) | 0;
  const p = makePlanet({ index: 0, seed, kind: 'balanced', R0: 240, pal, pos, res: { ice: 38, metal: 38, cells: 13 }, first: true });
  p.modules = [{ type: 'hab' }]; p.padAng = -PI / 2;
  const run = {
    seed, time: 0, phase: 'ground', machines: 1, det: false, detD: 0, detHit: null, inv: { ice: 0, metal: 12, cells: 3, gold: 0, rare: 0 }, thirst: 90, water: 30, power: 75, hull: 72,
    rocket: { up: {}, lvl: 0, tanks: 1, hull: 1, engine: 0, parts: [{ t: 'tank', q: 0 }, { t: 'hull', q: 0 }], qc: 0, fuel: 8, pos: { ...pos }, vel: { x: 0, y: 0 }, rot: 0, leg: 1, flame: 0 },
    planets: [p], cur: 0, field: genWorld(seed, pos), mission: null, weld: { p: 0 },
    player: { ang: -PI / 2 + .62, dir: 1, walk: 0, t: 0, mine: 0, r: 240, lock: 0, vis: 1, tgt: null },
    parts: [], texts: [], debris: [], stats: { dist: 0, mined: 0, built: 0, cleared: 0 }, trail: [{ ...pos }], paths: [], curPath: [], flight: null, landing: null, launch: null,
    map: false, over: null, warned: {}, sT: 0, acc: { fuel: 0, sup: 0, drink: 0 }, strandTimer: 0
  };
  run.haz = genHaz(seed, run.field, pos); run.stats.bonus = 0; run.mission = { n: 0, t: 'land', kind: 'ice', cnt: 1, got: 0, text: 'Lande auf 1 Eisplaneten', pts: 600 };
  run.player.r = surfAt(p, run.player.ang);
  syncRocket(run.rocket); return run;
}
function newGame() {
  G = makeRun(); cam.snap = true;
}

/* ---------- Unbekannte Planeten ---------- */
function genWorld(seed, home) {
  const rnd = mulberry32(seed + 4242), list = [], kinds = ['ice', 'metal', 'balanced', 'ice', 'metal', 'cells', 'gold', 'rare', 'gold', 'rare'];
  const free = (p, R) => (list.stars || []).every(q => Math.hypot(q.x - p.x, q.y - p.y) > q.core + R + 520) && list.every(q => Math.hypot(q.pos.x - p.x, q.pos.y - p.y) > 900 + q.R0 + R) && Math.hypot(p.x - home.x, p.y - home.y) > 1500;
  const add = (pos, R0, dist, meteor, orb) => {
    const kind = meteor ? ['metal', 'gold', 'rare', 'rare', 'gold', 'ice'][Math.floor(rnd() * 6)] : kinds[Math.floor(rnd() * kinds.length)], sc = R0 / 240, rich = Math.exp(Math.log(.32) + rnd() * (Math.log(3) - Math.log(.32)));
    const res = kind === 'ice' ? { ice: 52, metal: 26, cells: 14 } : kind === 'metal' ? { ice: 22, metal: 60, cells: 14, gold: 6 } : kind === 'cells' ? { ice: 26, metal: 30, cells: 34 } : kind === 'gold' ? { ice: 16, metal: 22, cells: 10, gold: 34 } : kind === 'rare' ? { ice: 16, metal: 22, cells: 10, rare: 30 } : { ice: 38, metal: 38, cells: 16, gold: 3, rare: 3 };
    for (const k in res) res[k] = Math.max(2, Math.round(res[k] * sc * rich * (.65 + rnd() * .8)));
    const i = list.length, P = makePlanet({ index: i + 1, seed: seed + i * 131 + 7, kind, R0, pal: meteor ? PALS.length - 1 : Math.floor(rnd() * (PALS.length - 1)), pos, res, meteor });
    if (meteor) { P.name = 'Meteorit ' + P.name; P.noRing = true; }
    const tr = meteor ? 1 : rnd(); P.trait = tr < .22 ? 'vulkan' : tr < .42 ? 'duenn' : tr < .62 ? 'eis' : '';
    if (P.trait === 'vulkan') P.res.cells = Math.round(P.res.cells * 1.6); if (P.trait === 'eis') P.res.ice = Math.round(P.res.ice * 1.5);
    P.dist = dist; if (orb) P.orb = orb; list.push(P);
  };
  // Startsystem: kleiner Stern in der Nähe, zwei Planeten kreisen darum
  const a0 = rnd() * TAU, stars = [], STAR_T = [
    { c: ['#fffbe0', '#ffd45a', '#ff8a2a', '255,170,70'], core: [150, 250], fl: 8, sp: 7, ray: 0, pf: 1 },
    { c: ['#ffe9d0', '#ff9a6a', '#d83a2a', '255,110,80'], core: [270, 380], fl: 5, sp: 11, ray: 0, pf: .6 },
    { c: ['#ffffff', '#cfe6ff', '#7fb0ff', '150,190,255'], core: [120, 200], fl: 12, sp: 0, ray: 9, pf: 1.6 },
    { c: ['#fff2d8', '#ffb85a', '#d9701f', '255,150,60'], core: [170, 270], fl: 6, sp: 4, ray: 0, pf: .8 },
    { c: ['#f4e6ff', '#c28cff', '#6a2fc0', '190,130,255'], core: [90, 150], fl: 14, sp: 0, ray: 5, pf: 3.2 },
    { c: ['#eaffe0', '#9be86a', '#3a9a3a', '140,230,110'], core: [140, 230], fl: 4, sp: 9, ray: 0, pf: 1.2 }
  ], starCols = STAR_T.map(t => t.c);
  list.stars = stars;
  const mkOrb = (star, ro, ang) => ({ s: star, r: ro, a: ang, w: (rnd() < .5 ? -1 : 1) * 26 * Math.sqrt(900 / ro) / ro });
  const homeStar = { type: 'star', x: home.x + Math.cos(a0) * 3300, y: home.y + Math.sin(a0) * 3300, core: 130, r: 312, orbitR: 2500, orbits: [1250, 2100], col: starCols[0], st: STAR_T[0], seed: 99 }; homeStar.pos = { x: homeStar.x, y: homeStar.y };
  stars.push(homeStar);
  homeStar.orbits.forEach(ro => { for (let t = 0; t < 40; t++) { const oa = rnd() * TAU, pos = { x: homeStar.x + Math.cos(oa) * ro, y: homeStar.y + Math.sin(oa) * ro }, R0 = Math.round(150 + rnd() * 90); if (Math.hypot(pos.x - home.x, pos.y - home.y) < 1800 || !free(pos, R0)) continue; add(pos, R0, ro, false, mkOrb(homeStar, ro, oa)); break; } });
  // Sonnensysteme: Stern in der Mitte (tödlich), Planeten auf Abstand, dazwischen leerer Raum
  for (let j = 0, tries = 0; j < 14 && tries++ < 400;) {
    const ca = rnd() * TAU, cd = 4300 + j * 800 + rnd() * 900, cc = { x: home.x + Math.cos(ca) * cd, y: home.y + Math.sin(ca) * cd };
    const ci = Math.floor(rnd() * STAR_T.length), stt = STAR_T[ci], core = Math.round(stt.core[0] + rnd() * (stt.core[1] - stt.core[0])), n = 2 + Math.floor(rnd() * 3), tier = cd / 2500;
    const orbits = []; let ro = core + 780 + rnd() * 200; for (let k = 0; k < n; k++) { orbits.push(Math.round(ro)); ro += 1150 + rnd() * 450; }
    const ext = orbits[n - 1] + 380;
    if (stars.some(q => Math.hypot(q.x - cc.x, q.y - cc.y) < q.orbitR + ext - 500)) continue;
    const star = { type: 'star', x: cc.x, y: cc.y, core, r: core * 2.4, orbitR: ext, orbits, col: starCols[ci], st: stt, seed: j }; star.pos = { x: cc.x, y: cc.y };
    stars.push(star); const placed = [];
    for (const orb of orbits) for (let t2 = 0; t2 < 30; t2++) {
      const oa = rnd() * TAU, pos = { x: cc.x + Math.cos(oa) * orb, y: cc.y + Math.sin(oa) * orb };
      let R0 = 105 + rnd() * (150 + tier * 40) * (rnd() < .2 ? 1.5 : 1); R0 = clamp(Math.round(R0), 85, 420);
      if (!free(pos, R0)) continue; placed.push([pos, R0, orb, oa]); list.push({ _tmp: 1, pos, R0 }); break;
    }
    // temporäre Marker wieder entfernen und echte Planeten anlegen
    for (let k = list.length - 1; k >= 0; k--) if (list[k]._tmp) list.splice(k, 1);
    if (placed.length < 2) { stars.pop(); continue; }
    j++;
    for (const [pos, R0, orb, oa] of placed) add(pos, R0, cd, false, mkOrb(star, orb, oa));
  }
  // Meteoriten: kleine, unregelmäßige Brocken im leeren Raum, ebenfalls landbar
  for (let m = 0, tries = 0; m < 16 && tries++ < 400;) {
    const a = rnd() * TAU, d = 2600 + rnd() * 15000, pos = { x: home.x + Math.cos(a) * d, y: home.y + Math.sin(a) * d }, R0 = Math.round(100 + rnd() * 60);
    if (!free(pos, R0)) continue; add(pos, R0, d, true); m++;
  }
  return list;
}
function spawnField() {}
const TRAITS = { vulkan: ['Vulkanwelt', 'Strom sinkt schneller, dafür viele Zellen'], duenn: ['Dünne Atmosphäre', 'Start kostet fast keinen Strom'], eis: ['Eiswelt', 'Besonders viel Eis'] };
const KIND_N = { ice: 'Eisplaneten', metal: 'Metallplaneten', cells: 'Zellenplaneten', gold: 'Goldplaneten', rare: 'Planeten mit Seltenen Erden', balanced: 'ausgewogenen Planeten' };
function genHaz(seed, planets, home) {
  const rnd = mulberry32(seed + 777), stars = (planets.stars || []), out = stars.slice();
  const farStar = (p, rad) => stars.every(q => Math.hypot(q.x - p.x, q.y - p.y) > q.r + rad + 500);
  const ok = (p, rad) => Math.hypot(p.x - home.x, p.y - home.y) > 1500 + rad && farStar(p, rad) && planets.every((q, i) => Math.hypot(q.pos.x - p.x, q.pos.y - p.y) > q.R0 + rad + (i < 2 ? 900 : 260)) && out.every(h => h.type === 'star' || Math.hypot(h.x - p.x, h.y - p.y) > h.r + rad + 200);
  const mkRocks = (type, r) => {
    const n = type === 'dust' ? 50 + Math.floor(rnd() * 30) : 14 + Math.floor(rnd() * 12);
    return Array.from({ length: n }, () => { const aa = rnd() * TAU, rr = Math.sqrt(rnd()) * r * .92, big = type === 'hail' && rnd() < .22; return { ox: Math.cos(aa) * rr, oy: Math.sin(aa) * rr, r: type === 'dust' ? 1.6 + rnd() * 3.4 : big ? 28 + rnd() * 18 : 11 + rnd() * 14, rot: rnd() * TAU, tone: rnd() }; });
  };
  const mk = (type, x, y, r, vx, vy) => { const h = { type, x, y, r, vx, vy, rocks: mkRocks(type, r) }; out.push(h); return h; };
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
function newMission(n) {
  const t = n % 3;
  if (t === 0) { const kinds = ['ice', 'metal', 'cells', 'gold', 'rare', 'balanced'], kind = kinds[(n / 3 | 0) % 6], cnt = 1 + ((n / 12) | 0); return { n, t: 'land', kind, cnt, got: 0, text: `Lande auf ${cnt} ${KIND_N[kind]}`, pts: 600 + n * 300 }; }
  if (t === 1) { const goal = Math.round(G.stats.dist + 5000 + n * 1200); return { n, t: 'dist', goal, text: `Fliege insgesamt ${fmt(goal)} km`, pts: 600 + n * 300 }; }
  return { n, t: 'big', text: 'Lande auf einem großen Planeten (ab 300)', pts: 800 + n * 300 };
}
function missionDone() { const m = G.mission; G.stats.bonus += m.pts; toast('Auftrag erfüllt! +' + m.pts + ' Punkte', 'good', 4000); Snd.ok(); G.mission = newMission(m.n + 1); }
function missionLanding(D) { const m = G.mission; if (!m) return; if (m.t === 'land' && D.kind === m.kind && ++m.got >= m.cnt) missionDone(); else if (m.t === 'big' && D.R0 >= 300) missionDone(); }
const sizeName = R => R < 190 ? 'klein' : R < 330 ? 'mittel' : R < 470 ? 'groß' : 'riesig';

/* ---------- Hilfen ---------- */
function scaffold(ctx, bt, H) { ctx.save(); ctx.beginPath(); ctx.rect(-80, -H * bt, 160, H * bt + 6); ctx.clip(); }
function endScaffold(ctx, bt, H, hw) { ctx.restore(); ctx.fillStyle = '#c8b27a'; const top = Math.round(H * bt); ctx.fillRect(-hw - 2, -H, 2, H); ctx.fillRect(hw, -H, 2, H); for (let y = 8; y < H; y += 12) { ctx.fillRect(-hw - 2, -y, hw * 2 + 4, 1); } ctx.fillStyle = '#ffd24a'; ctx.fillRect(-hw - 4, -top - 2, hw * 2 + 8, 2); }
const done_ = m => m.bt == null || m.bt >= 1;
const hasHab = () => curP().modules.some(m => m.type === 'hab' && done_(m));
const hasMod = t => curP().modules.some(m => m.type === t && done_(m));
function modAng(m) { const P = curP(), hw = rocketHalfW(G.rocket), R = Math.max(70, P.Rmean); const k = m ? Math.max(0, curP().modules.indexOf(m)) : 0; return P.padAng + (hw + 66 + k * 74) / R; }
function rocketPose(P, ang, alt, rocket = G.rocket) {
  const r = rocket, hw = rocketHalfW(r), c = rocketUnitsH(r) * .4, ps = surfAvg(P, ang, hw, 7), rO = ps + CFG.LEG + alt, pr = rO + c;
  const feet = [-1, 1].map(sd => { const a = ang + sd * (hw + 14) / Math.max(60, P.Rmean), rf = surfAt(P, a), da = a - ang; return { x: rf * Math.sin(da), y: rO - rf * Math.cos(da) }; });
  return { pos: { x: P.pos.x + Math.cos(ang) * pr, y: P.pos.y + Math.sin(ang) * pr }, rot: ang + PI / 2, feet, ps, c };
}
function toast(msg, kind, ms) {
  const t = $('#toast'); t.textContent = msg; t.className = kind || ''; t.classList.remove('hidden');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hidden'), ms || 3200);
}
function spawn(x, y, vx, vy, life, size, col, grav, puff) { if (G.parts.length < 900) G.parts.push({ x, y, vx, vy, life, max: life, size, col, grav, puff }); }
const SMOKE = ['#e9dcc4', '#d4c3a6', '#bfae96', '#a89a8c'];
function smoke(x, y, vx, vy, size, life, warm) { spawn(x, y, vx, vy, life, size, warm ? ['#f0c890', '#e0b078', '#d4c3a6'][Math.random() * 3 | 0] : SMOKE[Math.random() * SMOKE.length | 0], false, 1); }
function floatText(x, y, txt, col) { G.texts.push({ x, y, txt, col, life: 1.3 }); }
function surfPoint(ang, up, side) { const P = curP(), r = surfAt(P, ang), ca = Math.cos(ang), sa = Math.sin(ang); return { x: P.pos.x + ca * (r + up) - sa * side, y: P.pos.y + sa * (r + up) + ca * side }; }

/* ---------- Aktualisierung ---------- */
function update(dt) {
  if (G?.crash) { updateCrash(dt); return; }
  if (G?.lostFx) { updateLost(dt); return; }
  if (G?.sunFx) { updateSun(dt); return; }
  if (!G || overlay || G.over) return;
  G.time += dt; driftHazards(dt); orbitPlanets(dt);
  lifeSupport(dt);
  if (G.over) return;
  syncRocket(G.rocket);
  switch (G.phase) {
    case 'ground': case 'exit': updateGround(dt); break;
    case 'launch': updateLaunch(dt); break;
    case 'flight': updateFlight(dt); break;
    case 'landing': updateLanding(dt); break;
  }
  input.actEdge = input.boardEdge = input.cycEdge = input.altEdge = input.fuelkEdge = input.rigEdge = false;
  if (G.over) return;
  G.planets.forEach(p => { if (updateShape(p, dt)) p.dirty = true; });
  updateParts(dt); updateCamera(dt);
  cam.shake = Math.max(0, cam.shake - dt * 14);
}
function orbitPlanets(dt) { for (const D of G.field) { const o = D.orb; if (!o) continue; o.a += o.w * dt; D.pos.x = o.s.x + Math.cos(o.a) * o.r; D.pos.y = o.s.y + Math.sin(o.a) * o.r; } }
function driftHazards(dt) {
  for (const h of G.haz) { if (!h.vx && !h.vy) continue; h.x += h.vx * dt; h.y += h.vy * dt; const dx = h.x - G.planets[0].pos.x, dy = h.y - G.planets[0].pos.y; if (Math.abs(dx) > 19000) h.x -= Math.sign(dx) * 38000; if (Math.abs(dy) > 19000) h.y -= Math.sign(dy) * 38000; }
}
function lifeSupport(dt) {
  const ground = G.phase === 'ground' || G.phase === 'exit', pl = G.player;
  let dt_ = ground ? CFG.DT_G : CFG.DT_F, dp = ground ? CFG.DP_G : CFG.DP_F;
  if (ground) { if (hasHab()) { dt_ *= .75; dp *= .65; } if (hasMod('solar')) dp *= .6; if (pl.mining) dt_ *= 2; if (pl.welding) dt_ *= 1.5; }
  if (!ground && G.rocket.up && G.rocket.up.sail) dp *= .4;
  if (ground && curP().trait === 'vulkan') dp *= 1.6;
  G.power = Math.max(0, G.power - dp * dt);
  if (G.power < 20 && !G.warned.pw) { G.warned.pw = 1; Voice.say('power', 8000); toast('Strom wird knapp! Zellen am Container laden (E).', 'warn', 4000); Snd.bad(); }
  if (G.power > 30) G.warned.pw = 0;
  if (G.power <= 0 && ground && G.inv.cells > 0) { G.inv.cells--; G.power = CFG.CELL_POWER; toast('Notstrom: 1 Energiezelle automatisch eingelegt.', 'warn', 3000); Snd.bad(); }
  if (G.power <= 0 && ground) endGame('power');
}
// Lagerstätten sind unsichtbar: nur Maschinen, Stapel und die gerade vom Detektor getroffene Fundstelle sind zu sehen
const detAt = d => !!(G && G.det && G.detHit === d && !d.rig && d.left > 0);
const depVisible = (P, d) => d.rig || d.pile > 0 || detAt(d);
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
  for (const d of P.deposits) { if (d.left <= 0 || d.rig) continue; const dist = Math.abs(angDiff(pl.ang, d.ang)) * R; if (dist < bd) { bd = dist; best = d; } }
  G.detD = bd;
  if (G.detHit && (G.detHit.rig || G.detHit.left <= 0 || Math.abs(angDiff(pl.ang, G.detHit.ang)) * R > 40)) G.detHit = null; // Fundstelle verlassen
  if (!best) return;
  if (G.detHit) return;
  if (bd < 26) { G.detHit = best; Snd.ok(); Snd.tone(1320, .22, 'sine', .08, 0); const tr = richTier(best); toast('Fündig! ' + RES_N[best.type] + '-Vorkommen: ' + TIER_N[tr] + ' (' + '●'.repeat(tr + 1) + '○'.repeat(3 - tr) + ') – G: Abbaumaschine hier aufstellen.', 'good', 4200); return; }
  G.detT -= dt;
  if (G.detT <= 0 && bd < 520) { const near = 1 - Math.min(1, bd / 520); G.detT = .12 + (1 - near) * (1 - near) * 1.1; Snd.tone(520 + near * 900, .06 + .03 * near, 'sine', .06, 0); }
}
function startJob(kind, type, obj, angFn, h, dur) { G.job = { kind, type, obj, angFn, h, dur, work: false, t: 0 }; toast('Bauarbeiten …', 'good', 1800); }
function jobTick(dt) {
  const j = G.job; if (!j) return; const P = curP(), pl = G.player, R = Math.max(60, pl.r), ang = j.angFn(), o = j.obj;
  const side = angDiff(ang, pl.ang) >= 0 ? 1 : -1, stand = ang + side * (j.kind === 'mod' ? 34 : 24) / R, dd = angDiff(pl.ang, stand);
  pl.dir = -side;
  if (Math.abs(dd) * R > 3) { const mx = 80 * dt / R; pl.ang += clamp(dd, -mx, mx); pl.walk += dt * 9; j.work = false; return; }
  pl.walk = 0; j.work = true; pl.welding = true; (G.sfx ||= {}).weld = G.time; j.t += dt; o.bt = Math.min(1, j.t / j.dur);
  const tip = surfPoint(ang, j.h * o.bt, 0), st = weldStyle(), col = [['#fff7c2', '#7fd8ff', '#ffffff'], ['#ffd24a', '#ffffff', '#ffb347'], ['#cfc9de', '#9aa3b5', '#ffffff'], ['#b9aea0', '#8d8478', '#d0c6b4'], ['#ff9a3a', '#ffd24a', '#fff3b0']][st];
  if (Math.random() < dt * 50) { const a = Math.random() * TAU, sp = 40 + Math.random() * 120; spawn(tip.x + (Math.random() - .5) * 30, tip.y + (Math.random() - .5) * 8, Math.cos(a) * sp, Math.sin(a) * sp, .3 + Math.random() * .3, 2 + (Math.random() * 3 | 0), col[Math.random() * 3 | 0], true); }
  j.snd = (j.snd || 0) - dt; if (j.snd <= 0) { j.snd = .4; if (weldStyle() === 1) Snd.mine(); }
  if (o.bt >= 1 && j.kind === 'rig') {
    const t = RIG[j.type];
    if (j.carried && G.machines > 0) G.machines--;
    else if (!j.carried && canPay(t.cost)) payCost(t.cost);
    else { G.job = null; o.rig = 0; toast('Aufbau abgebrochen – Material fehlt.', 'warn', 3000); Snd.bad(); return; }
  }
  if (o.bt >= 1) {
    G.job = null; G.stats.built++; G.stats.bonus += j.kind === 'mod' ? 40 : 20; Snd.build(); cam.shake = 2;
    for (let i = 0; i < 16; i++) spawn(tip.x + (Math.random() - .5) * 40, tip.y + (Math.random() - .5) * 20, (Math.random() - .5) * 140, -Math.random() * 120, .7, 3 + (Math.random() * 3 | 0), Math.random() < .5 ? '#ffd24a' : '#ffffff', true);
    toast((j.kind === 'mod' ? MOD[j.type].name + ' errichtet.' : 'Abbaumaschine läuft – Rohstoffe landen als Stapel daneben (E einsammeln).'), 'good', 3000);
  }
}
const costStr = c => Object.keys(c).map(k => RES_N[k] + ' ' + c[k]).join(', ');
const costHtml = c => Object.keys(c).map(k => `<span class="${G.inv[k] >= c[k] ? 'ok' : 'miss'}">${RES_N[k]} ${G.inv[k]}/${c[k]}${G.inv[k] >= c[k] ? ' ✓' : ' ✗ fehlt'}</span>`).join(' · ');
function rigState(d) { const P = curP(); if (d.left <= 0) return 'empty'; if (d.pile >= (PILE_CAP[d.type] || 12)) return 'full'; if (G.power <= 5) return 'nopow'; return 'work'; }
const ST_TXT = { work: 'fördert', full: 'Puffer voll – bitte einsammeln', empty: 'Vorkommen erschöpft', nopow: 'zu wenig Strom' };
function placeRig(d) {
  if (G.job) return;
  if (d.rig) {
    if (!done_(d)) return;
    d.rig = 0; d.pulse = 0; G.machines++; Snd.build(); const w = depWorld(d);
    for (let i = 0; i < 10; i++) spawn(w.x + (Math.random() - .5) * 30, w.y - Math.random() * 20, (Math.random() - .5) * 90, -Math.random() * 90, .7, 3 + (Math.random() * 3 | 0), '#cdd6e2', true);
    toast('Abbaumaschine abgebaut – im Gepäck.' + (d.pile > 0 ? ' Der Stapel bleibt liegen: E zum Einsammeln.' : ''), 'good', 3200); return;
  }
  if (d.left <= 0) { toast('Dieses Vorkommen ist erschöpft.', 'warn', 2200); Snd.bad(); return; }
  const carried = G.machines > 0, t = RIG[d.type];
  if (!carried && !canPay(t.cost)) { toast('Material fehlt: ' + costStr(t.cost) + ' (im Gepäck keine Maschine).', 'warn', 3200); Snd.bad(); return; }
  if (!detAt(d)) { toast('Hier ist keine Fundstelle – erst mit dem Detektor (Q) suchen.', 'warn', 2400); Snd.bad(); return; }
  d.rig = 1; d.rigT = 0; d.bt = 0; startJob('rig', d.type, d, () => d.ang, 34, 2.4); G.job.carried = carried;
  G.det = false; G.detHit = null; // Detektor wird zum Aufbau eingepackt – für die nächste Fundstelle wieder mit Q einschalten
}
function collectPile(d) {
  if (!(d.pile > 0)) return; const n = d.pile, w = depWorld(d); G.inv[d.type] += n; d.pile = 0; Snd.ok();
  for (let i = 0; i < 8; i++) spawn(w.x + 26 + (Math.random() - .5) * 20, w.y - 4 - Math.random() * 10, (Math.random() - .5) * 60, -30 - Math.random() * 60, .6, 3, RES_COL[d.type], true);
}
function baseTick(dt) {
  const P = curP(), T = G.tick ||= { g: 0, w: 0, c: 0 };
  for (const d of P.deposits) {
    if (d.pulse > 0) d.pulse = Math.max(0, d.pulse - dt * 1.6);
    if (!d.rig || !done_(d)) continue;
    const st = rigState(d); d.st = st; if (st !== 'work') continue;
    G.power -= .12 * dt; const [u, sec] = RIG_RATE[d.type]; d.rigT += dt * (hasMod('drill') ? 1.6 : 1);
    if (d.rigT >= sec) {
      d.rigT = 0; const n = Math.min(u, d.left, (PILE_CAP[d.type] || 12) - d.pile);
      if (n > 0) { d.pile += n; d.left -= n; P.done += n; G.stats.mined += n; d.pulse = 1; Snd.tone(340, .05, 'sine', .02, 0); }
      if (d.left <= 0 && P.deposits.every(q => q.left <= 0) && !P.cleared) { P.cleared = 1; G.stats.cleared++; G.inv.cells += 2; G.inv.metal += 4; toast('Planet vollständig abgebaut · Bergungsbonus: 2 Zellen + 4 Metall', 'good', 5000); Snd.ok(); }
    }
  }
  if (hasMod('gen')) { T.g += dt; if (T.g > 3) { T.g = 0; if (G.power < 45 && G.inv.cells > 0) { G.inv.cells--; G.power = Math.min(100, G.power + 30); Snd.ok(); } } }
  if (hasMod('wat')) { T.w += dt; if (T.w > 2.5) { T.w = 0; if (G.inv.ice > 0 && G.water < CFG.WATER_CAP - 10) { G.inv.ice--; G.water = Math.min(CFG.WATER_CAP, G.water + CFG.ICE_WATER); } } }
  if (hasMod('cfab')) { T.c += dt; if (T.c > 6) { T.c = 0; if (G.inv.metal >= 2 && G.inv.ice >= 1 && G.power > 8) { G.inv.metal -= 2; G.inv.ice--; G.inv.cells++; G.power -= 1.5; Snd.ok(); } } }
}
function findInteract() {
  const P = curP(), pl = G.player, R = Math.max(60, pl.r), hw = rocketHalfW(G.rocket);
  let best = null, bd = 42;
  for (const d of P.deposits) {
    if (d.pile > 0) { const dp = Math.abs(angDiff(pl.ang, d.ang + 26 / R)) * R; if (dp < bd && dp < 24) { bd = dp; best = { kind: 'pile', d }; } }
    if (!(d.rig || detAt(d))) continue;
    const distance = Math.abs(angDiff(pl.ang, d.ang)) * R * (d.rig ? 1 : .4); // frischer Detektorfund hat Vorrang vor benachbarten Maschinen
    if (distance < bd) { bd = distance; best = { kind: 'dep', d }; }
  }
  if (bd < 13) return best;
  if (hasHab() && Math.abs(angDiff(pl.ang, modAng())) * R < 26) return { kind: 'hab' };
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
  const mv = G.job ? 0 : pl.lock > 0 ? (G.phase === 'exit' ? 1 : 0) : (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (G.phase === 'exit' && pl.lock <= 0) G.phase = 'ground';
  const tgt = G.phase === 'ground' ? findInteract() : null; pl.tgt = tgt;
  if (mv) {
    const rough = false;
    pl.dir = mv; pl.walk += dt * (rough ? 5 : 9); pl.ang += mv * (rough ? 55 : 92) * dt / R;
  } else pl.walk = 0;
  pl.r += (surfAvg(P, pl.ang, 10, 3) - pl.r) * Math.min(1, dt * 14);
  pl.mining = pl.welding = pl.fueling = pl.supply = pl.drinking = false;
  const ready = G.phase === 'ground' && !mv && !G.job;
  pl.mine = 0;
  if (G.phase === 'ground' || G.phase === 'exit') baseTick(dt);
  if (G.job && G.phase === 'ground') jobTick(dt); else if (G.job) G.job = null;
  if (G.phase === 'ground' && input.cycEdge) toggleDetector();
  if (G.phase === 'ground' || G.phase === 'exit') detectorTick(dt);
  if (!input.rig) G.rigLock = false; else if (G.job) G.rigLock = true; // G muss nach Aufstellen/Abbauen (bzw. während der Bauzeit gedrückt) erst losgelassen werden
  if (G.phase === 'ground' && tgt && (tgt.kind === 'dep' || tgt.kind === 'pile') && !G.job) {
    const d = tgt.d;
    if (d.rig) { if (input.rig && !G.rigLock) { G.rigHold = (G.rigHold || 0) + dt; if (G.rigHold >= .9) { G.rigHold = 0; G.rigLock = true; placeRig(d); } } else G.rigHold = 0; }
    else { G.rigHold = 0; if (input.rigEdge && !G.rigLock) { placeRig(d); G.rigLock = true; } }
    if (input.actEdge && d.pile > 0) collectPile(d);
  } else G.rigHold = 0;
  const wasWeld = G.weld.act; G.weld.act = false;
  if (tgt && ready) {
    if (tgt.kind === 'pile') {
    } else if (tgt.kind === 'rocket') {
      const dA = angDiff(P.padAng, pl.ang), side = dA >= 0 ? 1 : -1; if (Math.abs(dA) * R > 8) pl.dir = -side;
      if (input.boardEdge) {
        tryLaunch();
        if (G.phase === 'launch') return;
      }
      if (input.act || input.fuelk) doFuel(dt);
      if (input.act && r.fuel >= landReserve(r) + 13) doWeld(dt, side); // erst tanken, dann (optional) bauen
      if (input.alt) repairHull(dt);
    } else if (tgt.kind === 'hab') {
      if (input.act) doSupply(dt);
    }
  }
  if (!G.weld.act && G.weld.p > 0) G.weld.p = Math.max(0, G.weld.p - dt * .6);
  if (wasWeld && !G.weld.act) Snd.thrust(0);
  if (G.phase === 'ground') {
    G.sT += dt; if (G.sT > 1) { G.sT = 0; checkStranded(); }
    if (G.strandTimer > 0) { G.strandTimer -= dt; if (G.strandTimer <= 0) { if (strandedNow()) endGame('stranded'); else G.strandTimer = 0; } }
  }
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
    growRocket(r);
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
  if (G.water < CFG.FUEL_WATER || G.power < CFG.FUEL_POWER + pFloor) { if (!G.warned.nf) { G.warned.nf = 1; toast(G.water < CFG.FUEL_WATER ? 'Zum Betanken fehlt Wasser – Eis am Container (E) schmelzen.' : 'Zum Betanken fehlt Strom (Startstrom bleibt reserviert) – Zellen am Container laden.', 'warn'); } return; }
  G.warned.nf = 0; pl.fueling = true; (G.sfx ||= {}).fuel = G.time;
  const per = 7 * dt, n = Math.min(per, cap - r.fuel, G.water / CFG.FUEL_WATER, (G.power - pFloor) / CFG.FUEL_POWER);
  r.fuel += n; G.water -= n * CFG.FUEL_WATER; G.power -= n * CFG.FUEL_POWER;
  G.acc.fuel += dt; if (G.acc.fuel > .12) { G.acc.fuel = 0; Snd.tone(300 + r.fuel * 4, .06, 'triangle', .04); }
  const P = curP(), pose = rocketPose(P, P.padAng, 0);
  if (Math.random() < dt * 30) spawn(pose.pos.x + (Math.random() - .5) * 30, pose.pos.y + (Math.random() - .5) * 30, (Math.random() - .5) * 30, (Math.random() - .5) * 30, .6, 3, Math.random() < .5 ? '#9be8ff' : '#e8fbff', false);
}
function doSupply(dt) {
  const pl = G.player; pl.supply = true; let did = false;
  if (false) { pl.drinking = true; const d = Math.min(16 * dt, G.water, 100 - G.thirst); G.thirst += d; G.water -= d; G.acc.drink += dt; if (G.acc.drink > .3) { G.acc.drink = 0; Snd.tone(620 + Math.random() * 80, .05, 'sine', .04); } }
  G.acc.sup += dt; if (G.acc.sup < .35) return; G.acc.sup = 0;
  const hp = surfPoint(modAng(), 30, 0);
  if (G.inv.ice > 0 && G.water <= CFG.WATER_CAP - CFG.ICE_WATER) { const gw = CFG.ICE_WATER; G.inv.ice--; G.water = Math.min(CFG.WATER_CAP, G.water + gw); did = true; floatText(hp.x - 16, hp.y, '+' + gw + ' Wasser', '#46b6ff'); }
  if (G.inv.cells > 0 && G.power <= 100 - CFG.CELL_POWER * .6) { G.inv.cells--; G.power = Math.min(100, G.power + CFG.CELL_POWER); did = true; floatText(hp.x + 16, hp.y - 14, '+' + CFG.CELL_POWER + ' Strom', '#ffe45e'); }
  if (did) { Snd.ok(); for (let i = 0; i < 6; i++) spawn(hp.x + (Math.random() - .5) * 20, hp.y + (Math.random() - .5) * 10, (Math.random() - .5) * 40, -20 - Math.random() * 40, .8, 3, '#bfeaff', false); }
}
function depWorld(d) { const P = curP(), r = surfAt(P, d.ang); return { x: P.pos.x + Math.cos(d.ang) * r, y: P.pos.y + Math.sin(d.ang) * r }; }
function launchProblems() {
  const r = G.rocket, res = [];
  if (G.hull < 25) res.push('Rumpf zu beschädigt (mind. 25 %).');
  if (G.power < CFG.LAUNCH_POWER + 2) res.push('Zu wenig Strom für den Start (' + CFG.LAUNCH_POWER + ').');
  const required = landReserve(r) + 13;
  if (r.fuel < required) res.push('Zu wenig Treibstoff (' + Math.floor(r.fuel) + ' / ' + required + '): an der Rakete E halten zum Tanken.');
  return res;
}
function canStillLaunch() {
  const r = G.rocket, s = rstats(r), fuelAdd = Math.max(0, Math.min(s.cap - r.fuel, (G.water + G.inv.ice * CFG.ICE_WATER) / CFG.FUEL_WATER, (G.power + G.inv.cells * CFG.CELL_POWER - CFG.LAUNCH_POWER - 2) / CFG.FUEL_POWER));
  return r.fuel + fuelAdd >= landReserve(r) + 13 && G.power + G.inv.cells * CFG.CELL_POWER >= CFG.LAUNCH_POWER + 2 && G.hull + G.inv.metal * CFG.METAL_HULL >= 25;
}
function strandedNow() {
  const P = curP(); if (P.deposits.some(d => d.pile > 0)) return false;
  const canMine = G.machines > 0 || canPay(MACHINE.cost) || P.deposits.some(d => d.rig) || !!G.job; // aufgestellte Maschinen lassen sich abbauen und umsetzen
  if (canMine && P.deposits.some(d => d.left > 0)) return false;
  return !canStillLaunch();
}
function checkStranded() {
  if (G.strandTimer > 0 || G.phase !== 'ground') return;
  if (strandedNow()) { G.strandTimer = 3; toast('Alle nutzbaren Vorräte sind verbraucht – kein Start mehr möglich.', 'warn', 3500); }
}

/* ---------- Start ---------- */
function tryLaunch() {
  const pr = launchProblems(); if (pr.length) { toast(pr[0], 'warn', 3500); Snd.bad(); return; }
  const P = curP(), piles = P.deposits.filter(d => d.pile > 0);
  if (piles.length && !(G.launchAsk && G.time - G.launchAsk < 4)) { G.launchAsk = G.time; toast('Noch ' + piles.length + ' Stapel nicht eingesammelt (' + piles.map(d => d.pile + ' ' + RES_N[d.type]).join(', ') + ') – F nochmal drücken, um trotzdem zu starten.', 'warn', 4000); Snd.bad(); return; }
  G.launchAsk = 0;
  // aufgestellte Maschinen werden beim Start automatisch eingepackt und mitgenommen
  let packed = 0; for (const d of P.deposits) if (d.rig && done_(d)) { d.rig = 0; d.pulse = 0; G.machines++; packed++; }
  startLaunch();
  if (packed) toast('Zündung… ' + packed + ' Abbaumaschine' + (packed > 1 ? 'n' : '') + ' eingepackt.', '', 2600);
}
function startLaunch() {
  G.power -= curP().trait === 'duenn' ? 4 : CFG.LAUNCH_POWER; spawnField();
  const P = curP(), pose = rocketPose(P, P.padAng, 0), r = G.rocket;
  r.pos = pose.pos; r.rot = pose.rot; r.vel = { x: 0, y: 0 }; r.leg = 1; r.flame = 0;
  Snd.play('hatch', .7); G.phase = 'launch'; G.launch = { t: 0, stage: 'ignite', alt: 0, ang: P.padAng }; G.flight = { t: 0, lastPt: { ...r.pos }, lostT: 0, note: '' };
  G.curPath = [{ x: P.pos.x, y: P.pos.y }]; G.player.vis = 0; G.map = false; G.weld.p = 0;
  Snd.play('ignite', .9); toast('Zündung…', '', 2000); showHint(99);
}
function updateLaunch(dt) {
  const r = G.rocket, la = G.launch, P = curP(), s = rstats(r), up = { x: Math.cos(la.ang), y: Math.sin(la.ang) }, tn = { x: -up.y, y: up.x };
  la.t += dt; la.ft = (la.ft || 0) + dt;
  if (la.stage === 'ignite') {
    const pose = rocketPose(P, la.ang, 0); r.pos = pose.pos; r.rot = pose.rot; r.flame = clamp(la.t / 1.6, 0, 1) * 2.4; cam.shake = Math.max(cam.shake, r.flame * 3.2);
    Snd.thrust(Math.min(1, r.flame) * .9);
    const base = { x: P.pos.x + up.x * (pose.ps + 3), y: P.pos.y + up.y * (pose.ps + 3) };
    for (let i = 0; i < 2; i++) if (Math.random() < dt * 34 * r.flame) {
      const sd = Math.random() < .5 ? -1 : 1, sp = 50 + Math.random() * 150 * r.flame;
      smoke(base.x + tn.x * (Math.random() - .5) * 24, base.y + tn.y * (Math.random() - .5) * 12, tn.x * sd * sp + up.x * (20 + Math.random() * 50), tn.y * sd * sp + up.y * (20 + Math.random() * 50), 8 + Math.random() * 10, 1.6 + Math.random() * 1.4, Math.random() < .35);
    }
    if (Math.random() < dt * 40 * r.flame) { const sd = Math.random() < .5 ? -1 : 1; spawn(base.x + tn.x * sd * 8, base.y + tn.y * sd * 8, tn.x * sd * 120 + up.x * 30, tn.y * sd * 120 + up.y * 30, .35, 3, ['#ff9a2a', '#ffd84a'][Math.random() * 2 | 0], false, 1); }
    if (la.t >= 1.45) { la.stage = 'lift'; la.t = 0; cam.shake = 7; Snd.play('launch_thunder', 1) || Snd.land(); }
    return;
  }
  r.flame = la.t < 1.2 ? 2 : 1; r.leg = Math.max(0, r.leg - dt * .8);
  const sp = Math.hypot(r.vel.x, r.vel.y);
  if (sp < CFG.LAUNCH_SPEED) { r.vel.x += up.x * s.a * 2.8 * dt; r.vel.y += up.y * s.a * 2.8 * dt; r.fuel = Math.max(0, r.fuel - s.burn * dt); } else r.flame = Math.max(0, r.flame - dt * 3);
  r.pos.x += r.vel.x * dt; r.pos.y += r.vel.y * dt; G.stats.dist += Math.hypot(r.vel.x, r.vel.y) * dt;
  exhaust(dt, r.flame, la.t < 1.5 ? 2 : 1); Snd.thrust(Math.min(1, r.flame) * .6);
  const alt = Math.hypot(r.pos.x - P.pos.x, r.pos.y - P.pos.y) - P.Rmean;
  if (la.t > .7) { G.phase = 'flight'; G.launch = null; toast('A / D drehen · W Schub (nur Schub ändert den Kurs) · S bremst und kostet Treibstoff', 'good', 5000); }
}
function exhaust(dt, level, k) {
  if (level < .1) return; const r = G.rocket, c = rocketUnitsH(r) * .4;
  const down = { x: -Math.sin(r.rot), y: Math.cos(r.rot) }, nozzle = { x: r.pos.x + down.x * c, y: r.pos.y + down.y * c };
  if (Math.random() < dt * 22 * level * (k || 1)) smoke(nozzle.x + down.x * 18 + (Math.random() - .5) * 6, nozzle.y + down.y * 18 + (Math.random() - .5) * 6, down.x * 30 + r.vel.x * .3 + (Math.random() - .5) * 26, down.y * 30 + r.vel.y * .3 + (Math.random() - .5) * 26, 5 + Math.random() * 6, 1.4 + Math.random() * 1.4, Math.random() < .4);
  if (Math.random() < dt * 14 * level) spawn(nozzle.x + down.x * 6 + (Math.random() - .5) * 6, nozzle.y + down.y * 6 + (Math.random() - .5) * 6, down.x * 60 + r.vel.x * .5 + (Math.random() - .5) * 20, down.y * 60 + r.vel.y * .5 + (Math.random() - .5) * 20, .3, 3, ['#ff9a2a', '#ffd84a'][Math.random() * 2 | 0], false, 1);
}

/* ---------- Flug ---------- */
const zoneR = D => D.R0 * 1.05 + 380 + 60 * (G.planets.length - 1);
function updateFlight(dt) {
  const r = G.rocket, f = G.flight, s = rstats(r), reserve = landReserve(r); f.t += dt;
  const powered = G.power > 0, turn = powered ? Number(input.right) - Number(input.left) : 0;
  r.rot += turn * 1.9 * dt;
  if (!powered) { f.dark = (f.dark || 0) + dt; if (!G.warned.p0) { G.warned.p0 = 1; toast('Strom leer – Systeme aus, du gleitest.', 'warn', 4000); Snd.play('power_low', .9) || Snd.bad(); } if (f.dark > 80 && !G.crash) { endGame('lost'); return; } } else { f.dark = 0; G.warned.p0 = 0; }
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
  r.fuel = Math.max(0, r.fuel); r.flame += ((input.brake && !input.thrust ? 0 : thr) - r.flame) * Math.min(1, dt * 10);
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
      if (sp <= CFG.VCAP) { capture(D); return; }
      f.note = 'Zu schnell für den Orbit! Limit ' + CFG.VCAP + ' – bremsen (S).';
    } else if (dist < zone * 1.6 && sp > CFG.VCAP * 1.6 && !f.note) f.note = 'Tempo drosseln – Orbit-Limit ' + CFG.VCAP;
  }
  for (const h of G.haz) {
    const hd = Math.hypot(r.pos.x - h.x, r.pos.y - h.y);
    if (h.type === 'star') {
      if (hd < h.core * 1.1) { sunBurn(); return; }
      const wd = h.core * 1.1 + 650;
      if (hd < wd) { f.note = 'Zu nah an der Sonne! Sofort abdrehen'; if (!h.w) { h.w = 1; toast('Warnung: zu nah an der Sonne! Sofort abdrehen.', 'warn', 4000); Snd.bad(); Voice.say('sun', 6000); } } else if (hd > wd + 250) h.w = 0;
    } else if (h.type === 'bh') {
      if (hd < h.r) { const q = 1 - hd / h.r, acc = 130 * q * q + 20 * q; r.vel.x -= (r.pos.x - h.x) / hd * acc * dt; r.vel.y -= (r.pos.y - h.y) / hd * acc * dt; f.note = 'Schwarzes Loch! Volle Kraft weg davon'; }
      if (hd < 48) { endGame('hull'); return; }
    } else if (h.type === 'wreck') {
      if (h.taken) continue; h.rot += h.spin * dt;
      if (hd < 210) {
        if (sp < CFG.VCAP) { h.s = Math.min(1, h.s + dt / 1.8); f.note = 'Wrack wird geborgen …'; if (h.s >= 1) salvage(h); }
        else { h.s = Math.max(0, h.s - dt * .5); f.note = 'Wrack in Reichweite – zu schnell, bremsen (S)!'; }
        if (!h.w) { h.w = 1; toast('Wrack entdeckt! Langsam heranfliegen zum Bergen.', 'good', 3200); Snd.ok(); }
      } else { h.s = Math.max(0, h.s - dt); if (hd > 700) h.w = 0; }
    } else if (h.type === 'hail') {
      if (hd < h.r + 1100 && hd > h.r - 200) { if (!h.w) { h.w = 1; toast('Warnung: Meteoritenhagel voraus!', 'warn', 3500); Snd.bad(); Voice.say('hail', 6000); } if (hd < h.r) { (G.sfx ||= {}).hail = G.time; if (!f.note) f.note = 'Meteoritenhagel! Ausweichen oder abwarten'; } } else if (hd > h.r + 1500) h.w = 0;
      if (hd < h.r + 60) for (let i = h.rocks.length - 1; i >= 0; i--) {
        const k0 = h.rocks[i], kx = h.x + k0.ox, ky = h.y + k0.oy, hr = k0.r + 9; if (Math.abs(r.pos.x - kx) > hr || Math.abs(r.pos.y - ky) > hr || Math.hypot(r.pos.x - kx, r.pos.y - ky) > hr) continue;
        const nx = r.pos.x - kx, ny = r.pos.y - ky, nl = Math.hypot(nx, ny) || 1; let dmg = k0.r < 18 ? 4 : k0.r < 28 ? 9 : 16;
        r.vel.x += nx / nl * (2 + k0.r * .08); r.vel.y += ny / nl * (2 + k0.r * .08);
        for (let q = 0; q < 12; q++) spawn(kx, ky, (Math.random() - .5) * 160 + r.vel.x * .3, (Math.random() - .5) * 160 + r.vel.y * .3, .4 + Math.random() * .6, 3 + Math.random() * 5, q % 2 ? '#8d889e' : '#c7c2d6', false);
        h.rocks.splice(i, 1); dmg = Math.max(1, Math.round(dmg * ((r.up && r.up.shield) ? .25 : (r.up && r.up.armor) ? .6 : 1))); G.hull = Math.max(0, G.hull - dmg); cam.shake = 3 + dmg * .25; Snd.hit(); toast('Meteoriteneinschlag! Rumpf −' + dmg + '%', 'warn', 1400);
        if (G.hull <= 0) { endGame('hull'); return; }
      }
    }
  }
  if (G.mission && G.mission.t === 'dist' && G.stats.dist >= G.mission.goal) missionDone();
  const bodies = G.planets.concat(G.field);
  for (const P of bodies) {
    if (P === curP() && f.t < 6) continue;
    const ex = r.pos.x - P.pos.x, ey = r.pos.y - P.pos.y, d = Math.hypot(ex, ey), rr = P.Rmean + 14;
    if (d < rr) { endGame('crash', P); return; }
    const vr = -(ex * r.vel.x + ey * r.vel.y) / (d || 1);
    if (vr > CFG.VCAP * 1.15 && d - rr < vr * 2.6 && d - rr > 0) { if (!P._cw) { P._cw = 1; toast('Warnung: Kollision!', 'warn', 2500); Snd.bad(); Voice.say('collision', 3500); } } else if (P._cw && d - rr > vr * 3.5 + 200) P._cw = 0;
  }
  if (r.fuel < 12 && !G.warned.fuel) { G.warned.fuel = 1; Voice.say('fuel', 8000); } else if (r.fuel > 20) G.warned.fuel = 0;
  f.noFuelT = usable <= 0 && powered ? (f.noFuelT || 0) + dt : Math.max(0, (f.noFuelT || 0) - dt * 2);
  if (usable <= 0 && sp < .5) {
    f.lostT += dt;
    if (f.lostT > 2) { endGame('lost'); return; }
  } else f.lostT = 0;
  // Tank leer und kein Himmelskörper auf Kurs: nach kurzer Zeit gilt die Rakete als verloren
  if (f.noFuelT > 0) {
    f.courseT = (f.courseT || 0) - dt;
    if (f.courseT <= 0) { f.courseT = .5; f.onCourse = onCourse(r, 150); }
    if ((!f.onCourse && f.noFuelT > 9) || f.noFuelT > 150) { endGame('lost'); return; }
  }
  if (usable < 4 && !f.note) f.note = 'Landereserve naht – Kurs halten oder zum nahen Orbit drehen';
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
  D.padAng = pickPad(D, arr); G.paths.push(G.curPath); G.curPath = [];
  G.planets.push(D); G.cur = G.planets.length - 1; G.field = G.field.filter(x => x !== D); G.trail.push({ x: D.pos.x, y: D.pos.y });
  G.det = false; G.detD = 0; G.detHit = null; G.job = null; G.phase = 'landing'; r.vel = { x: 0, y: 0 }; r.flame = 0; G.debris = [];
  const p1 = rocketPose(D, D.padAng, 300).pos;
  G.landing = { stage: 'align', t: 0, tr: 0, TR: clamp(Math.hypot(p1.x - r.pos.x, p1.y - r.pos.y) / 60, 3, 14), v0, p0: { x: r.pos.x, y: r.pos.y }, rot0: r.rot, alt: 300, vr: 0, pulse: 0, cool: 0, leg: 0 };
  missionLanding(D);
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
      G.phase = 'exit'; G.landing = null; const pl = G.player; pl.dir = 1; pl.vis = 1; pl.lock = 1.2; pl.r = surfAt(P, a); pl.ang = a;
      G.stats.planets = G.planets.length; G.warned = {}; G.strandTimer = 0; G.weld.p = 0; G.weld.lock = false;
      P.modules = [{ type: 'hab' }]; P.landed = true;
      toast('Gelandet auf ' + P.name + ' (' + sizeName(P.R0) + ')' + (P.trait ? ' · ' + TRAITS[P.trait][0] + ': ' + TRAITS[P.trait][1] : '') + '. Bau weiter und starte neu.', 'good', 6000);
    }
  }
}

/* ---------- Partikel ---------- */
function updateParts(dt) {
  const P = G.planets[G.cur];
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
  if (G.phase === 'flight') {
    const sp = Math.hypot(r.vel.x, r.vel.y); let nd = 1e9;
    G.planets.concat(G.field).forEach(B => { nd = Math.min(nd, Math.hypot(r.pos.x - B.pos.x, r.pos.y - B.pos.y) - B.Rmean); });
    const zS = clamp(.62 / (1 + sp / 28), .12, .62), zN = clamp(.4 * Math.min(W, H) / (nd + rh + 260), .12, .62);
    const nf = G.flight && G.flight.noFuelT ? G.flight.noFuelT : 0;
    return { x: r.pos.x + r.vel.x * .9, y: r.pos.y + r.vel.y * .9, z: Math.max(.02, Math.min(zS, zN) * Math.exp(-.085 * (nf * nf / (nf + 5)))) };
  }
  if (G.phase === 'launch' && G.launch.stage === 'ignite') return { x: P.pos.x, y: P.pos.y, z: groundZoom(P) * 1.1 };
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
  sun: ['Verglüht', 'Du bist dem Stern zu nah gekommen – die Hitze hat die Rakete zerstört.'],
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
  const name = $('#overName').value.trim().slice(0, 14); store.set('name', name); const b = $('#oSubmit'); b.disabled = true; b.textContent = 'Sende…';
  const run = lastRun;
  if (!run) return;
  const res = await lfApi({ name, score: run.score, planets: run.planets, dist: run.dist });
  if (run !== lastRun) return;
  if (res && res.err) { $('#overTop').innerHTML = '<p class="msg">' + res.err + '</p>'; b.disabled = false; b.textContent = 'Erneut versuchen'; return; }
  renderTop($('#overTop'), res, name); b.textContent = res ? 'Eingetragen ✓' : 'Nicht erreichbar'; b.disabled = !!res;
}
async function showScores() { setOverlay('scores'); $('#scoresTop').textContent = 'Lade…'; renderTop($('#scoresTop'), await lfApi(null), store.get('name', '')); }
function updateSun(dt) {
  const S = G.sunFx, r = G.rocket; S.t += dt; G.time += dt; driftHazards(dt); orbitPlanets(dt);
  const cols = ['#fffbe0', '#ffd45a', '#ff8a2a', '#e8552b', '#a7a5b8'];
  if (!S.b1 && S.t > .18) { S.b1 = 1; Snd.boom(); cam.shake = 10; for (let i = 0; i < 160; i++) { const a = Math.random() * TAU, sp2 = 80 + Math.random() * 700; spawn(S.x, S.y, Math.cos(a) * sp2, Math.sin(a) * sp2, .6 + Math.random() * 2.2, 3 + Math.random() * 10, cols[i % 5], false); } }
  if (!S.b2 && S.t > .55) { S.b2 = 1; for (let i = 0; i < 120; i++) { const a = Math.random() * TAU, sp2 = 30 + Math.random() * 380; spawn(S.x, S.y, Math.cos(a) * sp2, Math.sin(a) * sp2, 1 + Math.random() * 2.4, 4 + Math.random() * 12, cols[2 + i % 3], false); } }
  updateParts(dt); cam.shake = Math.max(0, cam.shake - dt * 5);
  cam.x += (S.x - cam.x) * Math.min(1, dt * 2); cam.y += (S.y - cam.y) * Math.min(1, dt * 2); cam.zoom *= 1 + dt * .05;
  if (S.t > 3.6) { G.sunFx = null; cam.shake = 0; setOverlay('over'); Snd.play('highscore', .0); }
}
function updateLost(dt) {
  const L = G.lostFx, r = G.rocket, P = L.next.planets[0], menuShift = W * .2, endZoom = groundZoom(P, L.next.rocket); L.t += dt; if (!L.z0) L.z0 = cam.zoom;
  r.pos.x += r.vel.x * dt; r.pos.y += r.vel.y * dt; G.parts.length = 0;
  if (L.fade == null) {
    cam.x += (r.pos.x - cam.x) * Math.min(1, dt * 2); cam.y += (r.pos.y - cam.y) * Math.min(1, dt * 2);
    L.lz = (L.lz == null ? Math.log(L.z0) : L.lz) - dt * (.05 + .07 * smooth(Math.min(1, L.t / 10))); cam.zoom = Math.exp(L.lz);
    const z = cam.zoom;
    if (L.t > 2 && P.Rmean * z >= 6 && Math.abs(P.pos.x - cam.x) < W / 2 / z - P.Rmean * z * .3 && Math.abs(P.pos.y - cam.y) < H / 2 / z) { L.fade = 0; L.from = { x: cam.x, y: cam.y, z: cam.zoom }; }
  } else {
    L.fade += dt; const k = smooth(Math.min(1, L.fade / 2.6));
    cam.zoom = Math.exp(lerp(Math.log(L.from.z), Math.log(endZoom), k)); cam.x = lerp(L.from.x, P.pos.x - menuShift / endZoom, k); cam.y = lerp(L.from.y, P.pos.y, k);
    if (L.fade > 2.7) { G = L.next; cam.x = P.pos.x; cam.shift = menuShift; cam.snap = false; Music.stop(); setOverlay('menu'); }
  }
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
function endGame(key, impactPlanet) {
  if (G.over) return; G.over = key; Snd.thrust(0);
  if (!impactPlanet) Snd.bad();
  const reached = G.planets.length, dist = Math.round(G.stats.dist), score = calcScore(); lastRun = { score, planets: reached, dist, time: Math.round(G.time), snap: snapRun() }; const best = store.get('best', { planets: 0, dist: 0, runs: 0, score: 0 });
  const rec = [reached > best.planets ? 'Neuer Bestwert: Planeten' : '', dist > best.dist ? 'Neuer Bestwert: Distanz' : '', score > (best.score || 0) ? 'Neuer Bestwert: Punkte' : ''].filter(Boolean);
  const nb = { planets: Math.max(best.planets, reached), dist: Math.max(best.dist, dist), score: Math.max(best.score || 0, score), runs: best.runs + 1 }; store.set('best', nb);
  $('#overTitle').textContent = REASONS[key][0]; $('#overReason').textContent = REASONS[key][1];
  $('#overStats').innerHTML = `<div><b>${fmt(score)}</b><span>Punkte</span></div><div><b>${reached}</b><span>Erreichte Planeten</span></div><div><b>${fmt(dist)} km</b><span>Distanz</span></div><div><b>${fmt(nb.score)}</b><span>Bestwert</span></div>`;
  $('#overRecord').textContent = rec.join(' · '); $('#overName').value = store.get('name', ''); $('#overTop').innerHTML = ''; const sb = $('#oSubmit'); sb.disabled = false; sb.textContent = 'Eintragen';
  if (impactPlanet) { beginCrash(impactPlanet); return; }
  const ended = G;
  if (key === 'lost') { const r0 = G.rocket, NP = PALS.length - 1, pal0 = (G.planets[0].palIdx % NP + 1 + Math.floor(Math.random() * (NP - 1))) % NP, ang0 = Math.random() * TAU; G.lostFx = { t: 0, next: makeRun({ x: r0.pos.x + Math.cos(ang0) * 4200, y: r0.pos.y + Math.sin(ang0) * 4200 }, pal0) }; G.map = false; setOverlay(null); for (const id of ['#hud', '#flightHud', '#toast', '#prompt']) $(id).classList.add('hidden'); $('#mission').style.display = 'none'; return; }
  if (key !== 'sun') setTimeout(() => { if (G === ended && G.over) setOverlay('over'); }, 900);
  if (rec.length) setTimeout(() => Snd.play('highscore', .8), 1300);
  setOverlay(null);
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
  for (const k of ['metal', 'cells', 'gold', 'rare']) if (L[k]) { G.inv[k] += L[k]; parts.push(L[k] + ' ' + RES_N[k]); }
  const add = Math.min(L.fuel, cap - r.fuel); if (add > .5) { r.fuel += add; parts.push(Math.round(add) + ' Treibstoff'); }
  G.stats.bonus += 80; Snd.build(); Snd.ok(); cam.shake = 1.5;
  toast('Wrack geborgen: ' + parts.join(', '), 'good', 4500);
  for (let i = 0; i < 16; i++) spawn(h.x + (Math.random() - .5) * 80, h.y + (Math.random() - .5) * 40, (Math.random() - .5) * 120, (Math.random() - .5) * 120, .8, 3 + (Math.random() * 3 | 0), Math.random() < .5 ? '#ffd24a' : '#9aa3b5', true);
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
function drawPlanetBody(P, z) {
  if (P.dirty) renderPlanetTex(P); const S = P.tex.S * TEX_T;
  ctx.imageSmoothingEnabled = z < .45; const sat = P.total ? 1 - P.done / P.total : 1; if (sat < .99) ctx.filter = `saturate(${(sat * 100).toFixed(0)}%) brightness(${(70 + 30 * sat).toFixed(0)}%)`; ctx.drawImage(P.tex.canvas, P.pos.x - S / 2, P.pos.y - S / 2, S, S); ctx.filter = 'none';
}
function drawRocketAt(r, pos, rot, o) {
  const H2 = rocketUnitsH(r), c = H2 * .4; ctx.save(); ctx.translate(pos.x, pos.y); ctx.rotate(rot); if (o.icon > 1) ctx.scale(o.icon, o.icon); ctx.translate(0, c);
  if (o.flame > 0) drawFlame(ctx, r, o.flame, animT);
  if (G.phase === 'flight' && (r.brk > .05 || Math.abs(r.turnJ) > .05)) drawJets(ctx, r, H2, animT);
  if (o.leg > 0) drawLegs(ctx, r, o.leg, o.feet);
  drawRocketBody(ctx, r);
  if (r.up && r.up.shield && G.phase === 'flight') { const hw = rocketHalfW(r), pu = .5 + .5 * Math.sin(animT * 5), g = ctx.createRadialGradient(0, -H2 * .45, hw * .4, 0, -H2 * .45, H2 * .75); g.addColorStop(0, 'rgba(120,220,255,0)'); g.addColorStop(.8, `rgba(120,220,255,${.10 + .08 * pu})`); g.addColorStop(1, `rgba(190,240,255,${.35 + .2 * pu})`); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -H2 * .45, hw * 1.7, H2 * .75, 0, PI, TAU); ctx.fill(); ctx.strokeStyle = `rgba(190,240,255,${.5 + .3 * pu})`; ctx.lineWidth = 2; ctx.stroke(); }
  ctx.restore();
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
    const sp = Math.hypot(r.vel.x, r.vel.y); if (sp > 1) { ctx.lineWidth = 2 / z; ctx.strokeStyle = 'rgba(67,224,200,.7)'; ctx.setLineDash([8 / z, 8 / z]); ctx.beginPath(); ctx.moveTo(r.pos.x, r.pos.y); ctx.lineTo(r.pos.x + r.vel.x * 6, r.pos.y + r.vel.y * 6); ctx.stroke(); ctx.setLineDash([]); }
  }
  if (G.phase === 'launch') drawGroundFire(P, G.launch, animT);
  if (P.Rmean * z > 20) {
    P.deposits.forEach(d => { if (!depVisible(P, d) || (d.left <= 0 && !d.rig && !d.pile)) return; const rr = surfAt(P, d.ang) - 2; ctx.save(); ctx.translate(P.pos.x + Math.cos(d.ang) * rr, P.pos.y + Math.sin(d.ang) * rr); ctx.rotate(d.ang + PI / 2); if (d.rig) { const bu = !done_(d); if (bu) scaffold(ctx, d.bt, 34); drawRig(ctx, d, animT, done_(d) ? rigState(d) : 'nopow'); if (bu) endScaffold(ctx, d.bt, 34, 14); } else if (detAt(d)) drawMarker(ctx, d, animT); drawPile(ctx, d, animT); ctx.restore(); });
    if (G.ping && animT - G.ping.t < 1.1 && P === curP()) { const k = (animT - G.ping.t) / 1.1, pr = 40 + k * 720, pp = depWorldAng(P, G.ping.ang); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(125,255,176,${.7 * (1 - k)})`; ctx.lineWidth = 3 / z + 1; ctx.beginPath(); ctx.arc(pp.x, pp.y, pr, 0, TAU); ctx.stroke(); ctx.strokeStyle = `rgba(125,255,176,${.35 * (1 - k)})`; ctx.beginPath(); ctx.arc(pp.x, pp.y, pr * .62, 0, TAU); ctx.stroke(); ctx.restore(); }
    P.modules.forEach(m => { const a = modAng(m), rr = surfAvg(P, a, 18, 5) - 1; ctx.save(); ctx.translate(P.pos.x + Math.cos(a) * rr, P.pos.y + Math.sin(a) * rr); ctx.rotate(a + PI / 2); const bu = !done_(m); if (bu) scaffold(ctx, m.bt, 56); drawModule(ctx, m.type, animT + Math.sin(animT * 23) * .15 + Math.sin(animT * 7.3) * .2, m.type === 'drill' && G.player.mining); if (bu) endScaffold(ctx, m.bt, 56, 30); ctx.restore(); });
  }
  if (G.lostFx) { const st = G.lostFx.next.planets[0]; if (inView(st.pos, st.Rmean * 1.5)) drawCrashDestination(G.lostFx.next, st, z); }
  if (G.crash) {
    const next = G.crash.next, start = next.planets[0];
    if (inView(start.pos, start.Rmean * 1.5)) drawCrashDestination(next, start, z);
    drawCrash(G.crash, z);
  }
  const icon = G.lostFx ? 1 : Math.max(1, 30 / (rocketUnitsH(r) * z));
  if (G.phase === 'ground' || G.phase === 'exit') { const pose = rocketPose(P, P.padAng, 0); drawRocketAt(r, pose.pos, pose.rot, { leg: 1, feet: pose.feet, flame: 0, icon: 1 }); }
  else if (!G.crash && G.phase === 'landing') drawRocketAt(r, r.pos, r.rot, { leg: r.leg, feet: G.landing.feet, flame: r.flame, icon });
  else if (!G.crash && G.over !== 'sun' && true) {
    if (G.phase === 'launch' && G.launch.stage === 'ignite') { const up = { x: Math.cos(G.launch.ang), y: Math.sin(G.launch.ang) }, b = { x: P.pos.x + up.x * (P.Rmean + 8), y: P.pos.y + up.y * (P.Rmean + 8) }; glow(b.x, b.y, 170 * r.flame, '255,170,70', .55 * Math.min(1, r.flame)); }
    drawRocketAt(r, r.pos, r.rot, { leg: r.leg, feet: G.phase === 'launch' ? rocketPose(curP(), G.launch.ang, Math.max(0, Math.hypot(r.pos.x - P.pos.x, r.pos.y - P.pos.y) - P.Rmean - 10 - rocketUnitsH(r) * .4)).feet : null, flame: r.flame, icon });
  }
  if (G.player.vis && (G.phase === 'ground' || G.phase === 'exit') && P.Rmean * z > 20) {
    const pl = G.player; ctx.save(); ctx.translate(P.pos.x + Math.cos(pl.ang) * pl.r, P.pos.y + Math.sin(pl.ang) * pl.r); ctx.rotate(pl.ang + PI / 2);
    const fr = pl.walk ? (Math.floor(pl.walk) % 2 ? 'w1' : 'w2') : 'idle', dir = pl.dir; if (!pl.walk && !pl.mining && !pl.welding) ctx.translate(0, Math.sin(animT * 2.2) * -.8 - .8);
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
  G.parts.forEach(p => { if (p.puff) { const k = 1 - p.life / p.max, rr = p.size * (.6 + k * 1.9); ctx.globalAlpha = clamp(p.life / p.max * 1.1, 0, .85) * (k < .1 ? k * 10 : 1); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, TAU); ctx.fill(); ctx.globalAlpha *= .55; ctx.fillStyle = 'rgba(255,248,230,1)'; ctx.beginPath(); ctx.arc(p.x - rr * .25, p.y - rr * .25, rr * .55, 0, TAU); ctx.fill(); return; } ctx.globalAlpha = clamp(p.life / p.max * 1.4, 0, 1); ctx.fillStyle = p.col; const s = p.size * (.5 + .5 * p.life / p.max); ctx.fillRect(Math.round(p.x / 2) * 2 - s / 2, Math.round(p.y / 2) * 2 - s / 2, s, s); }); ctx.globalAlpha = 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  
  const pl = G.player, ringAt = (wx, wy, frac, col) => { const sx = W / 2 + cam.shift + (wx - cam.x) * z, sy = H / 2 + (wy - cam.y) * z - 54 * z; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.arc(sx, sy, 14, 0, TAU); ctx.stroke(); ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(sx, sy, 14, -PI / 2, -PI / 2 + TAU * frac); ctx.stroke(); };
  if (G.phase === 'ground' && pl.welding) { const w = surfPoint(pl.ang, 0, 0); ringAt(w.x, w.y, G.weld.p, '#7fd8ff'); }
  G.texts.forEach(t => { const sx = W / 2 + cam.shift + (t.x - cam.x) * z, sy = H / 2 + (t.y - cam.y) * z; ctx.globalAlpha = clamp(t.life, 0, 1); ctx.font = 'bold 14px "Courier New",monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#12062b'; ctx.fillText(t.txt, sx + 1, sy + 1); ctx.fillStyle = t.col; ctx.fillText(t.txt, sx, sy); }); ctx.globalAlpha = 1;
  const marks = G.planets.map(B => ({ B, old: true }));
  if (G.phase === 'flight') marks.push(...G.field.map(B => ({ B, old: false })));
  if (!G.lostFx && !(G.flight && G.flight.noFuelT > 0)) marks.forEach(({ B, old }) => {
    const sr = B.Rmean * z; if (sr > 7) return; const sx = W / 2 + cam.shift + (B.pos.x - cam.x) * z, sy = H / 2 + (B.pos.y - cam.y) * z; if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) return;
    ctx.strokeStyle = old ? 'rgba(241,231,255,.7)' : '#ffb454'; ctx.fillStyle = old ? B.pal.base[2] : '#ffb454'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(sx, sy, 8, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(sx, sy, 3.2, 0, TAU); ctx.fill();
    ctx.font = '11px "Courier New",monospace'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(241,231,255,.85)'; ctx.fillText(old ? 'WELT ' + (G.planets.indexOf(B) + 1) + ' · ' + B.name : '? ' + sizeName(B.R0).toUpperCase(), sx + 13, sy + 4);
  });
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
function setBar(id, v, max, low) { const m = $(id); m.querySelector('i').style.width = clamp(v / max * 100, 0, 100) + '%'; m.querySelector('b').textContent = Math.round(v); m.classList.toggle('low', v < low); }
function updateHud() {
  if (!G || G.crash) return; const r = G.rocket, P = curP(), fl = G.phase === 'launch' || G.phase === 'flight' || G.phase === 'landing', s = rstats(r);
  setBar('#mWater', G.water, CFG.WATER_CAP, 15); setBar('#mPower', G.power, 100, 20); setBar('#mHull', G.hull, 100, 25); setBar('#mFuel', r.fuel, s.cap, landReserve(r) + 4);
  { const m = G.mission, el = $('#mission'), t = m ? 'AUFTRAG: ' + m.text + (m.t === 'land' && m.cnt > 1 ? ' (' + m.got + '/' + m.cnt + ')' : '') + ' · +' + m.pts : ''; if (el.textContent !== t) el.textContent = t; }
  $('#iIce').textContent = G.inv.ice; $('#iMetal').textContent = G.inv.metal; $('#iCell').textContent = G.inv.cells; $('#iGold').textContent = G.inv.gold; $('#iMach').textContent = G.machines; $('#iRare').textContent = G.inv.rare; $('#iScore').textContent = fmt(calcScore());
  $('#stage').textContent = fl ? (G.phase === 'landing' ? 'Landeanflug · ' + P.name : 'Flug ins Ungewisse') : 'Welt ' + (G.cur + 1) + ' · ' + P.name + ' · ' + sizeName(P.R0) + ' · ABBAU ' + Math.round(100 * P.done / P.total) + ' %';
  $('#flightHud').classList.toggle('hidden', !fl || !!G.lostFx);
  const t = $('#touch'); t.classList.toggle('flight', G.phase === 'flight'); t.classList.toggle('ground', G.phase !== 'flight');
  if (fl) {
    const res = landReserve(r), sp = Math.hypot(r.vel.x, r.vel.y), f = G.flight;
    const fb = $('#flightHud .bar.fuel'); fb.querySelector('i').style.width = clamp(r.fuel / s.cap * 100, 0, 100) + '%'; fb.querySelector('u').style.left = clamp(res / s.cap * 100, 0, 100) + '%'; fb.classList.toggle('low', r.fuel - res < 4);
    $('#fFuel').textContent = Math.round(r.fuel) + '/' + s.cap;
    const sb = $('#flightHud .bar.speed'), smax = Math.max(120, CFG.VCAP * 3); sb.querySelector('i').style.width = clamp(sp / smax * 100, 0, 100) + '%'; sb.querySelector('u').style.left = CFG.VCAP / smax * 100 + '%'; sb.classList.toggle('over', sp > CFG.VCAP);
    $('#fSpeed').textContent = Math.round(sp) + ' / ' + CFG.VCAP;
    if (G.phase === 'landing') { $('#fDist').textContent = G.landing.stage === 'align' ? 'Autopilot: Ausrichtung' : 'Autopilot: Landung'; $('#fNote').textContent = ''; }
    else if (f) {
      const n = G.phase === 'flight' ? sensed().reduce((nearest, D) =>
        !nearest || D._d - zoneR(D) < nearest._d - zoneR(nearest) ? D : nearest, null) : null;
      $('#fDist').textContent = f.noFuelT > 0 ? 'Kein Antrieb – Kurs nicht mehr änderbar' : n ? n.name + ' · Orbit in ' + fmt(Math.max(0, n._d - zoneR(n))) + ' km'
        : G.phase === 'launch' ? 'Startsequenz' : 'Kein Signal';
      $('#fNote').textContent = f.note || '';
    }
    drawNav();
  }
  const pr = $('#prompt'); let txt = '';
  if (G.phase === 'ground' && overlay !== 'menu') {
    const t2 = G.player.tgt, chk = buildCheck();
    const dn = d => RES_N[d.type] + '-Vorkommen: ' + TIER_N[richTier(d)] + ', noch ' + d.left + ' übrig';
    if (t2 && t2.kind === 'pile') txt = `<kbd>E</kbd>Stapel einsammeln: ${t2.d.pile} ${RES_N[t2.d.type]}` + (t2.d.rig ? '<br>Maschine: ' + ST_TXT[rigState(t2.d)] + ' · <kbd>G</kbd>halten: abbauen' : '');
    else if (t2 && t2.kind === 'dep') {
      const d = t2.d;
      if (d.rig) txt = `Abbaumaschine · ${ST_TXT[rigState(d)]}<br>Puffer ${d.pile}/${PILE_CAP[d.type]} · ${dn(d)}<br>${d.pile > 0 ? `<kbd>E</kbd>Stapel einsammeln (${d.pile})<br>` : ''}<kbd>G</kbd>halten: Maschine abbauen (mitnehmen)${G.rigHold > 0 ? ' ' + '▮'.repeat(Math.ceil(G.rigHold / .3)) : ''}`;
      else txt = 'Fündig! ' + dn(d) + '<br>' + (G.machines > 0 ? `<kbd>G</kbd>Abbaumaschine aufstellen (aus dem Gepäck, kostenlos · ${G.machines} dabei)` : `<kbd>G</kbd>Abbaumaschine aufstellen – Kosten: ${costHtml(RIG[d.type].cost)}`);
    }
    else if (t2 && t2.kind === 'rocket') {
      const c = chk.c, need = landReserve(G.rocket) + 13, fu = G.rocket.fuel >= need; txt = `<kbd>E</kbd>halten: ${fu ? 'tanken + Rakete ausbauen' : 'tanken (Start ab ' + need + ')'} · Tank ${Math.floor(G.rocket.fuel)} / ${rstats(G.rocket).cap}<br><kbd>X</kbd>halten: reparieren (Rumpf ${Math.round(G.hull)} %, 1 Metall je Schritt)${!fu || chk.ok ? '' : '<br><span class="miss">Ausbau: ' + chk.bad.join(', ') + '</span>'}<br><kbd>F</kbd>Start`;
    } else if (t2 && t2.kind === 'hab') txt = '<kbd>E</kbd>halten: Eis → Wasser, Zellen → Strom';
    if (!txt) txt = (G.det ? 'Detektor AN – lausche auf das Signal · ' : 'Rohstoffe suchen: ') + '<kbd>Q</kbd>Detektor ' + (G.det ? 'aus' : 'an') + ' · <kbd>B</kbd>Bauen' + (G.machines ? ' · Gepäck: ' + G.machines + ' Abbaumaschine' + (G.machines > 1 ? 'n' : '') : '');
  }
  if (txt !== pr.dataset.t) { pr.dataset.t = txt; pr.innerHTML = txt; pr.classList.toggle('hidden', !txt); }
}
function drawNav() {
  const c = navCtx, S = 264, h = S / 2, r = G.rocket;
  c.clearRect(0, 0, S, S); c.fillStyle = 'rgba(30,12,70,.8)'; c.beginPath(); c.arc(h, h, h - 4, 0, TAU); c.fill(); c.strokeStyle = '#4b2d86'; c.lineWidth = 3; c.stroke();
  c.strokeStyle = 'rgba(120,90,200,.35)'; c.lineWidth = 1; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.moveTo(h + Math.cos(a) * 94, h + Math.sin(a) * 94); c.lineTo(h + Math.cos(a) * 110, h + Math.sin(a) * 110); c.stroke(); }
  const arrow = (a, len, col, w) => { c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(h, h); c.lineTo(h + Math.sin(a) * len, h - Math.cos(a) * len); c.stroke(); const ex = h + Math.sin(a) * len, ey = h - Math.cos(a) * len; c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex - Math.sin(a - .4) * 14, ey + Math.cos(a - .4) * 14); c.lineTo(ex - Math.sin(a + .4) * 14, ey + Math.cos(a + .4) * 14); c.closePath(); c.fill(); };
  if (G.phase === 'flight' && !(G.flight && G.flight.noFuelT > 0)) sensed().forEach(D => { const b = Math.atan2(D.pos.x - r.pos.x, -(D.pos.y - r.pos.y)), rad = 3 + clamp(D.R0 / 60, 1, 8); c.fillStyle = '#ffb454'; c.beginPath(); c.arc(h + Math.sin(b) * 102, h - Math.cos(b) * 102, rad, 0, TAU); c.fill(); });
  const sp = Math.hypot(r.vel.x, r.vel.y);
  if (sp > .5) { const va = Math.atan2(r.vel.x, -r.vel.y); arrow(va, clamp(sp / 120, .12, 1) * 96, sp > CFG.VCAP ? '#ff6b57' : '#43e0c8', 4); c.strokeStyle = '#43e0c8'; c.lineWidth = 2; const ra = va + PI, rx = h + Math.sin(ra) * 80, ry = h - Math.cos(ra) * 80; c.beginPath(); c.arc(rx, ry, 8, 0, TAU); c.moveTo(rx - 5, ry - 5); c.lineTo(rx + 5, ry + 5); c.moveTo(rx + 5, ry - 5); c.lineTo(rx - 5, ry + 5); c.stroke(); }
  c.save(); c.translate(h, h); c.rotate(r.rot); c.fillStyle = '#f6e9cf'; c.beginPath(); c.moveTo(0, -30); c.lineTo(13, 18); c.lineTo(0, 10); c.lineTo(-13, 18); c.closePath(); c.fill(); c.restore();
}

/* ---------- Oberflächen: Overlays ---------- */
const OVERLAYS = ['menu', 'pause', 'over', 'howto', 'scores', 'build'];
let howBack = 'menu'; const selIdx = {};
function listItems(name) { return [...document.querySelectorAll('#' + name + ' .opt:not(.hidden)')]; }
function setSel(name, i) { const it = listItems(name); if (!it.length) return; selIdx[name] = (i + it.length) % it.length; it.forEach((b, j) => b.classList.toggle('sel', j === selIdx[name])); }
document.getElementById('ver').textContent = 'Last Flight ' + VERSION;
function setOverlay(name) {
  overlay = name; if (name === 'over') drawOverMap(); OVERLAYS.forEach(o => $('#' + o).classList.toggle('hidden', o !== name));
  $('#hud').classList.toggle('hidden', !(G && name !== 'menu' && name !== 'howto' && !(name === 'over' && !G.over)));
  $('#mission').style.display = $('#hud').classList.contains('hidden') ? 'none' : '';
  const isTouch = ('ontouchstart' in window) || matchMedia('(pointer:coarse)').matches;
  $('#touch').classList.toggle('hidden', !(isTouch && G && !name));
  if (name === 'menu') { $('#flightHud').classList.add('hidden'); renderMenu(); }
  if (name === 'build') renderBuild();
  if (name) setSel(name, 0);
  if (name !== null) { input.actEdge = input.boardEdge = input.cycEdge = input.altEdge = input.fuelkEdge = input.rigEdge = false; Object.keys(keyState).forEach(k => keyState[k] = false); Object.keys(touchState).forEach(k => touchState[k] = false); recomputeInput(); Snd.thrust(0); }
}

/* ---------- Bauen-Menü: Basis + Werkstatt ---------- */
const RES_N = { metal: 'Metall', cells: 'Zellen', gold: 'Gold', rare: 'Seltene Erden', ice: 'Eis' };
const canPay = c => Object.keys(c).every(k => G.inv[k] >= c[k]);
const costTxt = c => Object.keys(c).map(k => `<span class="${G.inv[k] >= c[k] ? 'ok' : 'miss'}">${RES_N[k]} ${c[k]}</span>`).join(' · ');
let buildTab = 0;
const hasUpg = t => !!G.rocket.up[t];
function renderBuild() {
  if (!G) return; const P = curP(), box = $('#buildList'); box.innerHTML = '';
  const tabs = document.createElement('div'); tabs.className = 'btabs';
  ['Basis', 'Schiff'].forEach((n, i) => { const s = document.createElement('span'); s.className = 'btab' + (i === buildTab ? ' on' : ''); s.textContent = n; tabs.appendChild(s); });
  const hint = document.createElement('span'); hint.className = 'bhint'; hint.textContent = '◄ A / D ►'; tabs.appendChild(hint); box.appendChild(tabs);
  const inv = document.createElement('div'); inv.className = 'binv';
  for (const k of ['metal', 'ice', 'cells', 'gold', 'rare']) { const s = document.createElement('span'); s.className = 'slot r-' + k; s.appendChild(iconCanvas(k, 20)); const b = document.createElement('b'); b.textContent = G.inv[k]; s.appendChild(b); inv.appendChild(s); }
  box.appendChild(inv);
  const add = (thumb, label, info, cost, state, fn, reqTxt) => {
    const b = document.createElement('button'); b.className = 'opt bopt' + (state === 'done' ? ' done' : state === 'can' ? ' can' : ' no'); b.dataset.state = state;
    const th = document.createElement('div'); th.className = 'bth'; th.appendChild(thumb); b.appendChild(th);
    const tx = document.createElement('div'); tx.className = 'btx'; tx.innerHTML = `<b>${label}</b><small>${info}</small>`;
    const cs = document.createElement('div'); cs.className = 'bcost';
    if (state === 'done') cs.innerHTML = '<span class="ok">✔ vorhanden</span>';
    else { for (const k in cost) { const sp = document.createElement('span'); sp.className = 'cst' + (G.inv[k] >= cost[k] ? ' ok' : ' miss'); sp.appendChild(iconCanvas(k, 16)); sp.appendChild(document.createTextNode(cost[k])); cs.appendChild(sp); } if (reqTxt) { const r = document.createElement('span'); r.className = 'miss rq'; r.textContent = reqTxt; cs.appendChild(r); } }
    tx.appendChild(cs); b.appendChild(tx); b.onclick = () => { if (state === 'can') fn(); else Snd.bad(); }; box.appendChild(b);
  };
  if (buildTab === 0) {
    for (const t of ['solar', 'gen', 'wat', 'cfab', 'drill', 'fab']) { const m = MOD[t], done = hasMod(t); add(moduleThumb(t), m.name, m.info, m.cost, done ? 'done' : canPay(m.cost) ? 'can' : 'poor', () => buildModule(t)); }
  } else {
    for (const t in UPG) {
      const u = UPG[t], done = hasUpg(t), miss = u.req.filter(q => !hasUpg(q));
      const th = document.createElement('div'); th.appendChild(iconCanvas(t, 44));
      const reqTxt = !hasMod('fab') ? 'Werkstatt auf diesem Planeten nötig' : miss.length ? 'Benötigt: ' + miss.map(q => UPG[q].name).join(' + ') : '';
      add(th.firstChild, u.name, u.info + (u.req.length ? ' · Voraussetzung: ' + u.req.map(q => UPG[q].name).join(', ') : ''), u.cost, done ? 'done' : reqTxt ? 'lock' : canPay(u.cost) ? 'can' : 'poor', () => craftUpgrade(t), reqTxt);
    }
  }
  const cl = document.createElement('button'); cl.className = 'opt'; cl.textContent = 'Schließen'; cl.onclick = () => setOverlay(null); box.appendChild(cl);
  setSel('build', Math.min(selIdx.build || 0, listItems('build').length - 1));
}
function payCost(c) { for (const k in c) G.inv[k] -= c[k]; }
function buildModule(t) {
  const m = MOD[t], P = curP(); if (G.job) { toast('Erst die laufenden Bauarbeiten abschließen.', 'warn', 2200); Snd.bad(); setOverlay(null); return; }
  if (P.modules.some(q => q.type === t) || !canPay(m.cost)) return;
  payCost(m.cost); const mm = { type: t, bt: 0 }; P.modules.push(mm); startJob('mod', t, mm, () => modAng(mm), 56, 3.4); setOverlay(null);
}
function craftUpgrade(t) {
  const u = UPG[t]; if (G.rocket.up[t] || !hasMod('fab') || !canPay(u.cost) || u.req.some(q => !G.rocket.up[q])) return;
  payCost(u.cost); G.rocket.up[t] = 1; G.rocket.sprite = null; syncRocket(G.rocket); G.stats.built++; G.stats.bonus += 120; Snd.build(); Snd.ok();
  toast(u.name + ' gefertigt: ' + u.info, 'good', 4500); renderBuild();
}
function openBuild() { if (G && G.phase === 'ground' && !overlay) { buildTab = 0; selIdx.build = 0; setOverlay('build'); } }
function renderVol() { const t = 'Musik: ' + Math.round(Music.vol * 100) + ' %'; ['#mVol', '#pVol'].forEach(s => { const e = $(s); if (e) e.textContent = t; }); const u = 'Effekte: ' + Math.round(Snd.v * 100) + ' %'; ['#mSfx', '#pSfx'].forEach(s => { const e = $(s); if (e) e.textContent = u; }); }
function renderMenu() {
  renderVol();
  $('#mLastRun').classList.toggle('hidden', !lastRun);
  const b = store.get('best', null); $('#mScores').innerHTML = b ? `BESTWERT <b>${fmt(b.score || 0)}</b> · <b>${b.planets}</b> WELTEN · <b>${fmt(b.dist)}</b> KM` : 'NOCH KEIN FLUG';
  $('#mSound').textContent = 'Ton: ' + (Snd.muted ? 'aus' : 'an'); $('#btnSound').textContent = Snd.muted ? 'Ton aus' : 'Ton an';
}
const HINTS = ['A / D laufen · Q Detektor auspacken (Signal suchen) · G Abbaumaschine aufstellen · E Stapel einsammeln · B Bauen', 'Container: E versorgen · Rakete: E halten baut und tankt · F startet ins Unbekannte'];
function showHint(i) { clearTimeout(showHint.h); const h = $('#hint'); if (i >= HINTS.length) { h.classList.add('hidden'); return; } h.textContent = HINTS[i]; h.classList.remove('hidden'); h.style.animation = 'none'; h.offsetWidth; h.style.animation = ''; showHint.h = setTimeout(() => showHint(i + 1), 7000); }
function dissolveMenu() {
  const box = $('.menu-box'), rc = box.getBoundingClientRect(), c = document.createElement('canvas'); c.id = 'fx'; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
  const x = c.getContext('2d'), cols = ['#f6e9cf', '#ffb454', '#ffd08a', '#a893d6', '#5a35a0', '#e8782a'], ps = [], S = 7;
  for (let yy = rc.top; yy < rc.bottom; yy += S) for (let xx = rc.left; xx < rc.right; xx += S) if (Math.random() < .42) { const a = Math.random() * TAU, sp = 40 + Math.random() * 160; ps.push({ x: xx, y: yy, vx: Math.cos(a) * sp + 30, vy: Math.sin(a) * sp - 20, c: cols[Math.random() * cols.length | 0], l: .4 + Math.random() * .25 }); }
  const t0 = performance.now();
  (function f(t) { const e = (t - t0) / 1000; x.clearRect(0, 0, c.width, c.height); let alive = false; ps.forEach(p => { const k = e / p.l; if (k >= 1) return; alive = true; x.globalAlpha = 1 - k; x.fillStyle = p.c; x.fillRect(Math.round((p.x + p.vx * e) / 2) * 2, Math.round((p.y + p.vy * e) / 2) * 2, S - 2, S - 2); }); if (alive) requestAnimationFrame(f); else c.remove(); })(t0);
}
function startGame() {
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
  if (e.target && e.target.tagName === 'INPUT') { if (k === 'Enter') $('#oSubmit').click(); return; }
  if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(k)) e.preventDefault();
  Snd.init();
  if (overlay) {
    if (overlay === 'over' && !lastRun) return;
    const lst = listItems(overlay);
    if (overlay === 'build' && ['a', 'A', 'd', 'D', 'ArrowLeft', 'ArrowRight'].includes(k)) { buildTab ^= 1; selIdx.build = 0; renderBuild(); Snd.ok(); return; }
    if (k === 'w' || k === 'W' || k === 'ArrowUp' || (overlay === 'over' && (k === 'a' || k === 'A' || k === 'ArrowLeft'))) setSel(overlay, (selIdx[overlay] || 0) - 1);
    else if (k === 's' || k === 'S' || k === 'ArrowDown' || (overlay === 'over' && (k === 'd' || k === 'D' || k === 'ArrowRight'))) setSel(overlay, (selIdx[overlay] || 0) + 1);
    else if ((overlay === 'menu' || overlay === 'pause') && listItems(overlay)[selIdx[overlay] || 0].id.endsWith('Vol') && ['a', 'A', 'd', 'D', 'ArrowLeft', 'ArrowRight'].includes(k)) Music.set(Music.vol + (k === 'a' || k === 'A' || k === 'ArrowLeft' ? -.1 : .1));
    else if (k === 'Enter' || k === ' ') { const b = lst[selIdx[overlay] || 0]; if (b && !b.disabled) b.click(); }
    else if ((k === 'b' || k === 'B') && overlay === 'build') setOverlay(null);
    else if (k === 'Escape') { if (overlay === 'build') setOverlay(null); else if (overlay === 'pause') $('#pResume').click(); else if (overlay === 'scores') $('#scoresClose').click(); else if (overlay === 'howto') $('#howClose').click(); }
    else if ((k === 'p' || k === 'P') && overlay === 'pause') $('#pResume').click();
    return;
  }
  if ((k === 'b' || k === 'B') && G && !e.repeat) { openBuild(); return; }
  if (k === 'Escape' || k === 'p' || k === 'P') { setOverlay('pause'); return; }
  if ((k === 'm' || k === 'M') && G) { G.map = !G.map; return; }
  if (!e.repeat) keyState[k.length === 1 ? k.toLowerCase() : k] = true; recomputeInput();
});
addEventListener('keyup', e => { const k = e.key; keyState[k.length === 1 ? k.toLowerCase() : k] = false; recomputeInput(); });
addEventListener('blur', () => { Object.keys(keyState).forEach(k => keyState[k] = false); recomputeInput(); if (G && !overlay && !G.over) setOverlay('pause'); });
document.querySelectorAll('#touch button').forEach(b => {
  const k = b.dataset.k, on = e => { e.preventDefault(); touchState[k] = true; b.classList.add('on'); Snd.init(); recomputeInput(); }, off = e => { e.preventDefault(); touchState[k] = false; b.classList.remove('on'); recomputeInput(); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); b.addEventListener('contextmenu', e => e.preventDefault());
});
document.addEventListener('mouseover', e => { const b = e.target.closest && e.target.closest('.opt'); if (!b) return; const scr = b.closest('.screen'); if (!scr) return; const i = listItems(scr.id).indexOf(b); if (i >= 0) setSel(scr.id, i); });
$('#mPlay').onclick = startGame; $('#mScoresBtn').onclick = showScores; $('#scoresClose').onclick = () => setOverlay('menu'); $('#oSubmit').onclick = submitScore;
$('#mLastRun').onclick = () => { if (lastRun) setOverlay('over'); };
$('#mHow').onclick = () => { howBack = 'menu'; setOverlay('howto'); };
$('#pHow').onclick = () => { howBack = 'pause'; setOverlay('howto'); };
$('#howClose').onclick = () => { setOverlay(howBack === 'pause' ? 'pause' : 'menu'); };
$('#mSound').onclick = $('#btnSound').onclick = () => { Snd.init(); Snd.toggle(); Music.sync(); renderMenu(); };
$('#btnPause').onclick = () => { if (G && !overlay) setOverlay('pause'); };
$('#btnBuild').onclick = openBuild;
$('#tBuild').addEventListener('pointerdown', e => { e.preventDefault(); openBuild(); });
$('#btnMap').onclick = () => { if (G) G.map = !G.map; };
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
  animT += dt; cam.shift += ((overlay === 'menu' ? W * .2 : 0) - cam.shift) * (1 - Math.exp(-dt * (overlay === 'menu' ? 20 : 2.5)));
  if (!manual) { const steps = Math.max(1, Math.ceil(dt * 60)); for (let i = 0; i < steps; i++) update(dt / steps); }
  if (G && overlay === 'menu') updateCamera(dt);
  updateAudio(); render(); hudT += dt; if (hudT > .05) { hudT = 0; updateHud(); }
  requestAnimationFrame(frame);
}
function step(sec) { let n = Math.round(sec * 60); while (n-- > 0) { update(1 / 60); if (!G || (G.over && !G.crash && !G.sunFx && !G.lostFx)) break; } updateHud(); }
window.LF = {
  get G() { return G; }, Music, input, keyState, cam, step, set manual(v) { manual = v; }, newGame, setOverlay, startGame, Snd, tryLaunch, buildCheck, buildModule, placeRig, capLvl, rigState,
  get overlay() { return overlay; }, rstats, landReserve, zoneR, CFG, render, renderPlanetTex, updateHud
};
drawTitle(); resize(); newGame(); setOverlay('menu'); requestAnimationFrame(frame);
