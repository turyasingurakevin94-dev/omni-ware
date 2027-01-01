#!/usr/bin/env node
'use strict';
/*
 * The Accounts app on the real books (docs/spec/04-screens-accounts-data.md §2 and §3), with no database: rows as
 * the tables hold them, shaped into the app's books, and each write's call. The names are the sample shop's.
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const C = (p) => require(path.join(ROOT, 'src/core/accounts', p));
const { booksOf } = C('supabase/rows.ts');
const WR = C('supabase/write.ts');
const { moveWord } = C('ops/bills.ts');
const H = C('hand.ts'), P = C('pay.ts'), N = C('needs.ts'), W = C('wages.ts');

const t = createReporter('accounts on the real books');
const same = (a, b, msg) => t.check(JSON.stringify(a) === JSON.stringify(b), `${msg}${JSON.stringify(a) === JSON.stringify(b) ? '' : ` — got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`}`);
const TODAY = '2026-10-17', now = Date.parse('2026-10-17T14:45:00+03:00'), iso = (hm, d = TODAY) => new Date(`${d}T${hm}:00+03:00`).toISOString();
const session = { userId: 'EA', shopId: 'shop', shopName: 'Omni Hardware', name: 'Esther', role: 'accounts' };
const txn = (id, account, type, amount, category, more = {}) => ({ id, date: TODAY, time: '09:00', account, type, amount, category, description: category, ...more });

const raw = {
  now, session, presets: {},
  customers: [{ id: 'c1', name: 'Kato Construction', debt: 0 }], debtLog: [{ id: 1, customer_id: 'c1', type: 'payment', amount: 100000, date: TODAY, cash_txn_id: 3 }],
  products: [], prices: [], quotes: [], statements: [], promises: [], loans: [], assets: [], billAsks: [], payAsks: [], limitAsks: [], refunds: null,
  suppliers: [{ id: 's1', name: 'Nakawa Cement Depot', terms_days: 7 }, { id: 's2', name: 'Owino Plumbing' }],
  staff: [{ id: 'W1', name: 'Hassan', pay_rate: 550000, pay_basis: 'monthly' }, { id: 'W2', name: 'Denis', user_id: 'DO', pay_rate: 700000, pay_basis: 'weekly' }],
  members: [{ user_id: 'EA', role: 'accounts', display_name: 'Esther' }, { user_id: 'DO', role: 'buyer', display_name: 'Denis' }],
  txns: [
    txn(1, 'cash', 'receipt', 340000, 'Sales Revenue'), txn(2, 'mtn', 'expense', 40000, 'Fuel', { description: 'Truck' }), txn(3, 'Cash', 'receipt', 100000, 'Debt Payment', { description: 'Payment — Kato Construction · ref 14829' }),
    txn(4, 'cash', 'payment', 80000, 'Account Transfer', { transfer_id: 5 }), txn(5, 'bank', 'receipt', 80000, 'Account Transfer', { transfer_id: 4 }), txn(6, 'cash', 'receipt', 9, 'Sales Revenue', { qa: true }),
  ],
  days: [{ date: '2026-10-16', opening: {}, actual: { cash: 2150000, drawer: 1650000, withBuyer: 500000, momo: 1840000, bank: 9260000 }, opening_set: false, closed_at: iso('18:00', '2026-10-16'), closed_by: 'EA' }],
  bills: [
    { id: 9, date: TODAY, payload: { supplierId: 's1', supplierRef: '0932', items: [{ qty: 20, price: 34000 }], transport: 10000, amountPaid: 90000, credits: [{ amount: 5000 }, { amount: 7, voided: true }] } },
    { id: 10, date: TODAY, payload: { supplierId: 's2', owesUs: true, items: [], owed: 28000, owedLeft: 20000, owedLines: [{ name: 'PVC pipe', qty: 1, price: 28000 }], differenceId: 'TRIP-Z-0' } },
  ],
  dues: [{ id: 5, kind: 'wage', ref_id: 'W1', period: '2026-10', amount: 531667, paid: 0, due_date: '2026-10-31', payload: { absences: [{ date: '2026-10-12', paid: false }] } }],
  rents: [{ id: 4, premises: 'The yard', landlord: 'Landlord', amount: 900000, due_day: 31, start_month: '2026-01' }],
  trips: [
    { id: 'TRIP-A-0', supplier_id: 's1', status: 'collected', assigned_worker_id: 'W2', collected_at: iso('14:40'), cash_given: 1000000, lines: [{ orderId: 550, gotQty: 20, gotPrice: 32500 }] },
    { id: 'TRIP-A-1', supplier_id: 's2', status: 'collected', assigned_worker_id: 'W2', collected_at: iso('14:40'), cash_given: 500000, pay: { amount: 540000 }, lines: [] },
    { id: 'TRIP-B-0', supplier_id: 's1', status: 'confirmed', assigned_worker_id: '__supplier__', confirmed_at: iso('12:05'), yard_checked_by: 'MK', lines: [{ productName: 'Cement 50 kg', gotQty: 21, yardQty: 20, unit: 'bag', expectedPrice: 34000 }] },
    { id: 'TRIP-C-0', supplier_id: 's2', status: 'confirmed', assigned_worker_id: 'W2', confirmed_at: iso('12:05'), difference_accepted_at: iso('12:30'), lines: [{ productName: 'PVC pipe', gotQty: 3, yardQty: 2, gotPrice: 28000 }] },
    { id: 'TRIP-Z-0', supplier_id: 's2', status: 'confirmed', assigned_worker_id: 'W2', confirmed_at: iso('12:05'), difference_accepted_at: iso('12:30'), lines: [{ productName: 'PVC pipe', gotQty: 3, yardQty: 2, gotPrice: 28000 }] },
  ],
  handoffs: [
    { id: 'h1', kind: 'trip_cash', status: 'done', created_by: 'DO', created_at: iso('11:30'), done_at: iso('11:45'), payload: { amount: 1500000, asked: 1400000, round: 'TRIP-A', v: 2 } },
    { id: 'h2', kind: 'trip_cash', status: 'open', created_by: 'DO', created_at: iso('14:00'), payload: { amount: 200000, v: 2 } },
    { id: 'h3', kind: 'trip_cash', status: 'done', created_by: 'DO', created_at: iso('13:00'), done_at: iso('13:01'), payload: { amount: 50000, roundOf: 'TRIP-A-1', v: 2 } },
  ],
  storeAsks: [], agents: [{ id: 'A1', name: 'Peter Sserwadda' }], claims: [{ id: 7, agent_id: 'A1', month: '2026-09', bonus_amount: 84000, status: 'requested', requested_at: iso('08:30') }],
};

(async () => {
  const b = booksOf(raw, moveWord);

  /* ---- people and the cash with them ---- */
  const named = (display_name, staffName) => booksOf({ ...raw, members: [raw.members[0], { user_id: 'DO', role: 'buyer', display_name }], staff: [raw.staff[0], { ...raw.staff[1], name: staffName }] }, moveWord).members.find((m) => m.id === 'DO').name;
  same([named('denis94', 'Denis'), named('denis94', 'denis94'), named('d@shop.ug', ''), named('Denis O', 'Denis')], ['Denis', 'The buyer', 'The buyer', 'Denis O'], 'a login handle is never a name: the staff record, else the role');
  const out = (id, who, given, handedInAt = null) => ({ id, who, given, handedInAt, countedAt: null, givenAt: now, askedAt: now });
  const held = H.heldBy([out('t1', 'DO', 320000), out('t2', 'DO', 440000, now), out('t3', 'MK', 50000), out('t4', 'MK', 0)]);
  same(held.map((h) => [h.who, h.given, h.trips.length, h.open.id]), [['DO', 760000, 2, 't2'], ['MK', 50000, 1, 't3']], 'cash out is one row a person, and opens the trip handed in');

  /* ---- the cash book ---- */
  same(b.lines.map((l) => [l.kind, l.account, l.amount]), [['sale', 'cash', 340000], ['cost', 'momo', -40000], ['cust', 'cash', 100000], ['move', 'cash', -80000], ['move', 'bank', 80000]], 'each row is its kind, its account and its sign; a test payment is left out');
  same([b.lines[2].who, b.lines[2].ref, b.lines[2].customerId], ['Kato Construction', '14829', 'c1'], 'a receipt finds its customer and its transaction ID');
  same([b.lines[3].moveId, b.lines[4].moveId], ['tr-4', 'tr-4'], 'both lines of a move are one move');
  same(H.openingOf(b, TODAY), { cash: 2150000, momo: 1840000, bank: 9260000 }, 'the day opens on the count and the cash that was out');
  same([b.days[0].counted.cash, b.days[0].out], [1650000, 500000], 'a close keeps the drawer apart');
  const old = booksOf({ ...raw, days: [{ ...raw.days[0], actual: { cash: 2150000, momo: 1840000, bank: 9260000 } }] }, moveWord);
  same([old.days[0].out, H.openingOf(old, TODAY).cash], [null, 2150000], 'a count from before 0197 is the drawer alone');

  /* ---- the Buyer's cash ---- */
  same(b.trips.map((x) => [x.id, x.asked, x.given, x.tripIds.length, x.handedInAt != null]), [['h1', 1400000, 1500000, 2, true], ['h2', 200000, 0, 0, false]], 'one cash a round, an open ask, and none twice for cash given on the road');
  same(N.tripBack(b.trips[0]), { paid: 1190000, back: 310000, over: 0 }, 'what should come back');
  same(b.trips[0].who, 'DO', 'whose trip it is');
  // LINEUP Ac-24: read between the trip's start and the round written on its hand-off, one 47,000 showed as two.
  const mid = (by, amount, at) => booksOf({ ...raw, trips: [{ id: 'TRIP-N-0', supplier_id: 's1', status: 'collecting', assigned_worker_id: 'W2', created_at: at, cash_given: 47000, lines: [] }],
    handoffs: [{ id: 'h9', kind: 'trip_cash', status: 'done', created_by: by, created_at: iso('14:00'), done_at: iso('14:01'), payload: { amount: 47000, asked: 47000, v: 2 } }] }, moveWord).trips.map((x) => [x.id, x.given, x.tripIds.length]);
  same(mid('DO', 47000, iso('14:02')), [['h9', 47000, 1]], 'cash just given and the trip it started are one sum');
  same(mid('DO', 47000, iso('13:59')).length, 2, 'a trip from before the cash was given is another sum');

  /* ---- what we pay ---- */
  same([b.bills[0].total, b.bills[0].paid, P.dueDay(b, b.bills[0])], [685000, 90000, '2026-10-24'], 'a bill: its lines, transport and credits; due by the supplier’s days');
  same([b.bills[1].total - b.bills[1].paid, P.supplierView(b, 's2', TODAY).owesUs], [20000, 20000], 'what a supplier still owes us');
  same(b.deliveries.map((d) => [d.id, d.owesUs, d.lines[0].qty]), [['TRIP-B-0', false, 20], ['owes:TRIP-C-0', true, 1]], 'the yard’s count becomes the bill; what never came is owed to us, once');
  same(b.wages.map((w) => [w.personId, W.wageOf(w)]), [['W1', 531667], ['W2', 3000000]], 'wages: a day off on a 30-day month; pay by the week');
  same([b.rents[0].id, b.rents[0].due], ['4:2026-10', '2026-10-28'], 'rent falls due by the 28th at the latest');
  same(b.keyed, false, 'refunds_due is not there: 0197 is not in');

  /* ---- the writes: the 0197 function first, today's when it is not there ---- */
  const calls = [];
  const sbOf = (has, fail) => ({ rpc: (fn, args) => {
    calls.push([fn, args]);
    if (has || !('p_key' in args)) return Promise.resolve(fail && !('p_key' in args) ? { data: null, error: { message: 'Failed to fetch' } } : { data: { ok: true }, error: null });
    return Promise.resolve({ data: null, error: { code: 'PGRST202', message: `Could not find the function public.${fn}` } });
  } });
  const ctx = (has, fail) => ({ sb: sbOf(has, fail), s: session, raw, b, now });
  const code = async (p) => { try { await p; return 'ok'; } catch (e) { return e.code; } };
  const lines = [{ kind: 'wages', id: 'W1', amount: 531667, account: 'bank' }, { kind: 'rent', id: '4:2026-10', amount: 900000, account: 'bank' }];

  await WR.payBills(ctx(true), lines, 'k1');
  same(calls.pop(), ['pay_bills', { p_shop_id: 'shop', p_lines: [{ kind: 'wages', id: 'W1:2026-10', amount: 531667, account: 'bank' }, { kind: 'rent', id: '4:2026-10', amount: 900000, account: 'bank' }], p_key: 'k1' }], 'pay_bills: rent and wages go by who and which month, with the key');
  await WR.payBills(ctx(false), lines, 'k1');
  const [fn, args] = calls.pop();
  same([fn, args.p_account, args.p_dues.map((d) => [d.id, d.kind, d.refId, d.period, d.pay])], ['pay_dues', 'bank', [[5, 'wage', 'W1', '2026-10', 531667], [null, 'rent', '4', '2026-10', 900000]]], 'before 0197, wages and rent from one account still go in one write');
  same(await code(WR.payBills(ctx(false), [...lines, { kind: 'supplier', id: '9', amount: 1, account: 'cash' }], 'k')), 'needs-0197', 'anything else waits for 0197');
  for (const [name, run] of Object.entries({
    giveRefund: (c) => WR.giveRefund(c, 'r', 'cash', 'k'), recordBill: (c) => WR.recordBill(c, { supplierId: 's1', lines: [], total: 1, due: null }, 'k'), settleAgent: (c) => WR.settleAgent(c, 'A1', [1], 'cash', 1, 'k'),
    book: (c) => WR.book(c, 'cost', 1, 'cash', null, {}, 'k'), dayOff: (c) => WR.dayOff(c, 'W1', TODAY, 'half', 'k'), closeDay: (c) => WR.closeDay(c, TODAY, { cash: 1, momo: 1, bank: 1 }, 'k'),
    openDay: (c) => WR.openDay(c, TODAY, 'k'), openingBalance: (c) => WR.openingBalance(c, TODAY, { cash: 1, momo: 1, bank: 1 }, 'k'), 'giveCash, another amount': (c) => WR.giveCash(c, 'h2', 5, 'cash', 'k'),
    'countTrip, paying back': (c) => WR.countTrip(c, 'h1', 0, true, 'k'), 'correct, no bill': (c) => WR.correct(c, { paymentId: 3, orderId: null, amount: 1 }, 'k'),
  })) same(await code(run(ctx(false))), 'needs-0197', `${name} waits for 0197`);
  same(await code(WR.countTrip(ctx(false), 'h1', 310000, false, 'k')), 'ok', 'a count goes through today’s function');
  same(calls.pop()[1], { p_shop_id: 'shop', p_trip_ids: ['TRIP-A-0', 'TRIP-A-1'], p_counted: 310000 }, 'with today’s arguments');
  same(await code(WR.countTrip(ctx(false, true), 'h1', 310000, false, 'k')), 'OWUNSURE', 'no answer from a function with no key is never sent again by itself');
  await WR.recordBill(ctx(true), { supplierId: 's2', deliveryId: 'owes:TRIP-C-0', differenceId: 'TRIP-C-0', lines: [], total: 28000, due: null, owesUs: true }, 'k');
  same([calls[calls.length - 1][1].p_bill.deliveryId, calls.pop()[1].p_bill.differenceId], [undefined, 'TRIP-C-0'], 'what they owe us goes by its difference');
  await WR.correct(ctx(true), { paymentId: 3, orderId: null, moveTo: 0 }, 'k');
  same([calls[calls.length - 1][1].p_move_to, calls.pop()[1].p_to_deposit], [null, true], 'the opening balance is no order: it goes on their account');
  process.exit(t.done() ? 1 : 0);
})();
