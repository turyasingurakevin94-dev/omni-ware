/* A cancelled order nobody packed asks the yard nothing; a packed one is a job until it is put back (LINEUP St-29). */
const assert = require('assert'), os = require('os'), path = require('path');
const out = path.join(os.tmpdir(), 'ow-store-yard.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core/store/yard.ts')], bundle: true, platform: 'node', outfile: out });
const { putAway } = require(out);
const o = (x) => ({ voided: true, status: 'cancelled', cancelledAt: 1, carrier: null, pickingStatus: null, putBack: null, lines: [{ qty: 2, pickStatus: null, pickedQty: null }], ...x });
assert.strictEqual(putAway(o({})), true, 'never packed: gone');
assert.strictEqual(putAway(o({ pickingStatus: 'done', lines: [{ qty: 1, pickStatus: 'short', pickedQty: 0 }] })), true, 'nothing found: gone');
assert.strictEqual(putAway(o({ pickingStatus: 'done', lines: [{ qty: 2, pickStatus: 'done', pickedQty: 2 }] })), false, 'packed: stays until put back');
assert.strictEqual(putAway(o({ pickingStatus: 'done', putBack: { at: 1 }, lines: [{ qty: 2, pickStatus: 'done', pickedQty: 2 }] })), true, 'put back: gone');
assert.strictEqual(putAway(o({ pickingStatus: 'in_progress' })), false, 'being packed now: they are told to stop');
assert.strictEqual(putAway(o({ carrier: { at: 1 } })), false, 'on a truck: it comes back');
assert.strictEqual(putAway(o({ voided: false, status: 'preparing', cancelledAt: null })), false, 'a live order');
console.log('store-put-back: ok');
