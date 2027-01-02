#!/usr/bin/env node
'use strict';
/*
 * The Sell tab's figures come out of the demo seed by the tab's own rules
 * (src/apps/sales/sell/insights.ts, find.ts) as the SL boards draw them,
 * and the seed additions (src/core/demo/seed/extra/sell.ts) leave every
 * total FACTS.md states where it was.
 *
 * Run: node test/sales-sell.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');

const t = createReporter('sales sell');
const { demoSource } = require(path.join(ROOT, 'src/core/demo/index.ts'));
const M = require(path.join(ROOT, 'src/core/money.ts'));
const I = require(path.join(ROOT, 'src/apps/sales/sell/insights.ts'));
const F = require(path.join(ROOT, 'src/core/find.ts'));

const GRACE = 'u-grace', KATO = 'C001', LUBOWA = 'C006';

(async () => {
  const demo = demoSource('?demo');
  const b = await demo.books(), now = demo.now();
  const cust = (id) => b.customers.find((c) => c.id === id);
  const order = (id) => b.orders.find((o) => o.id === id);

  /* ---- the catalogue (FACTS §6; SL03, SL11, SL12) ---- */
  const aisles = I.aisles(b);
  t.check(b.items.length === 1153 && aisles.length === 12, `1,153 items in 12 aisles (got ${b.items.length} · ${aisles.length})`);
  t.check(aisles.map((a) => `${a.name} ${a.count}`).join(', ') === 'Roofing 86, Cement 14, Fasteners 132, Plumbing 210, Paint 95, Electrical 178, Tools 143, Timber 40, Steel 62, Doors & locks 74, Sanitary 88, Adhesives 31', 'each aisle as FACTS counts it, in the shop’s order');
  t.check(b.items.filter((i) => i.listedAt && now - i.listedAt <= 30 * 864e5).length === 18, 'New 18 (SL11)');

  /* ---- Kato (SL03, SL05) ---- */
  const kato = cust(KATO), r = I.rhythmOf(b, kato, now), last = I.ordersOf(b, KATO)[0];
  t.check(I.ordersOf(b, KATO).length === 14, 'Kato: 14 orders');
  t.check(I.whoLine(b, kato, now).text === 'Every 10 days · owes 420k', 'the who pill: Every 10 days · owes 420k');
  t.check(last.id === 553 && M.orderTotal(last) === 170000 && r.every === 10, 'last order #0553 · 170,000, every 10 days');
  const w = I.oftenWith(b, KATO, { itemId: 'iron-g28-3m', variantIdx: null }, new Set(['iron-g28-3m::', 'cement-hima-50::', 'hinge-soft-flat::']), GRACE);
  t.check(w.mine && w.rows.map((x) => `${x.it.name} ${x.had}/${w.of}`).join(', ') === 'Ridge cap G28 3/7, Wire nails 4" · 25kg ctn 2/7, Wheelbarrow, heavy duty 2/7', `Often with Iron sheet G28 in Kato's orders (got ${w.rows.map((x) => `${x.it.name} ${x.had}/${w.of}`).join(', ')})`);
  const marks = I.aisleMarks(b, kato);
  t.check([...marks].map(([a, n]) => `${a} ${n}`).sort().join(', ') === 'Cement 1, Fasteners 1, Roofing 1', `Kato buys from 3: Roofing 1 · Cement 1 · Fasteners 1, his usual (got ${[...marks].map(([a, n]) => `${a} ${n}`).join(', ')})`);

  // FACTS §3.2 (CH33): Kato's year by seller holds after the re-lines (Brian 2,180,000 · 3, Faith 500,000 · 1); #0490 is the usual.
  const year = (by) => b.orders.filter((o) => o.customerId === KATO && o.placedBy === by && !o.voided && !o.cancelled);
  const sum = (os) => os.reduce((n, o) => n + M.orderTotal(o), 0);
  t.check(year('u-brian').length === 3 && sum(year('u-brian')) === 2180000, `Brian sold Kato 3 orders, 2,180,000 (got ${year('u-brian').length} · ${sum(year('u-brian'))})`);
  t.check(year('u-faith').length === 1 && sum(year('u-faith')) === 500000, `Faith sold Kato 1 order, 500,000 (got ${year('u-faith').length} · ${sum(year('u-faith'))})`);
  t.check(M.orderTotal(order(490)) === 2672000, '#0490 is the usual, 2,672,000');
  t.check([[545, 1240000], [437, 560000], [540, 380000], [539, 180000], [542, 169000]].every(([id, n]) => M.orderTotal(order(id)) === n), 'every re-lined order keeps its total');

  /* ---- the search rule (core/find.ts; the lead's ruling, 4 Nov) ---- */
  const FI = require(path.join(ROOT, 'src/core/find.ts'));
  const finds = (q) => FI.findItems(b, FI.readAsk(q)).filter((i) => i.price != null);
  t.check(finds('paint').map((i) => i.id).join() === 'roof-paint-maroon-20,gloss-white-4,emulsion-cream-20', `"paint": the names first, then what sold in the Paint aisle in 90 days, no fillers (got ${finds('paint').map((i) => i.id).join()})`);
  t.check(finds('plumbing').length > 0 && finds('plumbing').every((i) => i.aisle === 'Plumbing' && !i.id.startsWith('g-')), '"plumbing": what sold in Plumbing lists, no fillers');
  const filler = b.items.find((i) => i.aisle === 'Paint' && i.id.startsWith('g-'));
  t.check(filler.price != null && FI.findItems(b, FI.readAsk(filler.name)).some((i) => i.id === filler.id), 'a filler that never sells is priced and still found by its own name');
  t.check(b.items.filter((i) => i.aisle === 'Paint').every((i) => i.price != null), 'every item in the Paint aisle has a price');

  /* ---- Lubowa (SL04) ---- */
  const lw = I.oftenWith(b, LUBOWA, { itemId: 'iron-g28-3m', variantIdx: null }, new Set(['iron-g28-3m::']), GRACE);
  t.check(lw.mine && lw.rows.map((x) => `${x.it.name} ${x.had}/${lw.of}`).join(', ') === 'Ridge cap G28 2/2, Roofing nails 2.5" 2/2', `Often with Iron sheet G28 in Lubowa’s orders (core/often.ts): 2/2, 2/2 (got ${lw.rows.map((x) => `${x.it.name} ${x.had}/${lw.of}`).join(', ')})`);
  {
    const plain = { ...kato, id: 'c5', everyDays: null, owes: 0, creditLimit: null }, say = (c) => I.whoLine({ ...b, customers: [...b.customers, c], orders: b.orders.filter((o) => o.customerId !== 'c5') }, c, now).text;
    t.check(say({ ...plain, creditLimit: 500000, owes: 42000 }) === 'credit 500k · owes 42k' && say({ ...plain, creditLimit: 500000 }) === 'credit 500k', 'C5-1: a customer with a limit says so, and what they owe', say({ ...plain, creditLimit: 500000, owes: 42000 }));
    t.check(say({ ...plain, owes: 42000 }) === 'owes 42k' && say(plain) === 'cash so far', 'what they owe is said with no rhythm yet; a new cash customer is "cash so far"');
    const outOrder = { ...b.orders[0], id: 99001, customerId: 'c5', client: { name: 'C5', phone: '', place: '' }, stage: 'delivered', invoiced: false, voided: false, cancelled: false, paid: 0, charges: [], lines: [{ ...b.orders[0].lines[0], qty: 1, price: 40000 }] };
    const withOut = I.whoLine({ ...b, customers: [...b.customers, { ...plain, creditLimit: 500000, owes: -48000 }], orders: [...b.orders.filter((o) => o.customerId !== 'c5'), outOrder] }, { ...plain, creditLimit: 500000, owes: -48000 }, now).text;
    t.check(withOut === 'deposit 48k · 40k out' && withOut.length < 28, 'a deposit and goods out fit the chip whole: the limit gives way', withOut);
  }
  t.check(I.whoLine(b, cust(LUBOWA), now).text === '1 day late · every 5 days', 'Lubowa: 1 day late · every 5 days');

  /* ---- who is it for (SL01) ---- */
  t.check(I.whosDue(b, now).map((x) => x.c.name).join(', ') === 'Mukono Roofing, Kyaligonza & Sons, Lubowa Builders', 'Who’s due 3: Mukono (today), Kyaligonza (4 days late), Lubowa');
  const typo = F.findCustomer(b, 'Kato Constrution');
  t.check(typo && typo.c.id === KATO && typo.off === 1 && 'Kato Construction'[typo.mark] === 'u', 'a typo: Kato Construction, 1 letter off');

  /* ---- what Grace sells most (SL31) ---- */
  t.check(I.sellMost(b, GRACE, now).map((x) => x.it.name).join(', ') === 'Cement · Hima 50kg, Iron sheet G28 · 3m, Wire nails 4" · 1kg', 'You sell most: Cement, Iron sheet G28, Wire nails 4" · 1kg');

  /* ---- finding (SL08, SL09, SL15, SL10, SL21) ---- */
  const rank = I.rankFor(b, kato, now);
  const sheets = F.findItems(b, F.readAsk('40 sheets'), rank);
  t.check(sheets.map((i) => i.name).join(' | ') === 'Iron sheet G28 · 3m | Iron sheet G30 · 3m | Iron sheet G26 · 3m | Iron sheet G28 · 2.5m', '“40 sheets”: the one Kato buys, then G30, G26, the one that is out');
  t.check(F.readAsk('40 sheets').qty === 40, 'read as ×40');
  t.check(F.findItems(b, F.readAsk('hinge'), rank)[0].id === 'hinge-soft-flat', '“hinge”: the one Kato had this week');
  t.check(F.findItems(b, F.readAsk('20 kg wire nails 4"'), rank)[0].id === 'nails-4-25kg', '“20 kg wire nails 4"”: Kato’s carton');
  t.check(F.findItems(b, F.readAsk('tile cuter'), rank).length === 0 && F.closest(b, F.readAsk('tile cuter')).map((i) => i.name).join(', ') === 'Tile glue · 20kg, Tile grout · 2kg', 'nothing called “tile cuter”: tile glue and grout are closest');
  t.check((F.sameAsk(b.asks, F.readAsk('tile cuter')) || {}).name === 'Tile cutter 600mm', 'the ask Sourcing holds: Tile cutter 600mm');
  const said = F.readSaid('forty sheets of G28 and two cartons of four inch nails').map((a) => [a.qty, F.findItems(b, a, rank)[0].id]);
  t.check(JSON.stringify(said) === JSON.stringify([[40, 'iron-g28-3m'], [2, 'nails-4-25kg']]), 'said: ×40 sheets G28 and ×2 cartons of 4" nails');

  /* ---- FACTS totals the seed additions keep ---- */
  t.check([[545, 1240000], [498, 1505000], [540, 380000], [539, 180000], [542, 169000], [553, 170000], [552, 1810000]].every(([id, v]) => M.orderTotal(order(id)) === v), 'Kato’s and Lubowa’s bills keep their totals');
  t.check(cust(KATO).owes === 420000 && cust(LUBOWA).owes === 0, 'Kato owes 420,000; Lubowa 0');
  const after = demoSource('?demo&clock=14:05');
  const ab = await after.books();
  t.check(ab.orders.filter((o) => o.id === 559).length === 1 && Math.max(...ab.orders.filter((o) => o.id < 1000).map((o) => o.id)) === 559, 'at 14:05 Lubowa’s #0559 (the Orders tab’s seed) is in, once, so the next is #0560');

  /* ---- SL39: a charge at the shop's rate a bag follows the count; a flat one stays ---- */
  {
    const S = require(path.join(ROOT, 'src/core/services.ts'));
    const sv = b.settings.services, bags = (n) => [{ lineId: 1, qty: n, unit: 'bag', price: 33500, state: null }];
    const loading = { id: 2, label: 'Loading', type: 'fixed', value: 10000 }, cutting = { id: 3, label: 'Cutting', type: 'fixed', value: 30000 };
    const out = S.followCount(sv, [loading, cutting], bags(20), bags(22));
    t.check(out.length === 2 && out[0].value === 11000 && out[1].value === 30000, 'SL39: 20 bags → 22 bags: Loading 10,000 → 11,000 (500 a bag); Cutting stays 30,000', JSON.stringify(out));
    t.check(S.followCount(sv, [{ ...loading, value: 15000 }], bags(20), bags(22))[0].value === 15000, 'SL39: an amount typed for Loading stays as typed');
    t.check(S.followCount(sv, [loading], bags(20), bags(0)).length === 0, 'SL39: no bags left, no Loading');
  }

  /* ---- SL42/SL43: a line's unit as the agent app prices it (core/units.ts): the pack is the unit × how many; the books keep pairs ---- */
  {
    const U = require(path.join(ROOT, 'src/core/units.ts'));
    const O = require(path.join(ROOT, 'src/core/orders.ts'));
    const hinge = b.items.find((i) => i.id === 'hinge-zawaina-4'), nails = b.items.find((i) => i.id === 'nails-4-25kg');
    t.check(U.packEach(hinge) === 1700 && U.sellsByPack(hinge) && !U.sellsByPack(nails), 'SL43: the Zawaina hinge sells by the carton too, at 1,700 a pair (agent.html: no separate pack price); the 4" nails · 25kg ctn by one unit only (kg says what is inside)');
    const saw = { id: 'gman', variantIdx: null, name: 'G-MAN Bow Saw', unit: 'pcs', packUnit: 'bundle', packQty: 10, price: 10500 };
    t.check(U.sellsByPack(saw) && U.packEach(saw) * saw.packQty === 105000, 'SL43: G-MAN Bow Saw, 10,500 a pcs, is 105,000 a bundle of 10, as the agent app shows it');
    t.check(!U.sellsByPack({ ...saw, packQty: 1 }) && !U.sellsByPack({ ...saw, packUnit: '' }) && !U.sellsByPack({ ...saw, packUnit: 'pcs' }) && !U.sellsByPack({ ...saw, price: null }), 'SL43: no pack of one, no pack word, a pack the same as the unit, or no price: no switch');
    const mix = (qty, more = {}) => { const m = U.mixOf({ ...saw, qty, ...more }); return m ? `${m.packs} ${m.pack} + ${m.loose} ${m.unit} = ${m.all}` : null; };
    t.check(mix(31) === '3 bdl + 1 pcs = 31' && mix(361, { packUnit: 'Ctn', packQty: 360 }) === '1 ctn + 1 pcs = 361', 'a count past a whole pack says both, as the Agent app', mix(31));
    const mixed = { ...saw, qty: 31, qtyIn: 'pack' };
    t.check(U.mixSaid(mixed) === '3 bundles + 1 pc' && U.mixSaid({ ...saw, qty: 362, packUnit: 'Ctn', packQty: 360 }) === '1 carton + 2 pcs' && U.mixSaid({ ...saw, qty: 30 }) === '', 'a customer reads the packs in whole words', U.mixSaid(mixed));
    t.check(U.billed(mixed).n === 31 && U.billed(mixed).each === 10500 && U.billed({ ...mixed, qty: 30 }).n === 3, 'a paper counts 31 pcs at 10,500, never 3.1 bundles', JSON.stringify(U.billed(mixed)));
    t.check(mix(30) === null && mix(9) === null && mix(31, { packUnit: '' }) === null && mix(31, { packUnit: 'kg' }) === null, 'whole packs, under one pack, no pack or a weight: no mix');
    t.check(U.switchQty(50, 50, 'pack') === 50 && U.switchQty(60, 50, 'pack') === 100 && U.switchQty(1, 50, 'pack') === 50, 'SL42: to cartons rounds up: 50 pair → 1 carton, 60 → 2, 1 → 1');
    t.check(U.switchQty(100, 50, 'unit') === 100 && U.switchQty(50, 50, 'unit') === 50, 'SL42: to pairs keeps the amount: 2 cartons → 100 pair, 1 → 50');
    const line = { lineId: 1, itemId: hinge.id, variantIdx: null, name: hinge.name, unit: 'pair', packUnit: 'carton', packQty: 50, qtyIn: 'pack', qty: 50, price: 1700, cost: hinge.cost, shopPrice: 1700, from: 'shelf', supplierId: '__stock__', priceBy: null, priceNote: null, priceReview: null, priceToldAt: null, state: null, stateAt: null };
    const sh = U.shown(line);
    t.check(sh.n === 1 && sh.unit === 'carton' && sh.each === 85000, 'SL42: 1 carton × 85,000', JSON.stringify(sh));
    t.check(M.orderTotal({ lines: [line], charges: [], discount: 0, credit: null }) === 85000, 'SL42: a carton line totals 85,000');
    const pl = O.linePayload(line, 'me', new Date(0).toISOString());
    t.check(pl.qtyIn === 'pack' && pl.qty === 50 && pl.sellPrice === 1700 && pl.packQty === 50 && pl.packUnit === 'carton' && !pl.priceBy, 'SL42: place_order gets the carton as sales.html wrote it: qty 50 pair, sellPrice 1,700, qtyIn pack, no price ask', JSON.stringify(pl));
  }

  /* ---- LINEUP A1-1: a customer added a moment ago is named on the order at once, never "Walk-in order" ---- */
  {
    const P = require(path.join(ROOT, 'src/apps/sales/sell/people.ts'));
    const known = b.customers[0];
    const k = P.whoOf(b, { customerId: known.id, client: { name: 'another name' } });
    t.check(k && k.known === known && k.name === known.name && k.initials === known.initials, 'a customer in the books is named from the books');
    const j = P.whoOf(b, { customerId: 'C-not-here-yet', client: { name: 'Akello Grace' } });
    t.check(j && j.known === null && j.name === 'Akello Grace' && j.initials === 'AG' && !!j.tint, 'added a moment ago, not in the books on this phone yet: the pill says their name', JSON.stringify(j));
    t.check(P.whoOf(b, { customerId: null, client: { name: 'Walk-in' } }) === null && P.whoOf(b, { customerId: 'C-x', client: { name: ' ' } }) === null, 'no customer, or no name: a walk-in');
    const src = require('fs').readFileSync(path.join(ROOT, 'src/apps/sales/sell/Order.tsx'), 'utf8');
    t.check(/whoOf\(b, x\)/.test(src) && /isNew=\{!who\.known\}/.test(src), 'the order screen\'s pill reads that one rule, and marks a just-added customer "New customer"');
  }

  /* ---- LINEUP A1-3, A1-4: a small aisle opens whole; the dock never says "Price coming" twice ---- */
  {
    const fs = require('fs');
    const aisle = fs.readFileSync(path.join(ROOT, 'src/apps/sales/sell/Aisle.tsx'), 'utf8');
    t.check(/export const SMALL = 4;/.test(aisle) && /const PAGE = 40;/.test(aisle) && /kind = small \|\|/.test(aisle) && !/kinds\[0\]/.test(aisle), 'an aisle opens on all its items, not on its first kind; a screenful or less draws no kinds');
    t.check(/cards\.length === 1 \? 'item'/.test(aisle), 'one card is "1 item", never "1 bolts"');
    const dock = fs.readFileSync(path.join(ROOT, 'src/apps/sales/sell/OrderDock.tsx'), 'utf8');
    t.check(/n === 1 && orderFig\(x\.lines, s\.total\) === PRICE_COMING \? null/.test(dock), 'one line with its price coming: the figure says it once');
  }

  /* ---- LINEUP A1-7: a just-added customer's order opens as a customer's, so the aisles do not jump a moment later ---- */
  {
    const fs = require('fs');
    t.check(/const most = c \|\| p\.named \? \[\] : sellMost/.test(fs.readFileSync(path.join(ROOT, 'src/apps/sales/sell/Start.tsx'), 'utf8'))
      && /<Start b=\{b\} c=\{c\} named=\{!!who && !c\} \/>/.test(fs.readFileSync(path.join(ROOT, 'src/apps/sales/sell/Order.tsx'), 'utf8')), 'no shop-wide "You sell most" for a customer whose record is still on its way');
  }

  /* ---- A link-button keeps its own colour under a stuck :hover (Kevin, 11 Nov: "Add · 153,000" went ink on navy) ---- */
  {
    const css = require('fs').readFileSync(path.join(ROOT, 'src/ui/tokens.css'), 'utf8');
    t.check(!/(^|[^(])\ba:hover\s*\{/m.test(css) && /:where\(a:hover\)/.test(css), 'tokens.css: a:hover carries no weight (:where), so .sl-top-add and every link-button keep their white after a tap');
  }

  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
