#!/usr/bin/env node
'use strict';
/*
 * The Accounts core (docs/spec/04-screens-accounts-data.md): the rules, the sample day held to the canvas's own
 * figures (docs/canvas/accounts-agent/tools/day.py) at every moment a board draws, and what each write does to
 * the books. The demo is made { instant: true }: no waiting, no clock.
 */
const fs = require('fs');
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const C = (p) => require(path.join(ROOT, 'src/core/accounts', p));
const { accountsDemo } = C('demo/index.ts');
const H = C('hand.ts'), K = C('count.ts'), B = C('book.ts'), O = C('owed.ts'), M = C('match.ts'), P = C('pay.ts'), W = C('wages.ts'), N = C('needs.ts'), L = C('loan.ts'), KIND = C('kinds.ts');
const { ahead, OPS } = C('ops/index.ts');
const { KEYED } = C('source.ts');
const { pushRoute } = require(path.join(ROOT, 'src/apps/accounts/shell/pushes.ts'));
const { ROUTES, route } = require(path.join(ROOT, 'src/apps/accounts/shell/routes.ts'));

const t = createReporter('accounts core');
const TODAY = '2026-10-17', FRI = '2026-10-16';
const at = (hm, more = '') => accountsDemo(`?demo&state=${hm}${more}`, { instant: true });
const eq = (a, b, msg) => t.check(JSON.stringify(a) === JSON.stringify(b), `${msg}${JSON.stringify(a) === JSON.stringify(b) ? '' : ` — got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`}`);
const refused = async (p, code, msg) => { let e = null; try { await p; } catch (x) { e = x; } t.check(!!e && e.kind === 'refused' && (!code || e.code === code), `${msg}${e ? ` (${e.message})` : ' — it was not refused'}`); };
const who = (d, id) => O.owerOf(d.shop, d.shop.customers.find((c) => c.id === id), d.now());
const split = (cash, momo, bank) => ({ cash, momo, bank });

