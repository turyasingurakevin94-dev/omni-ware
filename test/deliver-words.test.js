/* Where an order goes, written by Sales and read by every app the same way, the receiver's name last (core/deliver.ts). */
const assert = require('assert'), os = require('os'), path = require('path');
const out = path.join(os.tmpdir(), 'ow-deliver.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core/deliver.ts')], bundle: true, platform: 'node', format: 'cjs', outfile: out });
const { readDeliver, writeDeliver, whenNow } = require(out);
const s = writeDeliver('Plot 14 · Lineup Rd', 'tomorrow morning', '0700 000 001', 'Okello');
assert.strictEqual(s, 'Plot 14, Lineup Rd · tomorrow morning · 0700 000 001 · Okello', 'a dot typed in the place does not split it');
assert.deepStrictEqual(readDeliver(s), { place: 'Plot 14, Lineup Rd', when: 'tomorrow morning', phone: '0700 000 001', who: 'Okello' });
assert.deepStrictEqual(readDeliver(writeDeliver('Lineup Rd', 'today afternoon', '', 'Okello')), { place: 'Lineup Rd', when: 'today afternoon', phone: null, who: 'Okello' }, 'no phone: the name is still the name');
assert.strictEqual(writeDeliver('Lineup Rd', 'today afternoon', '0700'), 'Lineup Rd · today afternoon · 0700', 'no name: as before');
assert.strictEqual(readDeliver('Lineup Rd').who, null, 'an old order holds the place alone');
// The day promised is said from today, not from the day it was placed (LINEUP St-52).
assert.strictEqual(whenNow('tomorrow morning', '2027-01-01', '2027-01-01'), 'tomorrow morning');
assert.strictEqual(whenNow('tomorrow morning', '2027-01-01', '2027-01-02'), 'today morning', 'the day after, tomorrow is today');
assert.strictEqual(whenNow('today afternoon', '2027-01-01', '2027-01-02'), 'late · Fri 1 Jan', 'a day gone by is late, with its date');
assert.strictEqual(whenNow('tomorrow afternoon', '2027-01-01', '2027-01-04'), 'late · Sat 2 Jan');
assert.strictEqual(whenNow('today-pm', null, '2027-01-02'), 'today-pm', 'with no day placed it is left alone');
assert.strictEqual(whenNow(null, '2027-01-01', '2027-01-02'), null);
console.log('deliver-words: ok');
