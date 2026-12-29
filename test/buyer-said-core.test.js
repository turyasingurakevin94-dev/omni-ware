#!/usr/bin/env node
'use strict';
/*
 * What suppliers say in their app, folded into the order and read by the Buyer (docs/spec/04-screens-buyer-data.md §6b;
 * src/core/buyer/supabase/short.ts, ready.ts, src/core/buyer/said.ts): the split of a short line, twice and from two
 * phones; a new price kept until "Take it"; an agent's order never split; the words Sales and the Manager read; Ready
 * bars; Not right; the pushes' routes.
 *
 * Run: node test/buyer-said-core.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');

const t = createReporter('buyer: what suppliers say');
const need = (p) => require(path.join(ROOT, 'src/core', p));
const { canSplit, foldShort, newPriceOf, saidStanding, settleSaid } = need('buyer/supabase/short.ts');
const { confirmState, hasSaid, heardAt, markAsked, setConfirm, supplierTerms } = need('buyer/supabase/order.ts');
const { readyOf } = need('buyer/supabase/ready.ts');
const { booksOf, questionsOf } = need('buyer/supabase/rows.ts');
const Said = need('buyer/said.ts'), R = need('buyer/rules.ts');
const { lineWord } = need('lineword.ts');
const { buyerDemo } = need('buyer/demo/index.ts');
const { pushRoute } = require(path.join(ROOT, 'src/apps/buyer/shell/pushes.ts'));
const same = (got, want, msg) => { const a = JSON.stringify(got), b = JSON.stringify(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };

const c = { uid: 'u-denis', now: 5000, agents: [] };
const order = (more) => JSON.parse(JSON.stringify({ id: 552, status: 'draft', items: [
  { lineId: 1, productId: 'P1', variantIdx: 0, productName: 'Iron sheet G28', unit: 'sht', qty: 60, price: 38000, sellPrice: 47500, supplierId: 'S1', supplierName: 'Namanve', priceReview: { state: 'approved' }, shopPriced: true, clientNote: 'blue' },
  { lineId: 2, productId: 'P2', productName: 'Ridge cap 3 m', unit: 'pcs', qty: 10, price: 24000, sellPrice: 26000, supplierId: 'S1' },
  { lineId: 3, productId: 'P7', productName: 'Cement 50 kg', unit: 'bag', qty: 20, price: 34000, sellPrice: 42500, supplierId: 'S2' },
], supplierConfirms: { S1: { state: 'pending', askedAt: 1000, askedHow: 'app' } }, ...more }));
const said = (changes, at = 2000) => ({ sid: 'S1', at, note: 'Said some short', changes });
const pays = (q) => q.items.reduce((n, i) => n + i.qty * i.sellPrice, 0);

/* ---- The split ---- */
{
  const q = order(), was = pays(q), ch = [{ lineId: 1, have: 40, price: 38000 }, { lineId: 2, have: 10, price: 24000 }];
  t.check(foldShort(q, said(ch), c), 'short, no new price: folded');
  same(q.items.map((i) => [i.lineId, i.qty, i.supplierId]), [[1, 40, 'S1'], [2, 10, 'S1'], [3, 20, 'S2'], [4, 20, '']], 'their 40 stay theirs; the other 20 are a line of their own, at the end, with nobody');
  const r = q.items[3];
  same([r.outOf, r.sellPrice, r.clientNote, r.priceReview, r.shopPriced, r.supplierName], [{ supplierId: 'S1', at: 2000, have: 40, asked: 60 }, 47500, 'blue', undefined, undefined, undefined], 'the 20 say whose they were, keep the selling price and all else, not the Manager’s answer to the first line');
  same(pays(q), was, 'the client pays the same');
  same([confirmState(q, 'S1').state, q.supplierConfirms.S1.by, q.supplierConfirms.S1.askedAt], ['confirmed', 'supplier', 1000], 'they are confirmed at once, on what they have');
  const two = order(); foldShort(two, said(ch), { ...c, uid: 'u-other' });
  same(JSON.stringify(two), JSON.stringify(q), 'two phones write the same order');
  t.check(heardAt(q.supplierConfirms.S1) >= 2000, 'the answer is taken in: a second fold of it does not fit');
  setConfirm(q, 'S1', 'pending', '', {}, c); markAsked(q, 'S1', 'app', 6000);
  t.check(heardAt(q.supplierConfirms.S1) >= 2000 && confirmState(q, 'S1').state === 'pending', 'nor after they are asked again');
}
{
  const q = order(); foldShort(q, said([{ lineId: 1, have: 0, price: 38000 }, { lineId: '2', have: 4, price: 24000 }]), c);
  same(q.items.map((i) => [i.lineId, i.qty, i.supplierId, !!i.outOf]), [[1, 60, '', true], [2, 4, 'S1', false], [3, 20, 'S2', false], [4, 6, '', true]], 'none of one item: the whole line waits, under its own number');
  const p = order({ items: [{ lineId: 9, productId: 'P1', qty: 40, qtyIn: 'pack', packQty: 20, price: 100, sellPrice: 150, supplierId: 'S1' }] });
  foldShort(p, said([{ lineId: 9, have: 25, price: 100 }]), c);
  same(p.items.map((i) => [i.lineId, i.qty, i.qtyIn]), [[9, 25, 'unit'], [10, 15, 'unit']], 'part of a carton is counted in pieces');
  const d = order({ items: [{ lineId: 1, productId: 'P1', qty: 2.4, price: 100, sellPrice: 150, supplierId: 'S1' }] });
  foldShort(d, said([{ lineId: 1, have: 1.1, price: 100 }]), c);
  same(d.items.map((i) => i.qty), [1.1, 1.3], 'metres split without a long tail');
  const u = order({ items: [{ lineId: 1, productId: 'P1', qty: 10, price: 200, priceWas: 100, sellPrice: 150, supplierId: 'S1' }] });
  foldShort(u, said([{ lineId: 1, have: 4, price: 200 }]), c);
  same(u.items.map((i) => i.price), [200, 100], 'their cost over the selling price stays theirs, never the next supplier’s');
  const all = order({ items: order().items.slice(0, 1) });
  foldShort(all, said([{ lineId: 1, have: 0 }]), c);
  same([all.supplierConfirms.S1.state, all.items[0].supplierId, all.status], ['problem', '', 'draft'], 'nothing at all: a no, and the order stays in Checking');
}
t.check(!canSplit(order({ originAgentId: 'A1' }), 'S1'), 'an agent’s order is not split: the shop said yes to its exact lines');
t.check(!canSplit(order({ items: [{ lineId: 1, qty: 5, supplierId: 'S1' }] }), 'S1') && canSplit(order({ items: [{ lineId: 1, qty: 5, supplierId: 'S1', priceAsk: true }] }), 'S1'), 'nor a line priced by its quantity; Price coming is');

