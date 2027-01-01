'use strict';
/* The treasurer's day, step by step (accounts-day-db.test.js runs it and says what `slide`, `agree` and `refused` hold). */
module.exports = async (x) => {
  const { t, same, app, sb, root, val, as, good, agree, slide, refused, cust, owes, left, lines, last, need, ask, later, move, money, moneyRows, D, S, TODAY, NEXT, ESTHER, RUTH, GRACE, DENIS, H, P, N, O, K, B, KINDS } = x;
  const take = (customerId, amount, o = {}) => [{ customerId, orderId: null, amount, account: 'cash', ref: '', picks: null, over: null, ...o }];
  const askOf = (id) => x.b.paymentAsks.find((a) => a.id === id);

  /* ---- customers' money ---- */
  await slide('Kato pays one bill', 'takePayment', take('C1', 200000, { picks: [545] }), { cash: 200000 }, { twice: true });
  same(left('C1'), { 520: 300000 }, 'that bill is paid, the older one is not');
  await slide('Kato pays a part', 'takePayment', take('C1', 100000), { cash: 100000 }, { lost: true, twice: true });
  same(left('C1'), { 520: 200000 }, 'the part is on the oldest bill, once, though the first answer never came');
  await slide('Kyaligonza pays one bill with a bigger note, change given', 'takePayment', take('C3', 280000, { picks: [547], over: 'change' }), { cash: 276000 }, { twice: true });
  same([left('C3'), last().amount], [{ 541: 100000 }, 276000], 'the change is handed back: it is not on their other bill');
  await refused('The same paid bill, slid again', () => app.takePayment(...take('C3', 280000, { picks: [547], over: 'change' }), 'again-547'), /paid|left/i);
  await slide('Ggaba pays the opening balance alone, change given', 'takePayment', take('C2', 130000, { picks: [0], over: 'change' }), { cash: 125000 }, { twice: true });
  same([owes('C2'), left('C2')[533]], [400000, 400000], 'the opening balance is paid, their bill is not touched');
  await slide('Ggaba pays all, over kept as a deposit', 'takePayment', take('C2', 405000, { account: 'momo', ref: 'MM1001', over: 'deposit' }), { momo: 405000 }, { twice: true });
  same([owes('C2'), cust('C2').owes, lines((l) => l.ref === 'MM1001').reduce((s, l) => s + l.amount, 0)], [0, -5000, 405000], 'nothing owed, 5,000 held for them, one transaction ID on its receipts');
  t.check(!!B.refUsed(x.b, 'momo', 'mm1001'), 'the app finds that ID in the book');
  await refused('A transaction ID used already', () => app.takePayment(...take('C1', 7000, { account: 'momo', ref: 'MM1001' }), 'dup'), /in the books already/);
  await refused('Paid over with nobody saying what to do', () => app.takePayment(...take('C1', 900000), 'over'), /change|deposit/);
  await slide('Lubowa pays before the bill', 'takePayment', [{ ...take(null, 150000)[0], customerId: 'C4', orderId: 551 }], { cash: 150000 });

  /* ---- matched, corrected, kept ---- */
  const one = lines((l) => l.orderId === 545)[0];
  let id = await ask({ cash_txn_id: one.id, customer_id: 'C1', quote_id: 545, amount: 200000, what: 'method', want: { method: 'bank', ref: 'BK77' } });
  same(need('ask').map((n) => [n.id, n.amount]), [[id, 200000]], 'Grace’s ask is on Today');
  await slide('Corrected: it went to the bank', 'correct', [{ paymentId: one.id, orderId: 545, account: 'bank', ref: 'BK77', askId: id }], { cash: -200000, bank: 200000 }, { twice: true });
  same([askOf(id).status, need('ask').length, lines((l) => l.id === one.id)[0].ref], ['done', 0, 'BK77'], 'the ask is closed and the receipt has its ID');
  const part = lines((l) => l.orderId === 520)[0];
  await slide('Corrected: the amount', 'correct', [{ paymentId: part.id, orderId: 520, amount: 90000 }], { cash: -10000 }, { twice: true });
  same(left('C1'), { 520: 210000 }, 'the bill follows the payment');
  id = await ask({ cash_txn_id: part.id, customer_id: 'C1', quote_id: 520, amount: 90000, what: 'amount', want: { amount: 95000 } });
  await slide('Kept as it was', 'keepAsk', [id, 'The note was counted twice'], {}, { twice: true });
  same([askOf(id).status, askOf(id).decidedBy], ['declined', ESTHER], 'the ask is answered');

  await root('select apply_momo_payment(1)'); move({ momo: 60000 });
  await agree('An agent’s order paid by mobile money');
  const momo = lines((l) => l.orderId === 554)[0];
  await slide('Corrected: a mobile payment that has no number on its order', 'correct', [{ paymentId: momo.id, orderId: 554, account: 'bank' }], { momo: -60000, bank: 60000 });

  const receipt = async (rid, account, amount, ref) => { await root(`insert into cash_txns (id, shop_id, date, account, type, category, amount, description, time, ref) values (${rid}, '${S}', '${x.day}', '${account}', 'receipt', 'Mobile Money', ${amount}, 'From a phone nobody knows', '09:40', '${ref}')`); move({ [account]: amount }); };
  await receipt(900001, 'momo', 100000, 'MM2002');
  id = await ask({ cash_txn_id: 900001, customer_id: 'C3', quote_id: null, amount: 100000, what: 'bill', want: { orderId: 541 } });
  const m = N.checking(x.b, id, x.now).match;
  same([need('match').map((n) => n.id), m.bill && m.bill.id], [[id], 541], 'a receipt with no bill finds the bill it fits');
  await slide('Matched to its bill', 'correct', [{ paymentId: 900001, orderId: null, moveTo: 541, askId: id }], {}, { twice: true });
  same([owes('C3'), need('match').length, lines((l) => l.id === 900001)[0].orderId], [0, 0, 541], 'the bill is paid and nothing waits');
  await receipt(900002, 'bank', 40000, 'BK88');
  id = await ask({ cash_txn_id: 900002, customer_id: 'C3', quote_id: null, amount: 40000, what: 'bill', want: {} });
  same(N.checking(x.b, id, x.now).match.fits, [], 'no bill fits this one');
  await slide('No bill fits: kept as their deposit', 'correct', [{ paymentId: 900002, orderId: null, toDeposit: true, askId: id }], {}, { twice: true });
  same([cust('C3').owes, O.noBill(x.b, lines((l) => l.id === 900002)[0]), lines((l) => l.id === 900002)[0].customerId], [-40000, false, 'C3'], 'the 40,000 is on their account');

  /* ---- paid over, a refund ---- */
  await slide('Mukono pays', 'takePayment', take('C5', 320000), { cash: 320000 });
  await root(`update saved_quotes set payload = jsonb_set(payload, '{items,0,sellPrice}', '30000') where id = 549`);
  id = await ask({ cash_txn_id: lines((l) => l.orderId === 549)[0].id, customer_id: 'C5', quote_id: 549, amount: 320000, what: 'over', want: { over: 20000, how: 'change' } });
  await slide('Paid over: change given', 'settleOver', [549, 'change', id], { cash: -20000 }, { twice: true });
  same([owes('C5'), askOf(id).status], [0, 'done'], 'the bill is exactly paid');
  await as(RUTH, async () => good(await sb.rpc('cancel_order', { p_shop_id: S, p_order: 551, p_why: 'Not needed', p_choice: 'refund' })));
  await agree('Ruth cancels a paid order');
  same(need('refund').map((n) => [n.amount, n.customerId]), [[150000, 'C4']], 'the refund waits; no money moved yet');
  await slide('The refund given', 'giveRefund', [need('refund')[0].id, 'cash'], { cash: -150000 }, { twice: true });
  same([last().kind, last().who, need('refund').length], ['refund', 'Lubowa Builders', 0], 'it is in the book by name');

  /* ---- the Buyer's cash ---- */
  const wants = async (amount, more = {}) => { const hid = require('crypto').randomUUID(); await as(DENIS, async () => good(await sb.from('buyer_handoffs').insert({ id: hid, shop_id: S, kind: 'trip_cash', for_role: 'accounts', ref: 'round:' + hid.slice(0, 8), payload: { amount, for: 'Denis Okello', v: 2, ...more }, created_by: DENIS }))); return hid; };
  const goes = (hid, round, cash) => as(DENIS, async () => {
    for (const [tid, given] of Object.entries(cash)) good(await sb.from('collection_trips').update({ cash_given: given }).eq('shop_id', S).eq('id', tid));
    const h = good(await sb.from('buyer_handoffs').select('*').eq('id', hid).maybeSingle());
    good(await sb.from('buyer_handoffs').update({ payload: { ...h.payload, round } }).eq('shop_id', S).eq('id', hid));
  });
  const trip = (hid) => x.b.trips.find((q) => q.id === hid);
  id = await wants(200000);
  await agree('Denis asks for trip cash');
  same(need('cashAsk').map((n) => [n.id, n.amount]), [[id, 200000]], 'his ask is on Today');
  await slide('Trip cash given', 'giveCash', [id, 200000, 'cash'], {}, { twice: true });
  same([H.handOn(x.b, x.day).out, trip(id).given], [200000, 200000], 'it is with Denis, not spent');
  await goes(id, 'TRIP-AA', { 'TRIP-AA-1': 200000, 'TRIP-AA-2': 0 });
  await agree('Denis is back');
  same(need('cashBack').map((n) => [n.id, n.amount]), [[id, 30000]], '30,000 should come back');
  await slide('Counted 5,000 short', 'countTrip', [id, 25000, false], { cash: -175000 }, { twice: true });
  same([trip(id).counted, H.handOn(x.b, x.day).out, H.dayMoney(x.b, x.day).gap.cash], [25000, 0, -5000], 'two stops and the gap are booked, nothing is out');
  same(B.bookRows(x.b, x.day).filter((r) => r.kind === 'trip').map((r) => [r.who, r.amount]), [['Denis’s trip', -170000]], 'the trip is one row, in Denis’s name');
  id = await wants(100000);
  await slide('Trip cash given from the bank', 'giveCash', [id, 100000, 'bank'], { bank: -100000, cash: 100000 }, { twice: true });
  await goes(id, 'TRIP-BB', { 'TRIP-BB-1': 100000 });
  await agree('Denis is back, having paid over');
  same(N.tripBack(trip(id)), { paid: 120000, back: 0, over: 20000 }, 'he paid 20,000 of his own');
  await slide('Counted, and he is paid back', 'countTrip', [id, 0, true], { cash: -120000 }, { twice: true });
  id = await wants(50000);
  await slide('Cash for a trip that never went', 'giveCash', [id, 50000, 'cash']);
  await slide('It comes back whole', 'countTrip', [id, 50000, false]);
  await as(DENIS, async () => good(await sb.from('buyer_handoffs').insert({ shop_id: S, kind: 'own_money', for_role: 'accounts', ref: 'TRIP-CC', payload: { round: 'TRIP-CC', amount: 30000, stops: [{ tripId: 'TRIP-CC-1', supplier: 'Owino Plumbing', amount: 30000 }] }, created_by: DENIS })));
  await agree('Denis paid a stop himself');
  await slide('He is paid back', 'countTrip', [need('cashBack')[0].id, 0, true], { cash: -30000 });
  same(need('cashBack').length, 0, 'nothing of his waits');

  /* ---- bills ---- */
  const from = P.billFrom(x.b, 'TRIP-GG-1', x.day), photo = await app.keepPhoto(new Blob(['x'], { type: 'image/png' }));
  same([from.total, from.due], [680000, '2026-10-24'], 'the yard’s count makes the bill');
  await slide('A delivery’s bill recorded', 'recordBill', [{ supplierId: 'S1', deliveryId: 'TRIP-GG-1', number: 'N-88', lines: from.lines, total: from.total, due: from.due, photo }], {}, { twice: true });
  await refused('That delivery’s bill again', () => app.recordBill({ supplierId: 'S1', deliveryId: 'TRIP-GG-1', lines: from.lines, total: 680000, due: null }, 'gg2'), /recorded already/);
  const never = P.billFrom(x.b, 'owes:TRIP-FF-1', x.day);
  await slide('They owe us', 'recordBill', [{ supplierId: 'S3', deliveryId: 'owes:TRIP-FF-1', differenceId: 'TRIP-FF-1', lines: never.lines, total: never.total, due: null, owesUs: true }], {}, { twice: true });
  same([P.supplierView(x.b, 'S3', x.day).owesUs, x.b.deliveries.length], [28000, 0], 'the pipe that never came is owed to us; nothing is left to record');
  await slide('A bill by hand', 'recordBill', [{ supplierId: 'S3', number: '77', lines: [], total: 100000, due: '2026-10-30' }], {}, { twice: true });
  same([P.supplierView(x.b, 'S3', x.day).owesUs, P.supplierView(x.b, 'S3', x.day).weOwe], [0, 72000], 'what they owed came off it');
  await refused('The same number again', () => app.recordBill({ supplierId: 'S3', number: '77', lines: [], total: 5, due: null }, 'n77'), /recorded already/);
  await as(DENIS, async () => good(await sb.from('buyer_handoffs').insert({ shop_id: S, kind: 'paper_bill', for_role: 'accounts', ref: 'S2', payload: { supplierId: 'S2', number: '4500', total: 60000 }, created_by: DENIS })));
  await agree('Denis passes on a paper');
  await slide('The paper recorded', 'recordBill', [{ supplierId: 'S2', deliveryId: x.b.deliveries[0].id, number: '4500', lines: [], total: 60000, due: null }]);
  same(x.b.deliveries.length, 0, 'the paper is dealt with');

  /* ---- paying ---- */
  await slide('Musa half a day off', 'dayOff', ['W7', '2026-10-12', 'half'], {}, { twice: true });
  await slide('Hassan a day with no pay', 'dayOff', ['W8', '2026-10-10', 'none']);
  const due = P.toPay(x.b, x.day).due.map((i) => i.kind).sort();
  same(due, ['bonus', 'loan', 'rent', 'supplier'], 'what is due today is ticked');
  await refused('One line of several that is wrong', () => app.payBills([{ kind: 'supplier', id: '701', amount: 620000, account: 'bank' }, { kind: 'supplier', id: '702', amount: 999999, account: 'bank' }], 'wrong'), /owed/);
  const pick = P.payAll(x.b, x.day).filter((i) => i.days <= 0 || i.kind === 'consignor'), plan = P.payPlan(pick);
  same(plan.out, { cash: 84000, momo: 0, bank: 1830000 }, 'five things, each from its own account');
  await slide('Five paid in one slide', 'payBills', [plan.lines], { cash: -84000, bank: -1830000 }, { twice: true });
  const paid = lines((l) => ['bill', 'consignor', 'bonus', 'rent', 'loanPay'].includes(l.kind)).map((l) => [l.kind, l.who]).sort();
  same(paid, [['bill', 'Kiseka Steel'], ['bonus', 'Peter Sserwadda'], ['consignor', 'Namanve Sheets'], ['loanPay', 'Centenary Bank'], ['rent', 'Mr Kasozi']], 'each is in the book by what it is and who it paid');
  same([x.b.consigned.length, x.b.bonuses[0].paidAt != null, x.b.rents[0].paid, x.b.loans[0].next], [0, true, 900000, { day: '2026-11-01', amount: 100000 }], 'and off the list');
  await slide('Part of a bill, in cash', 'payBills', [[{ kind: 'supplier', id: '702', amount: 40000, account: 'cash' }]], { cash: -40000 });
  same(P.payAll(x.b, x.day).find((i) => i.key === 'supplier:702').account, 'cash', 'the rest opens on the account it was last paid from');
  const wages = P.payAll(x.b, x.day).find((i) => i.kind === 'wages');
  same([wages.amount, wages.lines.length], [2525000, 4], 'four wages, days off taken off');
  await slide('Wages paid', 'payBills', [P.payPlan([wages]).lines], { bank: -2525000 }, { twice: true });
  same(lines((l) => l.kind === 'wages').map((l) => l.who).sort(), ['Denis Okello', 'Hassan', 'Musa Kiggundu', 'Ruth Nakato'], 'one line each, by name');
  await refused('A day off that makes a paid wage too much', () => app.dayOff('W7', '2026-10-13', 'none', 'off2'), /already/);

  /* ---- every kind on the + ---- */
  const LINE = { loan_in: 'loan', asset_sold: 'assetSold', income: 'other', owner_in: 'ownerIn', cost: 'cost', asset_bought: 'asset', owner_out: 'ownerOut', move: 'move' };
  const ROW = { loan_in: { lender: 'Stanbic Bank', months: 6, rate: 0 }, asset_sold: { assetId: '51' }, asset_bought: { name: 'Weighing scale', years: 5 } };
  let n = 0;
  for (const k of KINDS.filter((q) => q.book)) {
    const amount = 10000 + 1000 * (n += 1), out = k.group === 'out', account = k.from || 'cash';
    await slide(`+ ${k.word}`, 'book', [k.book, amount, account, k.to || null, { category: k.category, note: k.book === 'cost' ? 'Ssali’s truck' : undefined, ...ROW[k.book] }],
      k.to ? { [account]: -amount, [k.to]: amount } : { [account]: out ? -amount : amount }, { twice: true });
    const l = last();
    same([l.kind, l.category, k.to ? B.bookRows(x.b, x.day)[0].who : l.kind === 'cost' ? l.who : l.who], [LINE[k.book], k.category, k.to ? k.word : { loan: 'Stanbic Bank', assetSold: 'Old scale', other: 'Other Income', ownerIn: 'Owner Investment', cost: k.category, asset: 'Weighing scale', ownerOut: 'Capital Withdrawal' }[l.kind]], `+ ${k.word}: its kind, its category and its name in the book`);
  }
  same([x.b.loans.length, x.b.assets.filter((a) => a.soldOn == null).map((a) => a.name)], [2, ['Weighing scale']], 'the loan and the assets follow');
  await refused('A move to the same place', () => app.book('move', 5, 'cash', 'cash', {}, 'mv'), /two different/);

  /* ---- an agent's cash, asks to Ruth, sending ---- */
  same(need('agentCash').map((q) => [q.id, q.amount]), [['A1', 300000]], 'Peter’s cash is coming');
  await slide('Peter brings less than he owes', 'settleAgent', ['A1', [552, 553], 'cash', 250000], { cash: 250000 }, { twice: true });
  same(need('agentCash').map((q) => q.amount), [50000], 'the oldest order is paid first; the rest still waits');
  await refused('More than he owes', () => app.settleAgent('A1', [553], 'cash', 60000, 'ag2'), /give back/);
  await slide('Peter brings the rest', 'settleAgent', ['A1', [553], 'cash', 50000], { cash: 50000 });
  same(need('agentCash').length, 0, 'nothing of his waits');
  await app.promise('C1', '2026-10-20', 100000);
  await app.askLimit('C1', 500000, 14, 'Pays every month');
  await app.askBill({ orderId: 520, kind: 'credit', amount: 30000, reason: 'Damaged', note: '', lines: [{ idx: 0, qty: 1 }] });
  await agree('A promise and two asks to Ruth');
  same([x.b.promises.map((q) => [q.customerId, q.on, q.amount]), x.b.limitAsks.map((q) => [q.amount, q.days, q.status]), x.b.billAsks.map((q) => [q.orderId, q.kind, q.status])], [[['C1', '2026-10-20', 100000]], [[500000, 14, 'sent']], [[520, 'credit', 'sent']]], 'all three are read back');
  await refused('A second limit ask while one waits', () => app.askLimit('C1', 1, 1, 'x'), /waits already/);
  const send = N.toSend(x.b, x.now);
  same([send.filter((q) => q.kind === 'bill').map((q) => q.orderId).sort(), send.filter((q) => q.kind === 'statement').map((q) => q.id)], [[], ['C1']], 'what is to send: every recent bill is paid by now, so only Kato’s statement (Ac-10)');
  await slide('A bill sent', 'billSent', ['bill', '547'], {}, { twice: true });
  await slide('A statement sent', 'billSent', ['statement', 'C1'], {}, { twice: true });
  same([N.toSend(x.b, x.now).length, x.b.sent.filter((q) => q.by === ESTHER).length, N.doneToday(x.b, x.now).filter((q) => / sent$/.test(q.word)).map((q) => q.word).sort()], [0, 2, ['Bill sent', 'Statement sent']], 'both are off the list, and on what she did today');

  /* ---- who may not ---- */
  const not = /needs|Not a member|is the|42501/;
  await as(GRACE, () => refused('Sales opening the Accounts app', () => require('../src/core/accounts/supabase/index.ts').accountsSupabase().session(), /not in the Accounts app/));
  const asRuth = await as(RUTH, async () => { const a = require('../src/core/accounts/supabase/index.ts').accountsSupabase(); await a.session(); await a.books(); return a; });
  const some = lines((l) => l.orderId === 520)[0];
  const jobs = {
    correct: [{ paymentId: some.id, orderId: 520, amount: 1000 }], book: ['cost', 5000, 'cash', null, { category: 'Fuel' }], payBills: [[{ kind: 'supplier', id: '702', amount: 1000, account: 'cash' }]], closeDay: [TODAY, { cash: 1, momo: 1, bank: 1 }],
    openDay: [TODAY], openingBalance: [TODAY, { cash: 1, momo: 1, bank: 1 }], recordBill: [{ supplierId: 'S3', lines: [], total: 1000, due: null }], dayOff: ['W1', '2026-10-01', 'none'], settleAgent: ['A1', [553], 'cash', 1], settleOver: [549, 'change', null],
    giveRefund: ['00000000-0000-0000-0000-000000000001', 'cash'], giveCash: ['00000000-0000-0000-0000-000000000001', 1000, 'cash'], keepAsk: ['00000000-0000-0000-0000-000000000001', null], billSent: ['bill', '549'],
  };
  sb.calls.length = 0;
  for (const [name, args] of Object.entries(jobs)) await as(RUTH, () => refused(`The Manager’s ${name}`, () => asRuth[name](...args, 'ruth-' + name), not));
  const calls = sb.calls.slice();
  same(calls.length, Object.keys(jobs).length, 'each was refused by the database, not by the app');
  // Sales has no way into this app: the same calls, made straight to the database.
  for (const [fn, args] of calls) await as(GRACE, () => refused(`Sales’ ${fn}`, async () => { good(await sb.rpc(fn, { ...args, p_key: 'grace-' + fn })); }, not));
  const row = { shop_id: S, date: TODAY, account: 'cash', type: 'payment', category: 'Fuel', amount: 5000, description: 'By hand', time: '16:00' };
  const table = async (who, what, fn) => { await as(who, () => refused(what, async () => { const d = good(await fn()); if (Array.isArray(d) && !d.length) throw new Error('row-level security: no row changed'); }, /row-level|permission denied|42501|may not|is the/i)); };
  for (const [who, name] of [[RUTH, 'The Manager'], [GRACE, 'Sales']]) {
    await table(who, `${name} writing an expense in the table`, () => sb.from('cash_txns').insert({ ...row, id: 990001 }));
    await table(who, `${name} changing a line’s amount`, () => sb.from('cash_txns').update({ amount: 1 }).eq('shop_id', S).eq('id', some.id).select('id'));
    await table(who, `${name} closing a day in the table`, () => sb.from('cash_days').insert({ shop_id: S, date: TODAY, actual: { cash: 1 } }));
    await table(who, `${name} reading the keys`, () => sb.from('money_keys').select('*'));
    await table(who, `${name} asking the books’ own sums`, () => sb.rpc('ow_cash_position', { p_shop: S, p_day: TODAY }));
  }
  await table(ESTHER, 'Accounts writing a refund due by hand', () => sb.from('refunds_due').insert({ shop_id: S, customer_id: 'C1', amount: 1000, why: 'voided' }));
  await refused('Accounts cancelling an order', async () => { good(await sb.rpc('cancel_order', { p_shop_id: S, p_order: 552, p_why: 'x', p_choice: 'refund' })); }, /order\.cancel|Manager/);
  await refused('Accounts voiding a bill', async () => { good(await sb.rpc('void_with_money', { p_shop_id: S, p_order: 545, p_choice: 'refund' })); }, /invoice\.void|Manager/);

  /* ---- the close ---- */
  id = await wants(40000);
  await slide('Cash for tomorrow’s early trip', 'giveCash', [id, 40000, 'cash']);
  x.at('18:05', TODAY);
  const drawer = () => ({ cash: money.cash - H.handOn(x.b, x.day).out, momo: money.momo, bank: money.bank });
  const count = { ...drawer(), cash: drawer().cash - 5000 }, c = K.countOf(x.b, TODAY, count);
  same([c.ready, c.gap, c.word, c.out], [true, -5000, '5,000 short', 40000], 'the count: 5,000 short, and what is with Denis is not short');
  await slide('Closed, 5,000 short', 'closeDay', [TODAY, count], { cash: -5000 }, { twice: true });
  const row0 = H.dayRow(x.b, TODAY);
  same([H.isClosed(x.b, TODAY), row0.counted, row0.out, row0.closedBy, H.dayMoney(x.b, TODAY).gap.cash], [true, count, 40000, ESTHER, -10000], 'the day is closed on the count; the trip’s gap and the close’s are both in it');
  const s1 = K.sumsOf(x.b, TODAY);
  same([s1.opening, s1.end, ['cash', 'momo', 'bank'].map((q) => s1.rows.reduce((n0, r) => n0 + r.v[q], 0))], [{ cash: 500000, momo: 300000, bank: 6000000 }, money, [money.cash, money.momo, money.bank]], 'the day’s sums run from its opening to its end');
  const shut = /closed/;
  await refused('A payment on the closed day', () => app.takePayment(...take('C1', 1000), 'shut1'), shut);
  await refused('A cost on the closed day', () => app.book('cost', 1000, 'cash', null, { category: 'Fuel' }, 'shut2'), shut);
  await refused('A bill paid on the closed day', () => app.payBills([{ kind: 'supplier', id: '702', amount: 1000, account: 'cash' }], 'shut3'), shut);
  await refused('A correction of a payment on the closed day', () => app.correct({ paymentId: some.id, orderId: 520, amount: 1000 }, 'shut4'), shut);
  await refused('Trip cash given on the closed day', async () => app.giveCash(await wants(1000), 1000, 'cash', 'shut5'), shut);
  await refused('A line by hand on the closed day', async () => { good(await sb.from('cash_txns').insert({ ...row, id: 990002, type: 'receipt', category: 'Customer Payment' })); }, shut);
  await refused('Closing it twice', () => app.closeDay(TODAY, count, 'shut6'), /closed already/);
  await slide('Opened again', 'openDay', [TODAY], { cash: 5000 }, { twice: true });
  same([H.isClosed(x.b, TODAY), H.dayMoney(x.b, TODAY).gap.cash], [false, -5000], 'the close’s gap is taken back by a line the other way');
  await slide('The 5,000 was found: a cost forgotten', 'book', ['cost', 5000, 'cash', null, { category: 'Airtime' }], { cash: -5000 });
  await slide('Closed, and it agrees', 'closeDay', [TODAY, drawer()], {}, { twice: true });
  same([H.isClosed(x.b, TODAY), H.dayMoney(x.b, TODAY).gap.cash, K.gapWord(0)], [true, -5000, 'Agrees'], 'nothing more is booked');
  const end = drawer();

  /* ---- the next day ---- */
  x.day = NEXT; x.at('08:00', NEXT);
  await agree('Sunday morning');
  same([H.openingOf(x.b, NEXT), H.dayMoney(x.b, NEXT).opening.cash - H.handOn(x.b, NEXT).out], [{ ...end, cash: end.cash + 40000 }, end.cash], 'it opens on the count, with Denis’s cash beside it');
  same(H.notClosed(x.b, NEXT), [], 'no day is left open');
  await slide('Denis brings his cash back whole', 'countTrip', [id, 40000, false]);
  await slide('And Sunday’s first cost', 'book', ['cost', 2000, 'cash', null, { category: 'Transport' }], { cash: -2000 });
};
