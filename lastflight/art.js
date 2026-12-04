'use strict';
/* Last Flight – Kunst: Planeten, Texturen, Sprites (alles prozedural) */
const TEX_T = 3;           // Welteinheiten pro Textur-Pixel
const PX = 2;              // Welteinheiten pro Sprite-Pixel
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);

const PALS = [
  { n: 'Rost', base: ['#5a1d10', '#8f3415', '#bf501c', '#e07a2e'], rock: ['#4d3438', '#6f5154', '#8f7274'], vein: ['#1fb7a6', '#43e0c8', '#b6fff3'] },
  { n: 'Violett', base: ['#241f55', '#3b3382', '#574ba8', '#8176d4'], rock: ['#34305e', '#4e4a80', '#6f6aa0'], vein: ['#35c9d8', '#7ef2ff', '#d8fdff'] },
  { n: 'Moos', base: ['#22381c', '#3a652a', '#5b8c38', '#86b552'], rock: ['#44443a', '#66644e', '#8a8767'], vein: ['#2fcfb5', '#5eead0', '#c0fff0'] },
  { n: 'Sand', base: ['#6f5020', '#a07a2b', '#cfa94b', '#ecd079'], rock: ['#5f4f40', '#85735b', '#a9977a'], vein: ['#2fc9b8', '#58e5d2', '#c4fff4'] },
  { n: 'Asche', base: ['#27252d', '#45424f', '#66627a', '#8d889e'], rock: ['#3a3844', '#575468', '#7b778e'], vein: ['#3fd0e0', '#80efff', '#e0feff'] },
  { n: 'Meteorit', base: ['#1c1817', '#382d29', '#5a4638', '#80674f'], rock: ['#2a2322', '#463a35', '#6a5b52'], vein: ['#e0782a', '#ffb04a', '#ffe3a8'] },
  { n: 'Rosa', base: ['#6e234a', '#a03a74', '#cf5c98', '#ee8fba'], rock: ['#573446', '#7b5064', '#a07688'], vein: ['#35d6c4', '#6ff0dd', '#d0fff6'] },
  { n: 'Meer', base: ['#0f3a50', '#17607c', '#2a8ea8', '#58bacb'], rock: ['#2c4650', '#466470', '#6a8a94'], vein: ['#9bfff0', '#c9fff7', '#ffffff'] }
];
const NAMES_A = ['Ru', 'Ke', 'Ni', 'Or', 'Va', 'Ze', 'Lu', 'Ta', 'Mo', 'Ey', 'Sa', 'Ko', 'Ha', 'Pi', 'Dre'];
const NAMES_B = ['bra', 'ssel', 'mbus', 'la', 'yra', 'phor', 'nex', 'ria', 'dun', 'tis', 'gal', 'mo', 'vik', 'zor', 'lin'];

function makePlanet(o) {
  const rnd = mulberry32(o.seed), N = 256, R0 = o.R0, first = !!o.first;
  const p = {
    index: o.index, seed: o.seed, kind: o.kind, R0, N, pal: PALS[o.pal], palIdx: o.pal,
    pos: o.pos, Rcore: Math.max(82, R0 * .34), shrink: 0, shrinkT: 0, done: 0, total: 0,
    h: new Float32Array(N), carve: new Float32Array(N), carveT: new Float32Array(N),
    smoothN: new Float32Array(N), rug: new Float32Array(N), core: new Float32Array(N),
    deposits: [], modules: [], veinAmt: o.kind === 'ice' ? 1 : .55, dirty: true, res: o.res, Rmean: R0,
    name: first && o.pal === 0 ? 'Rubra' : NAMES_A[Math.floor(rnd() * NAMES_A.length)] + NAMES_B[Math.floor(rnd() * NAMES_B.length)],
    padAng: -PI / 2
  };
  p.name = p.name.charAt(0).toUpperCase() + p.name.slice(1);
  const sr = mulberry32(o.seed + 99), types = o.meteor ? ['jagged', 'egg', 'lumpy', 'jagged'] : ['round', 'round', 'crater', 'banded', 'ringed', 'round', 'banded', 'ringed'];
  const style = { type: first ? 'round' : types[Math.floor(sr() * types.length)], k: 3 + Math.floor(sr() * 3), ph: sr() * TAU, amp: .1 + sr() * .08, ell: .16 + sr() * .1, bands: 5 + Math.floor(sr() * 7), ring: sr() };
  const craters = Array.from({ length: 4 + Math.floor(sr() * 4) }, () => ({ a: sr() * TAU, w: .1 + sr() * .1, d: .1 + sr() * .1 }));
  p.style = style; p.craters = craters; p.meteor = !!o.meteor;
  if (style.type === 'ringed') p.ring = { tilt: sr() * PI, w: 1.32 + sr() * .3, col: ['#d9c9a0', '#9fd8e8', '#e8a0c0', '#c8c8d8'][Math.floor(sr() * 4)] };
  if (style.type === 'banded' && sr() < .5) p.ring = { tilt: sr() * PI, w: 1.4, col: '#c8c8d8' };
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, c = Math.cos(a), s = Math.sin(a);
    const nk = o.meteor ? 1 : .3; let sm = ((vnoise(c * 1.7 + 9, s * 1.7 + 9, o.seed) - .5) * .16 + (vnoise(c * 4 + 3, s * 4 + 3, o.seed + 5) - .5) * .05) * nk, rg = 1;
    if (style.type === 'lumpy') sm += Math.cos(style.k * a + style.ph) * style.amp;
    else if (style.type === 'egg') sm += Math.cos(2 * a + style.ph) * style.ell + Math.cos(a + style.ph * 2) * .05;
    else if (style.type === 'jagged') { rg = 1.8; sm += (vnoise(c * 14 + 7, s * 14 + 7, o.seed + 41) - .5) * .22; }
    else if (style.type === 'crater') craters.forEach(cr => { const d = angDiff(cr.a, a) / cr.w; sm -= cr.d * .5 * Math.exp(-d * d); });
    p.smoothN[i] = sm;
    p.rug[i] = ((vnoise(c * 9 + 5, s * 9 + 5, o.seed + 9) - .5) * .36 + (vnoise(c * 22 + 1, s * 22 + 1, o.seed + 13) - .5) * .26) * rg;
    p.core[i] = p.Rcore * (.8 + .5 * (vnoise(c * 11 + 2, s * 11 + 2, o.seed + 21) - .1) + .12 * hash2(i, 3, o.seed));
  }
  // Vorkommen
  const res = o.res, list = [];
  const addType = (type, units, sites) => {
    sites = Math.max(1, sites); const w = []; let ws = 0;
    for (let i = 0; i < sites; i++) { const v = Math.exp((rnd() - .5) * 2.6); w.push(v); ws += v; }
    let left = units;
    for (let i = 0; i < sites; i++) { const n = i === sites - 1 ? Math.max(1, left) : Math.max(1, Math.round(units * w[i] / ws)); left -= n; list.push({ type, max: n, left: n, pile: 0, seed: Math.floor(rnd() * 1e6) }); }
  };
  // v0.34: wenige, ergiebige Vorkommen (3–5 je Welt): je Rohstoff eine Lagerstätte, große Welten eine zweite für ihren Hauptrohstoff
  const big = R0 >= 290, main = { ice: 'ice', metal: 'metal', cells: 'cells', gold: 'gold', rare: 'rare' }[o.kind] || 'metal', nS = t => big && t === main ? 2 : 1;
  const uIce = Math.max(1, Math.ceil(res.ice)), uMetal = Math.max(1, Math.ceil(res.metal)), uCells = Math.max(1, Math.ceil(res.cells));
  addType('ice', uIce, nS('ice'));
  addType('metal', uMetal, nS('metal'));
  addType('cells', uCells, nS('cells'));
  if (res.gold) { const n = Math.ceil(res.gold / 2); addType('gold', n, nS('gold')); }
  if (res.rare) { const n = Math.ceil(res.rare / 2); addType('rare', n, nS('rare')); }
  const maxN = R0 < 150 ? 3 : R0 < 220 ? 4 : 5; // kleine Welten: weniger Vorkommen, damit Basis und Lagerstätten nebeneinander Platz haben
  while (list.length > maxN) { const k = list.findIndex(d => d.type === 'gold' || d.type === 'rare'); if (k < 0) { const m = list.map((d, i) => [d, i]).filter(([d]) => list.filter(q => q.type === d.type).length > 1); if (!m.length) break; const [dd, ii] = m[m.length - 1]; list.find((q, i) => q.type === dd.type && i !== ii).max += dd.max; list.find((q, i) => q.type === dd.type && i !== ii).left += dd.max; list.splice(ii, 1); } else list.splice(k, 1); }
  // Fisher-Yates
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  const n = list.length, sp = TAU / n, off = first ? -PI / 2 + sp * .5 : rnd() * TAU;
  list.forEach((d, i) => {
    d.ang = off + i * sp + (rnd() - .5) * sp * .5;
    d.ang = ((d.ang % TAU) + TAU) % TAU; p.total += d.max;
  });
  p.deposits = list;
  p.tex = { S: 2 * Math.ceil(R0 * 1.16 / TEX_T) + 2, canvas: null, albedo: null };
  recomputeShape(p, true);
  return p;
}

