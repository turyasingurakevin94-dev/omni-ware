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
// price.find (0201): the item's Pick sheet while it still needs one, else the order.
{
  const L = (more) => ({ orders: [{ id: 560, lines: [{ key: '1', supplierId: null, cost: 0, ...more }] }] });
  const at = (books, line = '1') => pushRoute({ kind: 'price.find', table: 'saved_quotes', id: '560', line }, books);
  t.check(at(L({})).id === 'orders/order' && at(L({})).line === '1', 'price.find → the order, with that item\'s Pick sheet');
  t.check(at(L({ supplierId: 's1' })).line === undefined && at(L({ cost: 900 })).line === undefined && at(L({}), '9').line === undefined, 'asked, found or gone since: the order alone');
  t.check(at({ orders: [] }).id === 'orders', 'not read yet → Orders (opened once it is read)');
}
// Kept as they were.
t.check(r({ kind: 'supplier.answered' }).id === 'replies', 'supplier.answered → Replies');
t.check(r({ kind: 'order.to_ask', orderId: '554' }).id === 'orders/order' && r({ kind: 'order.to_ask', orderId: '554' }).params.id === 554 && r({ kind: 'order.to_ask', orderId: '9999' }).id === 'orders', 'order.to_ask (0205) → the new order to ask for, or Orders');
t.check(r({ kind: 'order.buying', orderId: '554' }).params.id === 554 && r({ kind: 'sourcing.found', id: '1' }).id === 'orders', 'order.buying / sourcing.found → the order or Orders');
t.check(r({ kind: 'trip.cash.ready' }).id === 'trip', 'trip.* → the trip');
t.check(r({ kind: 'something.else' }).id === 'today' && pushRoute({ kind: 'order.cancelled', id: '552' }, null).id === 'orders', 'anything else → Today; no books yet → Orders');

process.exit(t.done() ? 1 : 0);
