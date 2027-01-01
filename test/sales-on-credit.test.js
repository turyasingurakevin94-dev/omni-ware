#!/usr/bin/env node
'use strict';
/*
 * C5-3: a customer with a limit takes the goods unpaid (ow_money_hold, 0159), so Sales does not ask for the
 * money before they leave. Run: node test/sales-on-credit.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const t = createReporter('sales on credit');
const { onCredit, leavesUnpaid } = require(path.join(ROOT, 'src/core/owing.ts'));
const order = (x = {}) => ({ id: 1, customerId: 'c', stage: 'packing', paid: 0, lines: [{ qty: 1, price: 47700 }], charges: [], credit: null, credited: 0, invoiced: false, voided: false, cancelled: false, ...x });
const b = (limit, owes = 0) => ({ orders: [], customers: [{ id: 'c', owes, creditLimit: limit }] });
t.check(onCredit(b(500000), order()) && leavesUnpaid(b(500000), order()), 'a limit: it goes, and is paid later');
t.check(!onCredit(b(null), order()) && !onCredit(b(0), order()) && !leavesUnpaid(b(null), order()), 'no limit: paid before it leaves');
t.check(!onCredit(b(500000), order({ paid: 47700 })), 'paid already: nothing is on credit');
t.check(!onCredit(b(500000), order({ invoiced: true })) && !onCredit(b(500000), order({ cancelled: true })) && !onCredit(b(500000), order({ customerId: null })), 'billed, cancelled, or no customer: not this');
t.check(!onCredit(b(null, -60000), order()) && leavesUnpaid(b(null, -60000), order()), 'a deposit covers it without being credit');
for (const f of ['today/data.ts', 'orders/view.ts', 'orders/data.ts', 'sell/Placed.tsx']) t.check(/leavesUnpaid\(b, o\)/.test(read('src/apps/sales/' + f)), `${f} asks the one rule`);
process.exit(t.done() ? 1 : 0);