function recomputeShape(p, instant) {
  const N = p.N, s = p.shrink, Rn = p.Rcore + (p.R0 - p.Rcore) * (1 - s); let sum = 0;
  for (let i = 0; i < N; i++) {
    const b = lerp(p.smoothN[i], p.rug[i], smooth(s * 1.3));
    const v = Rn * (1 + b) - p.carve[i] * (1 - .4 * s);
    p.h[i] = Math.max(p.core[i], v); sum += p.h[i];
  }
  p.Rmean = sum / N; p.dirty = true;
}
/* Formveränderung animieren; true, wenn sich etwas bewegt */
function updateShape(p, dt) {
  let ch = false;
  if (Math.abs(p.shrinkT - p.shrink) > .0005) { p.shrink += (p.shrinkT - p.shrink) * Math.min(1, dt * 1.6) + Math.sign(p.shrinkT - p.shrink) * .0004; ch = true; }
  for (let i = 0; i < p.N; i++) { const d = p.carveT[i] - p.carve[i]; if (d > .01) { p.carve[i] += d * Math.min(1, dt * 9); ch = true; } }
  if (ch) recomputeShape(p);
  return ch;
}
function addCarve(p, ang, depth, sigma) {
  const N = p.N, Rn = Math.max(60, p.Rmean), sa = sigma / Rn, i0 = Math.round(ang / TAU * N), span = Math.ceil(sa * 3.2 / TAU * N);
  for (let k = -span; k <= span; k++) {
    const i = ((i0 + k) % N + N) % N, d = (k / N * TAU) / sa;
    p.carveT[i] = Math.min(p.R0 * .6, p.carveT[i] + depth * Math.exp(-d * d) * (.85 + .3 * hash2(i, p.done, p.seed)));
  }
}
function surfAt(p, a) {
  const N = p.N; let f = (((a % TAU) + TAU) % TAU) / TAU * N; const i = Math.floor(f); f -= i;
  return p.h[i % N] * (1 - f) + p.h[(i + 1) % N] * f;
}
function surfAvg(p, a, half, n) {
  n = n || 7; let s = 0; const w = half / Math.max(60, p.Rmean);
  for (let i = 0; i < n; i++) s += surfAt(p, a + (i / (n - 1) - .5) * 2 * w);
  return s / n;
}

/* ---------- Oberflächen-Textur ---------- */
function buildAlbedo(p) {
  const tx = p.tex, S = tx.S, pal = p.pal, seed = p.seed;
  const base = pal.base.map(hexRGB), rock = pal.rock.map(hexRGB), vein = pal.vein.map(hexRGB);
  const alb = new Uint8ClampedArray(S * S * 3); tx.rr = new Float32Array(S * S); tx.ai = new Float32Array(S * S);
  tx.nx = new Float32Array(S * S); tx.ny = new Float32Array(S * S);
  const c = S / 2, vt = .02 + .04 * p.veinAmt;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = y * S + x, dx = (x + .5 - c) * TEX_T, dy = (y + .5 - c) * TEX_T, r = Math.hypot(dx, dy);
    let a = Math.atan2(dy, dx); if (a < 0) a += TAU;
    tx.rr[k] = r; tx.ai[k] = a / TAU * p.N; tx.nx[k] = dx; tx.ny[k] = dy;
    let tone = fbm(x / 26, y / 26, seed, 3); if (p.style.type === 'banded') tone = clamp(.5 + .42 * Math.sin(y / S * p.style.bands * PI + tone * 2.4), 0, 1); else if (p.style.type === 'crater') { for (const cr of p.craters) { const cx = c + Math.cos(cr.a) * c * .55, cy = c + Math.sin(cr.a) * c * .55, d = Math.hypot(x - cx, y - cy) / (cr.w * S * .9); if (d < 1) tone = d > .8 ? tone + .22 : tone - .2; } }
    const bay = BAYER[(y & 3) * 4 + (x & 3)];
    const [f1, f2, id] = cellNoise(x / 9, y / 9, seed + 11), edge = f2 - f1;
    let idx = tone * 3.3 + (bay - .5) * .8 - .15 + (id - .5) * 1.3; if (edge < .085) idx -= 1.2;
    idx = clamp(Math.round(idx), 0, 3);
    let col = base[idx];
    if (id > .84 && fbm(x / 14, y / 14, seed + 4, 2) > .42) { col = edge < .1 ? rock[0] : rock[Math.floor(id * 31) % 3]; }
    const vr = Math.abs(fbm(x / 18, y / 18, seed + 23, 3) - .5) * 2;
    if (vr < vt && fbm(x / 40, y / 40, seed + 31, 2) > .4) { const q = vr / vt; col = q < .3 ? vein[2] : q < .65 ? vein[1] : vein[0]; }
    const sp = hash2(x, y, seed + 2); let m = 1; if (sp > .965) m = 1.18; else if (sp < .035) m = .8;
    alb[k * 3] = col[0] * m; alb[k * 3 + 1] = col[1] * m; alb[k * 3 + 2] = col[2] * m;
  }
  tx.albedo = alb;
  const cv = document.createElement('canvas'); cv.width = cv.height = S; tx.canvas = cv; tx.ctx = cv.getContext('2d'); tx.img = tx.ctx.createImageData(S, S);
}
function renderPlanetTex(p) {
  const tx = p.tex; if (!tx.albedo) buildAlbedo(p);
  const S = tx.S, d = tx.img.data, N = p.N, h = p.h, alb = tx.albedo, Lx = -.5, Ly = -.6, Lz = .62;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = y * S + x, o = k * 4, fi = tx.ai[k], i0 = fi | 0, f = fi - i0, r = tx.rr[k];
    const hh = h[i0 % N] * (1 - f) + h[(i0 + 1) % N] * f;
    if (r > hh) { d[o + 3] = 0; continue; }
    const nr = r / hh, nz = Math.sqrt(Math.max(0, 1 - nr * nr * .92)), nxx = tx.nx[k] / hh * .96, nyy = tx.ny[k] / hh * .96;
    const lam = nxx * Lx + nyy * Ly + nz * Lz, sh = clamp(.5 + lam * .62, 0, 1.15);
    let q = Math.floor(sh * 5 + BAYER[(y & 3) * 4 + (x & 3)] * .95) / 5; q = clamp(q, .2, 1.1);
    let m = .4 + .78 * q, r0 = alb[k * 3] * m + 24 * (1 - q), g0 = alb[k * 3 + 1] * m + 8 * (1 - q), b0 = alb[k * 3 + 2] * m + 46 * (1 - q);
    const ed = hh - r;
    if (ed < TEX_T * 1.1) { const lit = lam > .35 ? 1.25 : .5; r0 *= lit; g0 *= lit; b0 = b0 * lit + (lit > 1 ? 0 : 14); }
    d[o] = r0; d[o + 1] = g0; d[o + 2] = b0; d[o + 3] = 255;
  }
  tx.ctx.putImageData(tx.img, 0, 0); p.dirty = false;
}

/* ---------- Sprite-Helfer ---------- */
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function spriteFrom(rows, pal) {
  const h = rows.length, w = rows[0].length, c = mkCanvas(w, h), x = c.getContext('2d');
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const ch = rows[j][i]; if (ch !== '.' && pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }
  return c;
}
const ASTRO_PAL = { K: '#2b1840', W: '#f4e8cc', S: '#cdb892', V: '#27305e', A: '#ffb347', B: '#9d8b70', R: '#d8572b', G: '#6a5f78' };
const ASTRO_HEAD = ['...KKKKK....', '..KWWWWWK...', '.KWWKKKKKK..', '.KWWKVVAVK..', '.KWWKVVVVK..', '..KWKKKKKK..', '..KKWWWWK...', '.KBKWWRWWK..', 'KBBKWWWWWKK.', 'KBBKWSWWSWK.', '.KBKWWWWWK..', '..KKWWWWWK..'];
const ASTRO = {
  idle: spriteFrom(ASTRO_HEAD.concat(['...KWWKWWK..', '...KWK.KWK..', '..KGGK.KGGK.', '..KKKK.KKKK.']), ASTRO_PAL),
  w1: spriteFrom(ASTRO_HEAD.concat(['...KWWKWWK..', '..KWK..KWK..', '.KGGK..KGGK.', '.KKKK..KKKK.']), ASTRO_PAL),
  w2: spriteFrom(ASTRO_HEAD.concat(['...KWWWWK...', '...KWWWK....', '...KGGGK....', '...KKKKK....']), ASTRO_PAL),
  // Sprungposen (v0.36): Aufstieg Beine angezogen, Scheitel leicht gespreizt, Abstieg Beine gestreckt
  rise: spriteFrom(ASTRO_HEAD.concat(['..KWWKKWWK..', '..KGGK.KGGK.', '..KKKK.KKKK.', '............']), ASTRO_PAL),
  apex: spriteFrom(ASTRO_HEAD.concat(['...KWWKWWK..', '..KWK...KWK.', '.KGGK...KGGK', '.KKKK...KKKK']), ASTRO_PAL),
  fall: spriteFrom(ASTRO_HEAD.concat(['...KWWKWWK..', '...KWK.KWK..', '...KGK.KGK..', '...KKK.KKK..']), ASTRO_PAL)
};
ASTRO.land = ASTRO.rise; // Landung: in die Knie (Stauchung kommt aus pl.land)

/* ---------- Rakete ---------- */
const PART_STYLES = {
  tank: [{ b: '#8a3b22', hi: '#b0552f', lo: '#5b2518', band: '#3a2a2e', patch: '#6e7480' },
         { b: '#e8ddc6', hi: '#fff6e2', lo: '#b9a98a', band: '#c8472b', patch: '#e8ddc6' }],
  hull: [{ b: '#9a8f86', hi: '#b9aea2', lo: '#6c635e', band: '#4a3f3a', patch: '#b46a3a' },
         { b: '#aab4c3', hi: '#d3dbe6', lo: '#7a8498', band: '#5d667a', patch: '#cdd5e0' }]
};
const TRIM = ['#c8472b', '#2b8fc8', '#e2b24a', '#43e0c8'];
function rocketDims(r) {
  const lvl = r.lvl | 0, E = r.engine | 0, hw = Math.min(24, 7 + Math.round(lvl * .85)), bw = E >= 1 ? 4 + Math.min(4, E + 1) : 0, fin = lvl >= 2 ? 3 + Math.min(4, Math.floor(lvl / 3)) : 0;
  const n = Math.min(5, 1 + Math.floor(lvl / 4)), offs = n === 1 ? [0] : n === 2 ? [-.5, .5] : n === 3 ? [-.65, 0, .65] : n === 4 ? [-.8, -.3, .3, .8] : [-.85, -.5, 0, .5, .85];
  return { lvl, E, hw, bw, fin, n, offs: offs.map(o => Math.round(o * hw)), half: hw + (E >= 1 ? bw + 1 : 0) + fin };
}
function rocketHalfW(r) { return (rocketDims(r).half + 2) * PX; }
function rocketUnitsH(r) { return (r.sprite || (r.sprite = buildRocketSprite(r))).H * PX; }
function tankCap(i) { return i === 0 ? 40 : 32; }
function tankFillsQ(r) {
  const out = []; let start = 0;
  for (let i = 0; i < r.tanks; i++) { const c = tankCap(i); out.push(Math.round(clamp((r.fuel - start) / c, 0, 1) * 6)); start += c; }
  return out;
}

