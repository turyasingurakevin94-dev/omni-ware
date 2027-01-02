#!/usr/bin/env node
'use strict';
/*
 * Done today stays short (docs/spec/04-screens-store.md §4.6; Kevin, 1 Jan 2027): one order is one row with
 * both its times, the kinds add up to the jobs done, and Today itself never lists them all.
 *
 * Run: node test/store-done-today.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const t = createReporter('store done today');
const J = require(path.join(ROOT, 'src/core/store/jobs.ts'));
const { storeDemo } = require(path.join(ROOT, 'src/core/store/demo/index.ts'));

(async () => {
  const d = storeDemo('?demo&at=1730', { instant: true }), b = await d.snapshot(), now = d.now();
  const done = J.doneToday(b, now), rows = J.doneRows(done), kinds = J.doneKinds(done);
  const ids = (l) => l.filter((x) => ['packed', 'delivered', 'handed-over'].includes(x.kind)).map((x) => x.orders[0].id);
  t.check(new Set(ids(done)).size < ids(done).length, 'the sample day has an order both packed and delivered today');
  t.check(new Set(ids(rows)).size === ids(rows).length, 'one order is one row');
  t.check([...new Set(ids(done))].sort().join() === ids(rows).sort().join(), 'and no order is lost');
  const packedAt = (id) => done.find((x) => x.kind === 'packed' && x.orders[0].id === id).at;
  const two = rows.filter((x) => x.packedAt != null);
  t.check(two.length === done.length - rows.length && two.every((x) => x.packedAt === packedAt(x.orders[0].id) && x.packedAt <= x.at), 'the row keeps both times, packed then out');
  t.check(rows.every((x, i) => !i || rows[i - 1].at >= x.at), 'newest first');
  t.check(kinds.reduce((a, k) => a + k.n, 0) === done.length, `the kinds add up to the jobs done (${done.length})`);
  t.check(kinds.every((k) => k.n > 0 && k.kind !== 'handed-over'), 'only what happened, and collected at the gate counts as Delivered');

  const o = (id) => ({ id });
  t.check(J.doneRows([{ kind: 'packed', at: 5, orders: [o(1)] }]).length === 1, 'packed and still here: its own row');
  t.check(J.doneRows([{ kind: 'delivered', at: 9, orders: [o(1)] }])[0].packedAt === undefined, 'packed on another day: one time only');
  t.check(J.doneRows([]).length === 0 && J.doneKinds([]).length === 0, 'nothing done: nothing');

  const today = read('src/apps/store/today/Today.tsx'), card = read('src/apps/store/today/Done.tsx');
  t.check(/<DoneCard /.test(today) && !/done\.map\(/.test(today), 'Today draws the short card, never the whole list');
  t.check(/const LAST = 3;/.test(card) && /rows\.slice\(0, LAST\)/.test(card) && /rows\.length > LAST &&/.test(card), 'the last three, See all only when there are more');
  t.check(!/YardBar|st-ybar"/.test(read('src/apps/store/today/parts.tsx')), 'no box per job on the yard\'s head: the numbers say it (Kevin, 31 Dec)');
  process.exit(t.done() ? 1 : 0);
})();
