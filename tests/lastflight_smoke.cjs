'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../lastflight');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const id of ['game', 'menu', 'mPlay', 'hud']) {
  assert.ok(html.includes('id="' + id + '"'), 'Missing game UI: ' + id);
}
for (const f of ['tracks.js','core.js','art.js','game.js']) {
  assert.ok(html.includes('src="' + f + '"'), 'Missing script: ' + f);
  execFileSync(process.execPath, ['--check', path.join(root, f)], {stdio:'inherit'});
}
for (const [, ref] of html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g)) {
  if (/^(?:https?:|data:|\/|#)/.test(ref)) continue;
  assert.ok(fs.existsSync(path.resolve(root, ref.split(/[?#]/)[0])), 'Missing asset: ' + ref);
}
const core = fs.readFileSync(path.join(root, 'core.js'), 'utf8');
// Execute only the pure helpers, not WebAudio, storage, or DOM event bindings.
const boundary = core.indexOf('const store =');
assert.ok(boundary > 0);
const helpers = core.slice(0, boundary);
const result = vm.runInNewContext(helpers + '\nJSON.stringify([clamp(7, 0, 5), lerp(2, 6, .5), Math.abs(angDiff(0, Math.PI * 2 - .1) + .1) < 1e-9, mulberry32(42)() === mulberry32(42)(), vnoise(1.2, 3.4, 42)])');
const [clamped, interpolated, angle, deterministic, noise] = JSON.parse(result);
assert.equal(clamped, 5);
assert.equal(interpolated, 4);
assert.ok(angle && deterministic && noise >= 0 && noise <= 1);
console.log('Last Flight: entry point, assets, JavaScript syntax and core helpers passed.');