function buildRocketSprite(r) {
  const D = rocketDims(r), hw0 = D.hw, E = D.E, eH = 7, W = 2 * (D.half + 3) + 2, CX = W / 2;
  const segHw = i => Math.max(6, hw0 - 2 * Math.floor(i / 4));
  const fq = tankFillsQ(r); let ti = 0, kh = 1 / (1 + D.lvl * .05); const hs = r.parts.map(p => p.t === 'tank' ? Math.max(4, Math.round((6 + 9 * fq[ti++] / 6) * kh)) : Math.max(7, Math.round(12 * kh)));
  let H = eH + 6; hs.forEach(h => H += h); H += 8 + 12;
  const cv = mkCanvas(W, H), c = cv.getContext('2d');
  const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const fragments = [{ x: CX - hw0 * .5, y: H - 10, w: hw0, h: 10 }];
  if (E >= 1) { const bh = 14 + E * 3 + Math.floor(D.lvl / 2); fragments.push({ x: CX - hw0 - D.bw - 1, y: H - 8 - bh, w: D.bw, h: bh + 7 }, { x: CX + hw0 + 1, y: H - 8 - bh, w: D.bw, h: bh + 7 }); }
  // Triebwerke (mehr und breiter mit Ausbau)
  const nzw = Math.max(5, Math.min(10, Math.round(hw0 * 2 / (D.n + .6))));
  D.offs.forEach(o => { for (let i = 0; i < 4; i++) { const w = Math.round(nzw * (.6 + i * .13)); R(CX + o - w / 2, H - 4 + i, w, 1, i === 3 ? '#2c2330' : '#3a3040'); R(CX + o - w / 2, H - 4 + i, 2, 1, '#7a5c4e'); } });
  R(CX - hw0, H - 7, hw0 * 2, 3, '#5d4f58'); R(CX - hw0, H - 7, hw0 * 2, 1, '#8a7a80'); R(CX + 3, H - 6, 1, 2, '#d98a3e');
  // Booster (dicker, höher je Stufe)
  if (E >= 1) {
    const bh = 14 + E * 3 + Math.floor(D.lvl / 2), bw = D.bw;
    [-1, 1].forEach(s => {
      const bx = s < 0 ? CX - hw0 - bw - 1 : CX + hw0 + 1;
      R(bx, H - 3 - bh, bw, bh, '#cfc5b3'); R(bx, H - 3 - bh, 1, bh, '#efe6d3'); R(bx + bw - 1, H - 3 - bh, 1, bh, '#9d927f');
      R(bx, H - 3 - bh + 4, bw, 2, TRIM[E % 4]); R(bx, H - 3 - bh + 9, bw, 1, '#9d927f'); R(bx + 1, H - 4 - bh, bw - 2, 1, '#cfc5b3'); R(bx + 2, H - 5 - bh, Math.max(1, bw - 4), 1, '#c9482a');
      R(bx + 1, H - 3, bw - 2, 2, '#3a3040'); R(s < 0 ? bx + bw : bx - 1, H - 3 - bh + 8, 1, 2, '#6b5e5a');
    });
  }
  // Leitwerk
  if (D.fin) [-1, 1].forEach(s => { const fh = 6 + D.fin * 2; for (let i = 0; i < fh; i++) { const w = Math.max(1, Math.round(D.fin * (1 - i / fh))); R(s < 0 ? CX - hw0 - w : CX + hw0, H - 10 - i + (E >= 1 ? 0 : 0), w, 1, i % 5 === 0 ? '#8a2d1a' : '#c9482a'); } fragments.push({ x: s < 0 ? CX - hw0 - D.fin : CX + hw0, y: H - 10 - fh, w: D.fin, h: fh }); });
  let y = H - eH - 3;
  // Segmente, nach oben schmaler (Stufenbau)
  r.parts.forEach((p, idx) => {
    const ph = hs[idx], top = y - ph, st = PART_STYLES[p.t][p.q === 0 ? 0 : 1], hw = segHw(idx);
    fragments.push({ x: CX - hw, y: top, w: hw * 2, h: ph });
    R(CX - hw, top, hw * 2, ph, st.b); R(CX - hw, top, 3, ph, st.hi); R(CX + hw - 3, top, 3, ph, st.lo); R(CX - hw, top, hw * 2, 1, st.lo); R(CX - hw, top + ph - 1, hw * 2, 1, st.lo);
    if (idx > 0 && segHw(idx - 1) > hw) { R(CX - segHw(idx - 1), top + ph, segHw(idx - 1) * 2, 2, '#5d667a'); }
    if (p.q === 0) {
      if (p.t === 'tank') { for (let b = 3; b < ph; b += 5) R(CX - hw, top + b, hw * 2, 1, st.band); if (ph > 10) { R(CX - 5 + idx % 3, top + 5, 7, 5, st.patch); R(CX - 5 + idx % 3, top + 5, 7, 1, '#40454f'); } }
      else { R(CX - 7, top + 2, 8, 6, st.patch); R(CX + 2, top + 5, 6, 5, '#7a6a5e'); for (let q = 0; q < 6; q++) R(CX - 8 + q * 3, top + 1 + (q % 2) * 9, 1, 1, '#d8cbb8'); R(CX - 9, top + 9, 18, 1, st.band); }
    } else {
      const tr = TRIM[(p.q) % 4];
      if (p.t === 'tank') { R(CX - hw, top + Math.min(5, ph - 3), hw * 2, 2, tr); if (ph > 11) R(CX - hw, top + 9, hw * 2, 1, st.lo); for (let q = -hw + 3; q < hw - 2; q += 4) R(CX + q, top + 2, 1, 1, '#eef2f7'); }
      else { R(CX - hw, top + 5, hw * 2, 1, st.band); R(CX - 6, top + 2, 12, 2, st.hi); R(CX - hw, top + 8, hw * 2, 2, tr); for (let q = 0; q < 4; q++) R(CX - 7 + q * 5, top + 3, 1, 1, '#fff'); }
      if (p.q >= 4) R(CX - hw, top, hw * 2, 1, '#e2b24a');
    }
    y = top;
  });
  // Kapsel + Kegel (passend zur obersten Stufe)
  const hw = segHw(r.parts.length - 1), capTop = y - 8, scrap = r.parts[0].q === 0 && r.parts.length <= 3;
  R(CX - hw, capTop, hw * 2, 8, scrap ? '#b8aca0' : '#d9d2c4'); R(CX - hw, capTop, 3, 8, '#e7ddd0'); R(CX + hw - 3, capTop, 3, 8, '#8e8374'); R(CX - hw, capTop + 7, hw * 2, 1, '#6c635e');
  const win = hw >= 12 ? 3 : 1, ww = hw >= 12 ? 4 : 6;
  for (let k = 0; k < win; k++) { const wx = CX - (win === 1 ? ww / 2 : hw - 4 - k * ((hw * 2 - 8 - ww) / (win - 1))); R(wx, capTop + 1, ww, 6, '#2b2f5c'); R(wx + 1, capTop + 2, ww - 2, 4, '#ffc15a'); R(wx + 1, capTop + 2, Math.max(1, ww - 3), 1, '#fff3c4'); }
  const cone = 12 + Math.floor(D.lvl / 3);
  for (let i = 0; i < cone; i++) {
    const w = Math.max(4, Math.round(hw * 2 * (1 - Math.pow(i / cone, 1.7)))), ry = capTop - 1 - i, sh = scrap && i > 3 ? -1 : 0;
    R(CX - w / 2 + sh, ry, w, 1, '#c94a28'); R(CX - w / 2 + sh, ry, 2, 1, '#e8663a'); R(CX + w / 2 - 2 + sh, ry, 2, 1, '#8a2d1a');
  }
  if (scrap) { R(CX - 3, capTop - 8, 3, 2, '#6e7480'); R(CX + 1, capTop - 5, 1, 4, '#3a2a2e'); }
  R(CX - 1, capTop - cone - 2, 2, 3, '#5d4f58');
  if (D.lvl >= 8) { R(CX + hw - 1, capTop - 4, 1, 14, '#8a8fa0'); R(CX + hw - 3, capTop - 5, 5, 1, '#d6dbe6'); }
  // Ausbauten der Werkstatt: eigener Look
  const up = r.up || {};
  if (up.armor || up.sail) {
    let yy = H - eH - 3;
    r.parts.forEach((p, idx) => {
      const ph = hs[idx], top = yy - ph, sh = segHw(idx); yy = top;
      if (up.sail) { R(CX + 3, top + 2, sh - 7, Math.max(2, ph - 4), '#27408f'); for (let q = 0; q < sh - 7; q += 3) R(CX + 3 + q, top + 2, 1, Math.max(2, ph - 4), '#5f82e0'); for (let q = 2; q < ph - 2; q += 4) R(CX + 3, top + q, sh - 7, 1, '#5f82e0'); }
      if (up.armor) { R(CX - sh, top, sh * 2, 1, '#ffe066'); R(CX - sh, top + ph - 2, sh * 2, 2, '#a8791e'); R(CX - sh, top + 2, 2, Math.max(1, ph - 4), '#f2c640'); R(CX + sh - 2, top + 2, 2, Math.max(1, ph - 4), '#c4952a'); for (let q = -sh + 4; q < sh - 3; q += 6) R(CX + q, top + 3, 1, 1, '#fff6c0'); }
    });
  }
  if (up.radar) { R(CX - hw - 1, capTop + 4, 1, 3, '#6c5d58'); R(CX - hw - 2, capTop + 1, 1, 6, '#d6dbe6'); R(CX - hw - 3, capTop, 1, 7, '#9aa3b5'); R(CX - hw - 1, capTop + 2, 1, 1, '#ff5a4a'); }
  if (up.ion) D.offs.forEach(o => { const w = Math.round(Math.max(5, Math.min(10, Math.round(hw0 * 2 / (D.n + .6)))) * .8); R(CX + o - w / 2, H - 4, w, 1, '#43c8e8'); R(CX + o - 1, H - 3, 2, 1, '#e8fbff'); });
  fragments.push({ x: CX - hw - 3, y: 0, w: hw * 2 + 6, h: y });
  return { canvas: cv, W, H, CX, hw: hw0, eH, fragments };
}

