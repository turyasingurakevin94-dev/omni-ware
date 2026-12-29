#!/usr/bin/env node
'use strict';
/*
 * A price answer that could not update the supplier's price list says so (the whole-project review, BUY-5;
 * docs/spec/08-what-we-leave-behind.md, the Buyer). The answer on the order stands, as before; what changed
 * is that the Buyer is told, as the old app told them in a toast, instead of nothing at all.
 *
 * It reads the built buyer.html for the words.
 *
 * Run: node test/buyer-list-missed.test.js
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const { FakeDB } = require('./_fake-supabase');
const t = createReporter('buyer list missed');
const W = require(path.join(ROOT, 'src/core/buyer/supabase/write.ts'));

const NOW = Date.parse('2026-10-17T09:00:00Z'), S = { userId: 'u', shopId: 'shop', shopName: 'Mukasa Hardware', role: 'buyer', name: 'Denis' };
const raw = () => ({
  session: S, now: NOW, members: [], staff: [], agents: [], trips: [], handoffs: [], restock: [], keep: { pay: {}, off: [] },
  suppliers: [{ id: 's1', name: 'Kiseka Steel', phone: '', location: 'Kiseka' }],
  products: [{ id: 'p1', name: 'Black screws', variants: Array.from({ length: 8 }, (_, i) => ({ combo: { size: String(i) } })), wholesale_markup_type: 'fixed', wholesale_markup_value: 10000 }],
  prices: [{ id: 1, shop_id: 'shop', product_id: 'p1', variant_idx: '7', supplier_id: 's1', wholesale: 11000, retail: null, unit: 'Box', pack_unit: 'Ctn', pack_qty: 20, date: '2026-10-01', tiers: [] }],
  quotes: [{ id: 561, shop_id: 'shop', status: 'draft', voided: false, client_name: 'Sample Stores', payload: { createdAt: new Date(NOW).toISOString(),
    supplierConfirms: { s1: { state: 'pending', askedAt: NOW - 1000 } },
    items: [{ lineId: 'a', productId: 'p1', variantIdx: 5, productName: 'Black screws 6', qty: 20, unit: '', price: 0, sellPrice: null, priceBy: 'g', priceNote: 'nocost', priceAsk: true, supplierId: 's1', supplierName: 'Kiseka Steel' }] } }],
});
const ANSWER = [{ orderId: 561, key: 'a', cost: 11000, size: { unit: 'Box', packUnit: 'Ctn', packQty: 20 } }];
function db(r) {
  const d = new FakeDB({ rpcs: {} }); d.tables = { saved_quotes: r.quotes, prices: r.prices };
  d.rpcs.next_row_id_blocks = (a) => ({ [a.p_kinds[0]]: 9 });
  ['ow_patch_order', 'patch_order'].forEach((n) => { d.rpcs[n] = (a) => { const q = d.tables.saved_quotes[0]; q.payload = { ...q.payload, ...(a.p_patch || a.p_payload || {}) }; (a.p_drop || []).forEach((k) => delete q.payload[k]); return true; }; });
  return d;
}

(async () => {
  t.check(W.takeListMissed() === 0, 'nothing missed to start with');

  /* ---- the list takes it: nothing to say ---- */
  let r = raw(), d = db(r);
  await W.answerPrice(d.client('buyer'), S, r, 's1', ANSWER, NOW);
  t.check(d.tables.saved_quotes[0].payload.items[0].price === 11000, 'the answer is on the order');
  t.check(d.tables.prices.some((p) => String(p.variant_idx) === '5'), 'and on the list');
  t.check(W.takeListMissed() === 0, 'so nothing is said');

  /* ---- the list refuses: the answer stands, and it is counted once ---- */
  r = raw(); d = db(r);
  d.hooks.push(async (op) => (op.table === 'prices' && op.kind !== 'select' ? { error: { message: 'permission denied for table prices', code: '42501' } } : undefined));
  let threw = null;
  try { await W.answerPrice(d.client('buyer'), S, r, 's1', ANSWER, NOW); } catch (e) { threw = e.message; }
  t.check(threw === null, `a list that cannot be written does not undo the answer${threw ? ' — ' + threw : ''}`);
  t.check(d.tables.saved_quotes[0].payload.items[0].price === 11000, 'the answer is still on the order');
  t.check(!d.tables.prices.some((p) => String(p.variant_idx) === '5'), 'the list has no new row');
  t.check(W.takeListMissed() === 1, 'the miss is counted');
  t.check(W.takeListMissed() === 0, 'and told once, not again');

  /* ---- the app says it, after a write and after a re-send ---- */
  const store = read('src/apps/buyer/shell/store.ts');
  t.check((store.match(/sayListMissed\(\);/g) || []).length === 2 && /if \(takeListMissed\(\) > 0\) toast\.show\('Price list not updated', \{ kind: 'warn'/.test(store), 'the Buyer app says "Price list not updated" after a write and after kept writes are sent');
  t.check(/Price list not updated/.test(read('buyer.html')) , 'the built page carries the words');

  process.exit(t.done() ? 1 : 0);
})();
