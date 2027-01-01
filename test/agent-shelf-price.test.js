#!/usr/bin/env node
'use strict';
/*
 * An agent's order takes from the shelf first, and the shelf is priced as
 * the shop prices it: the shop's markups apply, and the agent's discount
 * (a share of that margin, never below cost) is the only difference.
 * Kevin, 1 Jan 2027. Seen live before this: the agent paid 45,000 (cost)
 * for a hose Sales sells at 47,700, and it was bought in with 15 free on
 * the shelf (#0698).
 *
 * The rule lives in two edge functions, which cannot share a file:
 * agent-catalog SHOWS the price and agent-submit-order CHARGES it. This
 * runs the real source of both and fails if their copies differ.
 *
 * Run: node test/agent-shelf-price.test.js   (or: npm test)
 */
const esbuild = require('esbuild');
const { read, extractFunction, createReporter } = require('./_extract');

const t = createReporter('agent shelf price');
const FILES = { catalog: 'supabase/functions/agent-catalog/index.ts', submit: 'supabase/functions/agent-submit-order/index.ts' };
const SHARED = ['stockMarkupRule', 'shelfFloorPrice', 'unitKey', 'shelfQtyOf', 'shelfBook', 'pricedLine'];
const EXPORTS = ['pricedLine', 'shelfFloorPrice', 'computeFloorPrice', 'buildFloorPriceLadder'];

function load(rel) {
  const js = esbuild.transformSync(read(rel), { loader: 'ts' }).code;
  const head = js.slice(0, js.indexOf('Deno.serve(')).split('\n').filter((l) => !/^import /.test(l)).join('\n');
  const Deno = { env: { get: () => '' } };
  const names = EXPORTS.filter((n) => new RegExp('function ' + n + '\\(').test(head));
  return new Function('Deno', 'createClient', head + '\nreturn {' + names.join(',') + '};')(Deno, () => ({}));
}

/* ---------- 1. one rule, two copies, word for word -------------------- */
const src = { catalog: read(FILES.catalog), submit: read(FILES.submit) };
for (const name of SHARED) {
  let a = '', b = '';
  try { a = extractFunction(src.catalog, name, 'agent-catalog'); b = extractFunction(src.submit, name, 'agent-submit-order'); } catch (e) { /* reported below */ }
  t.check(a && a === b, `${name} is the same in agent-catalog and agent-submit-order`);
}

/* ---------- 2. what it charges ----------------------------------------- */
const hose = { id: 'P1', variants: [{}], wholesale_markup_value: 0, retail_markup_value: 0 };
const row = { product_id: 'P1', variant_idx: '0', supplier_id: 'S1', retail: 45000, wholesale: null, pack_qty: 0, unit: 'Roll', pack_unit: '' };
const shop = { wholesaleType: 'percent', wholesaleValue: 6, retailType: 'percent', retailValue: 0 };
const book = (have, open = [], lot = 45000) => ({ have: new Map([['P1::0', have]]), lot: new Map(lot ? [['P1::0', lot]] : []), spoken: new Map(), open });

