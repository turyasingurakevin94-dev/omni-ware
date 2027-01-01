#!/usr/bin/env node
'use strict';
/*
 * Goods for the shelf on the Buyer's phone (src/core/buyer/supabase/shelf.ts; spec 04-screens-buyer-data.md W21,
 * W21a; LINEUP F1-1): the Store's ask, the planned buy as the shelf's own order, its line on a trip.
 *
 * Run: node test/buyer-shelf.test.js
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const t = createReporter('buyer: goods for the shelf');
const R = require(path.join(ROOT, 'src/core/buyer/rules.ts'));
const { booksOf } = require(path.join(ROOT, 'src/core/buyer/supabase/rows.ts'));
const S = require(path.join(ROOT, 'src/core/buyer/supabase/shelf.ts'));
const W = require(path.join(ROOT, 'src/core/buyer/supabase/write.ts'));

const NOW = Date.parse('2026-10-17T09:00:00Z'), iso = (m) => new Date(NOW - m * 60000).toISOString();
const base = (more = {}) => ({
  session: { userId: 'u-buyer', shopId: 'shop', shopName: 'Mukasa Hardware', role: 'buyer', name: 'Okello' },
  members: [{ user_id: 'u-buyer', role: 'buyer', display_name: 'Okello' }], staff: [{ id: 'ST001', name: 'Okello', user_id: 'u-buyer', role: 'buyer' }], agents: [],
  suppliers: [{ id: 's3', name: 'Kiseka Cement', phone: '0772000003', location: 'Kiseka' }, { id: 's4', name: 'Dear Cement', phone: '', location: 'Kiseka' }],
  products: [{ id: 'p3', name: 'Cement', variants: [] }],
  prices: [
    { id: 3, product_id: 'p3', variant_idx: null, supplier_id: 's3', wholesale: 32000, retail: 33000, pack_qty: 0, date: '2026-10-16', unit: 'bag' },
    { id: 4, product_id: 'p3', variant_idx: null, supplier_id: 's4', wholesale: 36000, retail: 37000, pack_qty: 0, date: '2026-10-16', unit: 'bag' },
  ],
  quotes: [], trips: [], handoffs: [], restock: [], storeAsks: [], phones: {}, keep: { pay: {}, off: [] }, now: NOW, ...more,
});
const ask = { id: 'ask-1', ref: 'p3', status: 'sent', asked_by_name: 'Musa Kato', created_at: iso(30), payload: { key: 'p3', productId: 'p3', variantIdx: null, name: 'Cement', qty: 20, unit: 'bag', when: 'out', shortFor: [] } };
const buy = (status, more = {}) => ({ id: 'rb-1', shop_id: 'shop', product_id: 'p3', variant_idx: null, qty: 20, unit: 'bag', supplier_id: 's3', price: 33000, status, trip_id: null, created_at: iso(10), for_line: null, ...more });
const withShelf = (raw) => { const q = S.shelfQuoteRow(raw.restock, raw.products); return q ? { ...raw, quotes: [...raw.quotes, q] } : raw; };

/* the ask */
let b = booksOf(base({ storeAsks: [ask] }));
t.check(b.shelfAsks.length === 1 && b.shelfAsks[0].name === 'Cement' && b.shelfAsks[0].qty === 20 && b.shelfAsks[0].out && b.shelfAsks[0].by === 'Musa Kato', 'the Store\'s ask is in the books: Cement, 20, out');
t.check(b.shelfAsks[0].best && b.shelfAsks[0].best.supplierId === 's3' && b.shelfAsks[0].best.each === 33000, 'with the cheapest on the list for that many', JSON.stringify(b.shelfAsks[0].best));
t.check(booksOf(base({ storeAsks: [ask], prices: [] })).shelfAsks[0].best === null, 'nobody lists it: no supplier offered');
t.check(!b.orders.some((o) => o.id === S.SHELF_ORDER), 'no shelf order while nothing is to buy');

