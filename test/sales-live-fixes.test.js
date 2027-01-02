#!/usr/bin/env node
'use strict';
/*
 * What the first click-through of the new Sales app on the live shop and the test shop found (28 Dec 2026), each
 * kept fixed: the shop's price of an ordered-in line, what a customer is told of a new price, the credit a return
 * gives, the counter's own aisles, words.
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const t = createReporter('sales live fixes');
const core = (f) => require(path.join(ROOT, 'src/core/' + f));
const R = core('supabase/rows.ts'), O = core('orders.ts'), N = core('names.ts'), U = core('units.ts'), M = core('money.ts');
const S = require(path.join(ROOT, 'src/apps/sales/counter/shop.ts'));
const { demoSource } = core('demo/index.ts');

(async () => {
  /* an ordered-in line: the shop's price is the one it was sold against */
  const pb = R.priceBookOf(
    [{ id: 'P1', name: 'Anchor Bolts — M8*100', category: 'Fasteners', wholesale_markup_type: 'fixed', wholesale_markup_value: 1000, retail_markup_type: 'fixed', retail_markup_value: 200 }],
    [{ product_id: 'P1', supplier_id: 'S1', wholesale: 60000, retail: 600, unit: 'Pcs', pack_unit: 'Ctn', pack_qty: 100 }], [], [], {});
  const it = { productId: 'P1', supplierId: '', qty: 100, unit: 'Pcs', packUnit: 'Ctn', packQty: 100, price: 600, sellPrice: 605 };
  const none = R.lineOf(it, pb), picked = R.lineOf({ ...it, supplierId: 'S1' }, pb);
  t.check(none.shopPrice === picked.shopPrice && none.shopPrice === 610 && none.price === 605, `nobody picked to buy it from yet: the shop's price is the cheapest supplier's rule, 610 (got ${none.shopPrice} and ${picked.shopPrice})`);
  t.check(!R.lineOf(it, pb).costUp && R.lineOf({ ...it, priceWas: 550 }, pb).costUp === true, '"The cost went up" only when it did');

  /* what a customer is told of a new price */
  const ch = (lineId, name, unit, was, price) => ({ lineId, name, unit, qty: 2, price, state: null, priceToldAt: null, priceReview: { state: 'changed', was, price, by: 'r', at: 5 } });
  t.check(O.newPricesSaid({ lines: [ch(1, 'Edging Lipping — 1', 'Pcs', null, 45000)] }) === 'Edging Lipping — 1 is 45,000 a piece', 'no price before: only the price, never "went up" from 0');
  t.check(O.newPricesSaid({ lines: [ch(1, 'Cement 50 kg', 'bag', 42000, 43000), ch(2, 'Iron sheet G28', 'sht', 50000, 49000)] }) === 'Cement 50 kg went up from 42,000 to 43,000 a bag and Iron sheet G28 went down from 50,000 to 49,000 a sheet', 'every new price is said, since sending marks them all told');
  t.check(O.newPricesSaid({ lines: [{ ...ch(1, 'Cement', 'bag', 1, 2), priceToldAt: 9 }] }) === '', 'one already told is not said again');
  const q = (items) => R.orderOf({ id: 1, status: 'draft', payload: { items } }, pb);
  const line = (was) => ({ ...it, lineId: 1, qty: 2, sellPrice: 700, priceReview: { state: 'changed', was, price: 700, by: 'r', at: '2026-12-28T10:00:00Z' } });
  t.check(q([line(650)]).toldTotal === 1300 && q([line(0)]).lines[0].priceReview.was === null && !q([line(0)]).toldTotal, 'they were told 1,300; with no price before, nothing (it said "They were told 0")');
  t.check(q([it]).toldTotal === null, 'nothing waits to be told: no told total');

  /* a return on a bill with a credit charge */
  t.check(M.creditBack({ credit: { pct: 2, days: 21 } }, 47500) === 48450 && M.creditBack({ credit: null }, 47500) === 47500, 'a return gives back its share of the credit charge: 48,450, the Manager\'s and the server\'s figure');

  /* LINEUP A2-10: the shelf prices an item only while some of it is free */
  const pbh = R.priceBookOf([{ id: 'H', name: 'Garden hose', category: 'Garden' }], [{ id: 1, product_id: 'H', supplier_id: 'S1', retail: 47000, unit: 'Roll' }],
    [{ key: R.stockKey('H', null), qty: 31 }], [{ key: R.stockKey('H', null), qty: 31, cost: 45000 }], { retailValue: 6, wholesaleValue: 6 });
  const hose = (n) => R.itemsOf(pbh, new Map([...pbh.stock.keys()].map((k) => [k, n])))[0];
  t.check(hose(0).cost === 45000 && hose(0).price === 47700 && hose(30).price === 47700, `some free: the shelf's price, 47,700 (got ${hose(0).cost}, ${hose(0).price})`);
  t.check(hose(31).onShelf === 0 && hose(31).cost === 47000 && hose(31).price === 49820, `all 31 promised: it is bought in, so the supplier's 47,000 and 49,820 (got ${hose(31).cost}, ${hose(31).price})`);

  /* the counter */
  const demo = demoSource('?demo'), b = await demo.books(), now = demo.now();
  const at = S.shelfBest(b, now), first = S.counterToday(b, now)[0];
  t.check(at.length >= 4 && S.shelfBest({ ...b, orders: b.orders.filter((o) => !o.counter || o.id === first.o.id) }, now).length >= 4, 'one counter sale today still leaves four to pick (LINEUP A5-8)');
  const early = { ...b, orders: b.orders.map((o) => ({ ...o, counter: false })) };
  t.check(S.shelfBest(early, now).length > 0, 'before the first counter sale: what the whole shop sells, never an empty shelf');
  const shelf = require('fs').readFileSync(path.join(ROOT, 'src/apps/sales/counter/Shelf.tsx'), 'utf8');
  t.check(!/'Doors & locks'/.test(shelf), 'the counter\'s aisles are the shop\'s own, never a fixed list');

  /* words */
  t.check(N.counted(2, 'Pcs') === '2 Pcs' && N.counted(2, 'bag') === '2 bags' && N.counted(1, 'bag') === '1 bag', 'a unit already in the plural is not given another s');
  t.check(U.oneOf('Pcs') === 'piece' && U.oneOf('Sheets') === 'sheet' && U.oneOf('bag') === 'bag', 'one of a unit, as said to a customer');
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
