#!/usr/bin/env node
'use strict';
/*
 * The audit of 19 October 2026, part one (0136_counter_sale_one_write.sql).
 *
 * Six things the apps did in several writes, or never, and the database
 * now does in one place. Each check below names the defect it pins:
 *
 *   1. A Sales login's counter sale was refused at the cash write (0123's
 *      cash_txns policy) after the order row was placed: a ghost order in
 *      Packing at every attempt. counter_sale() places, pays, delivers and
 *      invoices in ONE transaction, and sales.html calls nothing else.
 *   2. A trip line bought for the shelf (orderId 'restock') never reached
 *      stock: receive_trip() shelves it.
 *   3. The Manager's "cash first" let the order leave Checking at once:
 *      ow_gate_reason() holds 'cash' until paid, and the Buyer app agrees.
 *   4. A price the Buyer confirmed by phone, or paid on a trip, never
 *      counted in the day's share: both set price_source now.
 *   5. The Manager held restock_lines, a table nobody wrote; the Buyer
 *      writes restock_buys. The hold moves there; restock_lines is retired.
 *   6. A line the Buyer drops told nobody: the salesperson is pushed.
 *   7. The invoice label cut order ids past 9999 (INV-1000 for 10000).
 *   8. The Buyer's app said "moved" when the gate had held the order; the
 *      Manager's void gave back the line's quantity, not what the invoice
 *      took; the Manager counted pickStatus 'picked', a value the Store
 *      never writes.
 *
 * Run: node test/audit-0136.test.js
 */
const { read, createReporter } = require('./_extract');

const t = createReporter('the audit fixes of 0136');
const sql = read('supabase/migrations/0136_counter_sale_one_write.sql');
// The Buyer app: the new one (src/core/buyer, src/apps/buyer), since old/buyer.html went on 2026-12-24.
const buyerOrder = read('src/core/buyer/supabase/order.ts'), buyerWrite = read('src/core/buyer/supabase/write.ts'), buyerPushes = read('src/apps/buyer/shell/pushes.ts');
const doc = read('docs/decision-rights.md');
const fn = name => { const at = sql.indexOf('create or replace function ' + name + '('); if (at < 0) throw new Error('0136 has no ' + name); const open = sql.indexOf('$$', at); const end = sql.indexOf('$$;', open + 2); return sql.slice(at, end + 3); };

/* ---------------- 1. the counter sale, one write ---------------- */
{
  const cs = fn('counter_sale');
  t.check(/has_task\(p_shop_id, 'counter\.sell'\)/.test(cs) && /has_task\(p_shop_id, 'invoice\.make'\)/.test(cs), 'counter.sell (Sales) or invoice.make sells over the counter');
  t.check(/insert into cash_txns \(id, shop_id, date, account, type, category, amount, description, time, quote_id, entered_by\)/.test(cs) && /'receipt', 'Sales Revenue'/.test(cs), 'it writes the Sales Revenue receipt itself, past 0123\'s policy');
  t.check(/saved := ow_system_begin\(\);[\s\S]*ow_invoice_core\(p_shop_id, q\.id, 'counter_sale'/.test(cs) && /perform ow_system_end\(saved\);/.test(cs), 'then invoices through ow_invoice_core as the system, in the same transaction');
  t.check(/if why = 'price' then[\s\S]*return jsonb_build_object\('ok', true, 'waiting', 'price', 'id', q\.id\);/.test(cs), 'a price under the shop\'s price places the sale and waits for the Manager');
  t.check(/coalesce\(\(res ->> 'shortOnShelf'\)::boolean, false\)[\s\S]*raise exception 'Not enough on the shelf: %'/.test(cs), 'a short shelf refuses the whole sale, so nothing is left behind');
  t.check(/coalesce\(e ->> 'supplierId', ''\) <> '__stock__'\) then\s*raise exception 'A counter sale is only for goods on the shelf\.'/.test(cs), 'only shelf goods');
  t.check(/select coalesce\(max\(id\), 0\) into floor_id from saved_quotes;/.test(cs) && /select coalesce\(max\(id\), 0\) into floor_id from cash_txns;/.test(cs), 'row ids are issued above the whole table, which is one sequence across shops');
  t.check(sql.includes('grant execute on function counter_sale(uuid, bigint, jsonb, text, numeric) to authenticated;'), 'every login may call it; the function checks the task');
  // sales.html: the one call, and nothing of the old two-phase path
  // Through payRpc: the same one call, with the transaction ID (0155) added only when one was typed.
}

/* ---------------- 2. restock goods reach the shelf ---------------- */
{
  const rt = fn('receive_trip');
  t.check(/if coalesce\(l ->> 'orderId', ''\) = 'restock' and coalesce\(l ->> 'productId', ''\) <> '' then/.test(rt), 'a restock line is recognised by its orderId');
  t.check(/insert into stock_lots \(shop_id, key, qty, cost\) values \(p_shop, k, shelf_qty, case when price > 0 then round\(price \/ pk, 6\) end\);[\s\S]*update restock_buys set status = 'collected'/.test(rt), 'it is stocked with its cost lot and the restock line closed');
  t.check(/'restocked', restocked/.test(rt), 'the count comes back to the Store');
}

