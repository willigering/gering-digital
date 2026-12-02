'use strict';
/* Last Flight – Spiellogik, Darstellung, Oberfläche */
const CFG = {
  TREF: 65, LAUNCH_SPEED: 38, VCAP: 45, ICE_WATER: 30, CELL_POWER: 35, ICE_FUEL: 6, METAL_HULL: 8,
  DW_G: .22, DP_G: .2, DW_F: .45, DP_F: .5, LAUNCH_POWER: 20, LEG: 10, D0: 2200, DGROW: 1.16
};
const cv = $('#game'), ctx = cv.getContext('2d');
let W = innerWidth, H = innerHeight, dpr = 1;
let G = null, overlay = 'menu', manual = false, lastT = 0, introPage = 0, hudT = 0;
const cam = { x: 0, y: 0, zoom: 1, shake: 0, snap: true };
const bg = { neb: makeNebula(1100, 700, 77), t1: makeStarTile(512, 90, 1, 2, '200,190,255'), t2: makeStarTile(512, 50, 2, 2, '230,220,255'), t3: makeStarTile(512, 22, 3, 3, '255,255,255') };
let menuPlanet = null, menuRocket = { tanks: 1, hull: 1, engine: 0, parts: [{ t: 'tank', q: 0 }, { t: 'hull', q: 0 }], qc: 0 };

/* ---------- Raketenwerte ---------- */
function rstats(r) { const m = 1 + .12 * (r.tanks + r.hull) + .1 * r.engine; return { m, a: 36 * (1 + .3 * r.engine) / m, burn: 7, cap: 40 + 32 * (r.tanks - 1) }; }
const landReserve = r => Math.ceil(7 + 1.5 * rstats(r).m);
function fuelEst(D, r) { const s = rstats(r), dv = (2 * D / CFG.TREF + CFG.LAUNCH_SPEED) * 1.12; return Math.ceil(dv * s.burn / s.a); }
const fuelNeedTotal = (D, r) => fuelEst(D, r) + landReserve(r);
const waterEst = () => Math.ceil((CFG.TREF + 28) * CFG.DW_F);
const powerEst = () => Math.ceil((CFG.TREF + 28) * CFG.DP_F + CFG.LAUNCH_POWER);
const Dnear = k => CFG.D0 * Math.pow(CFG.DGROW, k - 1);
const UPG = {
  tank: { name: 'Tank +1', cost: r => ({ metal: 5 + 3 * r.tanks, cells: 0 }), ok: r => r.tanks <= r.hull && r.tanks < 12, why: 'Braucht zuerst ein weiteres Rumpfsegment.', fx: r => '+32 Treibstoffkapazität (jetzt ' + rstats(r).cap + ')' },
  hull: { name: 'Rumpfsegment +1', cost: r => ({ metal: 6 + 3 * r.hull, cells: 0 }), ok: r => r.hull < 12, why: '', fx: r => 'Trägt mehr Tanks und stärkere Triebwerke' },
  engine: { name: 'Triebwerk ' + 'Stufe +1', cost: r => ({ metal: 8 + 5 * r.engine, cells: 2 + r.engine }), ok: r => r.engine < 4 && r.engine < r.hull, why: 'Braucht zuerst ein weiteres Rumpfsegment (oder Maximalstufe erreicht).', fx: r => '+30 % Schub, sparsamer pro Geschwindigkeit' }
};
function planUpgrades(cfg, D) {
  let best = null;
  for (let dh = 0; dh <= 11; dh++) for (let dt = 0; dt <= 11; dt++) for (let de = 0; de <= 4; de++) {
    const c = { tanks: cfg.tanks + dt, hull: cfg.hull + dh, engine: cfg.engine + de };
    if (c.tanks > c.hull + 1 || c.engine > c.hull || c.tanks > 12 || c.hull > 12) continue;
    const need = fuelNeedTotal(D, c); if (need > rstats(c).cap) continue;
    let metal = 0, cells = 0;
    for (let i = 0; i < dt; i++) metal += 5 + 3 * (cfg.tanks + i);
    for (let i = 0; i < dh; i++) metal += 6 + 3 * (cfg.hull + i);
    for (let i = 0; i < de; i++) { metal += 8 + 5 * (cfg.engine + i); cells += 2 + cfg.engine + i; }
    const score = metal + 3 * cells; if (!best || score < best.score) best = { dt, dh, de, metal, cells, score, fuel: need };
  }
  return best;
}

/* ---------- Spielstart ---------- */
function curP() { return G.planets[G.cur]; }
function newGame() {
  const seed = (Math.random() * 1e9) | 0;
  const p = makePlanet({ index: 0, seed, kind: 'balanced', R0: 240, pal: 0, pos: { x: 0, y: 0 }, res: { ice: 38, metal: 38, cells: 13 }, first: true });
  p.modules = [{ type: 'hab' }]; p.padAng = -PI / 2;
  G = {
    seed, time: 0, phase: 'ground', inv: { ice: 3, metal: 5, cells: 1 }, water: 85, power: 80, hull: 72,
    rocket: { tanks: 1, hull: 1, engine: 0, parts: [{ t: 'tank', q: 0 }, { t: 'hull', q: 0 }], qc: 0, fuel: 8, pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, rot: 0, leg: 1, flame: 0 },
    planets: [p], cur: 0, options: null, sel: 0, dest: null, wsTab: 'supply',
    player: { ang: -PI / 2 + .55, dir: 1, walk: 0, t: 0, mine: 0, r: 240, lock: 0, vis: 1, tgt: null },
    parts: [], texts: [], stats: { dist: 0, mined: 0, built: 0 }, trail: [{ x: 0, y: 0 }], paths: [], curPath: [], flight: null, landing: null, launch: null,
    map: false, over: null, warned: {}, stT: 0, sT: 0, mining: false, tutor: 0
  };
  genOptions(); cam.snap = true; renderPlanetTex(p);
  toast('Lauf zu den türkisen Kristallen und halte E, um Eis abzubauen.', 'good', 6000);
}

/* ---------- Ziele erzeugen ---------- */
const KINDS = { metal: 'Metallreich', ice: 'Eisreich', energy: 'Energiereich', mixed: 'Ausgewogen' };
function genRes(num, kind, rnd) {
  const Dn = Dnear(num), u = planUpgrades(G.rocket, Dn) || { metal: 80, cells: 10, fuel: 320 };
  const nIce = Math.ceil(u.fuel / CFG.ICE_FUEL) + 5, nMetal = u.metal + 5, nCells = u.cells + 5;
  const mult = { ice: .9 + rnd() * .3, metal: .9 + rnd() * .3, cells: .9 + rnd() * .3 };
  if (kind === 'ice') mult.ice *= 1.7; if (kind === 'metal') mult.metal *= 1.7; if (kind === 'energy') mult.cells *= 1.8;
  return {
    res: { ice: Math.ceil((nIce * 1.6 + 4) * mult.ice), metal: Math.ceil((nMetal * 1.6 + 6) * mult.metal), cells: Math.ceil((nCells * 1.6 + 2) * mult.cells) },
    mult
  };
}
function genOptions() {
  const k = G.planets.length, O = curP(), rnd = mulberry32(G.seed + k * 977), Dn = Dnear(k);
  const kinds = ['metal', 'energy', 'ice', 'mixed'];
  const kNear = rnd() < .6 ? 'metal' : 'energy'; let kFar = rnd() < .75 ? 'ice' : 'mixed';
  const base = O.padAng, sgn = rnd() < .5 ? -1 : 1;
  const dirs = [base + sgn * (.1 + rnd() * .7), base - sgn * (.5 + rnd() * .7)];
  const Ds = [Dn * (.94 + rnd() * .12), Dn * (1.5 + rnd() * .2)], ks = [kNear, kFar];
  G.options = [0, 1].map(i => {
    let a = dirs[i], pos, tries = 0;
    do { pos = { x: O.pos.x + Math.cos(a) * Ds[i], y: O.pos.y + Math.sin(a) * Ds[i] }; a += .22 * sgn * (i ? -1 : 1); tries++; }
    while (tries < 8 && G.planets.some(p => Math.hypot(p.pos.x - pos.x, p.pos.y - pos.y) < 1400));
    const g = genRes(k + 1, ks[i], rnd), R0 = 190 + rnd() * 150;
    const pl = makePlanet({ index: k, seed: G.seed + k * 131 + i * 7 + 5, kind: ks[i], R0, pal: 1 + Math.floor(rnd() * (PALS.length - 1)), pos, res: g.res });
    pl.mult = g.mult; renderPlanetTex(pl);
    return { planet: pl, D: Ds[i], kind: ks[i], far: !!i };
  });
  G.sel = 0;
}

/* ---------- Hilfen ---------- */
const hasMod = t => curP().modules.some(m => m.type === t);
function modAng(type) {
  const P = curP(), hw = rocketHalfW(G.rocket), R = Math.max(70, P.Rmean);
  const s = { hab: hw + 48, gen: -(hw + 46), rec: hw + 108, drill: -(hw + 108) }[type];
  return P.padAng + s / R;
}
function rocketPose(P, ang, alt) {
  const r = G.rocket, hw = rocketHalfW(r), c = rocketUnitsH(r) * .4, ps = surfAvg(P, ang, hw, 7), rO = ps + CFG.LEG + alt, pr = rO + c;
  const feet = [-1, 1].map(sd => { const a = ang + sd * (hw + 14) / Math.max(60, P.Rmean), rf = surfAt(P, a), da = a - ang; return { x: rf * Math.sin(da), y: rO - rf * Math.cos(da) }; });
  return { pos: { x: P.pos.x + Math.cos(ang) * pr, y: P.pos.y + Math.sin(ang) * pr }, rot: ang + PI / 2, feet, ps, c };
}
function toast(msg, kind, ms) {
  const t = $('#toast'); t.textContent = msg; t.className = kind || ''; t.classList.remove('hidden');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hidden'), ms || 3200);
}
function spawn(x, y, vx, vy, life, size, col, grav) { if (G.parts.length < 600) G.parts.push({ x, y, vx, vy, life, max: life, size, col, grav }); }
function floatText(x, y, txt, col) { G.texts.push({ x, y, txt, col, life: 1.3 }); }
const costStr = c => [c.metal ? c.metal + ' Metall' : '', c.cells ? c.cells + ' Zellen' : ''].filter(Boolean).join(', ') || 'kostenlos';
function missing(c) { const m = Math.max(0, (c.metal || 0) - G.inv.metal), z = Math.max(0, (c.cells || 0) - G.inv.cells); return [m ? m + ' Metall' : '', z ? z + ' Zellen' : ''].filter(Boolean).join(', '); }