/* ---- A new price waits for "Take it" ---- */
{
  const q = order(); foldShort(q, said([{ lineId: 1, have: 40, price: 38000 }, { lineId: 2, have: 10, price: 27000 }]), c);
  const rec = q.supplierConfirms.S1;
  same([rec.state, rec.said, hasSaid(rec), q.items[1].price], ['pending', [{ lineId: 2, price: 27000 }], true, 24000], 'the price is kept beside the line, not put on it');
  same([newPriceOf(q, q.items[0]), newPriceOf(q, q.items[1])], [null, 27000], 'and read back for that line only');
  let st = saidStanding(q); q.items[1].price = 27000; settleSaid(q, st, c);
  same([confirmState(q, 'S1').state, q.supplierConfirms.S1.said], ['confirmed', undefined], 'taken: they are confirmed');
  const x = order(); foldShort(x, said([{ lineId: 1, have: 60, price: 38000 }, { lineId: 2, have: 10, price: 27000 }]), c);
  st = saidStanding(x); x.items[1].supplierId = 'S4'; settleSaid(x, st, c);
  same(confirmState(x, 'S1').state, 'confirmed', 'the dear line bought elsewhere: they are confirmed on the rest');
  const y = order(); foldShort(y, said([{ lineId: 1, have: 60, price: 38000 }, { lineId: 2, have: 10, price: 27000 }]), c);
  y.items[0].qty = 61;
  same([confirmState(y, 'S1').state, saidStanding(y).S1], ['stale', undefined], 'an order changed since: to ask again');
}

/* ---- The words every app reads ---- */
same([lineWord({ outOf: true }), lineWord({}), lineWord({ outOf: true, clientWaits: true })], ['notfound', 'nosupplier', 'clientwaits'], 'the 20 read Not found until somebody buys them; the client may wait for them');

/* ---- Ready ---- */
{
  const trip = { ready: { at: '2026-10-17T09:00:00Z', lines: [{ itemId: 'P1::0', qty: 56 }, { itemId: 'P1::0@39000', qty: 9 }, { itemId: 'x0123456789', qty: 3 }, { itemId: 'zz', qty: 1 }] },
    lines: [{ orderId: 550, lineId: 1, productId: 'P1', variantIdx: 0, qty: 40, expectedPrice: 38000 }, { orderId: 552, lineId: 1, productId: 'P1', variantIdx: 0, qty: 20, expectedPrice: 38000 },
      { orderId: 553, lineId: 4, productId: 'P1', variantIdx: 0, qty: 9, expectedPrice: 39000 }, { orderId: 553, lineId: 5, productName: 'Odd hinge', qty: 3, expectedPrice: 500 }] };
  same(readyOf(trip).items.map((i) => [i.have, i.asked, i.lines.length]), [[56, 60, 2], [9, 9, 1], [3, 3, 1]], 'an item over two orders is one bar; a second price its own; an item with no number by itself');
  same([readyOf({ ...trip, ready: null }), readyOf({ lines: trip.lines })], [null, null], 'nothing said: no bar');
  same([R.readySum({ ready: readyOf(trip) }), R.readySum({})], [{ have: 2, asked: 3 }, null], 'several items: how many are all there');
}