/* the planned buy is the shelf's order */
b = booksOf(withShelf(base({ restock: [buy('planned')] })));
const o = b.orders.find((x) => x.id === S.SHELF_ORDER);
t.check(o && o.client === 'Shelf' && o.lines.length === 1 && o.lines[0].key === 'rb-1' && o.lines[0].qty === 20 && o.lines[0].cost === 33000, 'a planned buy reads as the order "Shelf" with its line', JSON.stringify(o && o.lines));
t.check(o && R.lineState(o, o.lines[0]) === 'found', 'its line is Found: nobody is asked again', o && R.lineState(o, o.lines[0]));
t.check(R.askGroups(b, NOW).length === 0, 'and no supplier is "To ask" for it');
t.check(b.trip && b.trip.state === 'planned' && b.trip.stops.length === 1 && b.trip.stops[0].supplierId === 's3' && b.trip.stops[0].planned === 660000, 'it is a stop on the next trip at 20 × 33,000', JSON.stringify(b.trip && b.trip.stops));
t.check(b.trip.stops[0].lines[0].orderId === S.SHELF_ORDER && b.trip.stops[0].lines[0].key === 'rb-1', 'the stop\'s line is the shelf\'s');
['held', 'cancelled', 'collected'].forEach((st) => t.check(!booksOf(withShelf(base({ restock: [buy(st)] }))).orders.some((x) => x.id === S.SHELF_ORDER), `a ${st} buy is not to buy`));
t.check(!booksOf(withShelf(base({ restock: [buy('planned', { for_line: '550:a' })] }))).orders.some((x) => x.id === S.SHELF_ORDER), 'a carton\'s shelf part is not a shelf order (it rides in its order line)');

/* on a trip: the books' "restock" line is the shelf's line on the phone */
const trip = { id: 'TRIP-A', shop_id: 'shop', supplier_id: 's3', status: 'collecting', assigned_worker_id: 'ST001', created_at: iso(5), voided: false, cash_given: 660000,
  lines: [{ orderId: 'restock', lineId: 'rb-1', productId: 'p3', variantIdx: null, productName: 'Cement', unit: 'bag', qty: 20, expectedPrice: 33000, gotQty: null, gotPrice: null, clientName: 'Shelf' }] };
const cash = { id: 'h1', kind: 'cash_ask', status: 'done', created_by: 'u-buyer', created_at: iso(8), payload: { amount: 660000, supplierIds: ['s3'], round: 'TRIP-A', v: 2 } };
b = booksOf(withShelf(base({ restock: [buy('on_trip', { trip_id: 'TRIP-A' })], trips: [trip], handoffs: [cash] })));
t.check(b.trip && b.trip.stops.length === 1 && b.trip.stops[0].lines.length === 1 && b.trip.stops[0].lines[0].orderId === S.SHELF_ORDER, 'on the trip the stop shows the shelf line', JSON.stringify(b.trip && [b.trip.state, b.trip.stops.map((s) => s.lines)]));
const so = b.orders.find((x) => x.id === S.SHELF_ORDER);
t.check(so && R.lineState(so, so.lines[0], b.trip) === 'ontrip', 'and the line reads On the trip', so && R.lineState(so, so.lines[0], b.trip));

/* ids */
t.check(S.phoneOrderId('restock') === 0 && S.phoneOrderId(550) === 550 && S.phoneOrderId('551') === 551 && S.phoneOrderId('') === null && S.phoneOrderId('x') === null, 'phoneOrderId: restock is 0, numbers stay, anything else is no order');
t.check(S.bookOrderId(0) === 'restock' && S.bookOrderId(550) === 550, 'bookOrderId: 0 is written as restock');

/* the writes */
(async () => {
  const calls = [];
  const sb = {
    from: (tb) => ({ insert: (row) => { calls.push(['insert', tb, row]); return Promise.resolve({ error: null }); } }),
    rpc: (fn, args) => { calls.push(['rpc', fn, args]); return Promise.resolve({ error: null, data: { ok: true } }); },
  };
  const raw = base({ storeAsks: [ask] });
  await W.shelfBuy(sb, raw.session, raw, 'ask-1', 15);
  const ins = calls.find((c) => c[0] === 'insert'), ans = calls.find((c) => c[0] === 'rpc');
  t.check(ins && ins[1] === 'restock_buys' && ins[2].status === 'planned' && ins[2].qty === 15 && ins[2].supplier_id === 's3' && ins[2].price === 33000 && ins[2].product_id === 'p3' && !('for_line' in ins[2]), 'Buy: one planned restock_buys row at the cheapest list price', JSON.stringify(ins && ins[2]));
  t.check(ans && ans[1] === 'answer_store_ask' && ans[2].p_id === 'ask-1' && ans[2].p_status === 'accepted' && calls.indexOf(ins) < calls.indexOf(ans), 'then the ask is accepted, so the Store is told', JSON.stringify(ans));
  let refused = null;
  try { await W.shelfBuy(sb, raw.session, { ...raw, prices: [] }, 'ask-1', 15); } catch (e) { refused = e; }
  t.check(refused && /Nobody on the list/.test(refused.message) && calls.length === 2, 'nobody lists it: refused, nothing written');
  calls.length = 0;
  await W.shelfNo(sb, raw.session, 'ask-1');
  t.check(calls.length === 1 && calls[0][1] === 'answer_store_ask' && calls[0][2].p_status === 'declined', 'Not now: the ask is declined, nothing bought');
  process.exit(t.done() ? 1 : 0);
})();
