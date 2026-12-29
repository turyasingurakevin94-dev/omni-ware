#!/usr/bin/env node
'use strict';
/*
 * A push that only tells the Manager something never says "Someone else just did this" (the whole-project
 * review, step 4; docs/spec/06-offline-sync-push.md §6b). "Answered already" is for an ask that is no longer
 * waiting; news asks nothing, so its order or Today opens plainly.
 *
 * Run: node test/manager-push-told.test.js   (or: npm test)
 */
const path = require('path');
const fs = require('fs');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('manager push told');
const P = require(path.join(ROOT, 'src/apps/manager/shell/pushes.ts'));

const books = { asks: [{ key: 'price:552', orderId: 552 }, { key: 'report:r-9', orderId: null }] };
const waiting = ['price:552', 'report:r-9'];

/* ---- an ask that waits opens its decision ---- */
const hit = P.pushRoute('price.waits', { table: 'saved_quotes', id: '552', orderId: '552' }, books, waiting);
t.check(hit.id === 'decide' && hit.params.id === 'price:552' && !hit.gone, 'an ask that waits opens its decision');

/* ---- an ask answered already says so ---- */
const done = P.pushRoute('price.waits', { table: 'saved_quotes', id: '560', orderId: '560' }, books, waiting);
t.check(done.id === 'orders/order' && done.params.id === 560 && done.gone === true, 'an ask no longer waiting opens its order and says it was answered');
const doneNoOrder = P.pushRoute('stock.report', { table: 'stock_reports', id: 'r-1' }, books, waiting);
t.check(doneNoOrder.id === 'today' && doneNoOrder.gone === true, 'with no order it opens Today and says so');

/* ---- news never says it ---- */
for (const k of P.TOLD) {
  const withOrder = P.pushRoute(k, { table: 'saved_quotes', id: '560', orderId: '560' }, books, waiting);
  const bare = P.pushRoute(k, { table: 'store_asks', id: 'x-1' }, books, waiting);
  t.check(withOrder.id === 'orders/order' && !withOrder.gone && bare.id === 'today' && !bare.gone, `${k}: opens its order or Today, with no "Someone else just did this"`);
}

/* ---- every kind in the list is one a migration sends, and none of them is an ask the Manager answers ---- */
const dir = path.join(ROOT, 'supabase/migrations');
const sql = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
for (const k of P.TOLD) t.check(sql.includes(`'${k}'`), `${k}: a migration sends it`);
const ASKS = ['price.waits', 'credit.hold', 'credit.ask', 'pick.short', 'invoice.ask', 'invoice.held', 'order.cancel.ask', 'stock.report', 'stock.count.sent', 'trip.difference', 'store.extra', 'carton.ask', 'credit.limit.ask', 'agent.change', 'agent.cancel'];
t.check(ASKS.every((k) => !P.TOLD.has(k)), 'no ask is in the list of news');
t.check(/gone/.test(read('src/apps/manager/shell/native.ts')), 'the shell still says so for an ask answered already');

process.exit(t.done() ? 1 : 0);
