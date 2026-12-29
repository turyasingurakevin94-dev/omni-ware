#!/usr/bin/env node
'use strict';
/* Accounts round 1, ACC-005 to 016 (29 Dec 2026): the rules behind them. */
const fs = require('fs');
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const C = (p) => require(path.join(ROOT, 'src/core', p));
const H = C('accounts/hand.ts'), P = C('accounts/pay.ts'), { doneToday } = C('accounts/needs.ts'), { lineOfRow } = C('accounts/supabase/rows.ts');
const { KINDS } = C('accounts/kinds.ts'), { accountsDemo } = C('accounts/demo/index.ts');
const { outAtCount } = require(path.join(ROOT, 'src/apps/accounts/cash/rules.ts'));
const src = (p) => fs.readFileSync(path.join(ROOT, 'src/apps/accounts', p), 'utf8');
const t = createReporter('accounts round 1');

(async () => {
  const d = accountsDemo('?demo&state=1645', { instant: true }), b = await d.books(), TODAY = '2026-10-17';
  {
    const line = b.lines[0], x = { ...b, lines: [...b.lines, { ...line, id: 1, day: '2026-07-20' }, { ...line, id: 2, day: '2026-06-03' }] };
    const p0 = H.dayPage(x, TODAY, 0), p1 = H.dayPage(x, TODAY, H.pageOf(x, TODAY, '2026-07-20')), last = H.dayPage(x, TODAY, H.pageOf(x, TODAY, '2026-06-03'));
    t.check(p0.days.length === 6 && p0.days[5].day === TODAY && p0.earlier, 'ACC-005: the strip ends on today, with an arrow while there are earlier days');
    t.check(p1.days.length === 5 && p1.days.some((y) => y.day === '2026-07-20'), 'a day months back has its page');
    t.check(last.days.some((y) => y.day === '2026-06-03') && !last.earlier, 'the first day in the books is the last page');
    let every = true;
    for (let i = 0, p = p0; ; i += 1, p = H.dayPage(x, TODAY, i)) { if (!p.days.some((y) => y.mark !== 'none')) every = false; if (!p.earlier) break; }
    t.check(every, 'no page is empty');
    const mon = H.dayPage(b, '2026-10-19', 0).days.map((y) => y.day);
    t.check(mon.includes('2026-10-17') && mon.includes('2026-10-16'), 'on a Monday, Saturday is in reach at once');
  }
  {
    const bill = b.bills.find((x) => !x.owesUs), o = { ...b, bills: [{ ...bill, number: '', day: '2026-10-06', total: 500, paid: 0 }] };
    t.check(P.payAll(o, TODAY).some((x) => x.what === 'Bill · Tue 6 Oct'), 'ACC-006: a bill with no number says its day');
  }
  {
    const g = doneToday(b, d.now()).find((x) => x.word === 'Gave');
    t.check(!!g && g.amount > 0 && g.move, 'ACC-014: Gave shows the sum, as a move');
  }
  {
    const ctx = { orders: new Map(), customerOfTxn: new Map(), customers: new Map(), suppliers: [] };
    const row = (text) => lineOfRow({ id: 1, date: TODAY, time: '10:00', account: 'cash', type: 'receipt', category: 'Other Income', amount: 5, description: text }, ctx).note;
    t.check(row('Other Income') === '' && row('Scrap sold') === 'Scrap sold', 'ACC-010: a note is a note, never the kind again');
  }
  {
    const day = b.days.find((x) => x.closedAt != null).day, m = b.members.find((x) => x.role === 'buyer');
    const x = { ...b, days: b.days.map((y) => (y.day === day ? { ...y, out: 440000 } : y)), trips: [{ id: 't', who: m.id, given: 440000, givenAt: Date.parse(day + 'T09:00:00Z'), handedInAt: null, countedAt: null, stops: [] }] };
    const rows = outAtCount(x, day);
    t.check(rows.length === 1 && rows[0].given === 440000 && /^With /.test(rows[0].word) && rows[0].m === m, 'ACC-016: cash that was with the Buyer has its own row');
    t.check(outAtCount({ ...x, trips: [] }, day)[0].word === 'With the Buyer', 'and a plain one when the trip is not in the books');
    t.check(outAtCount(b, day).length === 0, 'none when none was out');
  }
  {
    const words = (g) => KINDS.filter((k) => k.group === g).map((k) => k.word);
    t.check(!words('out').some((w) => words('in').includes(w)), 'ACC-009: no Out kind shares an In kind’s word');
    const bare = ['plus/Sheet.tsx', 'bills/pay.tsx', 'owed/Take.tsx', 'today/Refund.tsx', 'today/CountDock.tsx', 'today/Trip.tsx'].filter((f) => /<Slide /.test(src(f)));
    t.check(!bare.length, `ACC-011: every slide that books money is a MoneySlide${bare.length ? ': not ' + bare.join(', ') : ''}`);
    t.check(!/was \? was\.note : ''\) :/.test(src('plus/Money.tsx')), 'ACC-008: the last note is offered, not filled in');
  }
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