(async () => {
  /* ---- You: the last working days (board You) ---- */
  {
    const b = at('1645').shop, marks = (x, d) => H.lastDays(x, d).map((y) => [y.day.slice(8), y.mark]);
    eq(marks(b, TODAY), [['12', 'closed'], ['13', 'closed'], ['14', 'closed'], ['15', 'closed'], ['16', 'closed'], ['17', 'now']], 'You: Mon to Fri closed, today last');
    eq(marks(b, '2026-10-19').map((x) => x[0]), ['13', '14', '15', '16', '17', '19'], 'You on a Monday: the week before, without the empty Sunday');
  }

  /* ---- the day, moment by moment: day.py's figures ---- */
  // time: in hand, drawer, mobile, bank, with Denis, in, out, owed, to pay, needs, done
  const DAY = {
    '0940': [16086000, 4110000, 2716000, 9260000, 0, 2836000, 0, 6679000, 16819500, 5, 0],
    '0952': [16086000, 4110000, 2716000, 9260000, 0, 2836000, 0, 6403000, 16819500, 0, 5],
    '1020': [13702000, 3986000, 2716000, 7000000, 0, 2836000, 2384000, 6346750, 14475500, 0, 7],
    '1146': [14102000, 886000, 2716000, 7000000, 3500000, 3236000, 2384000, 6346750, 14475500, 0, 8],
    '1210': [14102000, 886000, 2716000, 7000000, 3500000, 3236000, 2384000, 6346750, 15155500, 0, 9],
    '1442': [14102000, 886000, 2716000, 7000000, 3500000, 3236000, 2384000, 6226750, 15155500, 2, 9],
    '1446': [10784000, 1068000, 2716000, 7000000, 0, 3236000, 5702000, 6226750, 15155500, 1, 10],
    '1505': [10584000, 868000, 2716000, 7000000, 0, 3236000, 5902000, 6226750, 15155500, 0, 11],
    '1540': [12044000, 868000, 3576000, 7600000, 0, 4696000, 5902000, 4766750, 15155500, 0, 13],
    '1645': [12254000, 278000, 3576000, 8400000, 0, 4906000, 5902000, 4766750, 15155500, 0, 15],
    '1805': [12254000, 278000, 3576000, 8400000, 0, 4906000, 5902000, 5196750, 15155500, 1, 15],
    '1812': [12249000, 273000, 3576000, 8400000, 0, 4906000, 5902000, 5196750, 15155500, 1, 15],
  };
  for (const [hm, want] of Object.entries(DAY)) {
    const d = at(hm), b = d.shop, h = H.handOn(b, TODAY), m = H.dayMoney(b, TODAY);
    eq([h.total, h.split.cash, h.split.momo, h.split.bank, h.out, H.sumOf(m.in), H.sumOf(m.out), O.owedTotal(O.owers(b, d.now())), P.toPay(b, TODAY).total, N.needsYou(b, d.now()).length, N.doneToday(b, d.now()).length], want, `${hm}: every figure is the canvas's`);
    eq(H.sumOf(m.book), h.total, `${hm}: opening + in − out + moved + gap is what is in hand`);
    const rows = B.bookRows(b, TODAY), s = B.rowsSum(rows.filter((r) => r.kind !== 'gap'));
    eq([s.in, s.out], [want[5], want[6]], `${hm}: the Cash book's rows add up to In and Out`);
    t.check(b.customers.every((c) => c.owes === O.owerOf(b, c, d.now()).owes), `${hm}: each customer's balance is what their bills say`);
  }

  /* ---- 09:40 ---- */
  {
    const d = at('0940'), b = d.shop, p = P.toPay(b, TODAY), ws = O.owers(b, d.now());
    eq(d.now() === accountsDemo('?demo', { instant: true }).now(), true, 'no state: 09:40');
    eq([p.dueTotal, p.late, p.short, p.due.length], [2344000, 1240000, 733500, 3], 'Bills: 2,344,000 due today, 1,240,000 of it late, 733,500 short');
    eq(P.payPlan(p.due).out, split(84000, 0, 2260000), 'the ticked bills leave the Bank, Peter’s bonus leaves Cash');
    eq([p.next.day, p.next.total], ['2026-10-19', 380000], 'next: Mon 19, 380,000');
    eq(P.dueStrip(p).reduce((s, c) => s + c.covered, 0), 16086000, 'the strip is covered up to what is in hand');
    eq(ws.map((w) => [w.c.initials, w.owes, w.age]), [['KS', 2310000, 38], ['LB', 662000, 25], ['GS', 1615000, 16], ['MR', 1214000, 12], ['KC', 878000, 4]], 'who owes, the oldest first');
    eq(O.bands(ws).map((x) => x.amount), [878000, 2829000, 662000, 2310000], 'the four bands');
    eq([O.filterOwers(ws, 'late').length, O.filterOwers(ws, 'promised').map((w) => w.c.initials)], [2, ['LB']], 'Late 2 · Promised: Lubowa');
    eq([who(d, 'c-lubowa').checking, who(d, 'c-ggaba').checking, who(d, 'c-ggaba').limitPct], [276000, 0, 81], 'Lubowa’s 276,000 is being checked; Ggaba is at 81% of the limit');
    eq(who(d, 'c-kyaligonza').bills.map(O.billName), ['Wed 9 Sep', 'Mon 14 Sep'], 'an old bill is named by its day');
    eq(who(d, 'c-kato').bills.map((x) => [O.billName(x), x.left]), [['Tue 13 Oct', 438000], ['#0544', 320000], ['#0545', 120000]], 'a new one by its number');
    eq(O.billName(who(d, 'c-ggaba').bills[0]), 'Opening balance · 1 Oct', 'the opening balance says so');
    const ks = b.customers.find((c) => c.id === 'c-kyaligonza');
    eq([O.promisesOf(b, ks, TODAY).map((x) => x.state), O.lastPaid(ks)], [['kept', 'broken', 'broken'], { day: '2026-09-21', amount: 400000 }], 'Kyaligonza: one promise kept, two broken, 400,000 last paid');
    eq(N.needsYou(b, d.now()).map((x) => x.kind), ['match', 'ask', 'send', 'send', 'send'], 'Needs you: Lubowa’s match, Faith’s ask, three to send');
    eq(N.toSend(b, d.now()).map((s) => [s.kind, s.amount]), [['bill', 400000], ['statement', 2310000], ['statement', 1615000]], 'to send: #0546, then two statements');
    const lub = N.checking(b, 'ask-lubowa', d.now()), gg = N.checking(b, 'ask-ggaba', d.now());
    eq([lub.match.bill.day, lub.match.fits.length], ['2026-09-22', 2], 'Lubowa’s money is exactly the bill of Tue 22 Sep, though two would take it');
    eq([gg.fix.from.left, gg.fix.from.after, gg.fix.to.left, gg.fix.to.after], [725000, 1325000, 600000, 0], 'Ggaba: Thu 1 Oct goes back to 1,325,000, Fri 9 Oct to 0');
    eq(O.limitPlan(b, b.customers.find((c) => c.id === 'c-ggaba'), d.now()), { owes: 1615000, order: { id: 553, amount: 775000 }, would: 2390000, limit: 2000000, choices: [2500000, 3000000, 4000000], picked: 3000000 }, 'Ggaba’s limit: would owe 2,390,000, ask for 3,000,000');
    const take = O.takePlan(who(d, 'c-kyaligonza'), 860000, [487]);
    eq([take.before, take.after, take.over], [2310000, 1450000, 0], 'Take 860,000: owes 2,310,000 → 1,450,000');
    eq(O.takePlan({ owes: 300, bills: [{ id: 0, left: 100 }, { id: 9, left: 200 }] }, 250, null).bills.map((x) => x.pays), [50, 200], 'bills first, the opening balance last, as the server pays them');
    eq(O.takePlan(who(d, 'c-kyaligonza'), 500000, null).bills.map((x) => x.left), [950000, 860000], 'another amount goes on the oldest bill first');
  }

  /* ---- the rest of the boards ---- */
  {
    const d = at('1020'), p = P.toPay(d.shop, TODAY);
    eq([p.short, p.later.length, p.later.reduce((s, x) => s + x.amount, 0), p.wages.amount], [773500, 5, 5375500, 9100000], '10:20: 773,500 short, Later 5 come to 5,375,500, wages 9,100,000');
    const w = W.wageMonth(d.shop, '2026-10', H.handOn(d.shop, TODAY).split.bank);
    eq([w.people.length, w.total, w.short], [11, 9100000, 2100000], 'wages: 11 people, 2,100,000 short in the Bank');
    eq(W.dayPays(d.shop.wages.find((x) => x.name === 'Hassan'), TODAY).map((x) => x.wage), [550000, 540833, 531667], 'Hassan: full, half and no pay on a 30-day month');
  }
  {
    const d = at('1206'), m = P.billFrom(d.shop, 'del-nakawa', TODAY);
    eq([m.lines[0].price, m.total, m.due], [34000, 680000, '2026-10-31'], 'Nakawa’s delivery: 20 bags at the last price, 680,000, due in 14 days');
    const o = at('1430'), c = K.countOf(o.shop, TODAY, split(886000, 2716000, 7000000));
    eq([c.word, c.out, c.ready], ['Agrees', 3500000, true], '14:30: the drawer agrees though 3,500,000 is with Denis');
    const back = N.tripBack(at('1445').shop.trips[0]);
    eq([back.paid, back.back, back.over], [3318000, 182000, 0], 'the trip: paid 3,318,000, 182,000 back');
    eq(K.toBank(H.handOn(at('1639').shop, TODAY).split.cash), 800000, 'bank 800,000 of 1,078,000');
    eq([K.toBank(299999), K.toBank(300000), K.toBank(0)], [0, 100000, 0], 'leave 200,000, take whole 100,000s');
    eq(N.agentCash(at('1610').shop).map((x) => [x.agentId, x.amount]), [['ag-peter', 210000]], 'Peter brings 210,000');
    const four = B.bookRows(at('1645').shop, TODAY);
    eq([four.length, four[0].who, four[0].to, four[0].amount, four[5].who, four[5].amount], [16, 'Bank the cash', 'bank', 800000, 'Denis’s trip', -3318000], 'the book: a move is one row, a trip is one row');
  }
  {
    const d = at('1805'), c = K.countOf(d.shop, TODAY, split(273000, 3576000, 8400000));
    eq([c.word, c.total, c.gap, c.ready], ['5,000 short', 12249000, -5000, true], 'the close: 273,000 counted is 5,000 short');
    eq([K.countOf(d.shop, TODAY, { momo: 3576000, bank: 8400000 }).ready, K.countOf(d.shop, TODAY, {}).done], [false, 0], 'no cash typed, no close');
    eq(K.countOf(d.shop, TODAY, split(273000, 3581000, 8400000)).word, '10,000 apart', 'two gaps that cancel out are never "Agrees"');
    eq(K.behind(d.shop, TODAY, -5000), [], 'behind the gap: none found');
    const s = K.sumsOf(at('1812').shop, TODAY);
    eq([s.rows.map((r) => r.word), s.end], [['Opening', 'In', 'Out', 'Moved', 'Short'], split(273000, 3576000, 8400000)], 'the sums end on the counts');
    eq(H.sumOf(s.rows[2].v), -5902000, 'the gap is its own row, not in Out');
  }
  {
    const d = at('0802'), c = K.countOf(d.shop, FRI, split(2150000, 1840000, 9260000)), m = H.dayMoney(d.shop, FRI);
    eq([H.notClosed(d.shop, TODAY), c.rows[0].book, c.word], [[FRI], 2147000, '3,000 over'], 'Fri 16 Oct is not closed: 2,147,000 in the book, 3,000 over');
    eq([H.sumOf(m.opening), H.sumOf(m.in), H.sumOf(m.out)], [12290000, 1520000, 563000], 'Friday’s opening is Thursday’s count');
    eq(N.needsYou(d.shop, d.now())[0].kind, 'day', 'a day left open comes first');
    const re = at('0940').shop, days = re.days.filter((x) => x.closedAt != null).map((x) => x.day).sort(), old = days[days.length - 3];
    eq(H.notClosed({ ...re, days: re.days.map((x) => (x.day === old ? { ...x, closedAt: null, again: true } : x)) }, TODAY), [old], 'an older day opened again is listed until it is closed');
    eq(H.notClosed({ ...re, days: re.days.map((x) => (x.day === old ? { ...x, closedAt: null } : x)) }, TODAY), [], 'an old day nobody ever closed is not, though it holds a count');
    eq(H.dayPage(at('1645').shop, TODAY, 0).days.map((x) => x.mark), ['closed', 'closed', 'closed', 'closed', 'closed', 'now'], 'the days strip');
    eq([H.notClosed(at('0940').shop, TODAY), H.openingOf(at('0940').shop, TODAY)], [[], split(2150000, 1840000, 9260000)], 'once closed, today opens on its count');
    {
      // Ac-6: yesterday opened again and 50,000 more cash taken after its count: today opens on yesterday's book, not on the old count.
      const sh = at('0940').shop, y = sh.days.filter((x) => x.day < TODAY && x.counted).map((x) => x.day).sort().pop();
      const closedOpen = H.openingOf(sh, TODAY), book = H.bookOf(sh, y);
      const again = { ...sh, days: sh.days.map((x) => (x.day === y ? { ...x, closedAt: null, again: true } : x)) };
      eq(H.openingOf(again, TODAY), book, 'a day opened again: the next day opens on its book');
      t.check(H.sumOf(closedOpen) > 0, 'and on its count once it is closed again', JSON.stringify(closedOpen));
    }
  }

  /* ---- each write, on the demo's books ---- */
  {
    const d = at('1539'), take = { customerId: 'c-kyaligonza', orderId: null, amount: 860000, account: 'momo', ref: '14829035517', picks: [487], over: null };
    await d.takePayment(take, 'k1');
    eq([who(d, 'c-kyaligonza').owes, H.handOn(d.shop, TODAY).split.momo], [1450000, 3576000], 'takePayment: on the bill, and in Mobile');
    await d.takePayment(take, 'k1');
    eq(who(d, 'c-kyaligonza').owes, 1450000, 'the same key again books nothing');
    await refused(d.takePayment({ ...take, amount: 1000, picks: null }, 'k2'), 'OWREF', 'a transaction ID is used once');
    eq(B.alreadyIn(B.refUsed(d.shop, 'momo', '14829011204')), 'Already in: Ggaba, 08:55', 'and says who has it');
    await refused(d.takePayment({ ...take, ref: '', amount: 9000000, picks: null }, 'k3'), 'OWOVR', 'more than they owe asks: change or deposit');
    await d.takePayment({ ...take, ref: '', amount: 1500000, picks: null, account: 'cash', over: 'deposit' }, 'k4');
    eq([who(d, 'c-kyaligonza').owes, H.handOn(d.shop, TODAY).split.cash], [0, 2368000], 'a deposit: the whole sum is in Cash, nothing is owed');
  }
  {
    const d = at('0940'), n = () => N.needsYou(d.shop, d.now()).length, line = d.shop.lines.find((l) => l.who === 'Lubowa Builders').id;
    await d.correct({ paymentId: line, orderId: null, moveTo: 504, askId: 'ask-lubowa' }, 'a');
    eq([who(d, 'c-lubowa').owes, who(d, 'c-lubowa').age, n()], [386000, 11, 4], 'Matches: Lubowa owes 386,000, 11 days now, one less to do');
    await refused(d.correct({ paymentId: line, orderId: 504, askId: 'ask-lubowa' }, 'b'), 'OWCLASH', 'an ask is answered once');
    await d.keepAsk('ask-ggaba', null, 'c');
    eq([d.shop.paymentAsks[0].status, n(), who(d, 'c-ggaba').owes], ['declined', 3, 1615000], 'Leave it: nothing moves');
    await d.correct({ paymentId: line, orderId: 504, account: 'bank', ref: 'FT1' }, 'd');
    eq([H.handOn(d.shop, TODAY).split.momo, H.handOn(d.shop, TODAY).split.bank, who(d, 'c-lubowa').owes], [2440000, 9536000, 386000], 'the account put right: Mobile to Bank, still paid');
    await d.correct({ paymentId: line, orderId: 504, amount: 200000 }, 'e');
    eq(who(d, 'c-lubowa').owes, 462000, 'the amount put right: the bill has 76,000 left');
    await d.billSent('bill', '546', 'f'); await d.billSent('statement', 'c-ggaba', 'g');
    eq(n(), 1, 'Send: a bill and a statement leave the list');
    await d.book('cost', 40000, 'cash', null, { category: 'Fuel', note: 'Ssali’s truck' }, 'h');
    eq([H.handOn(d.shop, TODAY).split.cash, B.lastCost(d.shop).note], [4070000, 'Ssali’s truck'], 'a cost leaves Cash, and is the next one offered');
    await refused(d.book('cost', 99000000, 'cash', null, {}, 'i'), 'OWLOW', 'an account never goes below nothing');
    await d.payBills(P.payPlan(P.toPay(d.shop, TODAY).due).lines, 'j');
    eq([P.toPay(d.shop, TODAY).dueTotal, d.shop.bonuses[0].paidAt != null], [0, true], 'Pay: the three due today, the bonus with them');
    await refused(d.payBills([{ kind: 'supplier', id: 'b-118', amount: 448000, account: 'bank' }, { kind: 'supplier', id: 'b-4471', amount: 1240000, account: 'bank' }], 'k'), 'OWCLASH', 'a paid bill is refused');
    eq(d.shop.bills.find((x) => x.id === 'b-118').paid, 0, 'and nothing else in that slide is paid: all or none');
    await d.payBills([{ kind: 'wages', id: 'HS', amount: 550000, account: 'bank' }], 'l');
    eq(P.toPay(d.shop, TODAY).wages.amount, 8550000, 'one wage paid');
    await refused(d.dayOff('HS', TODAY, 'none', 'm'), 'OWCLASH', 'a paid month does not change');
    await d.dayOff('SS', TODAY, 'half', 'n');
    eq(W.wageOf(d.shop.wages.find((x) => x.name === 'Ssali')), 540833, 'a half day off');
  }
  {
    const d = at('1131');
    await d.giveCash('trip-denis', 3500000, 'cash', 'a');
    eq([H.handOn(d.shop, TODAY).out, H.sumOf(H.dayMoney(d.shop, TODAY).out)], [3500000, 2384000], 'Give cash: with Denis, not Out');
    await refused(d.giveCash('trip-denis', 3500000, 'cash', 'b'), 'OWCLASH', 'given once');
    const s = at('1445');
    await s.countTrip('trip-denis', 177000, false, 'a');
    eq([H.handOn(s.shop, TODAY).split.cash, H.sumOf(H.dayMoney(s.shop, TODAY).gap)], [1063000, -5000], 'Count 177,000: 5,000 short is booked');
    await s.giveRefund('refund-545', 'cash', 'b');
    eq([H.handOn(s.shop, TODAY).split.cash, N.needsYou(s.shop, s.now()).length], [863000, 0], 'the refund leaves the drawer');
    const over = at('1445'); over.shop.trips[0].stops[0].amount = 852000;
    await refused(over.countTrip('trip-denis', 0, false, 'a'), 'OWOWN', 'paid over: the same slide pays them back');
    await over.countTrip('trip-denis', 0, true, 'b');
    eq([H.handOn(over.shop, TODAY).split.cash, H.sumOf(H.dayMoney(over.shop, TODAY).gap)], [866000, 0], 'Pay Denis 20,000: it leaves the drawer, no gap');
  }
  {
    const d = at('1206');
    await d.recordBill({ supplierId: 's-nakawa', deliveryId: 'del-nakawa', lines: [], total: 680000, due: '2026-10-31' }, 'a');
    eq([P.supplierView(d.shop, 's-nakawa', TODAY).weOwe, N.needsYou(d.shop, d.now()).length], [680000, 0], 'Record: we owe Nakawa 680,000, nothing left to record');
    await refused(d.recordBill({ supplierId: 's-nakawa', deliveryId: 'del-nakawa', lines: [], total: 680000, due: null }, 'b'), 'OWDUP', 'one bill for each delivery');
    await refused(d.recordBill({ supplierId: 's-owino', number: '118', lines: [], total: 1000, due: null }, 'c'), 'OWDUP', 'one bill for each number');
    await d.recordBill({ supplierId: 's-owino', lines: [], total: 28000, due: null, owesUs: true }, 'd');
    eq([P.supplierView(d.shop, 's-owino', TODAY).owesUs, P.supplierView(d.shop, 's-owino', TODAY).weOwe], [28000, 448000], 'what they owe us stands apart from what we owe');
    await d.askLimit('c-ggaba', 3000000, 14, 'Big order').catch(() => null);
    await d.askBill({ orderId: 545, kind: 'void', amount: 320000, reason: 'Entered twice', note: '' });
    await refused(d.askBill({ orderId: 545, kind: 'void', amount: 320000, reason: 'Entered twice', note: '' }), '', 'asked once until Ruth answers');
    await d.promise('c-kyaligonza', '2026-10-19', null);
    eq(who(d, 'c-kyaligonza').promise.on, '2026-10-19', 'a promise in one tap');
    const u = at('1610');
    await refused(u.settleAgent('ag-peter', [560], 'cash', 220000, 'a'), 'OWOVR', 'more than an agent owes is given back first');
    await u.settleAgent('ag-peter', [560], 'cash', 210000, 'b');
    eq([N.agentCash(u.shop).length, H.handOn(u.shop, TODAY).split.cash], [0, 1078000], 'Peter’s cash is in');
    await u.book('move', 800000, 'cash', 'bank', {}, 'c');
    eq([H.handOn(u.shop, TODAY).total, H.handOn(u.shop, TODAY).split.bank], [12254000, 8400000], 'a move changes nothing in hand');
    await u.book('loan_in', 5000000, 'bank', null, { lender: 'Centenary Bank' }, 'd');
    const m = H.dayMoney(u.shop, TODAY);
    eq([H.sumOf(m.in), H.sumOf(m.other)], [4906000, 5000000], 'a loan is in hand but not in In');
    await u.book('asset_bought', 95000, 'cash', null, { name: 'Wheelbarrow', years: 5 }, 'e');
    eq([u.shop.assets.length, KIND.yearly(95000, 5)], [3, 19000], 'an asset is bought, and lasts');
  }
  {
    const d = at('1805');
    await d.closeDay(TODAY, split(273000, 3576000, 8400000), 'a');
    eq([H.isClosed(d.shop, TODAY), H.handOn(d.shop, TODAY).total], [true, 12249000], 'closed: in hand is what was counted');
    await refused(d.book('cost', 1000, 'cash', null, {}, 'b'), 'OWCLS', 'a closed day refuses every write');
    await refused(d.closeDay(TODAY, split(1, 1, 1), 'c'), 'OWCLASH', 'closed once');
    await d.openDay(TODAY, 'd');
    eq([H.isClosed(d.shop, TODAY), H.handOn(d.shop, TODAY).total], [false, 12254000], 'opened again: the gap goes with it');
    const out = at('1430');
    await out.closeDay(TODAY, split(886000, 2716000, 7000000), 'a');
    eq(H.openingOf(out.shop, '2026-10-18'), split(4386000, 2716000, 7000000), 'closed with cash out: tomorrow opens on the count and what Denis holds');
    const e = accountsDemo('?demo&state=empty', { instant: true });
    eq([H.handOn(e.shop, TODAY).total, N.needsYou(e.shop, e.now()).length, P.toPay(e.shop, TODAY).total, O.owers(e.shop, e.now()).length], [0, 0, 0, 0], 'a new shop: nothing anywhere');
    await e.openingBalance(TODAY, split(1000000, 0, 0), 'a');
    eq(H.handOn(e.shop, TODAY).split.cash, 1000000, 'the opening balance');
    const off = at('0940', '&offline=1');
    let kind = ''; try { await off.billSent('bill', '546', 'z'); } catch (x) { kind = x.kind; }
    eq([kind, off.online()], ['offline', false], 'no signal: the write says offline');
  }

  /* ---- the rules that are only in the real books ---- */
  {
    const loan = { principal: 1200000, ratePct: 0, method: 'reducing_balance', months: 12, startedOn: '2026-09-10', roundTo: 0, frequency: 'monthly', fee: 0, repayments: [] };
    eq(L.loanNext(loan), { next: { day: '2026-10-01', amount: 100000 }, left: 1200000 }, 'a loan’s next payment is the first of the month');
    eq(L.loanNext({ ...loan, repayments: [{ date: null, amount: 130000 }] }), { next: { day: '2026-11-01', amount: 70000 }, left: 1070000 }, 'what is paid comes off the next one');
    const d = at('0940'), a = d.shop.paymentAsks[1];
    eq([M.wantBill({ want: { quoteId: 7 } }), M.wantBill({ want: { orderId: '8' } }), M.wantAccount({ want: { method: 'bank' } }), M.wantAccount({ want: { account: 'momo' } }), a.id], [7, 8, 'bank', 'momo', 'ask-lubowa'], 'an ask is read whichever app wrote it (D1, D7)');
    const b = structuredClone(d.shop); b.bills[0].due = null; b.bills[1].due = null; b.suppliers.find((s) => s.id === 's-nakawa').termsDays = null;
    const p = P.toPay(b, TODAY);
    t.check(p.due.some((x) => x.key === 'supplier:b-4471') && p.later.some((x) => x.key === 'supplier:b-0932' && x.due === null), 'a bill with no day: the supplier’s days, else No date, never ticked');
    eq(p.total, 16819500, 'and it is still in what is to pay');
  }

  /* ---- a tap's new state, the keys, the routes, the pushes ---- */
  {
    const d = at('0940'), was = JSON.stringify(d.shop), next = ahead(d.shop, d.now(), 'billSent', ['bill', '546']);
    t.check(N.needsYou(next, d.now()).length === 4 && JSON.stringify(d.shop) === was, 'a tap shows its new state and leaves the books alone');
    eq(ahead(d.shop, d.now(), 'keepAsk', ['gone', null]), null, 'a tap the books would refuse shows nothing');
    eq([Object.keys(OPS).length, KEYED.size], [21, 17], '21 writes, 17 with a key');
    const ids = ROUTES.map((r) => r.id);
    t.check(new Set(ids).size === ids.length && ROUTES.every((r) => r.boards), 'every route has one id and its boards');
    const T = at('1445').shop, X = at('1206').shop;
    const go = (kind, id, b, more = {}) => pushRoute({ kind, id, ...more }, b).id;
    eq([go('trip.cash', 'trip-denis', T), go('trip.cash.ask', 'trip-denis', at('1131').shop), go('refund.due', 'refund-545', T), go('payment.ask', 'ask-ggaba', d.shop), go('delivery.checked', 'del-nakawa', X), go('pay.due', '', d.shop), go('day.open', FRI, at('0802').shop), go('agent.bonus.asked', 'bonus-peter-09', d.shop), go('order.invoiced', '546', d.shop), go('nothing.known', '', d.shop)],
      ['today/trip', 'today/give', 'today/refund', 'today', 'bills/supplier', 'bills', 'cash/close', 'bills', 'today', 'today'], 'each push opens its row');
    const kinds = ['payment.taken', 'payment.ask', 'order.invoiced', 'refund.due', 'credit_note.raised', 'credit.limit.ask.decided', 'invoice.ask.decided', 'invoice.voided', 'trip.cash.ask', 'trip.cash.withdrawn', 'trip.cash', 'trip.own_money', 'delivery.checked', 'store.ask.decided', 'trip.difference.decided', 'bill.paper', 'agent.bonus.asked', 'agent.cash.coming', 'pay.due', 'bill.due', 'day.open'];
    t.check(kinds.every((k) => route(go(k, 'x', d.shop)) && route(go(k, 'x', null))), 'every push into Accounts lands on a page, even when its row is gone');
  }

  /* ---- words and sizes ---- */
  {
    const files = [], walk = (p) => fs.readdirSync(p, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(p, e.name)) : files.push(path.join(p, e.name))));
    walk(path.join(ROOT, 'src/core/accounts')); walk(path.join(ROOT, 'src/apps/accounts'));
    const long = files.filter((f) => fs.readFileSync(f, 'utf8').split('\n').length > 500).map((f) => path.basename(f));
    eq(long, [], 'no Accounts file is over 500 lines');
    // 'consignor' alone in quotes is a kind in the code (core types.ts LineKind), never a word on a screen.
    const app = files.filter((f) => f.includes('/apps/'));
    eq(app.filter((f) => /['">`](?:[^'"<`]*\s)?(?:MoMo|ledger|consignor|variance)\b(?!: ')/.test(fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').replace(/'consignor'/g, ''))).map((f) => path.basename(f)), [], 'no word the shop does not say is on a screen');
  }
  process.exit(t.done() ? 1 : 0);
})();