/* Rakete zeichnen: Ursprung = Düsenmitte unten. Lokales Koordinatensystem, y nach oben negativ. */
function drawRocketBody(ctx, r) {
  const s = r.sprite || (r.sprite = buildRocketSprite(r));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s.canvas, -s.CX * PX, -s.H * PX, s.W * PX, s.H * PX);
}
/* Flamme nach echten Starts (v0.36): rundes, mehrschichtiges Teardrop Orange→Gelb→Weiß→Hellblau, Flackern,
   Stoßdiamanten in Bodennähe; mit zunehmender Höhe (FLAME_EX 0…1) breiter, länger und diffuser. Pixel-Raster in Zeilen. */
let FLAME_EX = 1;
function plume(ctx, w, len, t, seed, ion, level) {
  const ex = FLAME_EX, q = PX, L = len * (1 + .1 * Math.sin(t * 40 + seed) + .06 * Math.sin(t * 93 + seed * 2)), Wd = w * (.85 + .5 * ex);
  const layers = ion ? [[1, '#1f6fd8'], [.82, '#3fa8ff'], [.6, '#8fd8ff'], [.38, '#e6f8ff'], [.2, '#ffffff']] : [[1, '#ff5614'], [.82, '#ff9628'], [.6, '#ffd25a'], [.38, '#fff6c8'], [.2, '#bee6ff']];
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gl = ctx.createRadialGradient(0, L * .25, 1, 0, L * .25, L * .9); gl.addColorStop(0, ion ? 'rgba(90,190,255,.28)' : 'rgba(255,140,50,.28)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gl; ctx.fillRect(-L, -L * .65, L * 2, L * 1.8); ctx.restore();
  for (const [k, c] of layers) {
    const l = L * k, ww = Wd * (k * .9 + .1); ctx.fillStyle = c;
    for (let j = 0; j < l; j += q) {
      const u = j / l, prof = Math.pow(Math.sin(Math.PI * Math.min(1, u * .9 + .12)), .55) * (1 - Math.pow(u, 1.7)), wob = Math.sin(t * 30 + j * .18 + seed) * 1.4 * u, hw = Math.round(Math.max(0, ww * prof) / q) * q;
      if (hw > 0) ctx.fillRect(Math.round((wob - hw) / q) * q, j, hw * 2, q);
    }
  }
  if (ex < .8 && !ion) for (let i = 0; i < 4; i++) { // Stoßdiamanten
    const jy = 10 + i * 15 + Math.sin(t * 25) * 2; if (jy > L * .8) break; const hw = Wd * .5 * (1 - i * .22); ctx.fillStyle = `rgba(255,252,220,${.85 * (1 - ex / .8)})`;
    for (let j = -6; j <= 6; j += q) { const w2 = Math.round(hw * (1 - Math.abs(j) / 7) / q) * q; if (w2 > 0) ctx.fillRect(-w2, jy + j, w2 * 2, q); }
  }
}
function drawFlame(ctx, r, level, t) {
  if (level <= .02) return; const E = r.engine, big = 1 + Math.max(0, rocketUnitsH(r) - 80) / 160, len = (16 + 22 * level) * big * (1 + E * .1) * (1 + .5 * FLAME_EX), ion = !!(r.up && r.up.ion);
  const D = rocketDims(r), kk = D.n > 1 ? .62 : 1;
  D.offs.forEach((o, i) => { ctx.save(); ctx.translate(o * PX, 0); plume(ctx, 8 * kk * big * (1 + E * .05), len * kk, t, i * 1.7, ion, level); ctx.restore(); });
  if (E >= 1) [-1, 1].forEach(sd => { ctx.save(); ctx.translate(sd * (D.hw + 1 + D.bw / 2) * PX, 0); plume(ctx, D.bw * 1.0, len * .52, t, sd * 4.1, ion, level); ctx.restore(); });
}
// Lageregelungs-Düsen: Bremsen (Flamme zeigt in Flugrichtung) und Drehen
function drawJets(ctx, r, H2, t) {
  const hw = rocketHalfW(r), ion = !!(r.up && r.up.ion);
  if (r.brk > .05) {
    const lx = r.brkL.x, ly = r.brkL.y; [-1, 1].forEach(sd => { ctx.save(); ctx.translate(sd * (hw - 2), -H2 * .78); ctx.rotate(Math.atan2(ly, lx) - Math.PI / 2); plume(ctx, 4.5, 30 * r.brk, t, sd * 2.3, ion, .3); ctx.restore(); });
  }
  if (Math.abs(r.turnJ) > .05) {
    const s = Math.sign(r.turnJ), k = Math.abs(r.turnJ);
    ctx.save(); ctx.translate(-s * (hw - 1), -H2 * .9); ctx.rotate(-s * Math.PI / 2 + Math.PI); plume(ctx, 3, 18 * k, t, 7.7, ion, .2); ctx.restore();
    ctx.save(); ctx.translate(s * (hw - 1), -H2 * .08); ctx.rotate(s * Math.PI / 2 + Math.PI); plume(ctx, 3, 18 * k, t, 3.3, ion, .2); ctx.restore();
  }
}
function drawLegs(ctx, r, ext, feet) {
  // feet: [{x,y}] Fußpunkte relativ zum Ursprung (Düse), ext 0..1
  const hw = rocketHalfW(r);
  ctx.fillStyle = '#6b5e6e';
  [-1, 1].forEach((sd, i) => {
    const ax = sd * (hw - 8), ay = -26, f = feet ? feet[i] : { x: sd * (hw + 14), y: 12 };
    const fx = lerp(sd * (hw - 4), f.x, ext), fy = lerp(-14, f.y, ext), n = 14;
    for (let k = 0; k <= n; k++) { const t = k / n, x = Math.round(lerp(ax, fx, t) / 2) * 2, y = Math.round(lerp(ay, fy, t) / 2) * 2; ctx.fillStyle = k % 4 === 0 ? '#8a7d90' : '#5b4f60'; ctx.fillRect(x - 2, y - 2, 4, 4); }
    ctx.fillStyle = '#d98a3e'; ctx.fillRect(Math.round(fx / 2) * 2 - 6, Math.round(fy / 2) * 2, 12, 4);
  });
}

/* ---------- Spielfigur ---------- */
function drawAstro(ctx, frame, dir) {
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.scale(dir, 1);
  ctx.drawImage(ASTRO[frame], -6 * PX, -16 * PX, 12 * PX, 16 * PX); ctx.restore();
}

/* ---------- Vorkommen ---------- */
function drawDeposit(ctx, d, t) {
  const f = d.left / d.max, sc = .45 + .55 * f, rnd = mulberry32(d.seed), R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x * 2, y * 2, w * 2, h * 2); };
  if (d.type === 'ice') {
    const n = Math.max(2, Math.round(3 + 2 * f));
    for (let i = 0; i < n; i++) {
      const x = Math.round((i - (n - 1) / 2) * 4 + (rnd() - .5) * 2), hgt = Math.round((6 + rnd() * 9) * sc), w = 3 + (rnd() < .4 ? 1 : 0);
      for (let r = 0; r < hgt; r++) { const tw = r > hgt - 3 ? w - (r - (hgt - 3)) - 0 : w; const ww = Math.max(1, tw); R(x - ww / 2 | 0, -r - 1, ww, 1, r > hgt * .55 ? '#7ef5e0' : '#27c7b5'); }
      R(x - 1, -hgt + 1, 1, hgt - 2, '#e2fff8'); R(x + w / 2 - 1 | 0, -hgt * .6 | 0, 1, hgt * .5 | 0, '#14707a');
    }
    R(-8, -1, 16, 1, '#14707a');
  } else if (d.type === 'metal') {
    const n = Math.max(2, Math.round(2 + 2 * f));
    for (let i = 0; i < n; i++) {
      const w = Math.round((7 + rnd() * 6) * sc), h = Math.round((5 + rnd() * 7) * sc), x = Math.round((i - (n - 1) / 2) * 6 + (rnd() - .5) * 2);
      R(x - w / 2 | 0, -h, w, h, '#6f6a7c'); R(x - w / 2 | 0, -h, w, 2, '#9a95a8'); R(x - w / 2 | 0, -h, 2, h, '#8b869a'); R(x + w / 2 - 2 | 0, -h + 2, 2, h - 2, '#4b4658');
      R(x - w / 2 | 0, -h, 1, 1, '#4b4658'); R(x + w / 2 - 1 | 0, -h, 1, 1, '#4b4658');
      R(x - 1, -h + 3, 2, 1, '#e29a4a'); R(x + 1, -h + 5 > -1 ? -2 : -h + 5, 1, 1, '#ffd08a');
    }
  } else if (d.type === 'gold') {
    const n = Math.max(2, Math.round(2 + 2 * f)), pulse = .5 + .5 * Math.sin(t * 2.4 + d.seed);
    for (let i = 0; i < n; i++) {
      const w = Math.round((6 + rnd() * 5) * sc), h = Math.round((4 + rnd() * 6) * sc), x = Math.round((i - (n - 1) / 2) * 6 + (rnd() - .5) * 2);
      R(x - w / 2 | 0, -h, w, h, '#b88a1e'); R(x - w / 2 | 0, -h, w, 2, '#ffe066'); R(x - w / 2 | 0, -h, 2, h, '#f2c640'); R(x + w / 2 - 2 | 0, -h + 2, 2, h - 2, '#7a5a10');
      R(x - w / 2 + 1 | 0, -h + 1 - 0, 1, 1, '#fff6c0'); if (pulse > .8) R(x + 1, -h + 1, 1, 1, '#ffffff');
    }
    R(-9, -1, 18, 1, '#7a5a10');
  } else if (d.type === 'rare') {
    const n = Math.max(2, Math.round(2 + 2 * f)), pulse = .5 + .5 * Math.sin(t * 3.2 + d.seed);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0, -12, 2, 0, -12, 36); g.addColorStop(0, `rgba(226,100,255,${.24 + .18 * pulse})`); g.addColorStop(1, 'rgba(226,100,255,0)'); ctx.fillStyle = g; ctx.fillRect(-40, -52, 80, 60); ctx.restore();
    for (let i = 0; i < n; i++) {
      const x = Math.round((i - (n - 1) / 2) * 5 + (rnd() - .5) * 2), h = Math.round((7 + rnd() * 8) * sc), w = 4;
      for (let r = 0; r < h; r++) { const k = r / h, ww = Math.max(1, Math.round(w * (k < .6 ? 1 : 1.6 - k * 1.0))); R(x - ww / 2 | 0, -r - 1, ww, 1, k > .55 ? '#f09aff' : '#a838d8'); }
      R(x - 1, -h * .7 | 0, 1, h * .45 | 0, '#fde6ff'); R(x + 1, -3, 1, 2, '#5e1a86');
    }
  } else {
    const n = Math.max(1, Math.round(1 + 2 * f)), pulse = .5 + .5 * Math.sin(t * 3 + d.seed);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0, -14, 2, 0, -14, 40); g.addColorStop(0, `rgba(255,240,90,${.32 + .2 * pulse})`); g.addColorStop(1, 'rgba(255,240,90,0)'); ctx.fillStyle = g; ctx.fillRect(-44, -56, 88, 80); ctx.restore();
    for (let i = 0; i < n; i++) {
      const x = Math.round((i - (n - 1) / 2) * 5), h = Math.round((8 + rnd() * 7) * sc), w = 4;
      for (let r = 0; r < h; r++) { const k = r / h, ww = Math.max(1, Math.round(w * (k < .5 ? .5 + k : 1.5 - k))); R(x - ww / 2 | 0, -r - 1, ww, 1, k > .6 ? '#f4ff7a' : '#b6e32a'); }
      R(x - 1, -h * .65 | 0, 1, h * .4 | 0, '#fff'); R(x + 1, -3, 1, 2, '#6a8f12');
    }
  }
}

