/* A line nobody had is told to the customer, in words that are true (LINEUP Sa-8). */
const assert = require('assert'), path = require('path');
const out = path.join(require('os').tmpdir(), 'ow-gone-orders.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core/orders.ts')], bundle: true, platform: 'node', outfile: out });
const { goneSaid, goneItems } = require(out);
const L = (name, qty, state) => ({ itemId: name, name, unit: 'rolls', qty, state });
const o = (...lines) => ({ id: 1, lines });
assert.strictEqual(goneSaid(o(L('Garden hose', 1, 'waiting'), L('Garden hose', 1, 'dropped'))), 'we found 1 of the 2 Garden hose you asked for');
assert.strictEqual(goneSaid(o(L('Cement', 5, 'came'), L('Wood glue', 1, 'dropped'))), 'we could not find the Wood glue');
assert.strictEqual(goneSaid(o(L('Garden hose', 1, 'came'), L('Garden hose', 2, 'dropped'), L('Tape', 1, 'dropped'))), 'we found 1 of the 3 Garden hose you asked for, and we could not find the Tape');
assert.strictEqual(goneSaid(o(L('Cement', 5, 'came'))), '');
assert.strictEqual(goneItems(o(L('Tape', 1, 'dropped'), L('Tape', 2, 'dropped')))[0].gone, 3);
console.log('sales-gone-tell: ok');