/* ---------- Aktualisierung ---------- */
function update(dt) {
  if (!G || overlay || G.over) return;
  G.time += dt;
  lifeSupport(dt);
  switch (G.phase) {
    case 'ground': case 'exit': updateGround(dt); break;
    case 'launch': updateLaunch(dt); break;
    case 'flight': updateFlight(dt); break;
    case 'landing': updateLanding(dt); break;
  }
  if (G.over) return;
  G.planets.forEach(p => { if (updateShape(p, dt)) p.dirty = true; });
  if (G.dest) updateShape(G.dest, dt);
  updateParts(dt); updateCamera(dt);
  cam.shake = Math.max(0, cam.shake - dt * 14);
}
function lifeSupport(dt) {
  const ground = G.phase === 'ground' || G.phase === 'exit';
  let dw = ground ? CFG.DW_G : CFG.DW_F, dp = ground ? CFG.DP_G : CFG.DP_F;
  if (ground) { if (hasMod('hab')) { dw *= .65; dp *= .65; } if (hasMod('rec')) dw *= .6; if (hasMod('gen')) dp *= .6; }
  G.water = Math.max(0, G.water - dw * dt); G.power = Math.max(0, G.power - dp * dt);
  [['water', 'Wasser'], ['power', 'Strom']].forEach(([k, n]) => {
    if (G[k] < 20 && !G.warned[k]) { G.warned[k] = 1; toast(n + ' wird knapp!' + (ground ? ' Werkstatt an der Rakete nutzen.' : ''), 'warn'); Snd.bad(); }
    if (G[k] > 30) G.warned[k] = 0;
  });
  if (G.water <= 0) endGame('thirst'); else if (G.power <= 0) endGame('power');
}

function findInteract() {
  const P = curP(), pl = G.player, R = Math.max(60, pl.r); let best = null, bd = 1e9;
  P.deposits.forEach(d => { if (d.left <= 0) return; const dd = Math.abs(angDiff(pl.ang, d.ang)) * R; if (dd < 42 && dd < bd) { bd = dd; best = { kind: 'dep', d }; } });
  if (best) return best;
  const hw = rocketHalfW(G.rocket), dr = Math.abs(angDiff(pl.ang, P.padAng)) * R;
  if (dr < hw + 34) return { kind: 'rocket' };
  for (const m of P.modules) { if (Math.abs(angDiff(pl.ang, modAng(m.type))) * R < 34) return { kind: 'mod', m }; }
  return null;
}