/* ---------- Basismodule ---------- */
const MOD = {
  hab: { name: 'Basis-Container', cost: { metal: 10, cells: 2 }, info: 'Wohnmodul: −35 % Wasser- und Stromverbrauch an Land.' },
  solar: { name: 'Solarpanel', cost: { metal: 6, cells: 1 }, info: 'Senkt den Stromverbrauch an Land um 40 %.' },
  gen: { name: 'Generator', cost: { metal: 8, gold: 1 }, info: 'Verbrennt Energiezellen automatisch zu Strom, wenn er knapp wird.' },
  wat: { name: 'Trinkwasser-Generator', cost: { metal: 7, cells: 1 }, info: 'Wandelt Eis automatisch in Trinkwasser um.' },
  cfab: { name: 'Zellenfabrik', cost: { metal: 10, gold: 2 }, info: 'Stellt aus 2 Metall + 1 Eis neue Energiezellen her.' },
  drill: { name: 'Bohrturm', cost: { metal: 9, cells: 1 }, info: 'Handabbau schneller, mehr Ertrag; Geräte arbeiten schneller.' },
  fab: { name: 'Werkstatt', cost: { metal: 14, cells: 2, gold: 2 }, info: 'Schaltet die Fertigung von Schiffsteilen frei.' }
};
const MACHINE = { name: 'Abbaumaschine', cost: { metal: 6, cells: 1 } };
const RIG = { ice: MACHINE, metal: MACHINE, cells: MACHINE, gold: MACHINE, rare: MACHINE };
const RIG_RATE = { ice: [2, 4.5], metal: [2, 4.5], cells: [1, 5.5], gold: [1, 8], rare: [1, 9] };
const PILE_CAP = { ice: 16, metal: 16, cells: 8, gold: 6, rare: 6 };
const RES_COL = { ice: '#7ef5e0', metal: '#e6e2f2', cells: '#5dff3a', gold: '#ffd24a', rare: '#f09aff' };
const TIER_N = ['sehr gering', 'gering', 'ergiebig', 'sehr ergiebig'];
const richTier = d => { const v = d.max / ({ ice: 1, metal: 1, cells: 2, gold: 3, rare: 3 }[d.type] || 1); return v < 6 ? 0 : v < 12 ? 1 : v < 22 ? 2 : 3; };
const UPG = {
  armor: { name: 'Titanpanzerung', cost: { metal: 12, gold: 3 }, req: [], info: 'Goldene Platten: Rumpfschaden −40 %.' },
  radar: { name: 'Fernradar', cost: { rare: 5, metal: 8, gold: 2 }, req: [], info: 'Parabolantenne: Sensorreichweite +60 %.' },
  sail: { name: 'Solar-Ausleger', cost: { gold: 4, rare: 2, metal: 6 }, req: ['armor'], info: 'Ausklappbare Paneele: laden im Flug Strom – je näher an einer Sonne, desto mehr (bis +2,2/s); im leeren All nichts.' },
  ion: { name: 'Ionentriebwerk', cost: { metal: 10, rare: 4, cells: 2 }, req: ['radar'], info: 'Blauer Antrieb: +25 % Schub, −20 % Verbrauch.' },
  shield: { name: 'Meteoritenschild', cost: { rare: 6, gold: 4, cells: 3 }, req: ['armor', 'sail'], info: 'Energiefeld am Bug: Hagelschaden −75 %.' }
};
function drawModule(ctx, type, t, active) {
  const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x * 2, y * 2, w * 2, h * 2); };
  if (type === 'hab') {
    R(-12, -2, 24, 2, '#5b4a44'); R(-11, -13, 22, 11, '#c7a98a'); R(-11, -13, 22, 2, '#e3cdb0'); R(-11, -4, 22, 2, '#8d6f57'); R(-11, -13, 1, 11, '#e3cdb0');
    R(-7, -10, 3, 4, '#ffc65c'); R(-2, -10, 3, 4, '#ffc65c'); R(3, -10, 4, 4, '#ffb040'); R(-7, -10, 3, 1, '#fff0b8');
    R(7, -19, 1, 6, '#6c5d58'); R(5, -21, 5, 2, '#d9cdb8'); R(6, -22, 3, 1, '#ffb347'); R(-13, -6, 2, 4, '#7a5a40');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0, -16, 4, 0, -16, 54); g.addColorStop(0, 'rgba(255,170,70,.28)'); g.addColorStop(1, 'rgba(255,170,70,0)'); ctx.fillStyle = g; ctx.fillRect(-60, -80, 120, 90); ctx.restore();
  } else if (type === 'gen') {
    R(-1, -10, 2, 10, '#6c5d58'); R(-3, -1, 6, 1, '#4a3f3a');
    [-1, 1].forEach(s => { for (let i = 0; i < 4; i++) { const x = s < 0 ? -13 + i * 3 : 2 + i * 3; R(x, -17 + (s < 0 ? i : 3 - i), 3, 8, i % 2 ? '#3f58b8' : '#2f4496'); R(x, -17 + (s < 0 ? i : 3 - i), 3, 1, '#9fb4ff'); } });
  } else if (type === 'fab') {
    R(-11, -2, 22, 2, '#5b4a44'); R(-10, -12, 20, 10, '#7a7f92'); R(-10, -12, 20, 2, '#a9aebf'); R(-10, -12, 2, 10, '#9297a8'); R(8, -12, 2, 10, '#555a6c');
    R(-6, -9, 6, 5, '#23273a'); R(-5, -8, 4, 3, active || Math.sin(t * 6) > 0 ? '#ffb347' : '#8a5a2a');
    R(2, -16, 2, 4, '#6c5d58'); R(0, -20, 8, 2, '#c9482a'); R(6, -18, 1, 6, '#6c5d58');
    if (Math.sin(t * 9) > .6) { R(5, -10, 1, 1, '#fff3b0'); R(3, -9, 1, 1, '#ffd24a'); }
  } else if (type === 'solar') {
    R(-1, -8, 2, 8, '#6c5d58'); R(-3, -1, 6, 1, '#4a3f3a');
    for (let i = 0; i < 3; i++) { const x = -12 + i * 8; R(x, -17 + i, 7, 8, '#27408f'); R(x, -17 + i, 7, 1, '#9ab4ff'); R(x + 3, -17 + i, 1, 8, '#5f82e0'); R(x, -13 + i, 7, 1, '#5f82e0'); }
  } else if (type === 'cfab') {
    R(-11, -2, 22, 2, '#5b4a44'); R(-10, -11, 20, 9, '#8a7a4a'); R(-10, -11, 20, 2, '#d8c36a'); R(-10, -11, 2, 9, '#bba74e');
    const pu = .5 + .5 * Math.sin(t * 5); R(-6, -8, 12, 4, '#2a2410'); R(-5, -7, 3 + (pu * 6 | 0), 2, '#f4ff7a');
    R(4, -17, 3, 6, '#6c5d58'); R(3, -18, 5, 1, '#d8c36a'); if (Math.sin(t * 7) > .3) R(5, -20, 1, 2, '#f4ff7a');
  } else if (type === 'rec' || type === 'wat') {
    R(-7, -2, 14, 2, '#5b4a44'); R(-6, -15, 12, 13, '#8f99a8'); R(-6, -15, 2, 13, '#b9c2d0'); R(4, -15, 2, 13, '#5f6978'); R(-6, -15, 12, 1, '#5f6978');
    R(-3, -11, 6, 6, '#1d4f66'); R(-3, -8 - Math.round(1 + Math.sin(t * 2)), 6, 3, '#43e0c8'); R(6, -10, 5, 1, '#6c5d58'); R(10, -10, 1, 8, '#6c5d58');
  } else {
    const ph = active ? Math.sin(t * 14) * 1.5 : 0;
    R(-9, -2, 18, 2, '#5b4a44');
    for (let i = 0; i < 6; i++) { R(-8 + i * 0.6 | 0, -3 - i * 3, 1, 3, '#a65b2e'); R(7 - i * 0.6 | 0, -3 - i * 3, 1, 3, '#a65b2e'); R(-8 + i * .6 | 0, -3 - i * 3, 16 - i * 1.2 | 0, 1, '#c97a3f'); }
    R(-5, -21, 10, 3, '#8a5a3a'); R(-1, -25, 2, 4, '#6c5d58'); R(-2, -15 + (ph | 0), 4, 5, '#d0c6b4'); R(-1, -10 + (ph | 0), 2, 8, '#8f99a8');
  }
}

