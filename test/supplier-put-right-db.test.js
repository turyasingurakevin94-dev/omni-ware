#!/usr/bin/env node
'use strict';
/*
 * 0201 on a database holding every migration: a supplier says "Not right"; Accounts corrects the bill, the Buyer the
 * pickup, each in one write with the answer. Then what must be refused: the wrong role, a bill an order raised, less
 * than is paid, a pickup the Store has counted, another question, the same question twice.
 *
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/supplier-put-right-db.test.js
 */
const fs = require('fs');
const path = require('path');
const { createReporter } = require('./_extract');

const t = createReporter('"Not right" put right (0201)');
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so 0201 is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const D = require('./_accounts-day-db');
const { lit } = D;
const DB = `ow_put_right_${process.pid}`, S = '11111111-1111-1111-1111-111111111111';
const [GRACE, ESTHER, DENIS] = ['0c', '0f', '10'].map((k) => `00000000-0000-0000-0000-0000000000${k}`);
const clock = Date.parse('2026-10-17T14:30:00+03:00');
Date.now = () => clock;
const same = (got, want, msg) => { const a = JSON.stringify(got), b = JSON.stringify(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };

(async () => {
  same(D.build(conn, DB), [], 'every migration is in');
  const db = D.session(conn, DB);
  const root = (sql) => db.ask(sql);
  const j = async (sql, as) => { const x = await db.ask(`select to_json((${sql}))`, as); return x === '' ? null : JSON.parse(x); };
  const no = async (sql, as, re, msg) => { try { await db.ask(`select ${sql}`, as); t.check(false, `${msg}: it went through`); } catch (e) { t.check(re.test(e.message), re.test(e.message) ? msg : `${msg}: ${e.message}`); } };
  await root(fs.readFileSync(path.join(__dirname, 'fixtures', 'supplier-day-shop.sql'), 'utf8'));
  await root(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0201_put_right_what_a_supplier_says.sql'), 'utf8'));
  await root(`insert into supplier_accounts (shop_id, supplier_id, phone) values ('${S}', 'S1', '700000201') on conflict do nothing`);
  let n = 0;
  const say = async (about, id, why) => { const r = await j(`supplier_say('${S}', 'S1', ${lit(JSON.stringify({ key: `put-right-${(n += 1)}`, kind: 'question', about, id: String(id), why }))}::jsonb)`); if (!r.ok) t.check(false, `they could not ask: ${JSON.stringify(r)}`); };
  const open = () => j("select max(id) from supplier_questions where status = 'open'");
  const told = () => j("select title || ' · ' || body from push_outbox where kind = 'supplier.question.decided' order by id desc limit 1");
  const asked = () => j("select json_build_array(status, now) from supplier_questions order by id desc limit 1");

  /* ---- The bill ---- */
  const bill = (await j(`record_bill('${S}', '{"supplierId": "S1", "number": "2207", "due": "2026-10-24", "lines": [{"productId": "P1", "variantIdx": 0, "name": "Iron sheet", "unit": "pc", "qty": 70, "price": 38000}]}', 'bill-1')`, ESTHER)).id;
  await say('bill', bill, 'how_many');
  const q1 = await open(), fix = (f, q, key) => `correct_bill('${S}', ${bill}, ${lit(JSON.stringify(f))}::jsonb, ${q || 'null'}, ${key ? lit(key) : 'null'})`;
  const to72 = { lines: [{ i: 0, qty: 72 }] };
  await no(fix(to72, q1), DENIS, /bill\.record/, 'the Buyer cannot correct a bill');
  await no(fix({ lines: [{ i: 4, qty: 1 }] }, q1), ESTHER, /not on the bill/, 'a line it does not have');
  await no(fix({ lines: [{ i: 0, qty: -1 }] }, q1), ESTHER, /count and its price/, 'a count below 0');
  await no(fix({ lines: [{ i: 0, qty: 70 }] }, q1), ESTHER, /Nothing has changed/, 'the same count is no correction');
  await no(fix(to72, q1 + 999), ESTHER, /something else/, 'a question that is not this bill’s');
  same(await asked(), ['open', null], 'and a refused write leaves the question open');
  const done = await j(fix(to72, q1, 'fix-1'), ESTHER);
  same([done.was, done.total, done.left], [2660000, 2736000, 2736000], '70 → 72 sheets: 2,736,000 owed');
  same(await asked(), ['corrected', 2736000], 'answered in the same write');
  same(await told(), 'Corrected · Bill 2207 · 2,736,000', 'and the supplier is told');
  same((await j(fix(to72, q1, 'fix-1'), ESTHER)).again, true, 'the same slide twice books once');
  same(await j(`select count(*) from push_outbox where kind = 'supplier.question.decided'`), 1, 'and tells once');
  const seen = (await j(`supplier_day('${S}', 'S1')`));
  t.check(JSON.stringify(seen).includes('2736000') && !JSON.stringify(seen).includes('"total":2660000'), 'their day shows the new bill');
  same(await j(`select json_build_array(payload -> 'docLog' -> -1 ->> 'what', payload ->> 'noStock') from purchase_invoices where id = ${bill}`), ['Corrected by Esther Auma: Iron sheet 70 → 72', 'true'], 'the bill says who and what, and no stock moves');
  await no(fix({ lines: [{ i: 0, qty: 71 }] }, q1), ESTHER, /answered already/, 'an answered question is not answered again');
  await say('bill', bill, 'pay_day');
  await j(fix({ due: '2026-10-31' }, await open()), ESTHER);
  same(await j(`select payload ->> 'dueDate' from purchase_invoices where id = ${bill}`), '2026-10-31', 'the pay day, put right');
  await no(fix({ due: 'soon' }), ESTHER, /When is it due/, 'a day that is no day');
  await j(`pay_bills('${S}', '[{"kind": "supplier", "id": ${bill}, "account": "bank"}]', 'pay-1')`, ESTHER);
  await no(fix({ lines: [{ i: 0, qty: 60 }] }), ESTHER, /is paid on it already/, 'never less than is paid on it');
  await root(`insert into purchase_invoices (id, shop_id, quote_id, date, payload) select 9001, shop_id, (select min(id) from saved_quotes where shop_id = '${S}'), date, payload - 'supplierRef' || '{"amountPaid": 0}' from purchase_invoices where id = ${bill}`);
  await no(`correct_bill('${S}', 9001, '{"lines": [{"i": 0, "qty": 5}]}')`, ESTHER, /follows order #/, 'a bill an order raised follows its order');

  /* ---- The pickup ---- */
  await root(`insert into collection_trips (id, shop_id, supplier_id, status, assigned_worker_id, created_at, assigned_at, accepted_at, collected_at, cash_given, voided, pay, lines)
    values ('TRIP-Z', '${S}', 'S1', 'collected', null, now(), now(), now(), now(), 2280000, false, '{"amount": 2128000}',
      '[{"orderId": 88550, "lineId": 1, "productId": "P1", "variantIdx": 0, "productName": "Iron sheet", "unit": "pc", "qty": 40, "expectedPrice": 38000, "gotQty": 40, "gotPrice": 38000},
        {"orderId": 88551, "lineId": 2, "productId": "P1", "variantIdx": 0, "productName": "Iron sheet", "unit": "pc", "qty": 20, "expectedPrice": 38000, "gotQty": 16, "gotPrice": 38000}]')`);
  await say('pickup', 'TRIP-Z', 'how_many');
  const q2 = await open(), pick = (lines, q, key) => `correct_pickup('${S}', 'TRIP-Z', ${lit(JSON.stringify(lines))}::jsonb, ${q || 'null'}, ${key ? lit(key) : 'null'})`;
  const to58 = [{ orderId: 88551, lineId: 2, got: 18 }];
  await no(pick(to58, q2), GRACE, /supplier\.confirm/, 'Sales cannot correct a pickup');
  await no(pick([{ orderId: 88551, lineId: 2, got: 21 }], q2), DENIS, /0 to 20/, 'never more than was asked');
  await no(pick([{ orderId: 1, lineId: 2, got: 1 }], q2), DENIS, /not on this pickup/, 'a line of another trip');
  const p = await j(pick(to58, q2, 'pick-1'), DENIS);
  same([p.was, p.got], [56, 58], '56 → 58');
  same(await asked(), ['corrected', 58], 'answered in the same write');
  same(await told(), 'Corrected · Pickup · 58', 'and told');
  same(await j("select json_build_array(round(sum((l ->> 'gotQty')::numeric * (l ->> 'gotPrice')::numeric)), max(pay ->> 'amount')) from collection_trips c, jsonb_array_elements(c.lines) l where id = 'TRIP-Z'"), [2128000, '2128000'], 'what was paid does not change');
  await root("update collection_trips set status = 'confirmed', yard_checked_at = now() where id = 'TRIP-Z'");
  await no(pick([{ orderId: 88551, lineId: 2, got: 17 }]), DENIS, /Its count stands/, 'once the Store has counted it in, its count stands');
  for (const f of ['correct_bill(uuid,bigint,jsonb,bigint,text)', 'correct_pickup(uuid,text,jsonb,bigint,text)', 'ow_open_question(uuid,bigint,text,text)']) {
    same([await j(`has_function_privilege('anon', '${f}', 'execute')`), await j(`has_function_privilege('authenticated', '${f}', 'execute')`)], [false, !f.startsWith('ow_')], `who may call ${f.split('(')[0]}`);
  }

  db.end();
  D.drop(conn, DB);
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); D.drop(conn, DB); process.exit(1); });
