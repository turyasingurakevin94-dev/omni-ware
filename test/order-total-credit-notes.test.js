#!/usr/bin/env node
'use strict';
/*
 * A credit note comes off its bill on the phones as it does in the books (docs/spec/02-money.md §2: "credited",
 * "quote total"; the server's ow_order_total, 0165; the whole-project review, step 3). Before this the shared total
 * left credit notes out, so after a return Sales, the Manager and Accounts showed the bill owing in full.
 *
 * Run: node test/order-total-credit-notes.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('order total and credit notes');
const M = require(path.join(ROOT, 'src/core/money.ts'));
const R = require(path.join(ROOT, 'src/core/supabase/rows.ts'));
const O = require(path.join(ROOT, 'src/core/owing.ts'));

const pb = R.priceBookOf([], [], [], [], {});
const item = (qty, price) => ({ productId: 'P1', name: 'Cement 50kg', unit: 'bag', qty, sellPrice: price, price: price - 2000, supplierId: '__stock__' });
/** A saved_quotes row as the database gives it: 10 bags at 40,000, invoiced, with what the test adds. */
const row = (payload, paid = 0) => ({ id: 552, status: 'completed', invoiced: true, invoiced_ts: '2026-12-20T09:00:00Z', amount_paid: paid,
  payload: { customerId: 'C0001', client: { name: 'Akello Hardware' }, createdAt: '2026-12-19T09:00:00Z', items: [item(10, 40000)], ...payload } });

/* ---- the mapper adds the notes up ---- */
const plain = R.orderOf(row({}), pb);
t.check(M.orderTotal(plain) === 400000 && (plain.credited || 0) === 0, 'no credit note: the bill is 400,000');

const one = R.orderOf(row({ creditNotes: [{ no: 'CN-0001', amount: 80000, date: '2026-12-22' }] }), pb);
t.check(one.credited === 80000, 'one credit note of 80,000 is read off the order');
t.check(M.orderTotal(one) === 320000, 'it comes off the total: 320,000 (as ow_order_total)');
t.check(M.orderOwes(one) === 320000, 'and off what is still to pay');
t.check(M.billedTotal(one) === 400000, 'the bill as it was billed stays 400,000 (the month\'s Sales invoiced counts it, less the note by its own day)');

const two = R.orderOf(row({ creditNotes: [{ amount: 80000 }, { amount: 40000.4 }, { amount: 99999, voided: true }, null, 'x'] }), pb);
t.check(two.credited === 120000 && M.orderTotal(two) === 280000, 'notes add up, each in whole shillings; a voided note and a broken row are left out');

const part = R.orderOf(row({ creditNotes: [{ amount: 80000 }], payments: [{ id: 1, amount: 300000, date: '2026-12-21', method: 'cash' }] }, 300000), pb);
t.check(M.orderOwes(part) === 20000, 'paid 300,000 of a bill credited 80,000: 20,000 left');

const over = R.orderOf(row({ creditNotes: [{ amount: 80000 }] }, 400000), pb);
t.check(M.orderOwes(over) === 0, 'paid in full before the return: nothing left to pay, never below 0');

const all = R.orderOf(row({ creditNotes: [{ amount: 400000 }] }), pb);
t.check(M.orderTotal(all) === 0 && M.orderOwes(all) === 0, 'all of it returned: the bill is 0');

const credit = R.orderOf(row({ credit: { pct: 2, days: 30 }, creditNotes: [{ amount: 81600 }] }), pb);
t.check(M.orderTotal(credit) === 408000 - 81600, 'on credit at 2%: 408,000 less the note (its goods and their share of the charge, 0184)');

/* ---- a draft has none ---- */
t.check(M.orderTotal({ lines: plain.lines, charges: [], discount: 0, credit: null }) === 400000, 'a draft, with no notes, totals as before');

/* ---- what the customer owes, bill by bill ---- */
{
  const c = { id: 'C0001', name: 'Akello Hardware', qa: false, owes: 320000, debtLog: [] };
  const w = O.owingOf({ orders: [one], paymentAsks: [], settings: {} }, c, '2026-12-29');
  t.check(w.owes === 320000 && w.bills.length === 1, 'the customer\'s open bill reads 320,000, not 400,000');
}

/* ---- one rule, one place ---- */
const money = read('src/core/money.ts');
t.check((money.match(/o\.credited/g) || []).length === 1, 'credit notes are taken off in one place (orderTotal)');
t.check(/billedTotal\(x\.o\.get/.test(read('src/core/manager/supabase/rows.ts')) && /billedTotal\(o\)/.test(read('src/core/owner/supabase/rows.ts')),
  'the Manager\'s and the Owner\'s Sales invoiced start from the bill as billed, so a note is not taken off twice');

process.exit(t.done() ? 1 : 0);