function updateGround(dt) {
  const P = curP(), pl = G.player, R = Math.max(60, pl.r);
  pl.t += dt;
  if (pl.lock > 0) { pl.lock -= dt; }
  const mv = pl.lock > 0 ? (G.phase === 'exit' ? 1 : 0) : (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (G.phase === 'exit' && pl.lock <= 0) G.phase = 'ground';
  const tgt = G.phase === 'ground' ? findInteract() : null; pl.tgt = tgt;
  if (mv) { pl.dir = mv; pl.walk += dt * 9; pl.ang += mv * 92 * dt / R; pl.mine = 0; } else pl.walk = 0;
  pl.r += (surfAvg(P, pl.ang, 10, 3) - pl.r) * Math.min(1, dt * 14);
  // Interaktion
  const edge = input.actEdge; input.actEdge = false;
  pl.mining = false;
  if (tgt && !mv && G.phase === 'ground') {
    if (tgt.kind === 'dep') {
      if (input.act) {
        pl.mining = true; const mt = hasMod('drill') ? .5 : .8; pl.mine += dt / mt;
        if (Math.random() < dt * 14) { const p = depWorld(tgt.d); spawn(p.x, p.y, (Math.random() - .5) * 60, (Math.random() - .5) * 60, .5, 3, P.pal.base[2], true); }
        if (pl.mine >= 1) { pl.mine = 0; mineHit(P, tgt.d); }
      } else pl.mine = 0;
    } else if (edge) openWorkshop(tgt.kind === 'mod' ? 'base' : (G.wsTab || 'supply'));
  } else if (!mv) pl.mine = 0;
  // Planet erschöpft / gestrandet
  G.sT += dt;
  if (G.sT > 1) { G.sT = 0; checkStranded(); }
  if (G.strandTimer > 0) { G.strandTimer -= dt; if (G.strandTimer <= 0) endGame('stranded'); }
  Snd.thrust(0);
}
function depWorld(d) { const P = curP(), r = surfAt(P, d.ang); return { x: P.pos.x + Math.cos(d.ang) * r, y: P.pos.y + Math.sin(d.ang) * r }; }
function mineHit(P, d) {
  const base = { ice: 2, metal: 2, cells: 1 }[d.type]; let y = base;
  if (hasMod('drill')) y += d.type === 'cells' ? (Math.random() < .5 ? 1 : 0) : 1;
  const key = d.type; G.inv[key] += y; d.left--; P.done++; G.stats.mined++;
  addCarve(P, d.ang, 4.6, 26); P.shrinkT = Math.min(1, P.done / P.total);
  const w = depWorld(d), nm = { ice: 'Eis', metal: 'Metall', cells: 'Zelle' }[d.type], col = { ice: '#7ef5e0', metal: '#cfc9de', cells: '#f4ff7a' }[d.type];
  floatText(w.x, w.y - 30, '+' + y + ' ' + nm + (y > 1 && d.type === 'cells' ? 'n' : ''), col);
  for (let i = 0; i < 9; i++) {
    const a = d.ang + (Math.random() - .5) * .25, sp = 50 + Math.random() * 90, c = Math.random() < .3 ? col : P.pal.base[1 + (Math.random() * 3 | 0)];
    spawn(w.x, w.y, Math.cos(a) * sp + (Math.random() - .5) * 40, Math.sin(a) * sp + (Math.random() - .5) * 40, 1.1, 4 + (Math.random() * 4 | 0), c, true);
  }
  cam.shake = Math.max(cam.shake, 1.4); Snd.mine();
  if (d.left <= 0) { floatText(w.x, w.y - 52, 'Vorkommen erschöpft', '#ffb454'); }
}
function checkStranded() {
  if (G.strandTimer > 0 || G.phase !== 'ground') return;
  const P = curP(); if (P.deposits.some(d => d.left > 0)) return;
  if (!G.warned.exh) { G.warned.exh = 1; toast('Der Planet ist leer gebaut. Nutze die Vorräte für den Start!', 'warn', 5000); }
  const best = G.options.some(o => planFor(o, true).ok);
  if (!best) { G.strandTimer = 3; toast('Alle nutzbaren Vorräte sind verbraucht – kein Start mehr möglich.', 'warn', 3500); }
}
/* Ob ein Ziel mit Bestand + Rückgewinnung noch erreichbar wäre */
function planFor(opt, withRefund) {
  const r = G.rocket, D = opt.D; let avM = G.inv.metal, avC = G.inv.cells, avI = G.inv.ice;
  if (withRefund) curP().modules.forEach(m => { const c = MOD[m.type].cost; avM += Math.floor(c.metal * .6); avC += Math.floor(c.cells * .6); });
  const u = planUpgrades(r, D); if (!u) return { ok: false, u: null, miss: {} };
  const c2 = { tanks: r.tanks + u.dt, hull: r.hull + u.dh, engine: r.engine + u.de };
  const iceFuel = Math.max(0, Math.ceil((fuelNeedTotal(D, c2) - r.fuel) / CFG.ICE_FUEL));
  const iceW = Math.max(0, Math.ceil((waterEst() - G.water) / CFG.ICE_WATER));
  const cellP = Math.max(0, Math.ceil((powerEst() - G.power) / CFG.CELL_POWER));
  const metalH = Math.max(0, Math.ceil((40 - G.hull) / CFG.METAL_HULL));
  const need = { ice: iceFuel + iceW, metal: u.metal + metalH, cells: u.cells + cellP };
  const miss = { ice: Math.max(0, need.ice - avI), metal: Math.max(0, need.metal - avM), cells: Math.max(0, need.cells - avC) };
  return { ok: !miss.ice && !miss.metal && !miss.cells, u, need, miss };
}

/* ---------- Start ---------- */
function launchCheck(opt) {
  const r = G.rocket, res = [];
  if (G.hull < 25) res.push('Rumpf zu beschädigt (mind. 25 %).');
  if (G.power < CFG.LAUNCH_POWER + 2) res.push('Zu wenig Strom für den Start (' + CFG.LAUNCH_POWER + ').');
  if (r.fuel - landReserve(r) < 12) res.push('Zu wenig Treibstoff: Landereserve ' + landReserve(r) + ' plus Startschub nötig.');
  return res;
}
function startLaunch() {
  const opt = G.options[G.sel]; if (launchCheck(opt).length) return;
  G.dest = opt.planet; G.options = null; G.power -= CFG.LAUNCH_POWER;
  const P = curP(), pose = rocketPose(P, P.padAng, 0), r = G.rocket;
  r.pos = pose.pos; r.rot = pose.rot; r.vel = { x: 0, y: 0 }; r.leg = 1; r.flame = 0;
  G.phase = 'launch'; G.launch = { t: 0, stage: 'ignite', alt: 0, ang: P.padAng }; G.flight = { t: 0, inZone: false, lastPt: { ...r.pos }, lostT: 0 };
  G.curPath = [{ x: P.pos.x, y: P.pos.y }]; G.player.vis = 0; G.map = false;
  setOverlay(null); Snd.build(); toast('Zündung…', '', 1500);
}
function updateLaunch(dt) {
  const r = G.rocket, la = G.launch, P = curP(), s = rstats(r), up = { x: Math.cos(la.ang), y: Math.sin(la.ang) };
  la.t += dt;
  if (la.stage === 'ignite') {
    const pose = rocketPose(P, la.ang, 0); r.pos = pose.pos; r.rot = pose.rot; r.flame = clamp(la.t / 1.2, 0, 1); cam.shake = Math.max(cam.shake, r.flame * 1.6);
    Snd.thrust(r.flame * .8);
    if (Math.random() < .8) { const dx = (Math.random() - .5) * 60, tx = -up.y, ty = up.x; spawn(P.pos.x + up.x * (pose.ps + 4) + tx * dx, P.pos.y + up.y * (pose.ps + 4) + ty * dx, tx * dx * 2 + up.x * 20, ty * dx * 2 + up.y * 20, 1.2, 6, '#caa88a', false); }
    if (la.t >= 1.6) { la.stage = 'lift'; la.t = 0; }
    return;
  }
  // Aufstieg
  r.flame = 1; r.leg = Math.max(0, r.leg - dt * .8);
  const sp = Math.hypot(r.vel.x, r.vel.y);
  if (sp < CFG.LAUNCH_SPEED) { r.vel.x += up.x * s.a * dt; r.vel.y += up.y * s.a * dt; r.fuel = Math.max(0, r.fuel - s.burn * dt); } else r.flame = Math.max(0, r.flame - dt * 3);
  r.pos.x += r.vel.x * dt; r.pos.y += r.vel.y * dt; G.stats.dist += Math.hypot(r.vel.x, r.vel.y) * dt;
  exhaust(dt, r.flame); Snd.thrust(r.flame * .6);
  const alt = Math.hypot(r.pos.x - P.pos.x, r.pos.y - P.pos.y) - P.Rmean;
  if (alt > 360 && la.t > 2) { G.phase = 'flight'; G.launch = null; toast('Du steuerst: ◀ ▶ drehen · Leertaste Schub · ▼ Bremse', 'good', 5000); }
}
function exhaust(dt, level) {
  if (level < .1) return; const r = G.rocket, c = rocketUnitsH(r) * .4, a = r.rot + PI / 2;
  const down = { x: -Math.sin(r.rot), y: Math.cos(r.rot) }, nozzle = { x: r.pos.x + down.x * c, y: r.pos.y + down.y * c };
  if (Math.random() < dt * 40 * level) spawn(nozzle.x + (Math.random() - .5) * 8, nozzle.y + (Math.random() - .5) * 8, down.x * 80 + r.vel.x + (Math.random() - .5) * 30, down.y * 80 + r.vel.y + (Math.random() - .5) * 30, .6, 5, Math.random() < .5 ? '#ffb347' : '#8a7a8e', false);
}

/* ---------- Flug ---------- */
function zoneR(D) { return D.R0 * 1.05 + 380 + 60 * (G.planets.length - 1); }
function updateFlight(dt) {
  const r = G.rocket, f = G.flight, s = rstats(r), D = G.dest, reserve = landReserve(r); f.t += dt;
  const turn = (input.right ? 1 : 0) - (input.left ? 1 : 0); r.rot += turn * 2.5 * dt / (.8 + .2 * s.m);
  const usable = r.fuel - reserve; let thr = 0; f.note = '';
  if (input.thrust && usable > 0) {
    r.vel.x += Math.sin(r.rot) * s.a * dt; r.vel.y -= Math.cos(r.rot) * s.a * dt; r.fuel -= s.burn * dt; thr = 1;
  } else if (input.brake && usable > 0) {
    const sp = Math.hypot(r.vel.x, r.vel.y);
    if (sp > .2) { const dv = Math.min(sp, s.a * .7 * dt); r.vel.x -= r.vel.x / sp * dv; r.vel.y -= r.vel.y / sp * dv; r.fuel -= s.burn * .8 * (dv / (s.a * .7 * dt)) * dt; thr = .4;
      if (Math.random() < dt * 30) { const k = 20 / sp; spawn(r.pos.x + r.vel.x * k, r.pos.y + r.vel.y * k, r.vel.x * .3, r.vel.y * .3, .5, 4, '#cfe', false); } }
  } else if ((input.thrust || input.brake) && usable <= 0) f.note = 'Landereserve gesperrt – kein Schub mehr';
  r.fuel = Math.max(0, r.fuel); r.flame += ((input.brake && !input.thrust ? 0 : thr) - r.flame) * Math.min(1, dt * 10);
  Snd.thrust(thr * .5);
  r.pos.x += r.vel.x * dt; r.pos.y += r.vel.y * dt;
  const sp = Math.hypot(r.vel.x, r.vel.y); G.stats.dist += sp * dt; if (thr) exhaust(dt, r.flame);
  if (Math.hypot(r.pos.x - f.lastPt.x, r.pos.y - f.lastPt.y) > 80) { G.curPath.push({ x: r.pos.x, y: r.pos.y }); f.lastPt = { x: r.pos.x, y: r.pos.y }; }
  // Ziel
  const dx = r.pos.x - D.pos.x, dy = r.pos.y - D.pos.y, dist = Math.hypot(dx, dy), zone = zoneR(D); f.dist = dist; f.zone = zone;
  if (dist < zone) {
    if (sp <= CFG.VCAP) { capture(); return; }
    f.inZone = true; f.note = 'Zu schnell für den Orbit! Limit ' + CFG.VCAP + ' – bremsen oder wenden.';
  } else if (f.inZone) { f.inZone = false; toast('Zielorbit verfehlt – wenden und neu anfliegen!', 'warn', 3500); Snd.bad(); }
  if (dist < zone * 1.5 && !f.inZone && sp > CFG.VCAP * 1.6) f.note = 'Tempo drosseln – Orbit-Limit ' + CFG.VCAP;
  // Kollisionen
  const bodies = G.planets.concat([D]);
  for (const P of bodies) {
    if (P === curP() && f.t < 6) continue;
    const ex = r.pos.x - P.pos.x, ey = r.pos.y - P.pos.y, d = Math.hypot(ex, ey), rr = P.Rmean + 14;
    if (d < rr) {
      if (sp > 110) { endGame('crash'); return; }
      const nx = ex / d, ny = ey / d, vn = r.vel.x * nx + r.vel.y * ny;
      if (vn < 0) { r.vel.x -= 1.4 * vn * nx; r.vel.y -= 1.4 * vn * ny; }
      r.pos.x = P.pos.x + nx * (rr + 2); r.pos.y = P.pos.y + ny * (rr + 2);
      G.hull = Math.max(0, G.hull - Math.min(60, 10 + sp * .5)); cam.shake = 6; Snd.bad(); toast('Kollision! Rumpf beschädigt.', 'warn');
      if (G.hull <= 0) { endGame('hull'); return; }
    }
  }
  // Verloren?
  f.chk = (f.chk || 0) + dt;
  if (f.chk > .5) {
    f.chk = 0;
    if (usable < .3 && !(input.thrust || input.brake)) {
      let ok = false;
      if (dist < zone) ok = sp <= CFG.VCAP;
      else if (sp > .5) { const t = -(dx * r.vel.x + dy * r.vel.y) / (sp * sp); if (t > 0) { const mx = dx + r.vel.x * t, my = dy + r.vel.y * t; ok = Math.hypot(mx, my) < zone * .97 && sp <= CFG.VCAP; } }
      f.lostT = ok ? 0 : f.lostT + .5;
      if (f.lostT >= 2) { endGame('lost'); return; }
      if (!ok) f.note = 'Kein Treibstoff mehr – Ziel nicht erreichbar!';
    } else f.lostT = 0;
  }
  if (usable < 4 && !f.note) f.note = 'Treibstoff fast bei der Landereserve';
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
function capture() {
  const r = G.rocket, D = G.dest, f = G.flight, arr = Math.atan2(r.pos.y - D.pos.y, r.pos.x - D.pos.x);
  D.padAng = pickPad(D, arr); G.paths.push(G.curPath); G.curPath = [];
  G.planets.push(D); G.cur = G.planets.length - 1; G.dest = null; G.trail.push({ x: D.pos.x, y: D.pos.y });
  G.phase = 'landing'; r.vel = { x: 0, y: 0 }; r.flame = 0;
  G.landing = { stage: 'align', t: 0, p0: { x: r.pos.x, y: r.pos.y }, rot0: r.rot, alt: 300, vr: 0, pulse: 0, cool: 0, leg: 0, fuel0: r.fuel };
  toast('Orbit erreicht – Autopilot übernimmt.', 'good', 3000); Snd.ok(); G.map = false;
}
function updateLanding(dt) {
  const r = G.rocket, la = G.landing, P = curP(), s = rstats(r), a = P.padAng, A0 = 300;
  la.t += dt;
  if (la.stage === 'align') {
    const T = 2.6, k = smooth(la.t / T), pose = rocketPose(P, a, A0);
    r.pos.x = lerp(la.p0.x, pose.pos.x, k); r.pos.y = lerp(la.p0.y, pose.pos.y, k); r.rot = lerpAng(la.rot0, pose.rot, k);
    if (Math.random() < dt * 14 && k < .98) { const side = Math.random() < .5 ? -1 : 1, cs = Math.cos(r.rot), sn = Math.sin(r.rot); spawn(r.pos.x + cs * 18 * side, r.pos.y + sn * 18 * side, cs * 40 * side, sn * 40 * side, .5, 3, '#e8f6ff', false); }
    if (la.t >= T) { la.stage = 'descend'; la.t = 0; }
    return;
  }
  if (la.stage === 'descend') {
    const vt = clamp(Math.sqrt(2 * 22 * Math.max(la.alt - 2, 0)) * .8, 3.5, 30); la.vr += 9 * dt; let thr = 0;
    if (la.pulse > 0) {
      if (la.vr <= vt * .6) la.pulse = 0; else { la.pulse -= dt; la.vr -= 62 * dt; r.fuel = Math.max(0, r.fuel - s.burn * .5 * dt); thr = 1; }
    } else { la.cool -= dt; if (la.vr > vt + 3 && la.cool <= 0) { la.pulse = .3; la.cool = .12; } }
    r.flame += (thr * .8 - r.flame) * Math.min(1, dt * 18); Snd.thrust(thr * .4);
    la.alt -= la.vr * dt; la.leg = smooth((110 - la.alt) / 80);
    const pose = rocketPose(P, a, Math.max(0, la.alt)); r.pos = pose.pos; r.rot = pose.rot; r.leg = la.leg; la.feet = pose.feet;
    if (thr) exhaust(dt, r.flame);
    if (la.alt <= 0) {
      Snd.thrust(0);
      if (la.vr > 12) { endGame('crash'); return; }
      la.stage = 'touch'; la.t = 0; r.flame = 0; r.leg = 1; cam.shake = 5; Snd.land();
      const sp = P.pos, ps = pose.ps;
      for (let i = 0; i < 26; i++) { const sd = i % 2 ? 1 : -1, tx = -Math.sin(a), ty = Math.cos(a); spawn(sp.x + Math.cos(a) * (ps + 6), sp.y + Math.sin(a) * (ps + 6), tx * sd * (40 + Math.random() * 90), ty * sd * (40 + Math.random() * 90) + Math.cos(a) * 20, 1.4, 6, '#b99b83', false); }
      // Verschleiß
      const wear = 5 + (G.trail.length > 1 ? Math.hypot(P.pos.x - G.trail[G.trail.length - 2].x, P.pos.y - G.trail[G.trail.length - 2].y) / 700 : 0);
      G.hull = Math.max(8, G.hull - wear);
    }
    return;
  }
  if (la.stage === 'touch') {
    const pose = rocketPose(P, a, 0); r.pos = pose.pos; r.rot = pose.rot;
    if (la.t > 1.1) {
      G.phase = 'exit'; G.landing = null; const pl = G.player; pl.ang = a; pl.dir = 1; pl.vis = 1; pl.lock = 1.2; pl.r = surfAt(P, a);
      pl.ang = a - 0.0; G.stats.planets = G.planets.length; genOptions(); G.wsTab = 'supply'; G.warned = {}; G.strandTimer = 0;
      P.modules = [{ type: 'hab' }]; P.landed = true;
      toast('Gelandet auf ' + P.name + '. Neue Ziele in der Werkstatt.', 'good', 4500);
    }
  }
}

/* ---------- Partikel ---------- */
function updateParts(dt) {
  const P = G.planets[G.cur];
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i]; p.life -= dt; if (p.life <= 0) { G.parts.splice(i, 1); continue; }
    if (p.grav && P) { const dx = P.pos.x - p.x, dy = P.pos.y - p.y, d = Math.hypot(dx, dy) || 1; p.vx += dx / d * 150 * dt; p.vy += dy / d * 150 * dt; if (d < P.Rcore * .6) { G.parts.splice(i, 1); continue; } }
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  for (let i = G.texts.length - 1; i >= 0; i--) { const t = G.texts[i]; t.life -= dt; t.y -= 22 * dt; if (t.life <= 0) G.texts.splice(i, 1); }
}

/* ---------- Kamera ---------- */
function groundZoom(P) { const rh = rocketUnitsH(G.rocket), ext = Math.max(P.Rmean, P.R0 * .55) + rh * .85 + 40; return clamp(.4 * Math.min(W, H) / ext, .22, 2.2); }
function camGoal() {
  const r = G.rocket, P = curP();
  if (G.map) {
    const pts = G.planets.map(p => p.pos).concat([r.pos]); if (G.dest) pts.push(G.dest.pos);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; pts.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
    const sx = Math.max(800, x1 - x0 + 700), sy = Math.max(800, y1 - y0 + 700);
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.min(W * .9 / sx, H * .8 / sy) };
  }
  if (G.phase === 'ground' || G.phase === 'exit') return { x: P.pos.x, y: P.pos.y, z: groundZoom(P) };
  let near = P, tgt = null; const rh = rocketUnitsH(r);
  if (G.phase !== 'landing' && G.dest) { const D = G.dest; tgt = D; const dO = Math.hypot(r.pos.x - P.pos.x, r.pos.y - P.pos.y) - P.Rmean, dD = Math.hypot(r.pos.x - D.pos.x, r.pos.y - D.pos.y) - D.Rmean; near = dO < dD ? P : D; }
  const dist = Math.hypot(r.pos.x - near.pos.x, r.pos.y - near.pos.y), zG = groundZoom(near), zN = Math.min(zG, .4 * Math.min(W, H) / (dist + rh * .6 + 30));
  if (!tgt) return { x: near.pos.x, y: near.pos.y, z: zN };
  const w = smooth((dist - near.Rmean - 500) / 1500), dx = Math.abs(r.pos.x - tgt.pos.x), dy = Math.abs(r.pos.y - tgt.pos.y), pad = tgt.Rmean + 220;
  const zO = clamp(Math.min(W * .44 / (dx / 2 + pad), H * .38 / (dy / 2 + pad)), .03, 1.2);
  const mx = (r.pos.x + tgt.pos.x) / 2, my = (r.pos.y + tgt.pos.y) / 2;
  return { x: lerp(near.pos.x, mx, w), y: lerp(near.pos.y, my, w), z: Math.exp(lerp(Math.log(zN), Math.log(zO), w)) };
}
function updateCamera(dt) {
  const g = camGoal();
  if (cam.snap) { cam.x = g.x; cam.y = g.y; cam.zoom = g.z; cam.snap = false; return; }
  const k = 1 - Math.exp(-dt * 5), kz = 1 - Math.exp(-dt * 3.2);
  cam.x += (g.x - cam.x) * k; cam.y += (g.y - cam.y) * k; cam.zoom = Math.exp(Math.log(cam.zoom) + (Math.log(g.z) - Math.log(cam.zoom)) * kz);
}

