'use strict';
/* LINEUP Sa-36: one tap on "usual" added 22 rolls (UGX 1,096,040) to a customer who had bought 1 once and 22 once. */
const path = require('path');
const { createReporter } = require('./_extract');
(async () => {
  const t = createReporter('the usual, on a tie');
  const { usualOf } = await import('file://' + path.resolve(__dirname, '../src/core/customers.ts'));
  const o = (id, qty) => ({ id, customerId: 'c', invoiced: true, placedAt: id, lines: [{ itemId: 'hose', variantIdx: null, qty }] });
  const q = (...qs) => (usualOf('c', qs.map((x, i) => o(i + 1, x)))[0] || {}).qty;
  t.check(q(22, 1) === 1, 'once 22, once 1: the usual is 1');
  t.check(q(1, 22) === 1, 'in either order');
  t.check(q(22, 22, 1) === 22, 'the count they take most often still wins');
  t.check(q(40) === undefined, 'one order is not a usual');
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