/* ---------- Forschungs-Modul (v0.38): EIN Block direkt an der Basisstation, wächst mit jeder Stufe ----------
   Einheiten wie drawModule (1 = 2 px). Zweige: solar = Paneele auf dem Dach, gen = Generator-Kamin mit Spule,
   fab = Antennenmast (ab II Schüssel), wat = Tankkuppel, cfab = Uran-Container, drill = Bohrturm. Ab Stufe IV leuchtet das Teil. */
const LAB_BR = ['solar', 'gen', 'wat', 'cfab', 'drill', 'fab'];
function labLayout(lv) {
  const L = k => (lv && lv[k]) || 0, S = LAB_BR.reduce((a, k) => a + L(k), 0);
  const bw = S ? 16 + Math.min(14, S) : 12, bh = S ? 10 + Math.min(5, S / 5 | 0) : 3;
  const parts = []; let x = bw;
  if (L('wat')) { const r = 3 + L('wat'); parts.push({ k: 'wat', x: x + 1, w: r * 2 }); x += r * 2 + 1; }
  if (L('cfab')) { const n = Math.min(3, L('cfab')); parts.push({ k: 'cfab', x: x + 1, w: n * 4 }); x += n * 4 + 1; }
  if (L('drill')) { parts.push({ k: 'drill', x: x + 1, w: 8 }); x += 9; }
  return { S, bw, bh, W: x, parts, L };
}
function drawLab(ctx, lv, t, sel) { // sel: 'body' oder ein Anbau-Schlüssel → nur dieses Teil, zentriert (jedes Teil steht einzeln auf der Krümmung)
  const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x * 2, y * 2, w * 2, h * 2); };
  const Y = labLayout(lv), { S, bw, bh, W, L } = Y, x0 = sel === 'body' ? -bw / 2 : 0, body = !sel || sel === 'body', glow = (cx, cy, r, rgb, a) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(cx * 2, cy * 2, 1, cx * 2, cy * 2, r * 2); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = g; ctx.fillRect((cx - r) * 2, (cy - r) * 2, r * 4, r * 4); ctx.restore(); };
  if (!S && body) { // Stufe 0: Rohbau-Stumpf mit Fundament, Armierung und Schild
    R(x0, -2, bw, 2, '#5b4a44'); R(x0 + 1, -4, bw - 2, 2, '#8d8478'); for (let i = 0; i < 4; i++) R(x0 + 2 + i * 3, -8 + (i % 2), 1, 4 - (i % 2), '#a65b2e');
    R(x0 + bw - 4, -9, 1, 5, '#6c5d58'); R(x0 + bw - 6, -11, 6, 3, '#ffd24a'); R(x0 + bw - 5, -10, 4, 1, '#3a2a1a'); return;
  }
  if (!body) { for (const p of Y.parts) if (p.k === sel) labPart(ctx, p, -p.w / 2, L, t, R, glow); return; }
  if (S >= 10) glow(x0 + (sel ? bw : W) / 2, -bh / 2 - 2, W * .7 + 6, '255,190,110', Math.min(.28, .1 + S * .006));
  // Verbindungsschleuse zur Basis (links) + Hauptblock
  R(x0 - 2, -7, 3, 5, '#8d6f57'); R(x0 - 2, -7, 3, 1, '#e3cdb0');
  R(x0, -2, bw, 2, '#5b4a44'); R(x0, -2 - bh, bw, bh, '#bfa384'); R(x0, -2 - bh, bw, 2, '#e3cdb0'); R(x0, -4, bw, 2, '#8d6f57'); R(x0 + bw - 1, -2 - bh, 1, bh, '#8d6f57');
  const nw = 1 + Math.min(4, S / 4 | 0); for (let i = 0; i < nw; i++) { const wx = x0 + 3 + i * Math.max(4, (bw - 6) / nw); R(wx, -bh + 1, 3, 3, (Math.sin(t * 1.3 + i * 2) > -.7) ? '#7fd8ff' : '#3a6f96'); R(wx, -bh + 1, 3, 1, '#d8f6ff'); }
  for (let i = 0; i < Math.min(6, S / 3 | 0); i++) R(x0 + 2 + i * 3, -3, 1, 1, Math.sin(t * 4 + i) > 0 ? '#5dff3a' : '#2a6a1a'); // Statuslämpchen
  const roof = -2 - bh;
  if (L('solar')) { const n = L('solar'); for (let i = 0; i < n; i++) { const px = x0 + 1 + i * 5; if (px + 4 > x0 + bw * .55 + 6) break; R(px + 2, roof - 3, 1, 3, '#6c5d58'); R(px, roof - 6 - (i % 2), 4, 3, '#27408f'); R(px, roof - 6 - (i % 2), 4, 1, '#9ab4ff'); R(px + 2, roof - 6 - (i % 2), 1, 3, '#5f82e0'); }
    if (n >= 4) glow(x0 + 6, roof - 5, 10, '120,170,255', .18); }
  if (L('fab')) { const n = L('fab'), mx = x0 + bw * .55 | 0, mh = 6 + n * 4; R(mx, roof - mh, 1, mh, '#8f99a8'); for (let y = 2; y < mh; y += 3) R(mx - 1, roof - y, 3, 1, '#6c7488');
    if (n >= 2) { R(mx + 1, roof - mh + 1, 4, 1, '#cdd6e2'); R(mx + 3, roof - mh - 1, 2, 4, '#e3e8f2'); } const on = Math.sin(t * 5) > 0; R(mx, roof - mh - 2, 1, 2, on ? '#ff5a4a' : '#7a2a24'); if (on && n >= 3) glow(mx + .5, roof - mh - 1, 4, '255,90,74', .45); }
  if (L('gen')) { const n = L('gen'), gx = x0 + bw - 6, gh = 3 + n * 2; R(gx, roof - gh, 4, gh, '#6c5d58'); R(gx, roof - gh, 4, 1, '#9b8c86'); for (let i = 0; i < n; i++) R(gx - 1, roof - 2 - i * 2, 6, 1, i % 2 ? '#3f58b8' : '#ffb347');
    if (Math.sin(t * 9) > .5 && n >= 3) { R(gx + 1, roof - gh - 2, 1, 1, '#fff3b0'); R(gx + 3, roof - gh - 1, 1, 1, '#ffd24a'); } if (n >= 4) glow(gx + 2, roof - gh / 2, 8, '255,180,80', .3); }
  if (!sel) for (const p of Y.parts) labPart(ctx, p, x0 + p.x, L, t, R, glow);
}
function labPart(ctx, p, px, L, t, R, glow) {
  {
    if (p.k === 'wat') { const n = L('wat'), r = 3 + n; R(px, -2, p.w, 2, '#5b4a44'); for (let y = 0; y < r; y++) { const hw = Math.round(Math.sqrt(r * r - y * y)); R(px + r - hw, -3 - y, hw * 2, 1, y < r * .45 + Math.sin(t * 2) * .5 ? '#43e0c8' : '#8f99a8'); } R(px + r - 1, -3 - r, 2, 1, '#cdd6e2'); if (n >= 4) glow(px + r, -3 - r / 2, r + 5, '67,224,200', .25); }
    else if (p.k === 'cfab') { const n = L('cfab'), pu = .5 + .5 * Math.sin(t * 5); for (let i = 0; i < n; i++) { const c = i % 3, row = i / 3 | 0, bx = px + c * 4, by = -2 - row * 5; R(bx, by - 5, 3, 5, '#8a7a4a'); R(bx, by - 5, 3, 1, '#d8c36a'); R(bx + 1, by - 3, 1, 1, pu > .5 ? '#f4ff7a' : '#9aa040'); }
      if (n >= 4) glow(px + p.w / 2, -5, 9, '230,255,110', .2 + .15 * pu); }
    else if (p.k === 'drill') { const n = L('drill'), th = 6 + n * 3, ph = Math.sin(t * 6) * .8; R(px, -2, 8, 2, '#5b4a44'); for (let i = 0; i < th / 3; i++) { R(px + 1 + (i * .3 | 0), -3 - i * 3, 1, 3, '#a65b2e'); R(px + 6 - (i * .3 | 0), -3 - i * 3, 1, 3, '#a65b2e'); R(px + 1, -3 - i * 3, 6, 1, '#c97a3f'); }
      R(px + 2, -th - 4, 4, 2, '#8a5a3a'); R(px + 3, -8 + (ph | 0), 2, 6, '#8f99a8'); if (n >= 4) glow(px + 4, -th - 3, 6, '255,150,80', .3); }
  }
}

