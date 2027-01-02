#!/usr/bin/env node
'use strict';
/*
 * The Manager's "All decided" (src/core/manager/answers.ts, src/core/decided.ts): one decision, one row. The log writes a
 * line per side effect (a void: 4, a return: 3); the page showed every one, in the log's own sentences (Kevin, 1 Jan 2027).
 *
 * Run: node test/manager-answers.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const t = createReporter('manager answers');
const A = require(path.join(ROOT, 'src/core/manager/answers.ts')), { managerDemo } = require(path.join(ROOT, 'src/core/manager/demo/index.ts'));

let n = 0;
const line = (act, task, what, ref, x = {}) => ({ id: (n += 1), act_id: act, task, what, ref, role: 'manager', by: 'u1', amount: null, at: 1000 - n, after: null, ...x });
const names = { customer: (id) => ({ C1: 'Ggaba Stores' })[id] || '', order: (id) => ({ 551: 'Lubowa Builders', 548: 'Kato Construction' })[id] || '' };
const rows = (log) => A.answersOf(log, names, (r) => r.at).map((d) => A.rowOf(d, { orders: [], team: [] })).map((r) => [r.no, r.name, r.word, r.more, r.fig]);
const same = (log, want, says) => t.check(JSON.stringify(rows(log)) === JSON.stringify(want), `${says} (got ${JSON.stringify(rows(log))})`);

same([
  line('a', 'invoice.void', 'Put back on the shelf from a void: 2 × Garden hose — 30 m · Voided — INV-0551', { table: 'stock_log', order: 551 }, { amount: 90000 }),
  line('a', 'invoice.void', 'Voided 0 supplier bill(s) raised by order #551; kept 1 with money paid', { table: 'purchase_invoices', quote_id: 551 }),
  line('a', 'invoice.void', "Accepted Esther Auma's ask to void order #551", { table: 'invoice_asks', quote_id: 551 }, { amount: 95400 }),
  line('a', 'invoice.void', 'Voided order #551 for Lubowa Builders', { table: 'saved_quotes', id: 551 }, { amount: 95400 }),
], [['#0551', 'Lubowa Builders', 'Voided', 'Esther asked', 95400]], 'a void is one row, whatever line comes first');
same([
  line('b', 'credit_note.raise', 'Took back on a return: 1 × Garden hose · Returned — CN-0005 on INV-0548', { table: 'stock_log', order: 548 }, { amount: 45000 }),
  line('b', 'credit_note.raise', "Accepted Musa Kiggundu's ask to raise a credit note on order #548", { table: 'invoice_asks', quote_id: 548 }, { amount: 46000 }),
  line('b', 'credit_note.raise', 'Credit note CN-0005 · 46,000 on INV-0548 for Kato Construction · 24,000 to refund', { table: 'saved_quotes', id: 548, creditNote: 5 }, { amount: 46000 }),
], [['#0548', 'Kato Construction', 'Credit note', 'Musa asked', 46000]], 'a return is one row, at the credit note\'s figure, not the shelf\'s');
same([line('bb', 'credit_note.raise', "Declined Musa Kiggundu's ask to raise a credit note on order #548", { table: 'invoice_asks', quote_id: 548 }, { amount: 46000 })],
  [['#0548', 'Kato Construction', 'Kept as sold', 'Musa asked', null]], 'a refused return never reads as a credit given (E-4-14)');
same([line('c', 'credit.set', 'Credit for Ggaba Stores: limit 1000000, terms 14 days', { table: 'customers', id: 'C1' }, { amount: 1000000, after: { credit_limit: 1000000, terms_days: 14 } })],
  [['', 'Ggaba Stores', 'Credit limit', '14 days', 1000000]], 'a limit reads as money, not 1000000');
same([line('d', 'stock.correct', 'Count taken: Aisle R · Hand tools · Hacksaw frame 12 in 0 → 10, Claw hammer 16 oz 0 → 10', { table: 'stock_counts', id: 'x' }, { amount: 665000, after: [{}, {}] })],
  [['', 'Aisle R · Hand tools', 'Count taken', '2 items', 665000]], 'a count names its aisle, not every item');
same([line('e', 'pick.settle', 'Billed the full quantity on Walk-in', { table: 'saved_quotes', id: 9 }, { amount: 622750 })], [['#0009', 'Walk-in', 'Packed short', 'billed in full', 622750]], 'an order the books no longer hold is named from the sentence');
same([line('f', 'price.approve', 'Approved Camera at 170,000 for Walk-in', { table: 'saved_quotes', id: 9, line: 0 }, { amount: 170000 })], [['#0009', 'Walk-in', 'Price approved', 'Camera', 170000]], 'a price says which item');
same([line('g', 'invoice.make', 'Billed INV-0551 for Lubowa Builders, 24 hours after delivery', { table: 'saved_quotes', id: 551 }, { role: 'auto', by: null, amount: 95400 })], [['#0551', 'Lubowa Builders', 'Billed itself', '', 95400]], 'the run\'s own bill says it billed itself');
same([line('h', 'order.cancel', "Kept order #0604 for Kato Construction: declined Grace Akello's ask to cancel it", { table: 'cancel_asks', id: 'z', quote_id: 604 })], [['#0604', 'Kato Construction', 'Kept', 'Grace asked', null]], 'a kept order is not called Cancelled');
same([line('i', 'order.move', 'Moved #0612 from Buying to Packing', { table: 'saved_quotes', id: 551 })], [['#0551', 'Lubowa Builders', 'Moved on', 'Buying → Packing', null]], 'a move says from and to');
t.check(rows([line(null, 'invoice.make', 'Billed INV-0001 for A', { table: 'saved_quotes', id: 1 }), line(null, 'invoice.make', 'Billed INV-0002 for B', { table: 'saved_quotes', id: 2 })]).length === 2, 'two orders stay two rows');

{
  const b = managerDemo('?demo&at=1000', { instant: true }).day, rs = b.done.map((d) => A.rowOf(d, b));
  t.check(rs.length > 0 && rs.every((r) => r.name && (r.word || r.more)), `the sample shop's answers draw the same way (${JSON.stringify(rs.map((r) => [r.no, r.name, r.word, r.more, r.fig]))})`);
}
process.exit(t.done() ? 1 : 0);