/* ---------- Ende ---------- */
const REASONS = {
  thirst: ['Verdurstet', 'Das Trinkwasser ist aufgebraucht. Ohne Wasser hält die Lebenserhaltung nicht durch.'],
  power: ['Lebenserhaltung ausgefallen', 'Die Energie ist leer. Basis und Raketensysteme sind ausgefallen.'],
  stranded: ['Auf dem Planeten zurückgeblieben', 'Alle nutzbaren Vorräte sind verbraucht, und es lässt sich keine startfähige Rakete mehr fertigstellen.'],
  lost: ['Im All verloren', 'Der Treibstoff reicht nicht mehr, um das Ziel zu erreichen – die Rakete treibt ins Leere.'],
  crash: ['Zerschellt', 'Die Rakete ist zu schnell auf einen Planeten getroffen.'],
  hull: ['Rumpfbruch', 'Der Rumpf hat die Belastung nicht überstanden.']
};
const calcScore = () => Math.round((G.planets.length - 1) * 1000 + G.stats.dist / 10 + G.stats.mined * 5 + G.stats.built * 100);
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
  const res = await lfApi({ name, score: G.finalScore, planets: G.planets.length, dist: Math.round(G.stats.dist) });
  if (res && res.err) { $('#overTop').innerHTML = '<p class="msg">' + res.err + '</p>'; b.disabled = false; b.textContent = 'Erneut versuchen'; return; }
  renderTop($('#overTop'), res, name); b.textContent = res ? 'Eingetragen ✓' : 'Nicht erreichbar'; b.disabled = !!res ? true : false;
}
async function showScores() { setOverlay('scores'); $('#scoresTop').textContent = 'Lade…'; renderTop($('#scoresTop'), await lfApi(null), store.get('name', '')); }
function endGame(key) {
  if (G.over) return; G.over = key; Snd.thrust(0); Snd.bad();
  const reached = G.planets.length, dist = Math.round(G.stats.dist), score = calcScore(); G.finalScore = score; const best = store.get('best', { planets: 0, dist: 0, runs: 0, score: 0 });
  const rec = [reached > best.planets ? 'Neuer Bestwert: Planeten' : '', dist > best.dist ? 'Neuer Bestwert: Distanz' : '', score > (best.score || 0) ? 'Neuer Bestwert: Punkte' : ''].filter(Boolean);
  const nb = { planets: Math.max(best.planets, reached), dist: Math.max(best.dist, dist), score: Math.max(best.score || 0, score), runs: best.runs + 1 }; store.set('best', nb);
  $('#overTitle').textContent = REASONS[key][0]; $('#overReason').textContent = REASONS[key][1];
  $('#overStats').innerHTML = `<div><b>${fmt(score)}</b><span>Punkte</span></div><div><b>${reached}</b><span>Erreichte Planeten</span></div><div><b>${fmt(dist)} km</b><span>Zurückgelegte Distanz</span></div><div><b>${fmt(nb.score)}</b><span>Bestwert Punkte</span></div>`;
  $('#overRecord').textContent = rec.join(' · '); $('#overName').value = store.get('name', ''); $('#overTop').innerHTML = ''; const sb = $('#oSubmit'); sb.disabled = false; sb.textContent = 'In Bestenliste eintragen';
  setTimeout(() => { if (G && G.over) setOverlay('over'); }, 900);
  setOverlay(null, true);
}

