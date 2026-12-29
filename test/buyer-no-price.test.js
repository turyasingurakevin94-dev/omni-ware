#!/usr/bin/env node
'use strict';
/*
 * No price yet (board docs/canvas/buyer/R3NoPrice; Kevin, 28 Dec 2026): a size that is not on the price list
 * never shows another size's price; the Buyer asks, types what a unit costs and the carton size, and both go
 * on the line and on the list. The rules, the write on a fake Supabase, then the built page at 360 × 780.
 *
 * Run: node test/buyer-no-price.test.js
 * It reads the built buyer.html in a browser.
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const { FakeDB } = require('./_fake-supabase');
const t = createReporter('buyer no price');
const src = (f) => require(path.join(ROOT, f));
const N = src('src/core/buyer/noprice.ts'), R = src('src/core/buyer/rules.ts'), O = src('src/apps/buyer/orders/rules.ts');
const W = src('src/core/buyer/supabase/write.ts'), { booksOf } = src('src/core/buyer/supabase/rows.ts');
const { unitWord } = src('src/apps/buyer/today/rules.ts');
const eq = (a, b, say) => t.check(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(b) ? say : `${say} · got ${JSON.stringify(a)}`);

const NOW = Date.parse('2026-10-17T09:00:00Z'), S = { userId: 'u', shopId: 'shop', shopName: 'Mukasa Hardware', role: 'buyer', name: 'Denis' };
const price = (id, vi, w, pq) => ({ id, shop_id: 'shop', product_id: 'p1', variant_idx: String(vi), supplier_id: 's1', wholesale: w, retail: null, unit: 'Box', pack_unit: 'Ctn', pack_qty: pq, date: '2026-10-17', tiers: [], out_of_stock: false });
const item = (more) => ({ lineId: 'a', productId: 'p1', variantIdx: 5, productName: 'Black screws 6', qty: 20, unit: '', price: 0, sellPrice: null, priceBy: 'g', priceNote: 'nocost', priceAsk: true, supplierId: '', ...more });
const raw = (it, more = {}) => ({
  session: S, now: NOW, members: [], staff: [], agents: [], trips: [], handoffs: [], restock: [], keep: { pay: {}, off: [] },
  suppliers: [{ id: 's1', name: 'Kiseka Steel', phone: '0752330118', location: 'Kiseka' }],
  products: [{ id: 'p1', name: 'Black screws', variants: Array.from({ length: 15 }, (_, i) => ({ combo: { size: String(i) } })), wholesale_markup_type: 'fixed', wholesale_markup_value: 10000 }],
  prices: [price(1, 14, 11000, 20), price(2, 10, 11250, 16), price(3, 6, 15400, 12)],
  quotes: [{ id: 561, shop_id: 'shop', status: 'draft', voided: false, client_name: 'Ggaba Stores', payload: { createdAt: new Date(NOW).toISOString(), items: [it], ...more } }],
});
const db = (r) => { const d = new FakeDB({ rpcs: {} }); d.tables = { saved_quotes: r.quotes, prices: r.prices }; return d; };

(async () => {
  /* ---- the rules ---- */
  let r = raw(item()), b = booksOf(r), l = b.orders[0].lines[0];
  let alt = O.nextSupplier(b, l, NOW);
  t.check(alt && alt.supplier.id === 's1' && alt.price === null, 'who sells its other sizes is offered, with no price');
  eq(N.sizesOf(b, l), { unit: 'Box', packUnit: 'Ctn', packs: [12, 16, 20] }, 'the unit and the carton sizes come from the other sizes');
  t.check(O.listPrice(b, l, 's1') === null, 'another size is never this one\'s list price');
  r.prices.push(price(4, 5, 12000, 20)); b = booksOf(r);
  eq(O.nextSupplier(b, b.orders[0].lines[0], NOW).price.price, 12000, 'its own size on the list: that price, as before');
  eq([unitWord(20, 'box'), unitWord(1, 'box'), unitWord(20, 'bag'), unitWord(20, 'pcs')], ['boxes', 'box', 'bags', 'pcs'], '20 boxes, not boxs');
  const msg = R.askMessage(b.suppliers[0], [{ name: 'Screws', qty: 20, unit: 'box', cost: 0 }], 'Mukasa');
  t.check(/What is your price for 1, and how many come in a carton\?/.test(msg) && !/same price/.test(msg), 'the message asks the price and the carton, never "at the same price"');
  t.check(/same price\?/.test(R.askMessage(b.suppliers[0], [{ name: 'Nails', qty: 5, unit: 'kg', cost: 5000 }], 'Mukasa')), 'a line with a price is asked as before');

  /* ---- the write ---- */
  const asked = { supplierConfirms: { s1: { state: 'pending', askedAt: NOW - 1000 } } };
  r = raw(item({ supplierId: 's1', supplierName: 'Kiseka Steel' }), asked);
  let d = db(r), sb = d.client('buyer');
  const rpc = {};
  d.rpcs.next_row_id_blocks = (a) => ({ [a.p_kinds[0]]: 9 });
  ['ow_patch_order', 'patch_order'].forEach((n) => { d.rpcs[n] = (a) => { rpc.args = a; const q = d.tables.saved_quotes[0]; const patch = a.p_patch || a.p_payload || {}; q.payload = { ...q.payload, ...patch }; (a.p_drop || []).forEach((k) => delete q.payload[k]); if (a.p_status) q.status = a.p_status; return q; }; });
  let refused = null;
  try { await W.answer(sb, S, r, 's1', 'confirmed', NOW); } catch (e) { refused = e.message; }
  eq(refused, 'Type their price first', 'a yes on a line with no price is refused');
  await W.answerPrice(sb, S, r, 's1', [{ orderId: 561, key: 'a', cost: 11000, size: { unit: 'Box', packUnit: 'Ctn', packQty: 20 } }], NOW);
  let it = d.tables.saved_quotes[0].payload.items[0];
  eq([it.price, it.unit, it.packUnit, it.packQty], [11000, 'Box', 'Ctn', 20], 'the line has its cost, unit and carton');
  const row = d.tables.prices.find((p) => String(p.variant_idx) === '5');
  t.check(row && row.id === 9 && row.wholesale === 11000 && row.retail === null && row.pack_qty === 20 && row.supplier_id === 's1' && row.unit === 'Box', `the size is on the list, by the carton (got ${JSON.stringify(row)})`);
  eq(d.tables.prices.length, 4, 'one row, and the other sizes are untouched');
  d.tables.saved_quotes[0].status = 'draft'; // the server's gate holds it: the Manager's price is still to come (0119)
  await W.undoAnswer(sb, S, { ...r, quotes: d.tables.saved_quotes }, 's1', NOW);
  it = d.tables.saved_quotes[0].payload.items[0];
  t.check(it.price === 0 && it.packQty === undefined, 'Undo: no price again');
  r = raw(item({ supplierId: 's1', qty: 5 }), asked); d.tables.saved_quotes = r.quotes; d.tables.prices = r.prices;
  await W.answerPrice(sb, S, r, 's1', [{ orderId: 561, key: 'a', cost: 12000, size: { unit: 'Box', packUnit: 'Ctn', packQty: 20 } }], NOW);
  const few = d.tables.prices.find((p) => String(p.variant_idx) === '5');
  t.check(few && few.retail === 12000 && few.wholesale === null, 'under a carton: it is the price for one, so the list never says "cartons only"');

  /* ---- the built page ---- */
  let chromium; try { ({ chromium } = require('playwright')); } catch (_e) { console.log('skip   - playwright is not installed'); process.exit(t.done() ? 1 : 0); }
  const br = await chromium.launch();
  const open = async (q) => {
    const p = await (await br.newContext({ viewport: { width: 360, height: 780 } })).newPage(); p.errs = [];
    p.on('pageerror', (e) => p.errs.push(e.message));
    await p.addInitScript(() => { window.sent = []; window.open = (u) => { window.sent.push(decodeURIComponent(u)); return null; }; });
// reads the built buyer.html (retire-list)
    await p.goto('file://' + path.join(ROOT, 'buyer.html') + q); await p.waitForTimeout(900); return p;
  };
  const text = async (p) => (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
  const shot = (p, n) => p.screenshot({ path: path.join(require('os').tmpdir(), `buyer-noprice-${n}.png`) });
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > 361);
  {
    // The push that a price is wanted (0201), tapped: that item's Pick sheet, over its order.
    const q = await open('?demo&state=noprice&push=price.find&table=saved_quotes&id=561&line=L0');
    const y = await text(q); await shot(q, 'push');
    t.check(/Black screws/i.test(y) && /No price yet/.test(y) && /#0561/.test(y) && !q.errs.length, 'price.find tapped: the item is open, ready to ask');
    await q.close();
  }
  const p = await open('?demo&state=noprice');
  await p.getByRole('button', { name: /Black screws.*pick/i }).first().click(); await p.waitForTimeout(500);
  let x = await text(p); await shot(p, '1');
  t.check(/Kiseka Steel No price yet/.test(x) && /\? a box \? in a carton/.test(x) && /20 boxes/.test(x) && !/11,000/.test(x), 'the sheet: No price yet, two question marks, no other size\'s price');
  await p.getByRole('button', { name: 'Ask Kiseka Steel, no price yet' }).click(); await p.waitForTimeout(1200);
  t.check(/how many come in a carton/.test((await p.evaluate(() => window.sent)).join()), 'the WhatsApp message asks for both');
  await p.getByRole('button', { name: /^Asked/ }).first().click(); await p.waitForTimeout(600);
  x = await text(p); await shot(p, '2');
  t.check(/No price yet/.test(x) && /Type price Not found/.test(x) && !/Yes · same/.test(x), 'Replies: Type price, and no "Yes · same"');
  await p.getByRole('button', { name: /^Type price/ }).click(); await p.waitForTimeout(500); await shot(p, '3');
  t.check(await p.evaluate(() => /Black screws/.test(document.activeElement.getAttribute('aria-label') || '')), 'the line with no price is first, ready to type');
  const btn = (n) => p.getByRole('button', { name: n, exact: true });
  t.check(await btn('Type their price').isDisabled(), 'nothing typed: the button says so and waits');
  await p.getByLabel(/^New price for Black screws/).fill('11000'); await p.waitForTimeout(200);
  t.check(await btn('Pick the carton size').isDisabled(), 'a price and no carton: it says what is missing');
  await btn('Other').click(); await p.getByLabel(/another number/).fill('24'); await p.waitForTimeout(200); await shot(p, '9');
  t.check(/1 carton 264,000/.test(await text(p)) && await btn('Save').isEnabled(), 'Other: any number');
  await btn('No carton').click(); await p.waitForTimeout(150);
  t.check(await btn('Save').isEnabled() && !/264,000/.test(await text(p)), 'No carton is an answer too');
  await btn('20').click(); await p.waitForTimeout(200); await shot(p, '4');
  t.check(/1 carton 220,000/.test(await text(p)) && !(await wide(p)), '20 in a carton: 220,000, nothing wider than the phone');
  await btn('Save').click(); await p.waitForTimeout(900);
  x = await text(p); await shot(p, '6');
  t.check(/Found/.test(x) && /11,000 a box 20 in a carton On the price list now/.test(x) && /Grace sees: Buying/.test(x), `saved: the price, the carton, on the list (${x.slice(0, 160)})`);
  await p.getByRole('button', { name: /^Undo/ }).click(); await p.waitForTimeout(700);
  t.check(/No price yet/.test(await text(p)), 'Undo: No price yet again');
  eq(p.errs, [], 'no errors on the page');
  await br.close();
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
