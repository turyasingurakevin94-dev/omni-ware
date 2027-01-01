/* One double tap does one thing, even when the screen changes between the two (LINEUP Ac-10). */
const assert = require('assert'), os = require('os'), path = require('path');
const out = path.join(os.tmpdir(), 'ow-doubletap.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/ui/doubletap.ts')], bundle: true, platform: 'node', format: 'cjs', outfile: out });
let fn; global.document = { addEventListener: (_k, f) => { fn = f; } };
require(out);
const A = {}, B = {};
const tap = (ctl, t, x = 100, y = 100, trusted = true) => { let stopped = false; fn({ isTrusted: trusted, detail: 1, target: { closest: () => ctl }, timeStamp: t, clientX: x, clientY: y, preventDefault() {}, stopImmediatePropagation() { stopped = true; } }); return !stopped; };
assert.ok(tap(A, 1000)); assert.ok(!tap(B, 1200), 'another control came up under the finger');
assert.ok(tap(B, 2000), 'a later tap counts'); assert.ok(tap(B, 2100), 'a stepper tapped fast counts');
assert.ok(tap(A, 2200, 300), 'another place counts'); assert.ok(tap(B, 2250, 300, 100, false), 'the code\'s own clicks count');
console.log('double-tap: ok');
