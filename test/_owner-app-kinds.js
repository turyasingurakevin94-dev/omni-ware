'use strict';
/*
 * One line of every kind of decision (docs/audit/owner/handover.md §1, 1 to 37), in the words the shop's functions and
 * apps write it with (docs/audit/owner/evidence/log.md §1), for test/owner-app-db.test.js: who, task, words, and the rest.
 */
const ref = (table, id, more = {}) => ({ table, id, ...more });
const so = (id, more) => ref('saved_quotes', id, more);

/** [kind, who, task, what, { amount, ref, before, after }] */
module.exports = [
  [1, 'RUTH', 'price.approve', 'Set Iron sheet G28 at 46,000 for Kyaligonza & Sons', { amount: 1380000, ref: so(555, { line: 0 }), before: { price: 47500 }, after: { price: 46000, state: 'changed' } }],
  [1, 'RUTH', 'price.approve', 'Kyaligonza & Sons #0563: 1 given away (A broken packet)', { amount: 6000, ref: so(563), after: { givenAway: [{ name: 'Wall plugs', qty: 2, why: 'A broken packet' }] } }],
  [2, 'RUTH', 'markup.set', 'Markup changed on Wall plugs', { ref: ref('products', 'P6'), before: { wholesaleMarkupType: null, wholesaleMarkupValue: null }, after: { wholesaleMarkupType: 'percent', wholesaleMarkupValue: 30 } }],
  [3, 'RUTH', 'markup.set', "Shop's default markup changed", { ref: ref('app_settings', null, { key: 'defaultMarkup' }), before: { defaultMarkup: { wholesaleType: 'percent', wholesaleValue: 25 } }, after: { defaultMarkup: { wholesaleType: 'fixed', wholesaleValue: 2000 } } }],
  [4, 'RUTH', 'credit.set', 'Credit for Ggaba Stores: limit 3000000, terms 30 days', { ref: ref('customers', 'C2'), before: { credit_limit: 2000000, terms_days: 30 }, after: { credit_limit: 3000000, terms_days: 30 } }],
  [5, 'RUTH', 'credit.set', 'Credit hold line set', { ref: ref('app_settings', null, { key: 'creditHold' }), before: { creditHold: { on: true, days: 21 } }, after: { creditHold: { on: false, days: 21 } } }],
  [5, 'RUTH', 'team.limits', 'Time limits for each order stage changed', { ref: ref('app_settings', null, { key: 'orderStageLimits' }), before: { orderStageLimits: { draft: 120, preparing: 120 } }, after: { orderStageLimits: { draft: 120, preparing: 150 } } }],
  [6, 'RUTH', 'credit.release', 'Cash first: Mukono Roofing', { amount: 1287500, ref: so(553), after: { decision: 'cash' } }],
  [7, 'RUTH', 'debt.open', 'Opening balance for Lubowa Builders', { amount: 90000, ref: ref('customers', 'C4'), before: { debt: 0 }, after: { debt: 90000 } }],
  [8, 'RUTH', 'customer.edit', 'Kato Construction: place Ntinda → Bukoto', { ref: ref('customers', 'C1'), before: { place: 'Ntinda' }, after: { place: 'Bukoto' } }],
  [8, 'RUTH', 'customer.merge', 'Merged Ggaba Stores 2 (C9) into Ggaba Stores (C2)', { amount: 0, ref: ref('customers', 'C2', { merged: 'C9' }), before: { from: {}, into: {} }, after: { debt: 0 } }],
  [9, 'RUTH', 'invoice.void', 'Voided order #0544 for Kato Construction', { ref: so(544), before: { voided: false }, after: { voided: true, why: 'Entered twice' } }],
  [10, 'RUTH', 'order.cancel', "Kept order #0554 for Lubowa Builders: declined Grace's ask to cancel it — It is bought", { amount: 112500, ref: ref('cancel_asks', '00000000-0000-0000-0000-0000000000f9', { order: 554 }), before: { status: 'sent' }, after: { status: 'declined', note: 'It is bought' } }],
  [11, 'RUTH', 'credit_note.raise', 'Credit note CN-1 · 56,250 on INV-0547 for Lubowa Builders', { amount: 56250, ref: so(547, { creditNote: 'CN-1' }), before: { total: 93750 }, after: { total: 37500 } }],
  [12, 'RUTH', 'pick.settle', 'Billed what went on Kato Construction', { amount: 1710000, ref: so(550), before: [{ idx: 0, ordered: 40, picked: 36 }], after: { pick: 'went' } }],
  [13, 'RUTH', 'invoice.make', 'Invoiced INV-0547 for Lubowa Builders', { amount: 93750, ref: so(547), before: { invoiced: false }, after: { invoiced: true } }],
  [14, 'RUTH', 'agent.change', 'Answered Peter Sserwadda on Nansana Hardware', { amount: 510000, ref: so(560), after: { change: { state: 'agreed', lines: [{ name: 'Cement 50 kg', productId: 'P1', from: 20, to: 12 }] }, cancel: null } }],
  [15, 'RUTH', 'stock.writeoff', 'Wrote off 3 × Cement 50 kg · damaged', { amount: 102000, ref: ref('stock_reports', '00000000-0000-0000-0000-0000000000a1'), before: [{ key: 'P1', qty: 16 }], after: [{ key: 'P1', qty: 13 }] }],
  [16, 'RUTH', 'stock.correct', 'Count taken: Aisle 2 · Wall plugs 40 → 38', { amount: 6000, ref: ref('stock_counts', '00000000-0000-0000-0000-0000000000e1'), before: [{ name: 'Wall plugs', n: 40 }], after: [{ name: 'Wall plugs', n: 38 }] }],
  [17, 'RUTH', 'trip.difference', "Accepted the yard's count on trip TRIP-AA-1: 1 line(s) differ from the Buyer's", { amount: 28000, ref: ref('collection_trips', 'TRIP-AA-1'), before: [{ name: 'PVC pipe 4 in', gotQty: 12 }], after: [{ name: 'PVC pipe 4 in', yardQty: 11 }] }],
  [18, 'RUTH', 'restock.hold', 'Held restock: 200 × Wall plugs', { amount: 298500, ref: ref('restock_buys', '00000000-0000-0000-0000-0000000000b1'), before: { status: 'planned' }, after: { status: 'held' } }],
  [19, 'RUTH', 'goal.set', 'Goal for Grace Akello: 35,000,000 in sales, 1 Oct to 31 Oct 2026', { amount: 35000000, ref: ref('manager_notes', 77), before: { goals: [] }, after: { goal: { who: '00000000-0000-0000-0000-00000000000c', aim: 35000000, from: '2026-10-01', to: '2026-10-31' } } }],
  [20, 'RUTH', 'order.move', 'Moved #0550 from Packing to On the road', { ref: so(550), before: { status: 'preparing' }, after: { status: 'pending_delivery' } }],
  [20, 'RUTH', 'order.assign', 'Gave a trip to Hassan', { ref: ref('collection_trips', 'TRIP-CC-1'), before: { name: null }, after: { name: 'Hassan' } }],
  [20, 'RUTH', 'team.nudge', 'Nudged Musa about #0550: Is it packed?', { ref: so(550), after: { to: 'Musa' } }],
  [21, 'RUTH', 'chat.move', 'Ruth moved Lubowa Builders to Faith', { ref: ref('wa_conversations', 1), before: { name: 'Grace' }, after: { name: 'Faith' } }],
  [22, 'ESTHER', 'day.close', 'Closed · 2,000 short [cash] · 2026-10-15', { amount: -2000, ref: ref('cash_days', '2026-10-15'), after: { counts: { cash: 1 }, book: { cash: 1 }, gaps: [{ account: 'cash', amount: -2000 }] } }],
  [23, 'ESTHER', 'day.open', 'Opened 2026-10-15 again', { ref: ref('cash_days', '2026-10-15'), before: { closed: true } }],
  [24, 'ESTHER', 'payment.edit', 'Corrected · Lubowa Builders 276,000', { amount: 276000, ref: ref('cash_txns', 901), before: { amount: 276000, date: '2026-09-22', account: 'cash' }, after: { amount: 276000, date: '2026-09-23', account: 'cash' } }],
  [25, 'ESTHER', 'payment.edit', 'Refund given · 200,000 cash · #0545 voided', { amount: 200000, ref: ref('refunds_due', 1, { order: 545 }) }],
  [26, 'ESTHER', 'bill.pay', 'Paid Kiseka Steel 1,240,000 bank', { amount: 1240000, ref: ref('purchase_invoices', 701, { supplier: 'S2' }) }],
  [26, 'ESTHER', 'consign.settle', 'Settled Ndeeba Timber Works 40,000 for what sold, cash', { amount: 40000, ref: ref('suppliers', 'S6') }],
  [27, 'ESTHER', 'cash.expense', 'Fuel 40,000 cash · To Mukono', { amount: 40000, ref: ref('cash_txns', 1000) }],
  [27, 'ESTHER', 'cash.transfer', 'Moved 300,000: Cash → Bank — Change', { amount: 300000, ref: ref('cash_txns', 1001) }],
  [28, 'ESTHER', 'payroll.run', 'Paid wages: Joy Namata, October 2026 — 600,000', { amount: 600000, ref: ref('dues', 1) }],
  [28, 'ESTHER', 'agent.pay', 'Bonus paid · Peter Sserwadda 84,000 cash', { amount: 84000, ref: ref('agent_commission_claims', 7) }],
  [29, 'ESTHER', 'loan.edit', 'Repaid Centenary Bank 100,000 from bank', { amount: 100000, ref: ref('loans', 1) }],
  [29, 'ESTHER', 'asset.edit', 'Bought Scale (Machine) for 300,000 from bank, over 5 years', { amount: 300000, ref: ref('fixed_assets', 1) }],
  [30, 'ESTHER', 'trip.cash', "Counted a trip's cash · Denis · given 1,500,000, paid 1,318,000, back 182,000 — agrees", { amount: 182000, ref: ref('collection_trips', 'TRIP-BB-1'), after: { counted: 182000, diff: 0 } }],
  [31, 'MOSES', 'price.confirm', 'Y12 rebar 12 m at Kiseka Steel: 42,000 → 52,000', { amount: 52000, ref: ref('prices', 2), before: { wholesale: 42000 }, after: { wholesale: 52000 } }],
  [32, 'MOSES', 'price.confirm', 'Prices Sourcing confirms a day set to 8', { ref: ref('app_settings', null, { key: 'priceReview' }), before: { priceReview: { perDay: 6 } }, after: { priceReview: { perDay: 8 } } }],
  [33, 'MOSES', 'product.edit', 'Listed “Door hinge” from 2 suppliers', { amount: 3000, ref: ref('products', 'P9'), after: { name: 'Door hinge' } }],
  [34, 'MOSES', 'supplier.edit', 'Merged “Kiseka 2” into “Kiseka Steel”: one supplier, two records', { ref: ref('suppliers', 'S2'), before: { id: 'S9', name: 'Kiseka 2' }, after: { prices: 3 } }],
  [35, 'DENIS', 'price.confirm', 'Price paid on trip TRIP-AA-1 (wholesale): 28000 → 28500', { amount: 28500, ref: ref('prices', 3), before: { wholesale: 28000 }, after: { wholesale: 28500, how: 'trip' } }],
  [36, 'GRACE', 'counter.sell', 'Sold over the counter INV-0564 to Kyaligonza & Sons · 400,000 cash', { amount: 400000, ref: so(564), before: {}, after: { paid: 400000 } }],
  [37, 'GRACE', 'promise.record', 'Promise to pay 200,000 on 2026-10-30', { amount: 200000, ref: ref('customers', 'C1', { promise: 1 }), after: { on: '2026-10-30', why: 'Paid on Friday' } }],
];
