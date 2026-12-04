'use strict';
/* Last Flight – Kern: Hilfsfunktionen, Rauschen, Speicher, Ton, Eingabe */
const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const $ = s => document.querySelector(s);
function angDiff(a, b) { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; }
function lerpAng(a, b, t) { return a + angDiff(a, b) * t; }
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y, s) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return lerp(lerp(hash2(xi, yi, s), hash2(xi + 1, yi, s), u), lerp(hash2(xi, yi + 1, s), hash2(xi + 1, yi + 1, s), u), v); }
function fbm(x, y, s, o) { o = o || 3; let a = .5, f = 1, t = 0, n = 0; for (let i = 0; i < o; i++) { t += a * vnoise(x * f, y * f, s + i * 17); n += a; a *= .5; f *= 2; } return t / n; }
function cellNoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j; const px = cx + hash2(cx, cy, s), py = cy + hash2(cx, cy, s + 7);
    const d = Math.hypot(px - x, py - y);
    if (d < f1) { f2 = f1; f1 = d; id = hash2(cx, cy, s + 3); } else if (d < f2) f2 = d;
  }
  return [f1, f2, id];
}
function hexRGB(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
const fmt = n => Math.round(n).toLocaleString('de-DE');

const store = {
  get(k, d) { try { const v = localStorage.getItem('lastflight.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('lastflight.' + k, JSON.stringify(v)); if (k === 'vol' || k === 'sfxv' || k === 'mute' || k === 'name') localStorage.setItem('lastflight.pt', String(Date.now())); } catch (e) { } } // pt: Zeitpunkt der letzten Profil-Änderung (Name/Einstellungen) für das Zusammenführen
};

/* ---------- Ton (WebAudio, keine Dateien) ---------- */
const Snd = {
  USE_FILES: true, v: store.get('sfxv', .05), ctx: null, muted: store.get('mute', false), thr: null, buf: {}, meta: {}, loops: {}, last: {},
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      this.ctx = new C(); const len = this.ctx.sampleRate;
      this.nbuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.nbuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
    this.loadFiles();
  },
  loadFiles() {
    if (!this.ctx || this.loading) return; this.loading = true;
    fetch('assets/sfx2/manifest.json').then(r => r.json()).then(m => (m.sounds || []).forEach(s => {
      fetch('assets/sfx2/' + s.file).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).then(buf => { this.buf[s.key] = buf; }).catch(() => { });
    })).catch(() => { });
  },
  setV(v) { this.v = v; store.set('sfxv', v); },
  play(key, vol, rate, gap) {
    const b = this.buf[key]; if (!this.ctx || !b) return false; if (this.muted) return true;
    const now = this.ctx.currentTime; if (gap && this.last[key] && now - this.last[key] < gap) return true; this.last[key] = now;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate || 1; g.gain.value = (vol == null ? .8 : vol) * this.v;
    s.connect(g); g.connect(this.ctx.destination); s.start(); return true;
  },
  loopLevel(key, level, base) {
    const b = this.buf[key]; if (!this.ctx || !b) return false; let l = this.loops[key]; const target = this.muted ? 0 : Math.min(1, level) * (base == null ? .6 : base) * this.v;
    if (!l) { if (level <= .01) return true; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), m = this.meta[key] || {}; s.buffer = b; s.loop = true; if (m.loopEnd) { s.loopStart = m.loopStart || 0; s.loopEnd = m.loopEnd; } g.gain.value = 0; s.connect(g); g.connect(this.ctx.destination); s.start(0, s.loopStart || 0); l = this.loops[key] = { g }; }
    l.g.gain.setTargetAtTime(target, this.ctx.currentTime, .15); return true;
  },
  boom() { if (this.play('explosion', 1)) { setTimeout(() => this.play('debris', .7), 450); return; } this.noise(.85, .3, 680); this.tone(88, .6, 'triangle', .17, -48); },
  hit() { if (!this.play('collision', 1, .9 + Math.random() * .2, .12)) this.bad(); },
  tone(f, dur, type, vol, slide) {
    if (!this.ctx || this.muted) return; const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + dur);
    g.gain.setValueAtTime((vol || .08) * this.v * 8, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + .02);
  },
  noise(dur, vol, freq) {
    if (!this.ctx || this.muted) return; const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.nbuf; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 900;
    const g = c.createGain(); g.gain.setValueAtTime((vol || .1) * this.v * 8, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  },
  thrust(level) {
    if (!this.ctx) return;
    if (this.buf.thrust_loop) { this.loopLevel('thrust_loop', level * 1.2, .8); this.loopLevel('flame_loop', level * level, .6); if (this.thr) this.thr.g.gain.value = 0; return; }
    if (!this.thr) {
      const c = this.ctx, s = c.createBufferSource(); s.buffer = this.nbuf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const g = c.createGain(); g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(c.destination); s.start(); this.thr = { g };
    }
    this.thr.g.gain.setTargetAtTime(this.muted ? 0 : level * .06 * this.v * 8, this.ctx.currentTime, .05);
  },
  mine() { if (this.play('hammer_0' + (1 + Math.floor(Math.random() * 6)), .9, .9 + Math.random() * .2)) return; this.noise(.12, .12, 1400); this.tone(180, .08, 'square', .05, -80); },
  build() { if (this.play('hiss', .8, 1, .5)) return; this.tone(330, .09, 'square', .07); setTimeout(() => this.tone(495, .12, 'square', .07), 90); },
  ok() { if (this.play('ok', .8)) return; this.tone(520, .1, 'triangle', .08); },
  bad() { if (this.play('bad', .8, 1, .4)) return; this.tone(160, .25, 'sawtooth', .07, -60); },
  land() { if (this.play('hatch', .8)) return; this.noise(.5, .2, 500); this.tone(90, .4, 'sine', .15, -40); },
  toggle() { this.muted = !this.muted; store.set('mute', this.muted); if (this.muted && this.thr) this.thr.g.gain.value = 0; }
};

/* ---------- Eingabe ---------- */
const input = { jump: false, jumpEdge: false, left: false, right: false, thrust: false, brake: false, act: false, actEdge: false, fuelk: false, fuelkEdge: false, drink: false, board: false, boardEdge: false, cyc: false, cycEdge: false, alt: false, altEdge: false, rig: false, rigEdge: false };
const keyState = {}; const touchState = {};
function recomputeInput() {
  const k = keyState, t = touchState, es = (key, on) => { if (on && !input[key]) input[key + 'Edge'] = true; input[key] = on; };
  input.left = !!(k.ArrowLeft || k.a || k.A || t.left); input.right = !!(k.ArrowRight || k.d || k.D || t.right);
  es('act', !!(k.e || k.E || t.act)); es('fuelk', !!(k.r || k.R || t.fuelk)); es('board', !!(k.f || k.F || t.board));
  es('cyc', !!(k.q || k.Q || t.cyc)); es('rig', !!(k.g || k.G || t.rig)); es('alt', !!(k.x || k.X || t.alt)); es('jump', !!(k[' '] || t.jump));
  input.drink = !!(k.t || k.T || t.drink);
  input.thrust = !!(k.w || k.W || k.ArrowUp || k[' '] || t.thrust); input.brake = !!(k.ArrowDown || k.s || k.S || t.brake);
}

/* Frauenstimme für Warnungen: Dateien unter assets/voice/<name>.mp3 (fehlt eine, bleibt es still) */
const Voice = {
  on: true, last: {}, cache: {}, cur: null,
  say(key, gap) {
    if (!this.on || typeof Audio === 'undefined') return false;
    const now = performance.now(); if (now - (this.last[key] || -1e9) < (gap || 5000)) return false;
    if (this.cache[key] === 0) return false;
    let a = this.cache[key]; if (!a) { a = new Audio('assets/voice/' + key + '.mp3'); a.preload = 'auto'; a.onerror = () => { this.cache[key] = 0; }; this.cache[key] = a; }
    this.last[key] = now; try { if (typeof Snd !== 'undefined') Snd.play('radio_0' + (1 + Math.floor(Math.random() * 3)), 1); if (this.cur && !this.cur.paused && this.cur !== a) this.cur.pause(); a.currentTime = 0; a.volume = .22; a.onended = () => { if (typeof Snd !== 'undefined') Snd.play('radio_b', .8); }; const p = a.play(); if (p && p.catch) p.catch(() => {}); this.cur = a; } catch (e) {}
    return true;
  }
};
