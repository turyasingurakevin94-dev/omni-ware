/* A promise to pay is shown while it is ahead, and holds the Manager's nudge (LINEUP D7-1, Ma-16). */
const assert = require('assert'), os = require('os'), path = require('path');
const load = (src) => { const out = path.join(os.tmpdir(), 'ow-promise-' + src.replace(/\W/g, '-') + '.cjs'); require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '..', src)], bundle: true, platform: 'node', outfile: out }); return require(out); };
const { promiseAhead } = load('src/core/customers.ts'), { watchTiles } = load('src/core/manager/today.ts');
const P = (on) => ({ id: 1, customerId: 'C1', on, madeOn: '2027-01-01', amount: 5 });
assert.strictEqual(promiseAhead({ promises: [P('2026-12-30'), P('2027-01-07'), P('2027-01-04')] }, { id: 'C1' }, '2027-01-01').on, '2027-01-04');
assert.strictEqual(promiseAhead({ promises: [P('2026-12-30')] }, { id: 'C1' }, '2027-01-01'), null);
const now = Date.parse('2027-01-01T09:00:00+03:00');
const tiles = (day, promises) => watchTiles({ orders: [], shop: { holdDays: 21, stageLimits: {} }, team: [{ id: 'S', name: 'Scovia', role: 'sales', userId: 'u' }],
  customers: [{ id: 'C1', name: 'Test', owes: 100, sellers: ['S'], promises, bills: [{ id: 1, date: day, day, left: 100, owes: 100, total: 100, paid: 0 }] }] }, now).filter((x) => x.key === 'debtor').length;
assert.strictEqual(tiles('2027-01-01', []), 0, 'a bill of today is not nudged');
console.log('promise-shown: ok');
