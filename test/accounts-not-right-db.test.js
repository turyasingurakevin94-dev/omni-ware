#!/usr/bin/env node
'use strict';
/*
 * A supplier says a bill is not right, answered by the Accounts app's own real-books source on a database holding every
 * migration (0199, 0202): read, corrected, sent twice, refused, left as it is; a bill an order raised is read as one.
 *
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/accounts-not-right-db.test.js
 */
const fs = require('fs');
const path = require('path');
const { ROOT, createReporter } = require('./_extract');

const t = createReporter('Accounts: "Not right" on a real database');
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so this is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const D = require('./_accounts-day-db'), C = (p) => require(path.join(ROOT, 'src/core/accounts', p));
const { accountsSupabase } = C('supabase/index.ts');
const N = C('needs.ts'), P = C('pay.ts'), Q = C('question.ts');
const DB = `ow_not_right_${process.pid}`, S = '11111111-1111-1111-1111-111111111111', ESTHER = '00000000-0000-0000-0000-00000000000f';
const clock = Date.parse('2026-10-17T15:02:00+03:00');
Date.now = () => clock;
const same = (got, want, msg) => { const a = JSON.stringify(got), b = JSON.stringify(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };
const why = async (p) => { try { await p; return 'ok'; } catch (e) { return e.message; } };

(async () => {
  same(D.build(conn, DB), [], 'every migration is in');
  const db = D.session(conn, DB), sb = D.client(db, { [ESTHER]: 'u0f@sample.test' });
  globalThis.window = { supabase: { createClient: () => sb } };
  globalThis.location = { hostname: 'localhost' };
  await db.ask(fs.readFileSync(path.join(__dirname, 'fixtures', 'supplier-day-shop.sql'), 'utf8'));
  await db.ask(`insert into supplier_accounts (shop_id, supplier_id, phone) values ('${S}', 'S1', '700000201') on conflict do nothing`);
  sb.who.id = ESTHER;
  const app = accountsSupabase();
  await app.session();
  same((await app.books()).questions, [], 'nothing asked: none');

  await app.recordBill({ supplierId: 'S1', number: '2207', due: '2026-10-24', total: 2660000, lines: [{ productId: 'P1', name: 'Iron sheet G28', unit: 'sheet', qty: 70, price: 38000 }] }, 'bill');
  const bill = async () => (await app.books()).bills.find((x) => x.number === '2207'), id = (await bill()).id;
  let n = 0;
  const say = async (about, ref, w) => { const r = JSON.parse(await db.ask(`select supplier_say('${S}', 'S1', ${D.lit(JSON.stringify({ key: `not-right-${(n += 1)}`, kind: 'question', about, id: String(ref), why: w }))}::jsonb)`)); if (!r.ok) t.check(false, `they could not ask: ${JSON.stringify(r)}`); };
  const waits = async () => { const b = await app.books(); return N.needsYou(b, clock).filter((x) => x.kind === 'supplier').map((x) => ({ q: Q.openQuestion(b, x.id), amount: x.amount, kind: Q.fixKind(b, Q.openQuestion(b, x.id)) })); };

  await say('bill', id, 'how_many');
  let [w] = await waits();
  same([w.amount, w.kind, w.q.label, w.q.ref === id], [2660000, 'qty', 'Bill 2207', true], 'under Needs you, to be put right');
  const owed = async () => P.supplierView(await app.books(), 'S1', '2026-10-17').weOwe, was = await owed();
  const fix = { billId: id, ...Q.fixedBill(await app.books(), await bill(), 'qty', { 0: 72 }, null).fix, questionId: w.q.id };
  await app.correctBill(fix, 'k1'); await app.correctBill(fix, 'k1');
  same([(await bill()).total, (await bill()).lines[0].qty, (await owed()) - was, (await waits()).length], [2736000, 72, 76000, 0], '72 sheets, once: We owe goes up by two of them, and nothing waits');
  same(N.doneToday(await app.books(), clock).filter((x) => x.word === 'Corrected').length, 1, 'and it is under Done today');

  await say('bill', id, 'pay_day'); [w] = await waits();
  await app.correctBill({ billId: id, lines: [], due: '2026-10-31', questionId: w.q.id }, 'k2');
  same([w.kind, (await bill()).due, (await bill()).total], ['due', '2026-10-31', 2736000], 'the pay day');

  await say('bill', id, 'price'); [w] = await waits();
  const no = { billId: id, lines: [{ i: 0, price: 0 }], due: null, questionId: w.q.id };
  same([await why(app.correctBill(no, 'k3')), (await waits()).length], ['What does the bill come to?', 1], 'refused in its own words, and the question still waits');
  await app.keepQuestion(w.q.id); await app.keepQuestion(w.q.id);
  same([(await waits()).length, (await bill()).total], [0, 2736000], 'Leave it, twice: answered, and nothing else changed');
  same(await why(app.correctBill({ ...no, lines: [{ i: 0, price: 39000 }] }, 'k4')), 'It is answered already.', 'answered once');

  await db.ask(`insert into purchase_invoices (id, shop_id, quote_id, date, payload) select 9001, shop_id, (select min(id) from saved_quotes where shop_id = '${S}'), date, payload - 'supplierRef' || '{"amountPaid": 0}' from purchase_invoices where id = ${id}`);
  await say('bill', 9001, 'how_many'); [w] = await waits();
  const b = await app.books(), x = Q.billAsked(b, w.q);
  same([w.kind, x.orderId > 0], [null, true], 'a bill an order raised is not put right here, and says which order');
  t.check(/follows order #/.test(await why(app.correctBill({ billId: '9001', lines: [{ i: 0, qty: 5 }], due: null, questionId: w.q.id }, 'k5'))), 'the server says the same');
  D.drop(conn, DB);
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); D.drop(conn, DB); process.exit(1); });