/* ---------- Darstellung ---------- */
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
}
function drawBg() {
  const w = cv.width, h = cv.height; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true;
  const s = Math.max(w / bg.neb.width, h / bg.neb.height); ctx.drawImage(bg.neb, 0, 0, bg.neb.width * s, bg.neb.height * s);
  ctx.imageSmoothingEnabled = false;
  const cx = G ? cam.x : performance.now() * .004, cy = G ? cam.y : 0, z = G ? cam.zoom : .6;
  [[bg.t1, .05], [bg.t2, .11], [bg.t3, .2]].forEach(([t, f]) => {
    const sz = t.width * dpr, ox = -((cx * z * f * dpr) % sz + sz) % sz, oy = -((cy * z * f * dpr) % sz + sz) % sz;
    for (let x = ox - sz; x < w; x += sz) for (let y = oy - sz; y < h; y += sz) ctx.drawImage(t, x, y, sz, sz);
  });
}
function drawPlanet(P, z) {
  if (P.dirty) renderPlanetTex(P); const S = P.tex.S * TEX_T;
  ctx.imageSmoothingEnabled = z < .45; ctx.drawImage(P.tex.canvas, P.pos.x - S / 2, P.pos.y - S / 2, S, S);
}
function drawRocketAt(r, pos, rot, o) {
  const H2 = rocketUnitsH(r), c = H2 * .4; ctx.save(); ctx.translate(pos.x, pos.y); ctx.rotate(rot); if (o.icon > 1) ctx.scale(o.icon, o.icon); ctx.translate(0, c);
  if (o.flame > 0) drawFlame(ctx, r, o.flame, G ? G.time : 0);
  if (o.leg > 0) drawLegs(ctx, r, o.leg, o.feet);
  drawRocketBody(ctx, r); ctx.restore();
}
function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); drawBg();
  if (!G) { drawMenuScene(); return; }
  const sc = cam.zoom * dpr, shx = (Math.random() - .5) * cam.shake * dpr, shy = (Math.random() - .5) * cam.shake * dpr;
  ctx.setTransform(sc, 0, 0, sc, cv.width / 2 - cam.x * sc + shx, cv.height / 2 - cam.y * sc + shy);
  const z = cam.zoom, P = curP(), r = G.rocket, inView = (p, rad) => Math.abs(p.x - cam.x) - rad < W / 2 / z && Math.abs(p.y - cam.y) - rad < H / 2 / z;
  // Route
  ctx.lineWidth = 2 / z; ctx.strokeStyle = 'rgba(255,200,140,.28)'; ctx.setLineDash([10 / z, 12 / z]);
  G.paths.concat([G.curPath]).forEach((pts, i) => { if (pts.length < 1) return; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); pts.forEach(p => ctx.lineTo(p.x, p.y)); if (i < G.paths.length && G.trail[i + 1]) ctx.lineTo(G.trail[i + 1].x, G.trail[i + 1].y); else if (G.phase === 'flight' || G.phase === 'launch') ctx.lineTo(r.pos.x, r.pos.y); ctx.stroke(); });
  ctx.setLineDash([]);
  const bodies = G.planets.slice(); if (G.dest) bodies.push(G.dest);
  bodies.forEach(B => { if (B.Rmean * z > 4 && inView(B.pos, B.Rmean * 1.2)) drawPlanet(B, z); });
  // Zielzone
  if (G.dest && G.phase === 'flight') {
    const D = G.dest; ctx.lineWidth = 2 / z; ctx.setLineDash([16 / z, 12 / z]); ctx.strokeStyle = 'rgba(255,180,84,.55)'; ctx.beginPath(); ctx.arc(D.pos.x, D.pos.y, zoneR(D), 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,180,84,.3)'; ctx.beginPath(); ctx.moveTo(r.pos.x, r.pos.y); ctx.lineTo(D.pos.x, D.pos.y); ctx.stroke();
    const sp = Math.hypot(r.vel.x, r.vel.y); if (sp > 1) { ctx.strokeStyle = 'rgba(67,224,200,.7)'; ctx.setLineDash([8 / z, 8 / z]); ctx.beginPath(); ctx.moveTo(r.pos.x, r.pos.y); ctx.lineTo(r.pos.x + r.vel.x * 6, r.pos.y + r.vel.y * 6); ctx.stroke(); ctx.setLineDash([]); }
  }
  // Oberflächenobjekte des aktuellen Planeten
  if (P.Rmean * z > 20) {
    P.deposits.forEach(d => { if (d.left <= 0) return; const rr = surfAt(P, d.ang) - 2; ctx.save(); ctx.translate(P.pos.x + Math.cos(d.ang) * rr, P.pos.y + Math.sin(d.ang) * rr); ctx.rotate(d.ang + PI / 2); drawDeposit(ctx, d, G.time); ctx.restore(); });
    P.modules.forEach(m => { const a = modAng(m.type), rr = surfAvg(P, a, 18, 5) - 1; ctx.save(); ctx.translate(P.pos.x + Math.cos(a) * rr, P.pos.y + Math.sin(a) * rr); ctx.rotate(a + PI / 2); drawModule(ctx, m.type, G.time, m.type === 'drill' && G.player.mining); ctx.restore(); });
  }
  // Rakete
  const icon = Math.max(1, 30 / (rocketUnitsH(r) * z));
  if (G.phase === 'ground' || G.phase === 'exit') { const pose = rocketPose(P, P.padAng, 0); drawRocketAt(r, pose.pos, pose.rot, { leg: 1, feet: pose.feet, flame: 0, icon: 1 }); }
  else if (G.phase === 'landing') drawRocketAt(r, r.pos, r.rot, { leg: r.leg, feet: G.landing.feet, flame: r.flame, icon });
  else drawRocketAt(r, r.pos, r.rot, { leg: r.leg, feet: G.phase === 'launch' ? rocketPose(curP(), G.launch.ang, Math.max(0, Math.hypot(r.pos.x - P.pos.x, r.pos.y - P.pos.y) - P.Rmean - 10 - rocketUnitsH(r) * .4)).feet : null, flame: r.flame, icon });
  // Figur
  if (G.player.vis && (G.phase === 'ground' || G.phase === 'exit') && P.Rmean * z > 20) {
    const pl = G.player; ctx.save(); ctx.translate(P.pos.x + Math.cos(pl.ang) * pl.r, P.pos.y + Math.sin(pl.ang) * pl.r); ctx.rotate(pl.ang + PI / 2);
    const fr = pl.walk ? (Math.floor(pl.walk) % 2 ? 'w1' : 'w2') : 'idle', dir = pl.dir;
    if (pl.mining) { ctx.save(); ctx.scale(dir, 1); const sw = Math.sin(pl.t * 18) * .7 - .6; ctx.translate(8, -16); ctx.rotate(sw); ctx.fillStyle = '#6c5d58'; ctx.fillRect(0, -2, 14, 3); ctx.fillStyle = '#cfc9de'; ctx.fillRect(10, -7, 4, 11); ctx.restore(); }
    drawAstro(ctx, fr, dir); ctx.restore();
  }
  // Partikel
  G.parts.forEach(p => { ctx.globalAlpha = clamp(p.life / p.max * 1.4, 0, 1); ctx.fillStyle = p.col; const s = p.size * (.5 + .5 * p.life / p.max); ctx.fillRect(Math.round(p.x / 2) * 2 - s / 2, Math.round(p.y / 2) * 2 - s / 2, s, s); }); ctx.globalAlpha = 1;
  // Bildschirmraum
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (G.phase === 'ground' && G.player.mining && G.player.tgt && G.player.tgt.kind === 'dep') {
    const w = depWorld(G.player.tgt.d), sx = W / 2 + (w.x - cam.x) * z, sy = H / 2 + (w.y - cam.y) * z - 54 * z; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.arc(sx, sy, 14, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#ffb454'; ctx.beginPath(); ctx.arc(sx, sy, 14, -PI / 2, -PI / 2 + TAU * G.player.mine); ctx.stroke();
  }
  G.texts.forEach(t => { const sx = W / 2 + (t.x - cam.x) * z, sy = H / 2 + (t.y - cam.y) * z; ctx.globalAlpha = clamp(t.life, 0, 1); ctx.font = 'bold 14px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#12062b'; ctx.fillText(t.txt, sx + 1, sy + 1); ctx.fillStyle = t.col; ctx.fillText(t.txt, sx, sy); }); ctx.globalAlpha = 1;
  // Markierungen kleiner Welten
  G.planets.concat(G.dest ? [G.dest] : []).forEach((B, i) => {
    const sr = B.Rmean * z; if (sr > 7) return; const sx = W / 2 + (B.pos.x - cam.x) * z, sy = H / 2 + (B.pos.y - cam.y) * z; if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) return;
    const isT = B === G.dest; ctx.strokeStyle = isT ? '#ffb454' : 'rgba(241,231,255,.7)'; ctx.fillStyle = isT ? '#ffb454' : B.pal.base[2]; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(sx, sy, 8, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(sx, sy, 3.2, 0, TAU); ctx.fill();
    ctx.font = '11px "Trebuchet MS",sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(241,231,255,.8)'; ctx.fillText((isT ? 'Ziel · ' : 'Welt ' + (G.planets.indexOf(B) + 1) + ' · ') + B.name, sx + 13, sy + 4);
  });
}
function drawMenuScene() {
  if (!menuPlanet) { menuPlanet = makePlanet({ index: 0, seed: 424242, kind: 'balanced', R0: 240, pal: 0, pos: { x: 0, y: 0 }, res: { ice: 38, metal: 38, cells: 13 }, first: true }); menuPlanet.shrinkT = menuPlanet.shrink = .55; recomputeShape(menuPlanet); renderPlanetTex(menuPlanet); }
  const t = performance.now() / 1000, z = Math.min(W, H) / 900 * 1.25 + .1, sc = z * dpr, cx = cv.width * (W > 760 ? .72 : .5), cy = cv.height * (W > 760 ? .52 : .78);
  ctx.setTransform(sc, 0, 0, sc, cx, cy); ctx.save(); ctx.rotate(Math.sin(t * .2) * .05); drawPlanet(menuPlanet, 1);
  const P = menuPlanet, a = -PI / 2, rr = surfAvg(P, a, 24, 7);
  ctx.save(); ctx.translate(Math.cos(a) * (rr + CFG.LEG), Math.sin(a) * (rr + CFG.LEG)); ctx.rotate(a + PI / 2); drawFlame(ctx, menuRocket, 0, 0); drawLegs(ctx, menuRocket, 1, null); drawRocketBody(ctx, menuRocket); ctx.restore();
  const ha = a + .5, hr = surfAvg(P, ha, 18, 5); ctx.save(); ctx.translate(Math.cos(ha) * hr, Math.sin(ha) * hr); ctx.rotate(ha + PI / 2); drawModule(ctx, 'hab', t, false); ctx.restore();
  const pa = a - .38 + Math.sin(t * .6) * .05; ctx.save(); ctx.translate(Math.cos(pa) * (surfAt(P, pa)), Math.sin(pa) * surfAt(P, pa)); ctx.rotate(pa + PI / 2); drawAstro(ctx, 'idle', -1); ctx.restore(); ctx.restore();
}

