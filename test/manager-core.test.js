#!/usr/bin/env node
'use strict';
/*
 * The Manager core (src/core/manager): the queue gives the spec's order (04-screens-manager §3.1)
 * back out of the demo, the rules give its figures (on the move, age bands, stuck, limit chips, the
 * shop's price, same gain), every answer moves the books as its server function would
 * and takes the ask off the queue, &offline keeps writes, &fail and &clash say so.
 *
 * Run: node test/manager-core.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');

const t = createReporter('manager core');
const Q = require(path.join(ROOT, 'src/core/manager/queue.ts'));
const W = require(path.join(ROOT, 'src/core/manager/watch.ts'));
const C = require(path.join(ROOT, 'src/core/manager/credit.ts'));
const P = require(path.join(ROOT, 'src/core/manager/price.ts'));
const WD = require(path.join(ROOT, 'src/core/manager/words.ts'));
const E = require(path.join(ROOT, 'src/core/manager/errors.ts'));
const TD = require(path.join(ROOT, 'src/core/manager/today.ts'));
const { WRITES } = require(path.join(ROOT, 'src/core/manager/source.ts'));
const { managerDemo } = require(path.join(ROOT, 'src/core/manager/demo/index.ts'));

const demo = (q = '?demo') => managerDemo(q, { instant: true });

(async () => {
  /* ---- 09:40: BRIEF's eight. The truck, then the orders that are stopped, then what can wait; oldest first in each (Kevin, 28 Dec 2026; spec §3.1) ---- */
  let d = demo(), b = await d.snapshot();
  const q = Q.queue(b);
  t.check(q.map((a) => a.key).join() === 'storecredit:551,price:552:1,price:555:0,cancel:ca-556,short:550,return:ia-547,loss:sr-31,carton:rb-77',
    'the queue: the truck, then the stopped orders, then the rest, oldest first in each (D-7 · D-3, D-1, D-20, D-12 · D-18, D-16, D-24)');
  t.check(q.map((a) => Q.dOf(a)).join() === '7,3,1,20,12,18,16,24', 'each ask maps to its D number');
  t.check(q.map((a) => WD.waited(a.at, b.at)).join() === '25 m,2 h 10,1 h 05,50 m,40 m,3 h,1 h 30,15 m', 'the ages as the boards write them');
  t.check(Q.askerOf(b, q[0]).name === 'Musa Kiggundu' && Q.askerOf(b, q[1]).name === 'Denis Okello', 'who asked, by display name');
  t.check(Q.isSlide(q[5]) && Q.isSlide(q[6]) && !Q.isSlide(q[0]) && !Q.isSlide(q[3], b), 'return and write-off are slides; credit and a cancel with nothing paid are taps');
  t.check(Q.byAsker(b, q).map((g) => `${g.group}${g.count}`).join() === 'sales3,store3,buyer2', 'the queue bar: Sales 3 · Store 3 · Buyer 2');

  /* ---- the watch ---- */
  const move = W.onTheMove(b).reduce((s, o) => s + o.total, 0);
  t.check(move === 8_810_000 && W.onTheMove(b).length === 8, `on the move: 8 orders, 8,810,000 (got ${move})`);
  const bd = W.bands(b, '2026-10-17');
  t.check(bd.u7 === 878_000 && bd.u21 === 2_829_000 && bd.u30 === 662_000 && bd.o30 === 2_310_000, 'age bands 878,000 · 2,829,000 · 662,000 · 2,310,000');
  const st = W.stuck(b, b.at);
  t.check(st.length === 1 && st[0].o.id === 554 && Math.round(st[0].over) === 40, '#0554 is stuck, 40 m over its 2 h');
  t.check(W.toBillThemselves(b).map((o) => o.id).join() === '548,557', '#0548 and #0557 bill themselves');
  t.check(WD.hm(b.at) === '09:40', 'times with two digits');
  t.check(W.twins(b).some((x) => x.keep.id === 544 && x.drop.id === 545), '#0544 and #0545 look taken twice');

  /* ---- prices and credit ---- */
  t.check(P.shopPriceOf(27_000, 0.25) === 33_750 && P.sameGain(24_000, 26_000, 27_000) === 29_000, "Ridge cap: shop's 33,750, same gain 29,000");
  const o = P.priceOutcome(46_000, 38_000, 47_500, 30);
  t.check(o.total === 1_380_000 && o.gainTotal === 240_000 && o.underShopTotal === -45_000, 'Iron sheet at 46,000: 1,380,000, gain 240,000, −45,000 under the shop');
  t.check(P.underCost(36_000, 38_000) && !P.underCost(38_000, 38_000), 'never under cost; at cost is allowed');
  t.check(C.limitChoices(1_240_000, null).map((x) => C.limitChip(x.limit, x.days)).join() === '1.5M · 14 d,2M · 14 d,3M · 30 d', 'D-7 chips: 1.5M · 14 d, 2M · 14 d, 3M · 30 d');
  const kyal = b.customers.find((c) => c.id === 'kyaligonza');
  t.check(C.wouldOwe(kyal, b.orders.find((x) => x.id === 555)) === 3_690_000 && C.oldestDays(kyal, '2026-10-17') === 38, 'Kyaligonza would owe 3,690,000; oldest bill 38 days');
  t.check(C.creditWhy(kyal, b.orders.find((x) => x.id === 555), '2026-10-17', 21) === 'age', 'held for an old bill');

  /* ---- every answer moves the books and leaves the queue ---- */
  t.check(WRITES.every((w) => typeof d[w] === 'function'), 'the demo answers every write');
  await d.settlePick(550, false);
  b = await d.snapshot();
  t.check(!b.asks.some((a) => a.key === 'short:550') && b.orders.find((x) => x.id === 550).total === 1_710_000, 'Bill what went: #0550 bills 1,710,000, the ask leaves');
  t.check(b.done[0].word === 'Bill what went' && b.done[0].told.includes('musa') && b.done[0].told.includes('grace'), 'the answers log names Musa and Grace as told');
  await d.price(555, 0, 46_000, 'approved');
  await d.storeCredit(551, true, { limit: 1_500_000, days: 14 });
  b = await d.snapshot();
  t.check(b.customers.find((c) => c.id === 'nansana').limit === 1_500_000 && Q.queue(b).length === 5, 'On credit · load it sets Nansana 1.5M · 14 d; five left');
  await d.cancel('ca-556', 556, null);
  await d.writeOff(['sr-31'], []);
  await d.creditNote('ia-547', 547, [{ idx: 0, qty: 5, back: true }], false);
  b = await d.snapshot();
  t.check(b.customers.find((c) => c.id === 'lubowa').owes === 605_750, 'the credit note: Lubowa owes 605,750');
  let refused = null;
  try { await d.price(552, 1, 20_000, 'set'); } catch (e) { refused = e; }
  t.check(refused && refused.kind === 'refused', 'a price under cost is refused');

  /* ---- offline, fail, clash ---- */
  const off = demo('?demo&offline');
  let e1 = null; try { await off.settlePick(550, false); } catch (e) { e1 = e; }
  t.check(e1 && e1.kind === 'offline' && E.notDone(e1, 'settlePick').tone === 'offline', 'no signal: the write is kept (offline)');
  const f = demo('?demo&fail=settlePick');
  let e2 = null; try { await f.settlePick(550, false); } catch (e) { e2 = e; }
  t.check(e2 && E.notDoneLine(E.notDone(e2, 'settlePick')) === 'Not sent · code MG-502', 'a failed write: "Not sent" (its code kept apart, never on the face)');
  await f.settlePick(550, false);
  t.check(!(await f.snapshot()).asks.some((a) => a.key === 'short:550'), 'Try again sends it');
  const c2 = demo('?demo&clash=carton');
  let e3 = null; try { await c2.carton('rb-77', true); } catch (e) { e3 = e; }
  t.check(e3 && E.notDone(e3, 'carton').text === 'Someone else just did this · Refreshed', 'someone else answered first');

  /* ---- later moments ---- */
  const m = await demo('?demo&at=1005').snapshot();
  t.check(Q.queue(m).map((a) => a.key).join() === 'price:562:0,bill:561' && m.done.length === 10, '10:05: a price to set stops #0562, so it goes before #0561\'s older bill; the eight are in Today\'s answers');
  t.check((await demo('?demo&state=empty').snapshot()).asks.length === 0, 'empty: nothing waits');
  {
    // Kevin, 24 Dec 2026: the chips cover their other orders not billed yet too.
    const cu = { id: 'k', owes: 1_000_000 }, o = { id: 1, customerId: 'k', invoiced: false, stage: 'awaiting_goods', total: 500_000, paid: 0 };
    const others = [o, { id: 2, customerId: 'k', invoiced: false, stage: 'preparing', total: 300_000, paid: 100_000 },
      { id: 3, customerId: 'k', invoiced: true, stage: 'completed', total: 900_000, paid: 0 }, { id: 4, customerId: 'k', invoiced: false, stage: 'cancelled', total: 700_000, paid: 0 },
      { id: 5, customerId: 'z', invoiced: false, stage: 'draft', total: 400_000, paid: 0 }];
    t.check(C.limitNeed(cu, o, others) === 1_700_000 && C.wouldOwe(cu, o) === 1_500_000, 'the limit covers what they would owe + their other unbilled orders (not billed, cancelled or others\')', C.limitNeed(cu, o, others));
  }
  {
    // Two items in one loss report (the test shop's Cement and Padlock): counted as items, never added under the first name.
    const rep = (key, name, qty) => ({ id: key, key, name, unit: 'pc', qty, why: 'damaged', note: '', photo: null, cost: 1, shelf: 9 });
    const two = { kind: 'loss', reports: [rep('p1', 'Cement 50 kg', 3), rep('p9', 'Padlock', 1)] };
    const one = { kind: 'loss', reports: [rep('p1', 'Cement 50 kg', 3), rep('p1', 'Cement 50 kg', 1)] };
    t.check(/Damaged · 2 items/.test(TD.rowTitle(two, { orders: [] })) && TD.rowEvidence(two).join() === '3 Cement +1', 'a loss of two items: "Damaged · 2 items", the first and how many more (the row keeps its age)', TD.rowTitle(two, { orders: [] }));
    t.check(/Damaged · 4 Cement/.test(TD.rowTitle(one, { orders: [] })), 'a loss of one item twice: added up', TD.rowTitle(one, { orders: [] }));
  }

  /* ---- the five kept jobs (Added3, 24 Dec 2026) ---- */
  {
    const J = require(path.join(ROOT, 'src/core/manager/jobs.ts'));
    const d0 = demo('?demo&state=markup'), jb = await d0.snapshot();
    // D-25 details
    const gg = jb.customers.find((c) => c.id === 'ggaba');
    const keys = J.detailsChanged(gg, { name: 'Ggaba Stores', phone: '0701 266 914', place: 'Ggaba' });
    t.check(keys.join() === 'phone' && J.detailsSave(keys) === 'Save · new phone' && J.detailsWhat(keys, { phone: '0701 266 914' }) === 'New phone 0701 266 914', 'D-25: only the phone changed → "Save · new phone"; Grace is told "New phone 0701 266 914"');
    t.check(J.detailsChanged(gg, { name: ' ', phone: gg.phone, place: gg.place }).length === 0, 'D-25: a blanked name is never saved; nothing changed → nothing to save');
    t.check(J.detailsSave(['name', 'place']) === 'Save · new name and area', 'D-25: two fields → "Save · new name and area"');
    await d0.editCustomer('ggaba', { phone: '0701 266 914' });
    const jb2 = await d0.snapshot();
    t.check(jb2.customers.find((c) => c.id === 'ggaba').phone === '0701 266 914' && jb2.done[0].word === 'Ggaba Stores changed' && jb2.done[0].told.join() === 'grace', 'D-25 demo: the phone changed; Today\'s answers: Ggaba Stores changed, Grace told');
    t.check(!jb2.customers.find((c) => c.id === 'ggaba').lookAlike && !jb2.customers.find((c) => c.id === 'gaba').lookAlike, 'D-25 demo: a new phone is no longer "Same phone" (both records)');
    // D-33 markups
    t.check(jb.items.length === 6 && J.toSet(jb).length === 1 && J.toSet(jb)[0].name === 'PVC pipe 4 in', 'D-33: six items with a cost; one to set, PVC pipe 4 in (Moses\'s ask)');
    const rows = J.markupRows(jb, 0.25, {});
    t.check(rows.every((r) => !r.own && r.markup === 0.25) && rows.find((r) => r.item.name === 'Timber 2×4').sells === 11250 && rows.find((r) => r.item.name === 'Iron sheet G28').sells === 47500, 'D-33: each on the shop\'s 25%: Timber 9,000 → 11,250, Iron sheet 38,000 → 47,500');
    const ed = J.markupRows(jb, 0.25, { 'p-timber-2-4': 0.3 }).find((r) => r.item.name === 'Timber 2×4');
    t.check(ed.own && ed.changed && ed.sells === 11700, 'D-33: a step to 30% is its own: 11,250 → 11,700');
    t.check(J.rungs(0.25).join() === '0.2,0.25,0.3' && J.stepMarkup(0.25, 1) === 0.26 && J.stepMarkup(0, -1) === 0, 'D-33: rungs 20 / 25 / 30%; a step is 1%, never under 0');
    await d0.defaultMarkup(0.3);
    await d0.markup('p-timber-2-4', 0.3);
    const jb3 = await d0.snapshot();
    t.check(jb3.shop.defaultMarkup === 0.3 && jb3.items.find((i) => i.id === 'p-timber-2-4').markup === 0.3, 'D-33 demo: the shop\'s default and one item\'s own');
    await d0.markup('p-timber-2-4', 0);
    t.check((await d0.snapshot()).items.find((i) => i.id === 'p-timber-2-4').markup === null, 'D-33: 0 puts an item back on the shop\'s markup (Undo)');
    // D-31 move it on
    const o549 = jb.orders.find((o) => o.id === 549), o554 = jb.orders.find((o) => o.id === 554);
    t.check(J.nextStage(o549) === 'completed' && J.movable(jb, o549) && J.holder(jb, o549).text === 'Ssali drives it' && J.notMarked(o549, 'completed') === 'On the road · not marked delivered', 'D-31: #0549 On the road → Delivered; "Ssali drives it · On the road · not marked delivered"');
    const g = J.gateWaits(o554);
    t.check(g && g.supplier === 'Ndeeba' && WD.JOB.waitsOnYes(g.supplier) === 'Waits on Ndeeba\'s yes', 'D-31: #0554 waits on Ndeeba\'s yes (the Checking gate, 0174 suppliers)');
    t.check(!J.movable(jb, jb.orders.find((o) => o.id === 555)), 'D-31: an order waiting on the Manager is decided, not moved on');
    t.check(J.nextStage(jb.orders.find((o) => o.id === 544)) === null, 'D-31: a billed or delivered order has no next stage');
    const d1 = demo('?demo');
    await d1.moveOn(549, 'pending_delivery');
    const mb = await d1.snapshot();
    t.check(mb.orders.find((o) => o.id === 549).stage === 'completed' && mb.done[0].told.join() === 'brian', 'D-31 demo: #0549 delivered; Brian told');
    let ge = null; try { await d1.moveOn(554, 'draft'); } catch (e) { ge = e; }
    t.check(ge && ge.kind === 'refused' && ge.code === 'MG-GATE' && /Kept in Checking/.test(ge.message), 'D-31: the gate keeps #0554: refused MG-GATE "Kept in Checking"');
    let ce = null; try { await d1.moveOn(549, 'pending_delivery'); } catch (e) { ce = e; }
    t.check(ce && ce.kind === 'clash', 'D-31: moved already (from a stage it has left) → Someone else just did this');
    let rg = null; try { await demo('?demo&state=gate').moveOn(554, 'draft'); } catch (e) { rg = e; }
    t.check(rg && rg.code === 'MG-GATE' && /Ndeeba/.test(rg.message), '&state=gate: the race, Kept in Checking · Ndeeba\'s yes');
    // D-31 give a trip
    const trip = J.tripOf(jb, 'denis'), rid = J.riders(jb, trip);
    t.check(trip && trip.suppliers.length === 3 && trip.orderIds.join() === '552,553,554', 'D-31: Denis\'s trip 11:30, three suppliers, #0552 #0553 #0554');
    t.check(rid.map((r) => r.p.id).join() === 'joy', 'D-31: who may ride it (trip.collect: Buyer, Store), in and free: Joy; never Moses (Sourcing), never Musa (packing)');
    await d1.giveTrip(trip.ids, 'joy');
    const tb = await d1.snapshot();
    t.check(J.tripOf(tb, 'joy') && !J.tripOf(tb, 'denis') && tb.done[0].word === 'Given to Joy' && tb.done[0].told.join() === 'joy,denis', 'D-31 demo: given to Joy; Joy and Denis told');
    // D-27 another amount or day
    const ns = jb.customers.find((c) => c.id === 'nansana');
    t.check(ns.oldBooks && ns.oldBooks.amount === 180000 && J.mayOpen(ns) && !J.mayOpen(gg), 'D-27: Nansana (no bill yet) may open 180,000; Ggaba has traded (0148)');
    t.check(J.sinceOk('2026-10-14', '2026-10-17') && !J.sinceOk('2026-10-18', '2026-10-17'), 'D-27: a debt never starts after today');
    await d1.opening('nansana', 150000, '2026-10-14');
    t.check((await d1.snapshot()).customers.find((c) => c.id === 'nansana').owes === 150000, 'D-27 demo: another amount: Nansana owes 0 → 150,000');
    t.check(['defaultMarkup', 'editCustomer', 'moveOn', 'giveTrip'].every((w) => WRITES.includes(w)), 'the kept jobs\' writes are in WRITES (the outbox, &fail=<write>)');
  }

  /* ---- D-18: a credit note gives back the credit charge (Kevin, 24 Dec 2026; 0184 §15) ---- */
  {
    const DO = require(path.join(ROOT, 'src/core/manager/decide-orders.ts'));
    const o = { lines: [{ price: 42500 }], creditPct: 2 };
    const s = DO.returnSplit(o, [{ idx: 0, qty: 5 }]);
    t.check(s.goods === 212500 && s.charge === 4250 && s.amount === 216750 && DO.returnAmount(o, [{ idx: 0, qty: 5 }]) === 216750,
      'D-18 on a bill on credit at 2%: 5 × 42,500 = 212,500 + 4,250 → 216,750 off, what the books take off');
    t.check(DO.returnAmount({ lines: [{ price: 42500 }], creditPct: 0 }, [{ idx: 0, qty: 5 }]) === 212500
      && DO.returnAmount({ lines: [{ price: 11250 }] }, [{ idx: 0, qty: 5 }]) === 56250, 'D-18 off credit: the goods only (56,250 as before)');
  }

  t.done();
})().catch((e) => { console.error(e); process.exit(1); });