/* ---------- Sternenhimmel ---------- */
function makeStarTile(size, count, seed, maxR, tint) {
  const c = mkCanvas(size, size), x = c.getContext('2d'), rnd = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const px = Math.floor(rnd() * size), py = Math.floor(rnd() * size), b = .35 + rnd() * .65, s = rnd() < .08 ? maxR : Math.max(1, maxR - 1);
    const warm = rnd() < .2; x.fillStyle = warm ? `rgba(255,220,170,${b})` : `rgba(${tint},${b})`; x.fillRect(px, py, s, s);
  }
  return c;
}
function makeNebula(w, h, seed) {
  const c = mkCanvas(w, h), x = c.getContext('2d'), rnd = mulberry32(seed);
  const g = x.createLinearGradient(0, 0, w * .4, h); g.addColorStop(0, '#190838'); g.addColorStop(.55, '#220a4a'); g.addColorStop(1, '#11052b'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) {
    const px = rnd() * w, py = rnd() * h, r = 160 + rnd() * 280, gg = x.createRadialGradient(px, py, 0, px, py, r);
    const hue = rnd() < .5 ? '110,40,190' : '70,40,170'; gg.addColorStop(0, `rgba(${hue},.28)`); gg.addColorStop(1, `rgba(${hue},0)`); x.fillStyle = gg; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  return c;
}

/* ---------- Schöneres Weltall ---------- */
// Kachelbare Nebelwolken (fbm), in mehreren Farben
function makeCloudTile(size, seed, rgbList, alpha) {
  const c = mkCanvas(size, size), x = c.getContext('2d'), img = x.createImageData(size, size), d = img.data, S = 3;
  const sm = Math.ceil(size / S), nz = new Float32Array(sm * sm);
  const wrapN = (ix, iy, f, sd) => { // periodisches Rauschen: Summe wrapped Value-Noise
    const g = (X, Y) => hash2(((X % f) + f) % f, ((Y % f) + f) % f, sd);
    const fx = ix * f / sm, fy = iy * f / sm, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (g(x0, y0) * (1 - sx) + g(x0 + 1, y0) * sx) * (1 - sy) + (g(x0, y0 + 1) * (1 - sx) + g(x0 + 1, y0 + 1) * sx) * sy;
  };
  for (let iy = 0; iy < sm; iy++) for (let ix = 0; ix < sm; ix++) nz[iy * sm + ix] = wrapN(ix, iy, 3, seed) * .5 + wrapN(ix, iy, 6, seed + 1) * .3 + wrapN(ix, iy, 12, seed + 2) * .2;
  const cols = rgbList.map(s => s.split(',').map(Number));
  for (let y = 0; y < size; y++) for (let xx = 0; xx < size; xx++) {
    const fx = xx / S, fy = y / S, x0 = Math.floor(fx) % sm, y0 = Math.floor(fy) % sm, x1 = (x0 + 1) % sm, y1 = (y0 + 1) % sm, tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
    const v = (nz[y0 * sm + x0] * (1 - tx) + nz[y0 * sm + x1] * tx) * (1 - ty) + (nz[y1 * sm + x0] * (1 - tx) + nz[y1 * sm + x1] * tx) * ty;
    const k = clamp((v - .42) * 3.2, 0, 1), cc = cols[Math.min(cols.length - 1, Math.floor(v * cols.length * 1.3) % cols.length)], o = (y * size + xx) * 4;
    d[o] = cc[0]; d[o + 1] = cc[1]; d[o + 2] = cc[2]; d[o + 3] = k * k * alpha * 255;
  }
  x.putImageData(img, 0, 0); return c;
}
// Sterne mit Farben und manchmal Strahlenkreuz
function makeColorStarTile(size, count, seed) {
  const c = mkCanvas(size, size), x = c.getContext('2d'), rnd = mulberry32(seed), tints = ['255,255,255', '190,215,255', '255,225,180', '255,190,170', '200,255,240'];
  for (let i = 0; i < count; i++) {
    const px = Math.floor(rnd() * size), py = Math.floor(rnd() * size), t = tints[Math.floor(rnd() * tints.length)], b = .5 + rnd() * .5;
    x.fillStyle = `rgba(${t},${b})`; x.fillRect(px, py, 2, 2);
    if (rnd() < .22) { x.fillStyle = `rgba(${t},${b * .45})`; x.fillRect(px - 2, py, 6, 2); x.fillRect(px, py - 2, 2, 6); }
  }
  return c;
}
// Ferne Galaxien (kleine Spiralen)
function makeGalaxyTile(size, count, seed) {
  const c = mkCanvas(size, size), x = c.getContext('2d'), rnd = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const px = rnd() * size, py = rnd() * size, r = 14 + rnd() * 26, rot = rnd() * TAU, flat = .35 + rnd() * .4, hue = ['200,170,255', '170,210,255', '255,200,170'][Math.floor(rnd() * 3)];
    x.save(); x.translate(px, py); x.rotate(rot); x.scale(1, flat);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(255,255,240,.9)'); g.addColorStop(.18, `rgba(${hue},.45)`); g.addColorStop(1, `rgba(${hue},0)`); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill();
    for (let a = 0; a < 2; a++) for (let k = 0; k < 26; k++) { const t = k / 26, ang = a * PI + t * 4.2, rr = t * r; x.fillStyle = `rgba(${hue},${(1 - t) * .35})`; x.fillRect(Math.cos(ang) * rr, Math.sin(ang) * rr, 2, 2); }
    x.restore();
  }
  return c;
}


