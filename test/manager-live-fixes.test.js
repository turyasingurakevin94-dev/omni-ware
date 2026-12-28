#!/usr/bin/env node
'use strict';
/*
 * What the first look at the new Manager app on the live shop found (28 Dec 2026), each kept fixed:
 * no markup is no price (never the cost), amount markups are read and kept, a bill is counted once,
 * late times read in days, buttons say what they do, labels never print over each other, shared first
 * names and nameless logins, the messy demo day.
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const t = createReporter('manager live fixes');
const core = (f) => require(path.join(ROOT, 'src/core/' + f));
const P = core('manager/price.ts'), J = core('manager/jobs.ts'), W = core('manager/words.ts'), T = core('manager/today.ts');
const TM = core('manager/team.ts'), O = core('manager/orders.ts'), { owingOf } = core('owing.ts'), { managerDemo } = core('manager/demo/index.ts');

(async () => {
  /* no markup: no price */
  t.check(P.lineShopPrice({ shopPrice: null, cost: 41000, markup: null }, 0) === null, 'no markup on the item or the shop: no shop\'s price, not the cost');
  t.check(P.lineShopPrice({ shopPrice: null, cost: 41000, markup: null }, 0.25) === 51250 && P.lineShopPrice({ shopPrice: 43000, cost: 41000, markup: null }, 0) === 43000, 'a markup, or the line\'s own figure, still prices it');
  const b = await managerDemo('?demo&state=messy', { instant: true }).snapshot();
  const up = b.asks.find((a) => a.kind === 'price' && a.mode === 'up'), under = b.asks.find((a) => a.kind === 'price' && a.mode === 'under');
  t.check(T.safeAnswer(up, b) === null && O.safePrice(b, up).price === null, 'a price-up on it has no one-tap answer (it opened at cost, gain 0)');
  t.check(T.rowTitle(up, b) === 'Price up · Edging Lipping', 'the row drops the dash the size left behind');
  t.check(T.pillWord(under, T.safeAnswer(under, b)) === 'Approve 46,000', 'the pill says the act and the price');

  /* amount markups */
  const rows = J.markupRows({ items: b.items, asks: [] }, 0, {}), r = (n) => rows.find((x) => x.item.name === n);
  t.check(r('ABC Black Screws').how === 'fixed' && r('ABC Black Screws').sells === 11556, 'an amount a carton is shared over the carton: 11,000 + 20,000/36');
  t.check(r('Aluminium Channels').sells === 550000, 'an amount a piece is added whole');
  t.check(r('ABB Brush').how === 'none' && r('ABB Brush').sells === null && r('BAHCO SandFlex').sells === 2500, 'nothing set: no price; a small-sales price is still shown');
  const d = managerDemo('?demo&state=messy', { instant: true });
  await d.markup('m2', 0.1); await d.markup('m2', 0, 20000);
  const m2 = (await d.snapshot()).items.find((x) => x.id === 'm2');
  t.check(m2.markup === null && m2.fixed.amount === 20000, 'Undo puts the amount back, not 0%');

  /* a bill counts once */
  const order = (id, left, cust = 'c') => ({ id, customerId: cust, invoiced: true, voided: false, qa: false, invoicedAt: Date.parse('2026-08-21T09:00:00Z'), placedAt: 0, paid: 0, payments: [], charges: [], discount: 0, credit: null, lines: [{ qty: 1, price: left, state: null }] });
  const line = (type, amount, note, orderId = null) => ({ type, amount, note, orderId, day: '2026-08-19' });
  const log = [line('charge', 1715000, ''), line('payment', 1000000, ''), line('payment', 265000, ''), line('charge', 210000, 'Auto-sync — INV-0192'), line('charge', 1720000, 'Auto-sync — INV-0197'), line('charge', 715000, 'Auto-sync — INV-0208')];
  const books = { orders: [order(192, 210000), order(197, 1720000), order(208, 715000)], paymentAsks: [], settings: { holdDays: 21 } };
  const w = owingOf(books, { id: 'c', debtLog: log }, '2026-12-28');
  t.check(w.owes === 3095000 && w.bills.find((x) => x.orderId === null).left === 450000, `Mulongo's shape: 3,095,000 once, 450,000 of it old books (got ${w.owes})`);
  t.check(owingOf({ ...books, orders: [order(192, 210000, 'other')] }, { id: 'c', debtLog: [log[3]] }, '2026-12-28').owes === 210000, 'a note naming someone else\'s bill stays a balance line: nothing owed is dropped');

  /* words */
  t.check(W.inStage(201217) === '139 d' && W.inStage(160) === '2 h 40 m' && W.inStage(2820) === '47 h 00 m', 'a clock reads in days from two days on');
  t.check(T.watchTiles(b, b.at)[0].figure === '+138 d' || T.watchTiles(b, b.at)[0].figure === '+139 d', 'Watch says days, not minutes');
  t.check(W.doWord('Cancelled · #0608') === 'Cancel order · #0608' && W.doWord('Kept as sold') === 'Keep as sold' && W.doWord('Kept') === 'Keep order' && W.doWord('Nudge Grace') === 'Nudge Grace', 'buttons say what they do; the longest word wins; others stay');

  /* labels */
  const at = P.scale([40000, 41000, 41000]);
  const same = P.layLabs([{ v: 41000, label: 'Cost', txt: '41,000', pos: 'down', align: 'right' }, { v: 41000, label: 'Shop\'s', txt: '41,000', pos: 'down', align: 'right' }], at);
  t.check(same.length === 1 && same[0].label === 'Cost · Shop\'s', 'cost and shop\'s at one figure are one label');
  const at2 = P.scale([20000, 41000, 41500]);
  const near = P.layLabs([{ v: 41000, label: 'Cost', txt: '41,000', pos: 'down', align: 'right' }, { v: 41500, label: 'Shop\'s', txt: '41,500', pos: 'down', align: 'right' }], at2);
  t.check(near.length === 2 && (near[0].pos !== near[1].pos || near[0].align !== near[1].align), 'two close figures are moved apart');
  const wide = [{ v: 34000, label: 'Cost', txt: '34,000', pos: 'down', align: 'left' }, { v: 42500, label: 'Shop\'s', txt: '42,500', pos: 'down', align: 'right' }];
  t.check(JSON.stringify(P.layLabs(wide, P.scale([34000, 42500]))) === JSON.stringify(wide), 'labels with room stay where the board drew them');

  /* names */
  const n = TM.shortNames([{ id: '1', name: 'Kevin Gates' }, { id: '2', name: 'Kevin Kylan' }, { id: '3', name: 'Andrew' }]);
  t.check(n[1] === 'Kevin G' && n[2] === 'Kevin K' && n[3] === 'Andrew', 'two Kevins are told apart');
  t.check(b.team.filter(TM.unnamed).length === 17, 'nameless logins are known as such');
  t.done();
})().catch((e) => { console.error(e); process.exit(1); });
