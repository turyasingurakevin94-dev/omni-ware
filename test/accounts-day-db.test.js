#!/usr/bin/env node
'use strict';
/*
 * A whole day of the treasurer's, through the app's own real-books source (src/core/accounts/supabase) on a database
 * holding every migration (0197 last). Until now that source had only met a stand-in. After every step the books are
 * read again the way the app reads them, and the figures the app's rules give (src/core/accounts) are held against
 * the database's own: each account's book, what is with the Buyer, what each customer owes, what is left on each
 * bill, what is due today, the money in and out.
 *
 * The logins are truly held to their rights: test/_accounts-day-db.js says how. The shop is the canvases' sample shop
 * (test/fixtures/accounts-day-shop.sql).
 *
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/accounts-day-db.test.js
 */
const fs = require('fs');
const path = require('path');
const { ROOT, createReporter } = require('./_extract');

const t = createReporter('An Accounts day on a real database (0197)');
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so the day is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const D = require('./_accounts-day-db');
const C = (p) => require(path.join(ROOT, 'src/core/accounts', p));
const { accountsSupabase } = C('supabase/index.ts');
const H = C('hand.ts'), P = C('pay.ts'), N = C('needs.ts'), O = C('owed.ts'), K = C('count.ts'), W = C('wages.ts'), B = C('book.ts');
const { KINDS } = C('kinds.ts');
const { owingOf } = require(path.join(ROOT, 'src/core/owing.ts'));