/* ---- Not right ---- */
{
  const trip = { id: 'T1', status: 'collected', lines: [{ orderId: 550, lineId: 1, productName: 'Iron sheet', qty: 40, gotQty: 36 }, { orderId: 'restock', lineId: 2, qty: 4, gotQty: 4 }] };
  const q = (more, tr) => questionsOf({ products: [], trips: [{ ...trip, ...tr }], questions: [{ id: 7, supplier_id: 'S1', about: 'pickup', ref: 'T1', why: 'how_many', at: '2026-10-17T11:10:00Z', ...more }] })[0];
  same([q().shut, q().lines.map((l) => [l.orderId, l.key, l.got, l.qty])], [null, [[550, '1', 36, 40]]], 'the count he typed, order lines only: he can correct it');
  same([q({}, { yard_checked_at: 'x' }).shut, q({}, { status: 'confirmed' }).shut, q({ why: 'how_much' }).shut, q({ about: 'payment', ref: 'trip:T1', why: 'how_much' }).shut, q({}, { status: 'collecting' }).shut], ['counted', 'counted', 'money', 'money', 'road'], 'counted by the Store, about money, or not handed in: only Leave it');
}

/* ---- Before 0199 the books are as they were ---- */
{
  const raw = { session: { userId: 'u', name: 'Denis' }, members: [], staff: [], agents: [], suppliers: [{ id: 'S1', name: 'Namanve' }], products: [], prices: [], quotes: [], trips: [], handoffs: [], restock: [], phones: {}, keep: { pay: {}, off: [] }, now: 5000 };
  let b = null; try { b = booksOf(raw); } catch (e) { t.check(false, 'books without 0199: ' + e.message); }
  if (b) same([b.suppliers[0].inApp, b.questions], [false, []], 'no supplier app: nobody is in it, nothing asked');
}

/* ---- The demo, as the board draws it ---- */
(async () => {
  const d = buyerDemo('?demo&state=answers', { instant: true });
  let b = await d.books();
  const find = () => R.lineRefs(b).find((r) => Said.outBy(r.line));
  same([Said.shortOf(b, find().line), Said.priceJobs(b).map((j) => [j.name, j.was, j.now]), R.jobs(b, d.now())], [{ have: 40, asked: 60 }, [['Ridge cap 3 m', 24000, 27000]], 3], '40 of 60, 24,000 → 27,000, three jobs');
  same(Said.answeredCards(b).map((x) => [x.supplier.name.split(' ')[0], x.same, x.items.map((i) => [i.have, i.asked, i.now])]), [['Namanve', false, [[40, 60, null], [10, 10, 27000]]], ['Kiseka', false, [[0, 30, null]]], ['Owino', true, [[12, 12, null]]], ['Nakawa', true, [[20, 20, null]]]], 'Answered: line by line, all the same last');
  const j = Said.priceJobs(b)[0], f = find();
  await d.otherSupplier(f.order.id, f.line.key, 's-katwe', 39000); b = await d.books();
  t.check(!find(), 'bought elsewhere: nothing to find');
  await d.putBack(f.order.id, f.line.key); b = await d.books();
  same(Said.shortOf(b, find().line), { have: 40, asked: 60 }, 'Undo: the 20 wait again');
  let why = ''; try { await d.takePrice(j.supplier.id, [{ ...j.prices[0], cost: 26500 }]); } catch (e) { why = e.message; }
  same(why, 'Namanve changed it. Look again', 'another price than they say now is refused');
  await d.takePrice(j.supplier.id, j.prices); b = await d.books();
  same([Said.priceJobs(b).length, b.orders.find((o) => o.id === 552).lines[1].ruthDecides], [0, true], 'Take it, over the selling price: Ruth decides, as now');

  const n = buyerDemo('?demo&state=notright', { instant: true }); b = await n.books();
  const q = b.questions[0];
  await n.correctPickup(q.id, q.tripId, q.lines.map((l) => ({ orderId: l.orderId, key: l.key, got: l.orderId === 552 ? 18 : l.got })), 'k'); b = await n.books();
  same([b.questions.length, b.orders.find((o) => o.id === 552).lines[0].got], [0, 18], 'Correct: the count, and the question is answered');

  const at = (kind) => pushRoute({ kind }, b).id;
  same([at('supplier.ready'), at('supplier.question'), at('supplier.answered')], ['trip', 'today', 'replies'], 'each push opens where it is answered');
  process.exit(t.done() ? 1 : 0);
})();
