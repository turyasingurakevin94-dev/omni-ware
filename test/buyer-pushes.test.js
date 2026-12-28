#!/usr/bin/env node
'use strict';
/*
 * B-1 (docs/audit/buyer/MANAGER-HANDOVER.md, board R2Answers): a tapped push from Ruth opens the thing she
 * answered. src/apps/buyer/shell/pushes.ts pushRoute is pure; every kind is checked here.
 *
 * Run: node test/buyer-pushes.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');

const t = createReporter('buyer pushes');
const { pushRoute } = require(path.join(ROOT, 'src/apps/buyer/shell/pushes.ts'));
const b = { orders: [{ id: 552 }, { id: 554 }] };
const r = (d) => pushRoute(d, b);

// Before: every Ruth push opened Today. Now:
t.check(r({ kind: 'trip.difference.decided', table: 'collection_trips', id: 't-1' }).id === 'trip', 'Ruth took Musa\'s check-in, no handed-in trip in the books → the trip');
t.check(pushRoute({ kind: 'trip.difference.decided' }, { ...b, trip: null, handedIn: { state: 'in', stops: [] } }).id === 'trip/done', 'Ruth took Musa\'s check-in → the handed-in trip, where her answer shows');
for (const kind of ['agent.change.decided', 'order.cancelled']) {
  const o = r({ kind, table: 'saved_quotes', id: '552' });
  t.check(o.id === 'orders/order' && o.params.id === 552, `${kind} → the order (#0552)`);
  t.check(r({ kind, table: 'saved_quotes', id: '999' }).id === 'orders', `${kind}, the order gone → Orders`);
}
for (const kind of ['restock.held', 'restock.released', 'carton.refused']) {
  t.check(r({ kind, table: 'restock_buys', id: '552' }).id === 'trip', `${kind} → the trip plan (the carton's card), never an order by the restock row's id`);
}
// Kept as they were.
t.check(r({ kind: 'supplier.answered' }).id === 'replies', 'supplier.answered → Replies');
t.check(r({ kind: 'order.buying', orderId: '554' }).params.id === 554 && r({ kind: 'sourcing.found', id: '1' }).id === 'orders', 'order.buying / sourcing.found → the order or Orders');
t.check(r({ kind: 'trip.cash.ready' }).id === 'trip', 'trip.* → the trip');
t.check(r({ kind: 'something.else' }).id === 'today' && pushRoute({ kind: 'order.cancelled', id: '552' }, null).id === 'orders', 'anything else → Today; no books yet → Orders');

process.exit(t.done() ? 1 : 0);
