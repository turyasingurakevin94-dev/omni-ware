#!/usr/bin/env node
'use strict';
/* An opening balance with no date says so (ACC-004, 28 Dec 2026): it was "today", so an old debt looked new. */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const C = (p) => require(path.join(ROOT, 'src/core', p));
const { owingOf, ageSay } = C('owing.ts'), O = C('accounts/owed.ts'), { statementText } = C('statement.ts');
const { oldestSay, noDate, creditWhy } = C('manager/credit.ts'), { bands, debtors } = C('manager/watch.ts'), { holdShare } = C('manager/money.ts');
const t = createReporter('no-date debt');
const TODAY = '2026-12-28', NOW = Date.parse(TODAY + 'T09:00:00Z');
const cust = (id, day) => ({ id, name: 'TEST ' + id, initials: 'TT', owes: 800000, creditLimit: null, debtLog: [{ id: 1, day, type: 'charge', amount: 800000, orderId: null, paymentId: null, note: 'Old books' }] });
const none = cust('a', ''), old = cust('b', '2026-11-20');
const books = { customers: [none, old], orders: [], lines: [], paymentAsks: [], promises: [], limitAsks: [], settings: { holdDays: 21 }, shop: { name: 'TEST' } };

const w = owingOf(books, none, TODAY);
t.check(w.owes === 800000 && w.undated && w.bills[0].undated && w.hold === null && !w.pastHold && ageSay(w) === 'no date', 'the rule: owed, with no date, no hold day');
const x = owingOf(books, old, TODAY);
t.check(!x.undated && x.age === 38 && x.pastHold && ageSay(x) === '38 days', 'one with a date is aged as before');
const a = O.owerOf(books, none, NOW), b = O.owerOf(books, old, NOW);
t.check(a.age === O.NO_DATE && O.ageWord(a.age) === 'No date' && O.ageTone(a.age) === 'none' && O.billName(a.bills[0]) === 'Opening balance' && O.daysLate(a) === 0, 'Accounts says No date, never today, never late');
const bs = O.bands([a, b]);
t.check(bs.length === 5 && bs[4].word === 'No date' && bs[4].amount === 800000 && bs[0].amount === 0 && bs[3].amount === 800000, 'its own part of the age bar, last, not in 0 to 7 days');
t.check(O.bands([b]).length === 4, 'and no such part when every debt has a date');
const say = statementText(books, none, TODAY);
t.check(!/28 Dec/.test(say) && /800,000/.test(say), 'the statement gives it no day');
const m = (c, o) => ({ id: c.id, name: c.name, owes: 800000, limit: 1000000, bills: o.bills.map((y) => ({ orderId: 0, day: y.day, left: y.left, ...(y.undated ? { undated: true } : {}) })) });
const ma = m(none, w), mb = m(old, x), mg = { customers: [ma, mb] }, mbs = bands(mg, TODAY);
t.check(noDate(ma) && oldestSay(ma, TODAY) === 'no date' && oldestSay(mb, TODAY) === '38 d' && creditWhy(ma, null, TODAY, 21) === null, 'the Manager says no date');
t.check(mbs.none === 800000 && mbs.u7 === 0 && mbs.o30 === 800000 && holdShare(mbs, 21) === 0 && debtors(mg, TODAY)[1].undated, 'and it is not under 7 days there either');
process.exit(t.done() ? 1 : 0);