/* ---------- HUD ---------- */
const navCtx = $('#nav').getContext('2d');
function setBar(id, v, max, low) { const m = $(id); m.querySelector('i').style.width = clamp(v / max * 100, 0, 100) + '%'; m.querySelector('b').textContent = Math.round(v); m.classList.toggle('low', v < low); }
function updateHud() {
  if (!G) return; const r = G.rocket, P = curP(), fl = G.phase === 'launch' || G.phase === 'flight' || G.phase === 'landing';
  setBar('#mWater', G.water, 100, 20); setBar('#mPower', G.power, 100, 20); setBar('#mHull', G.hull, 100, 25);
  $('#iIce').textContent = G.inv.ice; $('#iMetal').textContent = G.inv.metal; $('#iCell').textContent = G.inv.cells; $('#iScore').textContent = fmt(calcScore());
  $('#stage').textContent = fl ? (G.dest ? 'Flug nach ' + G.dest.name : 'Landeanflug · ' + P.name) : 'Welt ' + (G.cur + 1) + ' · ' + P.name;
  $('#flightHud').classList.toggle('hidden', !(G.phase === 'flight' || G.phase === 'launch' || G.phase === 'landing'));
  const t = $('#touch'); t.classList.toggle('flight', G.phase === 'flight'); t.classList.toggle('ground', G.phase !== 'flight');
  if (G.phase === 'flight' || G.phase === 'launch' || G.phase === 'landing') {
    const s = rstats(r), res = landReserve(r), sp = Math.hypot(r.vel.x, r.vel.y), f = G.flight;
    const fb = $('#flightHud .bar.fuel'); fb.querySelector('i').style.width = clamp(r.fuel / s.cap * 100, 0, 100) + '%'; fb.querySelector('u').style.left = clamp(res / s.cap * 100, 0, 100) + '%'; fb.classList.toggle('low', r.fuel - res < 4);
    $('#fFuel').textContent = Math.round(r.fuel) + '/' + s.cap;
    const sb = $('#flightHud .bar.speed'), smax = Math.max(120, CFG.VCAP * 3); sb.querySelector('i').style.width = clamp(sp / smax * 100, 0, 100) + '%'; sb.querySelector('u').style.left = CFG.VCAP / smax * 100 + '%'; sb.classList.toggle('over', sp > CFG.VCAP);
    $('#fSpeed').textContent = Math.round(sp) + ' / ' + CFG.VCAP;
    if (G.phase === 'landing') { $('#fDist').textContent = G.landing.stage === 'align' ? 'Autopilot: Ausrichtung' : 'Autopilot: Landung'; $('#fNote').textContent = ''; }
    else if (G.dest && f) { $('#fDist').textContent = G.dest.name + ' · ' + fmt(Math.max(0, (f.dist || 0) - zoneR(G.dest))) + ' km bis Orbit'; $('#fNote').textContent = f.note || ''; }
    drawNav();
  }
  const pr = $('#prompt'); let txt = '';
  if (G.phase === 'ground' && G.player.tgt) {
    const t2 = G.player.tgt; if (t2.kind === 'dep') txt = '<kbd>E</kbd>halten: ' + { ice: 'Eis', metal: 'Metall', cells: 'Energiezellen' }[t2.d.type] + ' abbauen'; else if (t2.kind === 'rocket') txt = '<kbd>E</kbd>Werkstatt öffnen'; else txt = '<kbd>E</kbd>' + MOD[t2.m.type].name;
  }
  if (txt !== pr.dataset.t) { pr.dataset.t = txt; pr.innerHTML = txt; pr.classList.toggle('hidden', !txt); }
}
function drawNav() {
  const c = navCtx, S = 264, h = S / 2, r = G.rocket, D = G.dest || curP();
  c.clearRect(0, 0, S, S); c.fillStyle = 'rgba(30,12,70,.8)'; c.beginPath(); c.arc(h, h, h - 4, 0, TAU); c.fill(); c.strokeStyle = '#4b2d86'; c.lineWidth = 3; c.stroke();
  c.strokeStyle = 'rgba(120,90,200,.35)'; c.lineWidth = 1; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.moveTo(h + Math.cos(a) * 94, h + Math.sin(a) * 94); c.lineTo(h + Math.cos(a) * 110, h + Math.sin(a) * 110); c.stroke(); }
  const arrow = (a, len, col, w, head) => { c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(h, h); c.lineTo(h + Math.sin(a) * len, h - Math.cos(a) * len); c.stroke(); if (head) { const ex = h + Math.sin(a) * len, ey = h - Math.cos(a) * len; c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex - Math.sin(a - .4) * 14, ey + Math.cos(a - .4) * 14); c.lineTo(ex - Math.sin(a + .4) * 14, ey + Math.cos(a + .4) * 14); c.closePath(); c.fill(); } };
  const ta = Math.atan2(D.pos.x - r.pos.x, -(D.pos.y - r.pos.y)); arrow(ta, 100, '#ffb454', 4, true);
  const sp = Math.hypot(r.vel.x, r.vel.y); if (sp > .5) { const va = Math.atan2(r.vel.x, -r.vel.y); arrow(va, clamp(sp / 120, .12, 1) * 96, sp > CFG.VCAP ? '#ff6b57' : '#43e0c8', 4, true); c.strokeStyle = '#43e0c8'; c.lineWidth = 2; const ra = va + PI, rx = h + Math.sin(ra) * 80, ry = h - Math.cos(ra) * 80; c.beginPath(); c.arc(rx, ry, 8, 0, TAU); c.moveTo(rx - 5, ry - 5); c.lineTo(rx + 5, ry + 5); c.moveTo(rx + 5, ry - 5); c.lineTo(rx - 5, ry + 5); c.stroke(); }
  c.save(); c.translate(h, h); c.rotate(r.rot); c.fillStyle = '#f6e9cf'; c.beginPath(); c.moveTo(0, -30); c.lineTo(13, 18); c.lineTo(0, 10); c.lineTo(-13, 18); c.closePath(); c.fill(); c.restore();
  c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffb454'; c.fillText('ZIEL', h + Math.sin(ta) * 74, h - Math.cos(ta) * 74 + 6);
}

/* ---------- Oberflächen: Overlays ---------- */
const OVERLAYS = ['menu', 'intro', 'pause', 'workshop', 'over', 'howto', 'scores'];
let howBack = 'menu';
function setOverlay(name, keepHud) {
  overlay = name; OVERLAYS.forEach(o => $('#' + o).classList.toggle('hidden', o !== name));
  const inGame = G && name !== 'menu' && name !== 'intro' && name !== 'howto' || (G && name === 'howto' && howBack === 'pause');
  $('#hud').classList.toggle('hidden', !(G && name !== 'menu' && name !== 'intro' && name !== 'howto'));
  const isTouch = ('ontouchstart' in window) || matchMedia('(pointer:coarse)').matches;
  $('#touch').classList.toggle('hidden', !(isTouch && G && !name));
  if (name === 'menu') { $('#flightHud').classList.add('hidden'); renderMenu(); }
  if (name !== null) { Object.keys(keyState).forEach(k => keyState[k] = false); Object.keys(touchState).forEach(k => touchState[k] = false); recomputeInput(); Snd.thrust(0); }
}
function renderMenu() {
  const b = store.get('best', null); $('#mScores').innerHTML = b ? `Dein Bestwert: <b>${fmt(b.score || 0)}</b> Punkte · <b>${b.planets}</b> Planeten · <b>${fmt(b.dist)}</b> km · ${b.runs} Läufe` : 'Noch kein Flug absolviert.';
  $('#mSound').textContent = 'Ton: ' + (Snd.muted ? 'aus' : 'an'); $('#btnSound').textContent = Snd.muted ? 'Ton aus' : 'Ton an';
}
const INTRO = [
  ['🪐', 'Willkommen bei Last Flight', 'Du bist gestrandet – mit einer Schrott-Rakete auf einem winzigen Planeten. Um weiterzukommen, musst du ihn ausbeuten. Jede Welt schrumpft dabei, bis nur ein zerklüfteter Kern bleibt.'],
  ['⛏️', 'Abbauen & Überleben', 'Mit A / D (oder ◀ ▶) umrundest du den Planeten. Halte E an Vorkommen: Eis (türkis), Metall (grau) und Energiezellen (gelb). Wasser und Strom sinken ständig – behalte sie im Blick.'],
  ['🔧', 'Werkstatt & Ausbau', 'E an der Rakete öffnet die Werkstatt. Eis wird Trinkwasser oder Treibstoff, Zellen versorgen Basis oder Raketensysteme, Metall baut und repariert. Dort wählst du auch zwischen zwei Zielplaneten.'],
  ['🚀', 'Start & Flug', 'Im Flug drehen ◀ ▶ die Rakete, Leertaste gibt Schub, ▼ bremst. Ohne Schub gleitest du weiter. Der Kompass zeigt Ziel (gelb) und Bewegung (türkis). Zu schnell im Zielbereich? Dann fliegst du vorbei.'],
  ['🛬', 'Rückwärtslandung', 'Unter dem Tempolimit und mit genug Treibstoff übernimmt der Autopilot und setzt die Rakete rückwärts auf. Dann baust du dieselbe Rakete für die nächste, längere Etappe aus. Viel Erfolg!']
];
function showIntro() { introPage = 0; setOverlay('intro'); renderIntro(); }
function renderIntro() {
  const p = INTRO[introPage]; $('#introPage').innerHTML = `<div class="intro-art">${p[0]}</div><h2>${p[1]}</h2><p>${p[2]}</p>`;
  $('#introDots').innerHTML = INTRO.map((_, i) => `<i class="${i === introPage ? 'on' : ''}"></i>`).join(''); $('#introNext').textContent = introPage === INTRO.length - 1 ? 'Los geht’s' : 'Weiter';
}
function introDone() { store.set('intro', true); setOverlay(null); if (!G) newGame(); setOverlay(null); }
function startGame() { Snd.init(); if (!store.get('intro', false)) { newGame(); showIntro(); return; } newGame(); setOverlay(null); }

