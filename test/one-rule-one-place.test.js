#!/usr/bin/env node
'use strict';
/*
 * One rule, one place (the whole-project review, step 9, first part): three rules two apps read differently.
 *   1. An order with nothing to come from a supplier leaves Checking for Packing, never Buying, whoever moves
 *      it (docs/spec/01-order-journey.md §5 Q3): the Buyer's last yes and the Manager's "Move it on" share
 *      one rule, src/core/supabase/stage.ts.
 *   2. A delivery the Manager gives a driver carries the driver's staff id, as the Store writes it, so the
 *      Store's "his stops", who is out, and the push's page all know him.
 *   3. Why credit is held reads the same on the Manager's row and on its sheet: the ask's own reason.
 *
 * Run: node test/one-rule-one-place.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('one rule one place');
const S = require(path.join(ROOT, 'src/core/supabase/stage.ts'));
const B = require(path.join(ROOT, 'src/core/buyer/supabase/order.ts'));
const J = require(path.join(ROOT, 'src/core/manager/jobs.ts'));

/* ---- 1. out of Checking ---- */
const shelf = { status: 'draft', items: [{ productId: 'P3', qty: 2, supplierId: '__stock__' }] };
const toBuy = { status: 'draft', items: [{ productId: 'P3', qty: 2, supplierId: '__stock__' }, { productId: 'P1', qty: 10, supplierId: 'S1' }] };
const cameIn = { status: 'draft', items: [{ productId: 'P1', qty: 10, supplierId: 'S1', receivedAt: '2026-12-29T08:00:00Z', receivedQty: 10 }] };
const noSupplier = { status: 'draft', items: [{ productId: 'P1', qty: 10, supplierId: '' }] };
t.check(S.stageAfter(shelf) === 'preparing', 'all from our shelf: Checking → Packing');
t.check(S.stageAfter(toBuy) === 'awaiting_goods', 'a line to come from a supplier: Checking → Buying');
t.check(S.stageAfter(cameIn) === 'preparing', 'bought in and already at the yard: Checking → Packing');
t.check(S.stageAfter(noSupplier) === 'preparing' && !S.awaitsGoods(noSupplier), 'a line with no supplier is not "to come" (the gate holds it; it is not Buying)');
t.check(S.stageAfter({ status: 'awaiting_goods', items: shelf.items }) === 'preparing' && S.stageAfter({ status: 'preparing', items: [] }) === 'pending_delivery'
  && S.stageAfter({ status: 'pending_delivery', items: [] }) === 'completed' && S.stageAfter({ status: 'completed', items: [] }) === null, 'every later stage moves one on, and Delivered has none');
const huntedOnly = { status: 'draft', items: [{ productId: 'P1', qty: 2, supplierId: '', clientWaits: { at: 1, via: 'sourcing' } }] };
const huntedAndShelf = { status: 'draft', items: [...huntedOnly.items, ...shelf.items] };
t.check(S.stageAfter(huntedOnly) === 'awaiting_goods', 'line-up A3-2: every line still hunted by Sourcing: Checking → Buying, never "New to pack" for goods nobody found');
t.check(S.stageAfter(huntedAndShelf) === 'awaiting_goods', 'a hunted line beside a shelf line: the order waits in Buying until all of it is there (A2-5)');
t.check(B.boughtIn === S.boughtIn && B.received === S.received && B.SHELF === S.SHELF, 'the Buyer uses the shared rule, not a copy');
t.check(!/const awaitsGoods = /.test(read('src/core/buyer/supabase/order.ts')), 'the Buyer keeps no "goods to come" of its own');
t.check(/const to = stageAfter\(q\) as string/.test(read('src/core/manager/supabase/jobs.ts')), 'the Manager\'s "Move it on" writes the shared rule\'s stage');
// The word on the Manager's button says where it will really go.
const line = (supplierId) => ({ idx: 0, name: 'x', unit: 'pc', qty: 1, cost: 1, price: 2, shopPrice: 2, markup: 0.2, supplierId, supplierName: '' });
t.check(J.nextStage({ stage: 'draft', invoiced: false, lines: [line('__stock__')] }) === 'preparing', 'the Manager\'s button says Packing for a shelf-only order');
t.check(J.nextStage({ stage: 'draft', invoiced: false, lines: [line('__stock__'), line('S1')] }) === 'awaiting_goods', 'and Buying when a supplier\'s line is on it');
t.check(J.nextStage({ stage: 'preparing', invoiced: false, lines: [line('S1')] }) === 'pending_delivery' && J.nextStage({ stage: 'pending_delivery', invoiced: true, lines: [] }) === null, 'later stages as before');

/* ---- 2. the driver the Manager gives a delivery to ---- */
const mw = read('src/core/manager/supabase/write.ts'), so = read('src/core/store/supabase/order.ts');
t.check(/o\.carrier = \{ kind: 'staff', staffId: String\(st\.id\), name:/.test(mw), 'the Manager writes the driver\'s staff id on the carrier');
t.check(/\.\.\.\(c\.staffId \? \{ staffId: c\.staffId \} : \{\}\)/.test(so), 'as the Store writes it');
const jobs = require(path.join(ROOT, 'src/core/store/load.ts'));
t.check(typeof jobs === 'object' && /o\.carrier\.staffId === id/.test(read('src/core/store/load.ts')), 'the Store finds a driver\'s run by that id');

/* ---- 3. why credit is held ---- */
t.check(/const why = c\.a\.why \|\| creditWhy\(cu, o, today, c\.b\.shop\.holdDays, out\);/.test(read('src/apps/manager/decide/kinds/credit.tsx')), 'the sheet shows the ask\'s own reason, the one the row shows');
t.check(/why: over \? 'limit' : old \? 'age' : 'nolimit'/.test(read('src/core/manager/supabase/asks.ts')), 'which follows the server: over the limit, then an old bill, then no limit set');

process.exit(t.done() ? 1 : 0);