const same = (got, want, msg) => { const a = JSON.stringify(got), b = JSON.stringify(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };
const DB = `ow_accounts_day_${process.pid}`, S = '11111111-1111-1111-1111-111111111111', TODAY = '2026-10-17', NEXT = '2026-10-18';
const uid = (k) => `00000000-0000-0000-0000-0000000000${k}`;
const ESTHER = uid('0f'), RUTH = uid('0b'), GRACE = uid('0c'), DENIS = uid('10');
let clock = Date.parse(`${TODAY}T08:00:00+03:00`);
Date.now = () => clock;
const later = (min = 3) => { clock += min * 60000; };

(async () => {
  const bad = D.build(conn, DB);
  same(bad, [], 'every migration is in');
  const db = D.session(conn, DB), users = Object.fromEntries(['0a', '0b', '0c', '0e', '0f', '10', '11', '12'].map((k) => [uid(k), `u${k}@sample.test`]));
  const sb = D.client(db, users);
  globalThis.window = { supabase: { createClient: () => sb } };
  globalThis.location = { hostname: 'localhost' };
  const root = async (sql) => { const x = await db.ask(sql); return x === '' ? null : x; };
  const val = async (sql) => JSON.parse(await root(`select to_json((${sql}))`));
  const as = async (id, fn) => { const was = sb.who.id; sb.who.id = id; try { return await fn(); } finally { sb.who.id = was; } };
  const good = (r) => { if (r.error) throw Object.assign(new Error(r.error.message), r.error); return r.data; };
  await root(fs.readFileSync(path.join(__dirname, 'fixtures', 'accounts-day-shop.sql'), 'utf8'));

  sb.who.id = ESTHER;
  const app = accountsSupabase();
  const me = await app.session();
  same([me.name, me.role, me.shopName], ['Esther Auma', 'accounts', 'Mukasa Hardware'], 'Esther signs in, to her shop');

  let b = null, day = TODAY;
  const money = { cash: 0, momo: 0, bank: 0 };       // the three books, kept by hand from what each step should do
  const move = (d) => Object.keys(d).forEach((a) => { money[a] += d[a]; });
  const moneyRows = () => val(`select json_build_object('lines', (select count(*) from cash_txns), 'sum', (select coalesce(sum(amount), 0) from cash_txns), 'bills', (select count(*) from purchase_invoices),
    'debt', (select sum(debt) from customers), 'log', (select count(*) from customer_debt_log), 'paid', (select sum(amount_paid) from saved_quotes), 'sent', (select count(*) from statements_sent), 'loans', (select count(*) from loans), 'assets', (select count(*) from fixed_assets))`);

  /** The books read again, and every figure the app draws from them against the database's own. */
  async function agree(what) {
    b = await app.books();
    const h = H.handOn(b, day), m = H.dayMoney(b, day), pos = await val(`ow_cash_position('${S}', '${day}')`), ours = {}, theirs = {};
    const put = (k, a, z) => { ours[k] = a; theirs[k] = z; };
    put('book', h.book, money);
    put('the database’s book', h.book, { cash: pos.cash.book, momo: pos.momo.book, bank: pos.bank.book });
    put('opening', m.opening, { cash: pos.cash.opening, momo: pos.momo.opening, bank: pos.bank.opening });
    put('with the Buyer', h.out, pos.withBuyer);
    put('the sums end on the book', m.book, h.book);
    const inOut = await val(`select json_build_object('in', coalesce(sum(amount) filter (where type = 'receipt' and category in ('Debt Payment', 'Invoice Payment', 'Customer Payment', 'Mobile Money', 'Sales Revenue', 'Agent Payment')), 0),
      'other', coalesce(sum(amount) filter (where type = 'receipt' and category in ('Loan Received', 'Asset Sale', 'Other Income', 'Owner Investment')), 0),
      'out', coalesce(sum(amount) filter (where type <> 'receipt' and category not in ('Account Transfer', 'Cash Shortage', 'Cash Overage')), 0)) from cash_txns where date = '${day}'`);
    put('in, other, out', { in: H.sumOf(m.in), other: H.sumOf(m.other), out: H.sumOf(m.out) }, inOut);
    put('owed', Object.fromEntries(b.customers.map((c) => [c.id, owingOf(b, c, day).owes])), await val(`select json_object_agg(id, greatest(0, ow_customer_balance(shop_id, id)) order by id) from customers`));
    put('the stored debt', Object.fromEntries(b.customers.map((c) => [c.id, c.owes])), await val('select json_object_agg(id, ow_customer_balance(shop_id, id) order by id) from customers'));
    put('left on each bill', Object.fromEntries(b.bills.filter((x) => !x.owesUs).map((x) => [x.id, P.billLeft(x)])),
      await val(`select json_object_agg(id, ow_bill_total(payload) - coalesce(ow_num(payload ->> 'amountPaid'), 0) order by id) from purchase_invoices where payload ->> 'owesUs' is null and payload ->> 'consignSettlement' is null`));
    const byKind = (xs) => xs.reduce((o, x) => ({ ...o, [x.kind]: (o[x.kind] || 0) + Number(x.amount) }), {}), sorted = (o) => Object.fromEntries(Object.entries(o).sort());
    put('due today', sorted(byKind(P.toPay(b, day).due)), sorted(byKind(await val(`select coalesce(json_agg(x), '[]') from ow_pay_due('${S}', '${day}') x`))));
    put('wages of the month', Object.fromEntries(b.wages.filter((w) => w.month === day.slice(0, 7)).map((w) => [w.personId, W.wageOf(w)])), await val(`select json_object_agg(s.id, coalesce((select d.amount from dues d where d.kind = 'wage' and d.ref_id = s.id and d.period = '${day.slice(0, 7)}'), ow_wage_amount(s.pay_basis, s.pay_rate, null, null)) order by s.id) from staff s where s.pay_rate is not null`));
    put('refunds to give', b.refunds.filter((r) => r.paidAt == null).map((r) => r.amount), await val(`select coalesce(json_agg(amount), '[]') from refunds_due where paid_at is null`));
    const off = Object.keys(ours).filter((k) => JSON.stringify(ours[k]) !== JSON.stringify(theirs[k]));
    t.check(!off.length, `${what}: the app and the database agree${off.map((k) => `\n         ${k}: ${JSON.stringify(ours[k])}, should be ${JSON.stringify(theirs[k])}`).join('')}`);
  }
  /** One slide: what it does to the three books; `twice` sends it again with its key, which must book nothing. */
  let nth = 0;
  async function slide(what, name, args, moves = {}, o = {}) {
    later();
    const key = `key-${nth += 1}`;
    try {
      if (o.lost) { await app.books(); sb.lose(1); let said = ''; try { await app[name](...args, key); } catch (e) { said = e.kind; } same(said, 'offline', `${what}: the answer is lost on the way`); }
      await app[name](...args, key);
      if (o.twice) { const was = await moneyRows(); await app[name](...args, key); same(await moneyRows(), was, `${what}: sent twice with one key, booked once`); }
    } catch (e) { t.check(false, `${what}: refused: ${e.message} (${e.code})`); }
    move(moves);
    await agree(what);
  }
  async function refused(what, fn, words) {
    const was = await moneyRows(); let said = 'done';
    try { await fn(); } catch (e) { said = e.message; }
    t.check(words.test(said) && JSON.stringify(await moneyRows()) === JSON.stringify(was), `${what} is refused, and nothing moves (${said})`);
  }
  const cust = (id) => b.customers.find((c) => c.id === id), owes = (id) => owingOf(b, cust(id), day).owes;
  const left = (id) => Object.fromEntries(owingOf(b, cust(id), day).bills.map((x) => [x.id, x.left]));
  const lines = (f) => b.lines.filter(f), last = () => b.lines.reduce((a, l) => (l.id > a.id ? l : a));
  const need = (kind) => N.needsYou(b, clock).filter((n) => n.kind === kind);
  const ask = async (row) => { await as(GRACE, async () => good(await sb.from('payment_asks').insert({ shop_id: S, asked_by: GRACE, asked_by_name: 'Grace Akello', asked_role: 'sales', status: 'sent', ...row }))); b = await app.books(); return b.paymentAsks.find((a) => a.status === 'sent').id; };

  /* ---- the opening balance, before any line ---- */
  await agree('before the book is opened');
  t.check(b.keyed, 'the books take keys: 0197 is in');
  same([b.bills.length, b.trips.length, b.deliveries.map((d) => d.id), b.assets.length, b.loans.map((l) => l.next)], [2, 0, ['TRIP-GG-1', 'owes:TRIP-FF-1'], 1, [{ day: '2026-10-01', amount: 100000 }]], 'what waits is read: bills, deliveries, a loan’s next payment');
  await slide('The opening balance', 'openingBalance', [TODAY, { cash: 500000, momo: 300000, bank: 6000000 }], { cash: 500000, momo: 300000, bank: 6000000 }, { twice: true });

  await require('./_accounts-day-steps')({ t, same, app, sb, root, val, as, good, agree, slide, refused, cust, owes, left, lines, last, need, ask, later, move, money, moneyRows, D, S, TODAY, NEXT, ESTHER, RUTH, GRACE, DENIS, H, P, N, O, K, W, B, KINDS,
    get b() { return b; }, get now() { return clock; }, set day(v) { day = v; }, get day() { return day; }, at: (hm, d) => { clock = Date.parse(`${d}T${hm}:00+03:00`); } });

  db.end();
  D.drop(conn, DB);
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); D.drop(conn, DB); process.exit(1); });
