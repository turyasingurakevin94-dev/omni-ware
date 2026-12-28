#!/usr/bin/env node
'use strict';
/*
 * Old orders do not lead the day (Kevin, 28 Dec 2026): a stop whose every order has waited over a week
 * starts off the Buyer's trip, with Put back; the Store packs a week-old order after its other jobs; both
 * stay on the lists. And Today's "to buy" is the trip plan's own figure.
 *
 * Run: node test/old-orders.test.js
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const t = createReporter('old orders');
const { offNow } = require(path.join(ROOT, 'src/core/buyer/supabase/buy.ts'));
const R = require(path.join(ROOT, 'src/core/buyer/rules.ts'));
const { yardJobs } = require(path.join(ROOT, 'src/core/store/jobs.ts'));
const { isOldWork } = require(path.join(ROOT, 'src/core/time.ts'));

const NOW = Date.parse('2026-10-17T09:00:00Z'), DAY = 864e5;
const eq = (a, b, say) => t.check(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(b) ? say : `${say} · got ${JSON.stringify(a)}`);

t.check(!isOldWork(NOW - 7 * DAY, NOW) && isOldWork(NOW - 7 * DAY - 1, NOW) && !isOldWork(0, NOW), 'old is over seven days; no date is not old');

const run = (supplierId, ...days) => ({ supplierId, total: 1, lines: days.map((d) => ({ q: { id: d, stageEnteredAt: NOW - d * DAY }, it: {} })) });
const none = { off: [], on: [] };
eq(offNow([run('new', 0), run('old', 47)], none, NOW), ['old'], 'a stop of old orders only starts off');
eq(offNow([run('new', 0), run('both', 47, 1)], none, NOW), [], 'a new order on the stop keeps it on');
eq(offNow([run('new', 0), run('old', 47)], { off: [], on: ['old'] }, NOW), [], 'put back, it stays on');
eq(offNow([run('a', 47), run('b', 60)], none, NOW), [], 'every stop old: none is off');
eq(offNow([run('new', 0), run('b', 1)], { off: ['b'] }, NOW), ['b'], 'the Buyer\'s own choice stands, also with nothing kept for "on"');
eq(offNow([{ supplierId: 'x', total: 1, lines: [{ q: { id: 1, createdAt: new Date(NOW - 30 * DAY).toISOString() }, it: {} }] }, run('new', 0)], none, NOW), ['x'], 'no stage date: the day it was placed');

const stop = (supplierId, planned, off) => ({ supplierId, planned, off, lines: [{ orderId: 1, key: 'k' + supplierId }], paid: null, done: false });
const b = { orders: [], suppliers: [], trip: { id: 'plan', state: 'planned', stops: [stop('a', 440000, false), stop('b', 152000, false), stop('c', 184000, true)], cash: { amount: 592000 } } };
eq([R.toBuy(b), R.planStops(b).length], [592000, 2], 'Today\'s figure is the plan\'s own stops, without those off');

(async () => {
  const { storeDemo } = require(path.join(ROOT, 'src/core/store/demo/index.ts'));
  const d = storeDemo('?demo', { instant: true }), y = await d.snapshot(), now = d.now();
  const src = y.orders.find((o) => o.id === 556);
  const aged = (id, days) => ({ ...src, id, workerAcceptedAt: null, stageEnteredAt: now - days * DAY });
  y.orders.push(aged(602, 48), aged(610, 3));
  const ids = yardJobs(y, y.me.id, now).filter((j) => j.kind !== 'close'), packs = ids.filter((j) => j.kind === 'pack').map((j) => j.orderId);
  eq([packs[0], packs[packs.length - 1]], [610, 602], 'the Store packs a three-day-old order first and the seven-week-old one last');
  t.check(ids[ids.length - 1].orderId === 602, 'after every other job, and still on the list');
  process.exit(t.done() ? 1 : 0);
})();