/* ---------------- 3. cash first holds until paid ---------------- */
{
  const g = fn('ow_gate_reason');
  t.check(/or \(dec ->> 'decision' = 'cash' and amt > 0\)\) then/.test(g), 'the gate holds a cash-first order while anything is unpaid');
  t.check(/function creditHolds\(q: Q\): boolean \{\s*const d = q && q\.creditCheck && q\.creditCheck\.decision;\s*return d === 'hold' \|\| \(d === 'cash' &&/.test(buyerOrder), 'the Buyer app reads the hold the same way');
}

/* ---------------- 4. phone and trip prices count ---------------- */
{
  t.check(/price_source = 'confirmed',[\s\S]{0,80}confirmed_via = 'phone'/.test(fn('buyer_confirm_price')), 'a phone confirmation is a confirmed price');
  const tp = fn('trip_prices_to_list');
  t.check(/price_source = 'purchase'/.test(tp) && /''buyer'', ''price\.confirm''/.test(tp), 'a trip\'s price is a purchase, logged as a confirmation');
}

/* ---------------- 5. the restock hold on restock_buys ---------------- */
{
  t.check(/check \(status in \('planned', 'held', 'on_trip', 'collected', 'cancelled'\)\)/.test(sql), 'restock_buys gains the held status');
  const h = fn('hold_restock_buy');
  t.check(/from restock_buys where id = p_id for update/.test(h) && /has_task\(r\.shop_id, 'restock\.hold'\)/.test(h) && /manager_log_decision\(r\.shop_id, 'restock\.hold'/.test(h), 'hold_restock_buy holds the Buyer\'s line under restock.hold and logs it');
  t.check(/create trigger restock_buys_ow_push after update on restock_buys/.test(sql) && /'restock\.held'/.test(sql) && /'restock\.released'/.test(sql), 'the Buyer is pushed on a hold and on a release');
  t.check(/drop table if exists restock_lines;/.test(sql) && /drop function if exists hold_restock_line\(uuid, boolean\);/.test(sql), 'restock_lines and its function are retired');
  t.check(/const PLAN_KINDS = new Set\(\['restock\.held', 'restock\.released'/.test(buyerPushes), 'a tapped hold or release opens the Buyer\'s trip plan');
  // The old page's held-line read and its restock write errors went with it on 2026-12-24.
}

/* ---------------- 6. a dropped line tells the salesperson ---------------- */
{
  const p3 = fn('saved_quotes_ow_push3');
  t.check(/perform ow_push\(new\.shop_id, 'line\.dropped', 'A line came off the bill'/.test(p3) && /taker, null, null, jsonb_build_object\('table', 'saved_quotes', 'id', new\.id\), 'dropped:' \|\| new\.id \|\| ':' \|\| i\)/.test(p3), 'line.dropped goes to takenBy, once per dropped line');
  t.check(/create trigger saved_quotes_ow_push3 after update on saved_quotes/.test(sql), 'as a trigger on the order');
}

/* ---------------- 7. the invoice label keeps every digit ---------------- */
{
  const core = fn('ow_invoice_core');
  t.check(/inv_label text := 'INV-' \|\| case when length\(p_quote_id::text\) < 4 then lpad\(p_quote_id::text, 4, '0'\) else p_quote_id::text end;/.test(core), 'INV-10000 is INV-10000');
  const old = read('supabase/migrations/0135_customer_id_overflow.sql');
  const o = old.slice(old.indexOf('create or replace function ow_invoice_core('), old.indexOf('$$;', old.indexOf('$$', old.indexOf('create or replace function ow_invoice_core('))) + 3);
  const strip = s => s.replace(/inv_label text := [^\n]*\n/, '').replace(/\s+/g, ' ');
  t.check(strip(o) === strip(core), 'ow_invoice_core is 0135\'s but for that one line (if 0135 changes it, change it here too)');
}

/* ---------------- 8. the three app corrections ---------------- */
{
  t.check(/const back = await patchOrder\(sb, s, Number\(id\), /.test(buyerWrite) && /const fresh = quoteOf\(back \|\| \{ \.\.\.row, /.test(buyerWrite), 'the Buyer reads the row back after a move (0165 ow_patch_order)');
  t.check(/held: q\.status !== before && fresh\.status === before && fresh\.gateHeldMove \? fresh\.gateHeldMove : null/.test(buyerWrite), 'and says when the gate held it');
}

/* ---------------- the record ---------------- */
t.check(/\| 0136 \| /.test(doc), 'docs/decision-rights.md reserves 0136 for it');

process.exit(t.done() ? 1 : 0);
