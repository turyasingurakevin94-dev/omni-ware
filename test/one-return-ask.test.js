#!/usr/bin/env node
'use strict';
/*
 * Asking for a return is one database job (the whole-project review, step 9; Kevin, 29 Dec 2026). Sales and
 * Accounts added the invoice_asks row themselves, at the app's own figure; the Store called store_return_ask
 * (0164), which prices each line from the order and refuses more than a line has left. Now the one shared
 * askBill (Sales' and Accounts') calls store_return_ask for a return with lines. What the function does on a
 * real database is in test/store-decisions.test.js and the store scenarios.
 *
 * Run: node test/one-return-ask.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const { FakeDB } = require('./_fake-supabase');
const t = createReporter('one return ask');
const W = require(path.join(ROOT, 'src/core/supabase/write.ts'));
const S = { userId: 'u-grace', shopId: 'shop', shopName: 'Sample Hardware', role: 'sales', name: 'Grace' };
const line = (i, name, qty, price) => ({ lineId: i, key: 'k' + i, name, qty, price, unit: 'bag', state: 'came', from: 'shelf', itemId: 'p' + i, variantIdx: null });
const order = { id: 548, customerId: 'C1', lines: [line(0, 'Cement 50 kg', 10, 33500), line(1, 'Nails 3 inch', 5, 6000)], charges: [], discount: 0, credit: null };

(async () => {
  /* ---- a return with lines: the function, and no row written by the app ---- */
  let calls = [];
  let d = new FakeDB({ rpcs: { store_return_ask: (a) => { calls.push(a); return { id: 'a-1', quote_id: a.p_order, kind: 'credit', asked_by_name: 'Grace', status: 'sent', created_at: '2026-10-17T09:00:00Z' }; } } });
  d.tables = { invoice_asks: [] };
  const r = await W.askBill(d.client('sales'), S, order, { kind: 'credit', amount: 67000, reason: 'Damaged', note: ' Cement ×2 ', lines: [{ idx: 0, qty: 2 }] });
  t.check(calls.length === 1 && calls[0].p_shop === 'shop' && calls[0].p_order === 548 && JSON.stringify(calls[0].p_lines) === '[{"idx":0,"qty":2}]' && calls[0].p_reason === 'Damaged' && calls[0].p_note === 'Cement ×2', 'one call to store_return_ask: the order, which lines and how many, why');
  t.check(!('p_amount' in calls[0]) && !JSON.stringify(calls[0].p_lines).includes('price'), 'no price and no amount is sent: the database prices it from the order');
  t.check(d.tables.invoice_asks.length === 0, 'the app writes no row of its own');
  t.check(r.id === 'a-1' && r.kind === 'credit' && r.amount === 67000 && r.lines.length === 1 && r.lines[0].idx === 0, 'the screen gets the ask back, with its id, to show until the next read');

  /* ---- a refusal is the database's own sentence ---- */
  d = new FakeDB({ rpcs: { store_return_ask: () => { const e = new Error('More than that line can take back: 1 left of 10.'); e.code = '22023'; throw e; } } });
  d.tables = { invoice_asks: [] };
  let threw = null;
  try { await W.askBill(d.client('sales'), S, order, { kind: 'credit', amount: 67000, reason: 'Damaged', note: '', lines: [{ idx: 0, qty: 2 }] }); } catch (e) { threw = e.message; }
  t.check(/More than that line can take back/.test(threw || '') && d.tables.invoice_asks.length === 0, 'asked for more than is left: refused in the database\'s words, and nothing is written round it');

  /* ---- a void, and a database without the function, as before ---- */
  calls = [];
  d = new FakeDB({ rpcs: { store_return_ask: (a) => { calls.push(a); return {}; } } });
  d.tables = { invoice_asks: [] };
  await W.askBill(d.client('sales'), S, order, { kind: 'void', amount: 365000, reason: '', note: 'Entered twice' });
  t.check(calls.length === 0 && d.tables.invoice_asks.length === 1 && d.tables.invoice_asks[0].kind === 'void', 'a void is not a return: its row as before');
  d = new FakeDB({ rpcs: {} });
  d.tables = { invoice_asks: [] };
  await W.askBill(d.client('sales'), S, order, { kind: 'credit', amount: 67000, reason: 'Damaged', note: '', lines: [{ idx: 0, qty: 2 }] });
  t.check(d.tables.invoice_asks.length === 1 && d.tables.invoice_asks[0].kind === 'credit', 'a database without the function still takes the ask');

  /* ---- one place: Accounts asks through the same function ---- */
  t.check(/import \{ askBill as askBillShared,/.test(read('src/core/accounts/supabase/write.ts')) && /await askBillShared\(c\.sb, c\.s, o, a\);/.test(read('src/core/accounts/supabase/write.ts')), 'Accounts\' ask is Sales\' ask: one copy');
  const sql = read('supabase/migrations/0164_store_roles_and_privacy.sql');
  const fn = sql.slice(sql.indexOf('create or replace function store_return_ask('), sql.indexOf('grant execute on function store_return_ask'));
  t.check(/if not is_shop_member\(p_shop\) then raise exception/.test(fn) && !/has_task/.test(fn) && /asked_role/.test(fn), 'the function takes any member of the shop and writes who asked and their role');
  t.check(/price := coalesce\(\(it ->> 'sellPrice'\)::numeric, \(it ->> 'price'\)::numeric, 0\);/.test(fn) && /More than that line can take back/.test(fn), 'it prices from the order and guards what is left');

  process.exit(t.done() ? 1 : 0);
})();