/* ---------- Werkstatt ---------- */
function openWorkshop(tab) { if (!G || G.phase !== 'ground') return; G.wsTab = tab || G.wsTab || 'supply'; setOverlay('workshop'); renderWorkshop(); Snd.ok(); }
const pips = n => '<span class="pips">' + '●'.repeat(n) + '<s>' + '●'.repeat(3 - n) + '</s></span>';
const pipN = m => m < 1.0 ? 1 : m < 1.4 ? 2 : 3;
function selOpt() { return G.options[G.sel]; }
function renderLeft() {
  const r = G.rocket, s = rstats(r), o = selOpt(), P = curP();
  let dw = CFG.DW_G, dp = CFG.DP_G; if (hasMod('hab')) { dw *= .65; dp *= .65; } if (hasMod('rec')) dw *= .6; if (hasMod('gen')) dp *= .6;
  const fN = fuelNeedTotal(o.D, r), haveF = r.fuel + G.inv.ice * CFG.ICE_FUEL;
  const needRow = (name, need, have, unit, hint) => `<div class="need"><div class="t"><span>${name}</span><span>${need} ${unit}</span></div><div class="${have >= need ? 'okk' : 'miss'}">${have >= need ? 'gedeckt' : 'fehlt: ' + hint}</div></div>`;
  const wN = waterEst(), pN = powerEst(), pl = planFor(o, false);
  const iceNeeded = Math.max(0, Math.ceil((fN - r.fuel) / CFG.ICE_FUEL)) + Math.max(0, Math.ceil((wN - G.water) / CFG.ICE_WATER));
  const cellNeeded = Math.max(0, Math.ceil((pN - G.power) / CFG.CELL_POWER));
  let up = '';
  if (pl.u && (pl.u.dt || pl.u.dh || pl.u.de)) {
    const parts = [pl.u.dt ? '+' + pl.u.dt + ' Tank' : '', pl.u.dh ? '+' + pl.u.dh + ' Rumpfsegment' : '', pl.u.de ? '+' + pl.u.de + ' Triebwerk' : ''].filter(Boolean).join(', ');
    const mm = missing({ metal: pl.u.metal, cells: pl.u.cells });
    up = `<div class="need"><div class="t"><span>Nächster Ausbau für ${o.planet.name}</span></div><div>${parts} (${costStr(pl.u)})</div><div class="${mm ? 'miss' : 'okk'}">${mm ? 'fehlt: ' + mm : 'Material vorhanden'}</div></div>`;
  } else up = `<div class="need"><div class="t"><span>Nächster Ausbau für ${o.planet.name}</span></div><div class="okk">Die Rakete reicht ohne Ausbau.</div></div>`;
  return `<div><h4>Vorräte</h4><div class="stock"><span>Eis ${G.inv.ice}</span><span>Metall ${G.inv.metal}</span><span>Zellen ${G.inv.cells}</span><span>Treibstoff ${Math.round(r.fuel)}/${s.cap}</span></div></div>
  <div><h4>Verbrauch am Boden</h4><div>Wasser −${Math.round(dw * 60)}/min · reicht ${(G.water / dw / 60).toFixed(1)} min<br>Strom −${Math.round(dp * 60)}/min · reicht ${(G.power / dp / 60).toFixed(1)} min</div></div>
  <div><h4>Erwartet bis zur Landung (${o.planet.name})</h4>
  ${needRow('Treibstoff inkl. Landung', fN, haveF, '', Math.max(0, Math.ceil((fN - haveF) / CFG.ICE_FUEL)) + ' Eis')}
  ${needRow('Wasser', wN, G.water + (G.inv.ice) * CFG.ICE_WATER, '', '')}
  ${needRow('Strom inkl. Start', pN, G.power + G.inv.cells * CFG.CELL_POWER, '', Math.max(0, Math.ceil((pN - G.power) / CFG.CELL_POWER) - G.inv.cells) + ' Zellen')}
  <div class="${G.inv.ice >= iceNeeded ? 'okk' : 'miss'}">Eis gesamt nötig: ${iceNeeded} (vorhanden ${G.inv.ice})</div>
  <div class="${G.inv.cells >= cellNeeded ? 'okk' : 'miss'}">Zellen für Strom: ${cellNeeded} (vorhanden ${G.inv.cells})</div>
  ${up}</div>`;
}
function btn(act, label, dis, extra) { return `<button class="btn small" data-act="${act}" ${extra || ''} ${dis ? 'disabled' : ''}>${label}</button>`; }
function renderBody() {
  const r = G.rocket, s = rstats(r), tab = G.wsTab, P = curP();
  if (tab === 'supply') {
    const cap = s.cap;
    return `<div class="card"><div><h5>Trinkwasser: ${Math.round(G.water)}/100</h5><p>1 Eis → +${CFG.ICE_WATER} Wasser. Ohne Wasser verlierst du.</p></div><div class="acts">${btn('water', '+1 Eis', G.inv.ice < 1 || G.water > 99)}${btn('waterMax', 'Auffüllen', G.inv.ice < 1 || G.water > 99)}</div></div>
    <div class="card"><div><h5>Strom: ${Math.round(G.power)}/100</h5><p>1 Energiezelle → +${CFG.CELL_POWER} Strom (Basis und Raketensysteme).</p></div><div class="acts">${btn('power', '+1 Zelle', G.inv.cells < 1 || G.power > 99)}${btn('powerMax', 'Auffüllen', G.inv.cells < 1 || G.power > 99)}</div></div>
    <div class="card"><div><h5>Rumpf: ${Math.round(G.hull)} %</h5><p>1 Metall → +${CFG.METAL_HULL} %. Start erst ab 25 %.</p></div><div class="acts">${btn('repair', '+1 Metall', G.inv.metal < 1 || G.hull > 99)}${btn('repairMax', 'Reparieren', G.inv.metal < 1 || G.hull > 99)}</div></div>
    <div class="card"><div><h5>Treibstoff: ${Math.round(r.fuel)}/${cap}</h5><p>1 Eis → +${CFG.ICE_FUEL} Treibstoff. Davon bleiben ${landReserve(r)} als Landereserve gesperrt.</p></div><div class="acts">${btn('fuel', '+1 Eis', G.inv.ice < 1 || r.fuel > cap - 1)}${btn('fuelMax', 'Volltanken', G.inv.ice < 1 || r.fuel > cap - 1)}</div></div>`;
  }
  if (tab === 'rocket') {
    const rows = ['tank', 'hull', 'engine'].map(k => {
      const u = UPG[k], c = u.cost(r), ok = u.ok(r), mm = missing(c), cur = { tank: r.tanks + ' Tank/s', hull: r.hull + ' Segment/e', engine: 'Stufe ' + r.engine }[k];
      return `<div class="card"><div><h5>${u.name} <small style="color:var(--dim)">(jetzt ${cur})</small></h5><p>${u.fx(r)}<br>Kosten: ${costStr(c)}${!ok ? '<br><span class="miss">' + u.why + '</span>' : mm ? '<br><span class="miss">fehlt: ' + mm + '</span>' : ''}</p></div><div class="acts">${btn('up-' + k, 'Bauen', !ok || !!mm)}</div></div>`;
    }).join('');
    return `<p style="margin:0 0 8px;color:var(--dim);font-size:13px">Masse ${s.m.toFixed(2)} · Schub ${s.a.toFixed(0)} · Kapazität ${s.cap}. Mehr Reichweite kostet mehr Ressourcen und erhöht den Treibstoffbedarf.</p>${rows}`;
  }
  if (tab === 'base') {
    return ['hab', 'gen', 'rec', 'drill'].map(t => {
      const m = MOD[t], built = P.modules.some(x => x.type === t), mm = missing(m.cost);
      return `<div class="card"><div><h5>${m.name} ${built ? '<small style="color:var(--ice)">gebaut</small>' : ''}</h5><p>${m.info}<br>${built ? 'Zerlegen bringt ' + costStr({ metal: Math.floor(m.cost.metal * .6), cells: Math.floor(m.cost.cells * .6) }) + ' zurück.' : 'Kosten: ' + costStr(m.cost) + (mm ? ' <span class="miss">· fehlt: ' + mm + '</span>' : '')}</p></div><div class="acts">${built ? btn('dis-' + t, 'Zerlegen', false) : btn('mod-' + t, 'Bauen', !!mm)}</div></div>`;
    }).join('') + '<p style="color:var(--dim);font-size:12px">Basismodule bleiben auf diesem Planeten zurück. Im Notfall kannst du sie zerlegen.</p>';
  }
  // Start
  const o = selOpt(), chk = launchCheck(o);
  const cards = G.options.map((op, i) => {
    const pl = op.planet, m = pl.mult, fneed = fuelNeedTotal(op.D, r), enough = fneed <= s.cap;
    return `<button class="dest ${i === G.sel ? 'sel' : ''}" data-act="sel-${i}"><h5>${pl.name} <span class="tagl">${i ? 'weiter' : 'näher'} · ${KINDS[op.kind]}</span></h5>
    <dl><dt>Entfernung</dt><dd>${fmt(op.D)} km</dd><dt>Eis</dt><dd>${pips(pipN(m.ice))}</dd><dt>Metall</dt><dd>${pips(pipN(m.metal))}</dd><dt>Energie</dt><dd>${pips(pipN(m.cells))}</dd>
    <dt>Treibstoff inkl. Landung</dt><dd class="${enough ? '' : 'miss'}" style="${enough ? '' : 'color:var(--red)'}">≈ ${fneed}${enough ? '' : ' (Tank zu klein)'}</dd></dl></button>`;
  }).join('');
  const bad = r.fuel < fuelNeedTotal(o.D, r) ? '<div class="miss">Treibstoff reicht voraussichtlich nicht bis zur Landung (' + Math.round(r.fuel) + ' von ≈ ' + fuelNeedTotal(o.D, r) + ').</div>' : '<div class="okk">Treibstoff reicht voraussichtlich.</div>';
  return `<canvas id="wsMap" width="600" height="240"></canvas><div class="dest-grid">${cards}</div>
  <div class="ready">${chk.map(c => '<div class="miss">✗ ' + c + '</div>').join('') || '<div class="okk">✓ Start möglich</div>'}${bad}</div>
  <button class="btn primary" data-act="launch" ${chk.length ? 'disabled' : ''}>Start nach ${o.planet.name}</button>`;
}
function renderWorkshop() {
  $('#wsLeft').innerHTML = renderLeft(); $('#wsBody').innerHTML = renderBody();
  $('#wsTabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === G.wsTab));
  if (G.wsTab === 'launch') drawWsMap();
}
function drawWsMap() {
  const c = $('#wsMap'); if (!c) return; const x = c.getContext('2d'), w = c.width, h = c.height; x.clearRect(0, 0, w, h);
  const pts = G.planets.map(p => p.pos).concat(G.options.map(o => o.planet.pos)); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; pts.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
  const sx = Math.max(1, x1 - x0), sy = Math.max(1, y1 - y0), k = Math.min((w - 90) / sx, (h - 60) / sy), ox = w / 2 - (x0 + x1) / 2 * k, oy = h / 2 - (y0 + y1) / 2 * k, P = p => [p.x * k + ox, p.y * k + oy];
  x.strokeStyle = 'rgba(255,200,140,.45)'; x.setLineDash([6, 6]); x.beginPath(); G.trail.forEach((p, i) => { const q = P(p); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); x.stroke(); x.setLineDash([]);
  G.options.forEach((o, i) => { const a = P(curP().pos), b = P(o.planet.pos); x.strokeStyle = i === G.sel ? '#ffb454' : 'rgba(168,147,214,.5)'; x.lineWidth = i === G.sel ? 2 : 1; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); x.fillStyle = i === G.sel ? '#ffb454' : '#a893d6'; x.beginPath(); x.arc(b[0], b[1], 6, 0, TAU); x.fill(); x.font = '12px sans-serif'; x.fillText(o.planet.name, b[0] + 10, b[1] + 4); });
  G.planets.forEach((p, i) => { const q = P(p.pos); x.fillStyle = p.pal.base[2]; x.strokeStyle = '#f1e7ff'; x.lineWidth = 1.5; x.beginPath(); x.arc(q[0], q[1], 6, 0, TAU); x.fill(); x.stroke(); x.fillStyle = '#d9cdf2'; x.font = '12px sans-serif'; x.fillText('Welt ' + (i + 1) + (i === G.cur ? ' (hier)' : ''), q[0] + 10, q[1] + 4); });
}
function wsAction(a) {
  const r = G.rocket, s = rstats(r), P = curP();
  const conv = (res, per, key, max, cur, set) => { let n = 0; while (G.inv[res] > 0 && cur() + per * 0 < max - .5 && n < 50) { G.inv[res]--; set(Math.min(max, cur() + per)); n++; if (cur() >= max) break; } return n; };
  if (a === 'water' || a === 'waterMax') { do { if (G.inv.ice < 1 || G.water > 99) break; G.inv.ice--; G.water = Math.min(100, G.water + CFG.ICE_WATER); } while (a === 'waterMax'); Snd.ok(); }
  else if (a === 'power' || a === 'powerMax') { do { if (G.inv.cells < 1 || G.power > 99) break; G.inv.cells--; G.power = Math.min(100, G.power + CFG.CELL_POWER); } while (a === 'powerMax'); Snd.ok(); }
  else if (a === 'repair' || a === 'repairMax') { do { if (G.inv.metal < 1 || G.hull > 99) break; G.inv.metal--; G.hull = Math.min(100, G.hull + CFG.METAL_HULL); } while (a === 'repairMax'); Snd.build(); }
  else if (a === 'fuel' || a === 'fuelMax') { do { if (G.inv.ice < 1 || r.fuel > s.cap - 1) break; G.inv.ice--; r.fuel = Math.min(s.cap, r.fuel + CFG.ICE_FUEL); } while (a === 'fuelMax'); Snd.ok(); }
  else if (a.startsWith('up-')) {
    const k = a.slice(3), u = UPG[k], c = u.cost(r); if (!u.ok(r) || missing(c)) return;
    G.inv.metal -= c.metal; G.inv.cells -= c.cells;
    if (k === 'tank') r.parts.push({ t: 'tank', q: ++r.qc }); else if (k === 'hull') r.parts.push({ t: 'hull', q: ++r.qc }); else r.engine++;
    if (k === 'tank') r.tanks++; if (k === 'hull') r.hull++; r.sprite = null; G.stats.built++; Snd.build(); cam.shake = 2; toast(u.name + ' gebaut – die Rakete wächst.', 'good');
    for (let i = 0; i < 14; i++) spawn(P.pos.x + Math.cos(P.padAng) * (P.Rmean + 40) + (Math.random() - .5) * 60, P.pos.y + Math.sin(P.padAng) * (P.Rmean + 40) + (Math.random() - .5) * 60, (Math.random() - .5) * 80, (Math.random() - .5) * 80, .8, 4, '#ffd08a', false);
  } else if (a.startsWith('mod-')) { const t = a.slice(4), c = MOD[t].cost; if (missing(c)) return; G.inv.metal -= c.metal; G.inv.cells -= c.cells; P.modules.push({ type: t }); G.stats.built++; Snd.build(); }
  else if (a.startsWith('dis-')) { const t = a.slice(4), c = MOD[t].cost; P.modules = P.modules.filter(m => m.type !== t); G.inv.metal += Math.floor(c.metal * .6); G.inv.cells += Math.floor(c.cells * .6); Snd.ok(); toast(MOD[t].name + ' zerlegt.', '', 2000); }
  else if (a.startsWith('sel-')) { G.sel = +a.slice(4); }
  else if (a === 'launch') { startLaunch(); return; }
  renderWorkshop();
}

/* ---------- Eingabe-Anbindung ---------- */
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || (e.target && e.target.tagName === 'INPUT')) return;
  const k = e.key; if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(k)) e.preventDefault();
  Snd.init();
  if (overlay === 'workshop') { if (k === 'Escape' || k === 'e' || k === 'E') { e.preventDefault(); setOverlay(null); } return; }
  if (overlay === 'intro') { if (k === 'Enter' || k === ' ') $('#introNext').click(); if (k === 'Escape') introDone(); return; }
  if (overlay === 'pause') { if (k === 'Escape' || k === 'p' || k === 'P') $('#pResume').click(); return; }
  if (overlay === 'scores') { if (k === 'Escape') $('#scoresClose').click(); return; }
  if (overlay === 'howto') { if (k === 'Escape') $('#howClose').click(); return; }
  if (overlay) return;
  if (k === 'Escape' || k === 'p' || k === 'P') { setOverlay('pause'); return; }
  if ((k === 'm' || k === 'M') && G) { G.map = !G.map; return; }
  if (!e.repeat) keyState[k] = true; recomputeInput();
});
addEventListener('keyup', e => { keyState[e.key] = false; recomputeInput(); });
addEventListener('blur', () => { Object.keys(keyState).forEach(k => keyState[k] = false); recomputeInput(); if (G && !overlay && !G.over) setOverlay('pause'); });
document.querySelectorAll('#touch button').forEach(b => {
  const k = b.dataset.k, on = e => { e.preventDefault(); touchState[k] = true; b.classList.add('on'); Snd.init(); recomputeInput(); }, off = e => { e.preventDefault(); touchState[k] = false; b.classList.remove('on'); recomputeInput(); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); b.addEventListener('contextmenu', e => e.preventDefault());
});
$('#mPlay').onclick = startGame; $('#mScoresBtn').onclick = showScores; $('#scoresClose').onclick = () => setOverlay('menu'); $('#oSubmit').onclick = submitScore;
$('#mHow').onclick = () => { howBack = 'menu'; setOverlay('howto'); };
$('#pHow').onclick = () => { howBack = 'pause'; setOverlay('howto'); };
$('#howClose').onclick = () => { setOverlay(howBack === 'pause' ? 'pause' : 'menu'); };
$('#mSound').onclick = $('#btnSound').onclick = () => { Snd.init(); Snd.toggle(); renderMenu(); };
$('#btnPause').onclick = () => { if (G && !overlay) setOverlay('pause'); };
$('#btnMap').onclick = () => { if (G) G.map = !G.map; };
$('#pResume').onclick = () => setOverlay(null);
$('#pRestart').onclick = () => { newGame(); setOverlay(null); };
$('#pMenu').onclick = () => { G = null; setOverlay('menu'); };
$('#oRestart').onclick = () => { newGame(); setOverlay(null); };
$('#oMenu').onclick = () => { G = null; setOverlay('menu'); };
$('#introNext').onclick = () => { if (introPage < INTRO.length - 1) { introPage++; renderIntro(); } else introDone(); };
$('#introSkip').onclick = introDone;
$('#wsClose').onclick = () => setOverlay(null);
$('#wsTabs').onclick = e => { const t = e.target.closest('button'); if (t) { G.wsTab = t.dataset.tab; renderWorkshop(); } };
$('#workshop').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) wsAction(b.dataset.act); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G && !overlay && !G.over) setOverlay('pause'); });
addEventListener('resize', resize);

/* ---------- Hauptschleife ---------- */
function frame(t) {
  const dt = Math.min(.05, (t - lastT) / 1000 || 0); lastT = t;
  if (!manual) update(dt);
  if (G && G.phase === 'ground' && !overlay) { /* Boden-Sound aus */ }
  render(); hudT += dt; if (hudT > .05) { hudT = 0; updateHud(); }
  requestAnimationFrame(frame);
}
function step(sec) { let n = Math.round(sec * 60); while (n-- > 0) { update(1 / 60); if (!G || G.over) break; } updateHud(); }
window.LF = {
  get G() { return G; }, input, keyState, cam, step, set manual(v) { manual = v; }, newGame, setOverlay, openWorkshop, wsAction, startGame, Snd,
  get overlay() { return overlay; }, rstats, fuelNeedTotal, landReserve, planUpgrades, planFor, zoneR, CFG, render, renderPlanetTex, updateHud
};
resize(); renderMenu(); requestAnimationFrame(frame);