/* Geräte auf Fundstellen */
/* ---------- Rohstoff-Brocken: jede Ressource eigene Form + Farbe (Pixelkarten) ---------- */
const PILE_SPR = {
  ice: { m: ['..a..', '.abA.', 'abbbA', 'abbbA', '.bbA.', '..A..'], p: { a: '#effffd', b: '#8fe8f8', A: '#2a8fb0' } },          // Eissplitter
  metal: { m: ['.aaaa.', 'abbbbA', 'bbcbbA', '.AAAA.'], p: { a: '#f2f0ff', b: '#aaa4c2', c: '#d8d4ea', A: '#55506a' } },         // Erzbarren
  cells: { m: ['.aa.', 'abbA', 'bccA', 'bcbA', 'bccA', '.AA.'], p: { a: '#e8ffd8', b: '#5dff3a', c: '#b8ff8a', A: '#1f7a10' }, glow: '#5dff3a' }, // Uran-Pellet
  gold: { m: ['.aa..', 'abbbA', 'bbbbA', 'bbbAA', '.AAA.'], p: { a: '#fff6c0', b: '#ffcc33', A: '#a86e0c' } },                   // Nugget
  rare: { m: ['..a..', '.abA.', '.abA.', 'abbbA', '.bbA.', '..A..'], p: { a: '#ffe0ff', b: '#c45cf0', A: '#5e2290' } }           // Kristall
};
const PILE_U = 1.25; // Welteinheiten je Pixel
// Schwere je Rohstoff (Eis/Uran leicht und springfreudig, Metall/Gold schwer und kompakt); die Planetengravitation skaliert das
const RES_W = { ice: .65, cells: .75, rare: 1, metal: 1.3, gold: 1.45 };
const pileE = (type, g) => (g || 1) * (RES_W[type] || 1);
function drawPileItem(c, type, x, y, seed, sx, sy) {
  const S = PILE_SPR[type] || PILE_SPR.metal, m = S.m, h = m.length, w = m[0].length, u = PILE_U, fx = (seed || 0) % 2 ? -1 : 1, kx = sx == null ? 1 : sx, ky = sy == null ? 1 : sy;
  if (S.glow) { c.save(); c.globalAlpha *= .28; c.fillStyle = S.glow; c.fillRect(x - (w / 2 + 1) * u * kx, y - (h + 1) * u * ky, (w + 2) * u * kx, (h + 2) * u * ky); c.restore(); } // Uran leuchtet
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const ch = m[j][i]; if (ch === '.') continue; c.fillStyle = S.p[ch]; c.fillRect(x + ((fx > 0 ? i : w - 1 - i) - w / 2) * u * kx, y + (j - h) * u * ky, u * kx + .05, u * ky + .05); }
}
// Pyramidenförmiger Haufen: unterste Reihe am breitesten, Höhe wächst mit dem Stapel
function pileLayout(type, n, g) {
  const cap = PILE_CAP[type] || 12, e = pileE(type, g); let B = 1; while (B * (B + 1) / 2 < cap) B++; if (cap > 10) B = Math.max(4, B - 1);
  B += e > 1.5 ? 1 : 0; B += e > 2.2 ? 1 : 0; // schwer: breiter, flacher
  const loose = Math.max(0, .8 - e), fl = pileFlat(e), S = PILE_SPR[type] || PILE_SPR.metal, sx = S.m[0].length * PILE_U * (.82 + loose * .45) * (e > 1.5 ? 1.05 : 1), sy = S.m.length * PILE_U * .62 * fl.ky * (1 + loose * .9), out = []; // leicht: locker, Lücken, höher
  for (let k = 0, i = 0; i < n; k++) { const wr = Math.max(1, B - k); for (let q = 0; q < wr && i < n; q++, i++) { const jit = ((i * 37) % 7 - 3) * (.25 + loose * 1.2); out.push({ x: 30 + (q - (wr - 1) / 2) * sx + jit, y: -k * sy - loose * (((i * 53) % 5) * .8 + (k ? 1.5 : 0)), i }); } }
  return out;
}
// Plattdrücken: hohe effektive Schwere = flachere, breitere Brocken
function pileFlat(e) { const f = clamp((e - 1) / 1.6, -.5, 1); return { kx: 1 + .22 * Math.max(0, f), ky: 1 - .38 * Math.max(0, f) }; }
const PILE_HOLE = 15;
function drawPile(ctx, d, t, g) {
  // Öffnung im Boden (Schacht), aus der die Brocken herausgedrückt werden
  if (d.rig || d.pile > 0) { ctx.fillStyle = '#4a3f3a'; ctx.fillRect(PILE_HOLE - 6, -2, 12, 2); ctx.fillStyle = '#120a1a'; ctx.fillRect(PILE_HOLE - 4, -2, 8, 2); ctx.fillStyle = '#6c5d58'; ctx.fillRect(PILE_HOLE - 6, -3, 2, 1); ctx.fillRect(PILE_HOLE + 4, -3, 2, 1); }
  const n = d.pile | 0;
  if (d._pn == null) d._pn = n;                     // beim ersten Anblick ohne Animation
  const e = pileE(d.type, g), fl = pileFlat(e), hop = 9 * Math.pow(e, -.9), slow = clamp(Math.pow(e, -.5), .55, 1.9), T1 = .16 * slow, T2 = .39 * slow;
  if (n > d._pn) { const pt = d._pt || (d._pt = []); for (let i = d._pn; i < n; i++) pt[i] = t + (i - d._pn) * .14 * slow; }
  if (n < d._pn) d._pt = [];
  d._pn = n; if (!n) return;
  const L = pileLayout(d.type, n, g), pt = d._pt || [], bob = e < .75 ? (.75 - e) * 4 : 0;
  for (const q of L) {
    const a = pt[q.i] != null ? t - pt[q.i] : 9, wob = bob ? Math.sin(t * 2.1 + q.i * 1.7) * bob * (1 + q.y / -20) : 0; // leicht: Brocken schweben halb und wippen
    if (a < 0) continue;                             // noch im Schacht
    if (a >= T1 + T2) { drawPileItem(ctx, d.type, q.x, q.y - Math.abs(wob), q.i, fl.kx, fl.ky); continue; }
    if (a < T1) { const k = a / T1; drawPileItem(ctx, d.type, PILE_HOLE, 2 - k * 9, q.i, .55 + .45 * k, fl.ky); continue; } // aus dem engen Loch drücken
    const k = (a - T1) / T2, ee = 1 - (1 - k) * (1 - k), x = PILE_HOLE + (q.x - PILE_HOLE) * ee, y = -7 + (q.y + 7) * ee - Math.sin(k * Math.PI) * hop - (k > .8 ? Math.sin((k - .8) / .2 * Math.PI) * 1.5 / e : 0);
    drawPileItem(ctx, d.type, x, y, q.i, fl.kx, fl.ky);   // Hüpfer auf den Haufen (leicht: hoch und langsam, schwer: kurz und flach)
  }
}
/* Fähnchen an bekannter Fundstelle: Farbe + Rohstoff-Symbol; ploppt beim Setzen hoch; ausgeblichen, wenn leer */
function drawFlag(c, d, t, faded) {
  const k = Math.min(1, Math.max(0, (t - (d.flag.t || 0)) / .35)), s = k >= 1 ? 1 : 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2); // Plopp mit Überschwingen
  const col = faded ? '#7a7488' : (RES_COL[d.type] || '#fff'); c.save(); if (faded) c.globalAlpha = .55;
  c.fillStyle = '#4a3f3a'; c.fillRect(-4, -2, 8, 2);
  c.scale(1, s); c.fillStyle = '#2b2438'; c.fillRect(-1, -28, 2, 28); c.fillStyle = '#cfc9de'; c.fillRect(-1, -28, 1, 28); c.fillStyle = '#ffd24a'; c.fillRect(-2, -30, 3, 2);
  for (let i = 0; i < 14; i++) { const wv = faded ? 0 : Math.round(Math.sin(t * 5 - i * .6) * .8); c.fillStyle = i === 13 ? 'rgba(0,0,0,.25)' : col; c.fillRect(1 + i, -27 + wv, 1, 10); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(1 + i, -18 + wv, 1, 1); }
  c.fillStyle = 'rgba(18,6,43,.55)'; c.fillRect(4, -25, 8, 7); c.save(); c.translate(8, -18.5); c.scale(.62, .62); drawPileItem(c, d.type, 0, 0, 0); c.restore();
  c.restore();
}
function drawRig(ctx, d, t, st) {
  const working = st === 'work', R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  R(-9, -2, 18, 2, '#4a3f3a');
  if (d.type === 'ice') { R(-2, -22, 4, 20, '#8f99a8'); R(-2, -22, 1, 20, '#cdd6e2'); R(2, -22, 7, 3, '#8f99a8'); R(8, -22, 2, 10, '#6c7686'); R(7, -13 + (working ? Math.round(Math.sin(t * 8)) : 0), 4, 2, '#7ef5e0'); }
  else { R(-1, -28, 2, 26, '#6c5d58'); R(-6, -28, 12, 4, '#a65b2e'); R(-4, -22 + (working ? Math.round(Math.sin(t * 14) * 2) : 0), 8, 5, '#d0c6b4'); R(-3, -16, 6, 12, '#7a7f92'); }
  if (d.pulse > 0) { const col = RES_COL[d.type] || '#fff'; ctx.save(); ctx.globalAlpha = Math.min(1, d.pulse * 1.4); ctx.fillStyle = col; ctx.fillRect(10, -6 - (1 - d.pulse) * 26, 4, 4); ctx.restore(); }
  R(-8, -9, 4, 4, '#23273a');
  const lamp = { work: Math.sin(t * 6) > 0 ? '#7dffb0' : '#2a8f5a', full: Math.sin(t * 4) > -.3 ? '#ffd24a' : '#7a5a10', empty: '#8a2a2a', nopow: Math.sin(t * 8) > 0 ? '#ff8a3a' : '#5a2a10' }[st] || '#555';
  R(-7, -8, 2, 2, lamp);
  if (d.pile != null) { const cap = PILE_CAP[d.type] || 12, f = Math.min(1, d.pile / cap); R(-8, -32, 16, 3, '#23273a'); R(-7, -31, 14 * f, 1, st === 'full' ? '#ffd24a' : (RES_COL[d.type] || '#fff')); }
}
function drawIcon(c, name) {
  c.clearRect(0, 0, 16, 16); const P = (pts, f, s) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = f; c.fill(); if (s) { c.strokeStyle = s; c.lineWidth = 1; c.stroke(); } };
  const Rr = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
  if (name === 'ice') { P([[8, 1], [14, 7], [8, 15], [2, 7]], '#7ef5e0', '#1d8f86'); P([[8, 1], [2, 7], [8, 8]], '#d6fff8'); P([[8, 8], [14, 7], [8, 15]], '#3cc4b4'); }
  else if (name === 'metal') { P([[4, 3], [12, 3], [13, 6], [3, 6]], '#eeeaf7', '#5a5470'); P([[3, 6], [13, 6], [15, 13], [1, 13]], '#b4adc8', '#5a5470'); Rr(5, 8, 6, 1, '#ece8f5'); }
  else if (name === 'gold') { P([[4, 3], [12, 3], [13, 6], [3, 6]], '#fff0a0', '#7a5a10'); P([[3, 6], [13, 6], [15, 13], [1, 13]], '#f2c640', '#7a5a10'); Rr(5, 8, 6, 1, '#fff6c0'); }
  else if (name === 'rare') { P([[8, 1], [12, 5], [12, 11], [8, 15], [4, 11], [4, 5]], '#e264ff', '#5e1a86'); P([[8, 1], [4, 5], [4, 11], [8, 8]], '#fde6ff'); P([[8, 8], [12, 5], [12, 11], [8, 15]], '#a838d8'); }
  else if (name === 'cells') { // Uran: leuchtender Brennstab mit Strahlungszeichen
    c.save(); c.shadowColor = '#5dff3a'; c.shadowBlur = 4; Rr(4, 1, 8, 14, '#1d5a12'); c.restore(); Rr(5, 2, 6, 12, '#5dff3a'); Rr(5, 2, 2, 12, '#c8ffb0'); Rr(4, 1, 8, 1, '#2a3a24'); Rr(4, 14, 8, 1, '#2a3a24');
    c.fillStyle = '#123a0a'; c.beginPath(); c.arc(8, 8, 1.2, 0, 6.3); c.fill(); for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * 2.094; c.beginPath(); c.moveTo(8, 8); c.arc(8, 8, 3.4, a - .5, a + .5); c.closePath(); c.fill(); } }
  else if (name === 'mach') { Rr(2, 12, 12, 2, '#4a3f3a'); Rr(7, 2, 2, 10, '#8f99a8'); Rr(3, 2, 8, 3, '#d98a3e'); Rr(9, 5, 4, 2, '#cdd6e2'); Rr(5, 8, 3, 3, '#7dffb0'); }
  else if (name === 'water') { P([[8, 1], [13, 9], [13, 11], [11, 14], [5, 14], [3, 11], [3, 9]], '#4aa8ff', '#1d4f99'); P([[6, 8], [5, 11], [6, 12], [7, 10]], '#d6efff'); }
  else if (name === 'power') { P([[9, 1], [3, 9], [7, 9], [6, 15], [13, 6], [9, 6]], '#ffd24a', '#7a5a10'); }
  else if (name === 'fuel') { Rr(4, 2, 7, 12, '#e8552b'); Rr(4, 2, 7, 2, '#ffb347'); Rr(11, 5, 3, 2, '#9a8fb8'); Rr(6, 6, 3, 5, '#fff3b0'); Rr(3, 14, 9, 1, '#4a2a2a'); }
  else if (name === 'hull') { P([[8, 1], [14, 3], [14, 9], [8, 15], [2, 9], [2, 3]], '#e08a5a', '#7a3a1a'); P([[8, 3], [12, 4], [12, 8], [8, 12]], '#f2b48a'); }
  else if (name === 'armor') { P([[8, 1], [14, 3], [14, 9], [8, 15], [2, 9], [2, 3]], '#f2c640', '#7a5a10'); Rr(7, 3, 2, 9, '#fff0a0'); Rr(4, 6, 8, 2, '#fff0a0'); }
  else if (name === 'radar') { P([[2, 4], [10, 4], [7, 11], [5, 11]], '#d6dbe6', '#555a6c'); Rr(7, 11, 2, 3, '#6c5d58'); Rr(5, 14, 6, 1, '#6c5d58'); Rr(10, 2, 2, 2, '#ff5a4a'); }
  else if (name === 'sail') { Rr(2, 3, 12, 10, '#27408f'); for (let x = 2; x < 14; x += 4) Rr(x, 3, 1, 10, '#9ab4ff'); for (let y = 3; y < 13; y += 4) Rr(2, y, 12, 1, '#9ab4ff'); }
  else if (name === 'ion') { P([[5, 2], [11, 2], [10, 7], [6, 7]], '#9aa3b5', '#4a5062'); P([[6, 7], [10, 7], [8, 15]], '#43c8e8'); P([[7, 7], [9, 7], [8, 12]], '#ffffff'); }
  else if (name === 'shield') { c.beginPath(); c.arc(8, 9, 6, Math.PI, 0); c.lineTo(14, 9); c.arc(8, 9, 6, 0, Math.PI, false); c.closePath(); c.fillStyle = 'rgba(120,220,255,.25)'; c.fill(); c.strokeStyle = '#7fe8ff'; c.lineWidth = 1.5; c.beginPath(); c.arc(8, 9, 6, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); P([[8, 5], [10, 9], [8, 13], [6, 9]], '#cfeeff'); }
  else { Rr(3, 3, 10, 10, '#888'); }
}
function iconCanvas(name, px) { const cv = document.createElement('canvas'); cv.width = cv.height = 16; cv.className = 'ic'; if (px) cv.style.width = cv.style.height = px + 'px'; drawIcon(cv.getContext('2d'), name); return cv; }
function moduleThumb(type) { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 56; cv.className = 'thumb'; const x = cv.getContext('2d'); x.translate(32, 52); x.scale(.9, .9); drawModule(x, type, 1, false); return cv; }
