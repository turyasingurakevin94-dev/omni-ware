/* Sales never says an order may go on credit while the Manager is still asked (LINEUP C6-1). */
const assert = require('assert'), os = require('os'), path = require('path');
const out = path.join(os.tmpdir(), 'ow-owing.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core/owing.ts')], bundle: true, platform: 'node', outfile: out });
const { creditWaits, onCredit } = require(out);
const b = { customers: [{ id: 'C', owes: 22000, creditLimit: 500000, debtLog: [] }, { id: 'N', owes: 0, creditLimit: null, debtLog: [] }], settings: { holdDays: 21 }, orders: [] };
const o = (n, x) => ({ id: 1, customerId: 'C', stage: 'checking', paid: 0, lines: [{ qty: n, price: 47700, state: null }], charges: [], discount: 0, credit: null, ...x });
const today = '2027-01-01';
assert(creditWaits(b, o(11), today), '546,700 on a 500,000 limit: the Manager is asked');
assert(!creditWaits(b, o(10), today), '499,000: inside it');
assert(!creditWaits(b, o(11, { creditSaid: 'release' }), today) && onCredit(b, o(11, { creditSaid: 'release' })), 'allowed: on credit');
assert(!creditWaits(b, o(11, { creditSaid: 'cash' }), today) && !onCredit(b, o(11, { creditSaid: 'cash' })), 'cash first: not on credit');
assert(!creditWaits(b, o(11, { paid: 524700 }), today), 'paid: nobody is asked');
assert(!creditWaits(b, o(11, { customerId: 'N' }), today), 'a cash customer with no limit: nobody is asked');
console.log('credit-waits: ok');
