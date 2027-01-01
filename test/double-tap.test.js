/* One double tap does one thing, even when the screen changes between the two (LINEUP Ac-10). */
const assert = require('assert'), os = require('os'), path = require('path');
const out = path.join(os.tmpdir(), 'ow-doubletap.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/ui/doubletap.ts')], bundle: true, platform: 'node', format: 'cjs', outfile: out });
let fn; global.document = { addEventListener: (_k, f) => { fn = f; } };
require(out);
const ctlOf = (more) => ({ more, getAttribute(k) { return k === 'data-more' ? this.more || null : null; } });
const A = ctlOf(), B = ctlOf();
const tap = (ctl, t, x = 100, y = 100, trusted = true) => { let stopped = false; fn({ isTrusted: trusted, detail: 1, target: { closest: () => ctl }, timeStamp: t, clientX: x, clientY: y, preventDefault() {}, stopImmediatePropagation() { stopped = true; } }); return !stopped; };
assert.ok(tap(A, 1000)); assert.ok(!tap(B, 1200), 'another control came up under the finger');
assert.ok(tap(B, 2000), 'a later tap counts'); assert.ok(tap(B, 2100), 'a stepper tapped fast counts');
assert.ok(tap(A, 2200, 300), 'another place counts'); assert.ok(tap(B, 2250, 300, 100, false), 'the code\'s own clicks count');
// A card's + becomes its stepper's +: two quick taps are 2, even when the page reuses the first button for something else.
const plus = ctlOf('Nails'), more = ctlOf('Nails'), other = ctlOf('Screws');
assert.ok(tap(plus, 5000)); plus.more = null; assert.ok(tap(more, 5100), 'the same job tapped fast counts');
assert.ok(!tap(other, 5200), 'another item\'s + under the finger does not');
console.log('double-tap: ok');
