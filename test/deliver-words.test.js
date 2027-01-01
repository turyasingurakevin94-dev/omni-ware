/* Where an order goes, written by Sales and read by every app the same way, the receiver's name last (core/deliver.ts). */
const assert = require('assert'), os = require('os'), path = require('path');
const out = path.join(os.tmpdir(), 'ow-deliver.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core/deliver.ts')], bundle: true, platform: 'node', format: 'cjs', outfile: out });
const { readDeliver, writeDeliver } = require(out);
const s = writeDeliver('Plot 14 · Lineup Rd', 'tomorrow morning', '0700 000 001', 'Okello');
assert.strictEqual(s, 'Plot 14, Lineup Rd · tomorrow morning · 0700 000 001 · Okello', 'a dot typed in the place does not split it');
assert.deepStrictEqual(readDeliver(s), { place: 'Plot 14, Lineup Rd', when: 'tomorrow morning', phone: '0700 000 001', who: 'Okello' });
assert.deepStrictEqual(readDeliver(writeDeliver('Lineup Rd', 'today afternoon', '', 'Okello')), { place: 'Lineup Rd', when: 'today afternoon', phone: null, who: 'Okello' }, 'no phone: the name is still the name');
assert.strictEqual(writeDeliver('Lineup Rd', 'today afternoon', '0700'), 'Lineup Rd · today afternoon · 0700', 'no name: as before');
assert.strictEqual(readDeliver('Lineup Rd').who, null, 'an old order holds the place alone');
console.log('deliver-words: ok');