for (const [who, rel] of Object.entries(FILES)) {
  let f = null, err = null;
  try { f = load(rel); } catch (e) { err = e; }
  t.check(f && typeof f.pricedLine === 'function', `${who}: pricedLine loads${err ? ' (' + err.message + ')' : ''}`);
  if (!f || !f.pricedLine) continue;
  const at = (b, qty, dw = 0, dr = 0, p = hose, d = shop) => f.pricedLine(b, p, [row], row, qty, dw, dr, d);

  let r = at(book(10), 2);
  t.check(r.fromShelf && r.priced.floorPrice === 47700 && r.priced.cost === 45000, `${who}: on the shelf, no agent discount: the shop's price, 47,700 (got ${r.priced && r.priced.floorPrice})`);
  r = at(book(10), 2, 50, 50);
  t.check(r.priced.floorPrice === 46350, `${who}: half the margin to the agent: 46,350 (got ${r.priced.floorPrice})`);
  r = at(book(10), 2, 100, 100);
  t.check(r.priced.floorPrice === 45000, `${who}: all the margin to the agent: cost, 45,000`);
  r = at(book(10), 2, 150, 150);
  t.check(r.priced.floorPrice === 45000, `${who}: never below cost, whatever share is on file`);
  r = at(book(1), 2);
  t.check(!r.fromShelf && r.priced.floorPrice === 47700 && r.priced.cost === 45000, `${who}: the shelf cannot cover it all: bought in, at the shop's price for an item it holds (got ${r.priced.floorPrice})`);
  r = f.pricedLine(book(1, [], 40000), hose, [row], row, 2, 0, 0, shop);
  t.check(!r.fromShelf && r.priced.floorPrice === 45000, `${who}: and never below what that line costs to buy (old stock at 40,000, the supplier now 45,000)`);
  r = at(book(3, [{ id: 9, items: [{ productId: 'P1', variantIdx: 0, qty: 2, unit: 'Roll', supplierId: '__stock__' }] }]), 2);
  t.check(!r.fromShelf, `${who}: stock another open order already has is not taken twice`);
  r = at(book(3, [{ id: 9, items: [{ productId: 'P1', variantIdx: 0, qty: 2, unit: 'Roll', supplierId: 'S1' }] }]), 2);
  t.check(r.fromShelf, `${who}: an open order that is being bought in takes nothing from the shelf`);
  r = at(book(3, [{ id: 9, items: [{ productId: 'P1', variantIdx: 0, qty: 2, unit: 'Roll', supplierId: 'S1', receivedQty: 2 }] }]), 2);
  t.check(!r.fromShelf, `${who}: goods bought in for another order and received are not free to sell (they leave the books at the bill)`);
  r = at(null, 2);
  t.check(!r.fromShelf && r.priced.floorPrice === 45000, `${who}: the shelf could not be read: the supplier, as before`);
  r = at({ have: new Map(), lot: new Map(), spoken: new Map(), open: [] }, 2);
  t.check(!r.fromShelf, `${who}: an item never counted is not on the shelf`);
  r = at(book(10), 2, 0, 0, { ...hose, stock_retail_markup_type: 'percent', stock_retail_markup_value: 10 });
  t.check(r.priced.floorPrice === 49500 && r.priced.tier === 'retail', `${who}: the shelf's own markup comes first: 49,500 (got ${r.priced.floorPrice})`);
  r = at(book(10), 2, 0, 0, hose, null);
  t.check(r.fromShelf && r.priced.floorPrice === 45000, `${who}: no markup anywhere: cost, and still from the shelf`);
  r = at(book(10), 2, 0, 0, hose, { wholesaleType: 'fixed', wholesaleValue: 10000 });
  t.check(r.fromShelf && r.priced.floorPrice === 45000, `${who}: a carton's markup in shillings with no carton size is no price: the supplier's figure`);
  r = at(book(10, [], 0), 2);
  t.check(r.fromShelf && r.priced.floorPrice === 45000 && r.lot == null, `${who}: shelf stock with no cost on file is priced from the supplier`);

  if (f.buildFloorPriceLadder) {
    const l = f.buildFloorPriceLadder(hose, row, 0, 0, shop, book(5), [row]);
    t.check(l.length === 2 && l[0].minQty === 1 && l[0].unitPrice === 47700 && l[1].minQty === 6 && l[1].unitPrice === 47700,
      `${who}: the price ladder has a rung where the shelf runs out, at the same shop's price (got ${JSON.stringify(l)})`);
    const l0 = f.buildFloorPriceLadder(hose, row, 0, 0, shop);
    t.check(l0.length === 1 && l0[0].unitPrice === 45000, `${who}: with no shelf the ladder is the supplier's, as before`);
  }
}

/* ---------- 3. the order line carries it -------------------------------- */
const code = src.submit;
t.check(/const line = pricedLine\(shelf, product, rowsForItem, best/.test(code), 'submit prices every new line through pricedLine');
t.check(/supplierId: fromShelf \? "__stock__" : best\.supplier_id/.test(code), 'a shelf line is saved as our stock');
t.check(/sellPrice: priced\.floorPrice/.test(code), 'what the shop is owed is the price it worked out');
t.check(!/The agent's price is untouched/.test(code), 'the old rule (shelf line at the supplier\'s price) is gone');

t.done();
