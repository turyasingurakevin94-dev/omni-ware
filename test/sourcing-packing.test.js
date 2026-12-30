'use strict';
/* What a price seen at a rival shop is for (src/core/sourcing/packing.ts), and what is written to the books. */
const path = require('path'), os = require('os'), fs = require('fs'), assert = require('assert');
const esbuild = require('esbuild');
(async () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pack-')), 'x.cjs');
  await esbuild.build({ stdin: { contents: "export * from './src/core/sourcing/packing.ts'; export { capture, list, pricesIn, priceFor } from './src/core/sourcing/supabase/write.ts'; export { booksOf, askOf } from './src/core/sourcing/supabase/rows.ts'; export * from './src/core/sourcing/sizes.ts';", resolveDir: path.join(__dirname, '..'), loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', outfile: out, logLevel: 'error' });
  const m = require(out);
  assert.deepStrictEqual(m.perOf(60000, 'Ctn', 24, 'Pcs'), { price: 2500, unit: 'Pcs', packUnit: 'Ctn', packQty: 24, forPack: true, said: 60000 });
  assert.strictEqual(m.perOf(60000, 'Pcs', 24, 'Pcs'), null);
  assert.strictEqual(m.perOf(60000, 'Ctn', 24, '').unit, 'Pcs');
  assert.deepStrictEqual(m.perOf(60000, 'Drum', 0, ''), { price: 60000, unit: 'Drum', packUnit: '', packQty: 0, forPack: false, said: 60000 });
  const units = ['Pcs', 'Ctn', 'Kg', 'Box', 'Sets', 'Jerrycans'];
  assert.deepStrictEqual(['carton', ' CTN', 'pieces', 'boxes', 'set', 'jerrycan', 'drum', ''].map((w) => m.unitWord(w, units)), ['Ctn', 'Ctn', 'Pcs', 'Box', 'Sets', 'Jerrycans', 'Drum', '']);
  assert(m.sameUnit('glass', 'glass') && m.oneWord('Boxes') === 'box' && m.unitList([]).includes('Ctn') && m.unitList(units) === units);
  assert.strictEqual(m.perOf(60000, '', 0, 'Pcs'), null);
  assert.strictEqual(m.perOf(9000, 'Kg', 0, 'Pcs').price, 9000);
  assert(m.sameUnit('', 'pc') && m.sameUnit('Pcs', 'pc') && m.sameUnit('Kg', 'kg') && !m.sameUnit('Kg', 'pc'));
  let row = null;
  const sb = { from: () => ({ insert: (r) => { row = r; return Promise.resolve({ data: null, error: null }); } }) };
  const per = m.perOf(60000, 'Ctn', 24, 'Pcs'), raw = { suppliers: [{ id: 'S7', name: 'Mukwano Hardware', phone: '', location: '' }] };
  const heard = (x) => ({ words: 'Elephant King', qty: null, unit: '', how: 'spotted', customerId: null, client: null, rival: per.price, rivalPer: per, suppliers: ['S1'], join: null, ...x });
  // No shop named: a price seen, nobody's.
  await m.capture(sb, { shopId: 's', userId: 'u' }, raw, { asks: [] }, heard({}), Date.now());
  const { at, ...rival } = row.candidates.find((c) => c.kind === 'rival');
  assert.deepStrictEqual(rival, { kind: 'rival', price: 2500, unit: 'Pcs', packUnit: 'Ctn', packQty: 24, forPack: true, said: 60000 });
  assert.strictEqual(row.status, 'asked');
  // The shop named: a supplier, and the price is their quote; not kept twice as a rival's.
  await m.capture(sb, { shopId: 's', userId: 'u' }, raw, { asks: [] }, heard({ shop: 'Mukwano Hardware' }), Date.now(), 'S7');
  const q = row.candidates.find((c) => c.supplierId === 'S7');
  assert.deepStrictEqual([q.supplierName, q.unit, q.packUnit, q.packQty, q.tiers, !!q.quotedAt, !!q.askedAt], ['Mukwano Hardware', 'Pcs', 'Ctn', 24, [{ minQty: 24, price: 2500 }], true, true]);
  assert(!row.candidates.some((c) => c.kind === 'rival') && row.status === 'priced' && row.requests[0].shop === 'Mukwano Hardware');
  // The shop with no price: on the ask, still to be asked.
  await m.capture(sb, { shopId: 's', userId: 'u' }, raw, { asks: [] }, heard({ shop: 'Mukwano Hardware', rival: null, rivalPer: null }), Date.now(), 'S7');
  assert(row.status === 'asked' && row.candidates.some((c) => c.supplierId === 'S7' && !c.quotedAt && !c.askedAt));

  /* Sizes: each keeps its own price and packing, from what was seen to the price list. A small shop in memory, tables as the books have them. */
  const T = { sourcing_leads: [], products: [], prices: [], decision_log: [] };
  const q1 = (t) => {
    let rows = T[t] = T[t] || [], act = null; const f = [];
    const hit = () => rows.filter((r) => f.every(([k, v]) => String(r[k]) === String(v)));
    const o = {
      select: () => o, eq: (k, v) => { f.push([k, v]); return o; }, order: () => o, limit: () => o,
      insert: (r) => { act = () => { [].concat(r).forEach((x) => rows.push(structuredClone(x))); return null; }; return o; },
      update: (r) => { act = () => { hit().forEach((x) => Object.assign(x, structuredClone(r))); return null; }; return o; },
      upsert: (r) => { act = () => { const had = rows.find((x) => x.id === r.id); if (had) Object.assign(had, r); else rows.push(structuredClone(r)); return null; }; return o; },
      maybeSingle: () => Promise.resolve({ data: structuredClone(hit()[0] || null), error: null }),
      then: (a, b) => Promise.resolve({ data: act ? act() : structuredClone(hit()), error: null }).then(a, b),
    };
    return o;
  };
  let n = 0;
  const db = { from: q1, rpc: (name) => Promise.resolve({ data: name === 'next_entity_id' ? 'P00' + ++n : { 'row:price': ++n }, error: null }) };
  const S = { shopId: 's', userId: 'u', name: 'Moses' };
  const R = { suppliers: [{ id: 'S7', name: 'Roto Industry' }, { id: 'S8', name: 'Kiseka' }], products: T.products, prices: T.prices, team: [], agents: [] }, B = { asks: [], items: [], prices: [], names: [], suppliers: [], team: [] };
  const seen = [{ size: '5M', per: m.perOf(330000, 'Ctn', 20, 'Dozen') }, { size: ' 7.5m ', per: m.perOf(400000, 'Ctn', 20, 'Dozen') }, { size: '10M', per: m.perOf(420000, 'Ctn', 12, 'Dozen') }];
  const id = await m.capture(db, S, R, B, heard({ words: 'Tape measure', rival: null, rivalPer: null, sizes: seen, suppliers: [], shop: 'Roto Industry' }), Date.now(), 'S7');
  const lead = () => T.sourcing_leads.find((l) => l.id === id), read = () => m.askOf(R, lead(), B);
  assert.deepStrictEqual(lead().variant_attrs, [{ name: 'Size', values: ['5M', '7.5m', '10M'] }]);
  assert.deepStrictEqual([lead().status, read().sizes, read().quotes[0].price], ['priced', ['5M', '7.5m', '10M'], 16500]);
  // Seen again elsewhere: one of the sizes and a new one. Places never move; the size nobody gave there stays empty.
  B.asks = [read()];
  await m.capture(db, S, R, B, heard({ words: 'Tape measure', rival: null, rivalPer: null, join: id, sizes: [{ size: '7.5M', per: m.perOf(19000, 'Dozen', 0, '') }, { size: '3M', per: m.perOf(9000, 'Dozen', 0, '') }], shop: 'Kiseka' }), Date.now(), 'S8');
  assert.deepStrictEqual(read().sizes, ['5M', '7.5m', '10M', '3M']);
  assert.deepStrictEqual(m.sizeCosts(read()).map((x) => [x.size, x.best.supplierId, x.best.price]), [['5M', 'S7', 16500], ['7.5m', 'S8', 19000], ['10M', 'S7', 35000], ['3M', 'S8', 9000]]);
  B.asks = [read()];
  await m.list(db, S, R, B, id, { name: 'Tape measure', aisle: 'Tools', hold: 'stock', idea: null }, Date.now());
  const p = T.products[0];
  assert.deepStrictEqual([p.type, p.variant_attributes, p.variants.map((v) => v.combo.Size), p.variants[1].sku], ['variable', [{ name: 'Size', values: ['5M', '7.5m', '10M', '3M'] }], ['5M', '7.5m', '10M', '3M'], '7.5M']);
  assert.deepStrictEqual(T.prices.map((r) => [r.supplier_id, r.variant_idx, r.wholesale, r.retail, r.unit, r.pack_unit, r.pack_qty]), [
    ['S7', '0', 16500, null, 'Dozen', 'Ctn', 20], ['S7', '1', 20000, null, 'Dozen', 'Ctn', 20], ['S7', '2', 35000, null, 'Dozen', 'Ctn', 12],
    ['S8', '1', null, 19000, 'Dozen', '', 0], ['S8', '3', null, 9000, 'Dozen', '', 0]]);
  assert.strictEqual(new Set(T.prices.map((r) => r.id)).size, 5);
  assert.deepStrictEqual([m.kindOf(['Black', 'Dark grey']), m.kindOf(['Black', '5M']), m.twice(['5M', '5m']), m.twice(['5M', '7M'])], ['Colour', 'Size', '5m', null]);
  /* A client asked, with sizes and no price; then a supplier's answer size by size (the Price sheet, Kevin 30 Dec 2026). */
  B.asks = [];
  const hid = await m.capture(db, S, R, B, { words: 'Butterfly hinge', qty: null, unit: '', how: 'client', customerId: null, client: 'A builder', rival: null, sizes: [{ size: '3 in', per: null }, { size: '4 in', per: null }], suppliers: ['S7'], join: null }, Date.now());
  const hl = () => T.sourcing_leads.find((l) => l.id === hid), hr = () => m.askOf(R, hl(), B);
  assert.deepStrictEqual([hl().variant_attrs, hl().status, hr().sizes], [[{ name: 'Size', values: ['3 in', '4 in'] }], 'asked', ['3 in', '4 in']]);
  B.asks = [hr()];
  // They have the 4 in by the box, and a 5 in nobody asked for; no 3 in.
  await m.pricesIn(db, S, R, B, 'S7', [{ askId: hid, price: 4333, unit: 'Pcs', packUnit: 'Box', packQty: 12, forPack: true, sizes: [{ size: '4 IN', per: m.perOf(52000, 'Box', 12, 'Pcs') }, { size: '5 in', per: m.perOf(6000, 'Pcs', 0, '') }] }], Date.now());
  const hc = hl().candidates.find((c) => c.supplierId === 'S7');
  assert.deepStrictEqual(hr().sizes, ['3 in', '4 in', '5 in']);
  assert.deepStrictEqual([hc.variantOverrides, hc.packOverrides.map((x) => x && [x.unit, x.packUnit, x.packQty]), hc.tiers, !!hc.quotedAt],
    [[null, [{ minQty: 12, price: 4333 }], [{ minQty: 1, price: 6000 }]], [null, ['Pcs', 'Box', 12], ['Pcs', '', 0]], [], true]);
  assert.deepStrictEqual(m.sizeCosts(hr()).map((x) => [x.size, x.best && x.best.price]), [['3 in', null], ['4 in', 4333], ['5 in', 6000]]);
  // An item with one kind: a price with no size is written as before, and a price with nothing is refused.
  const one = await m.capture(db, S, R, B, { words: 'Crane filler', qty: null, unit: '', how: 'client', customerId: null, client: null, rival: null, suppliers: ['S7'], join: null }, Date.now());
  B.asks = [hr(), m.askOf(R, T.sourcing_leads.find((l) => l.id === one), B)];
  await m.pricesIn(db, S, R, B, 'S7', [{ askId: one, price: 45000, unit: 'Tin', packUnit: 'Ctn', packQty: 4, forPack: true }], Date.now());
  const oc = T.sourcing_leads.find((l) => l.id === one).candidates.find((c) => c.supplierId === 'S7');
  assert.deepStrictEqual([oc.tiers, oc.unit, oc.packUnit, oc.packQty, T.sourcing_leads.find((l) => l.id === one).variant_attrs || null], [[{ minQty: 4, price: 45000 }], 'Tin', 'Ctn', 4, null]);
  await assert.rejects(m.pricesIn(db, S, R, B, 'S7', [{ askId: one, price: 0, unit: 'Tin', sizes: [] }], Date.now()));

  /* A price seen for an item on the list (board "Seen at a shop · an item we already sell"): the Tape measure listed above. */
  const R2 = () => ({ ...R, products: T.products, prices: T.prices });
  const rowOf = (sid, vi) => T.prices.find((r) => r.supplier_id === sid && r.variant_idx === vi);
  // Their own price for a size moves on the row it is on (S7's 5M, 16,500 → 17,000), and the owner's log says so.
  await m.priceFor(db, S, R2(), { productId: p.id, vi: 0, per: m.perOf(340000, 'Ctn', 20, 'Dozen') }, 'S7', Date.now());
  assert.deepStrictEqual([T.prices.length, rowOf('S7', '0').wholesale, rowOf('S7', '0').price_source, rowOf('S7', '0').pack_qty], [5, 17000, 'confirmed', 20]);
  assert(T.decision_log.some((l) => l.task === 'price.confirm' && /16,500 → 17,000/.test(l.what || l.summary || JSON.stringify(l))), JSON.stringify(T.decision_log.slice(-1)));
  // Another supplier for a size is a new row; no other row moves.
  await m.priceFor(db, S, R2(), { productId: p.id, vi: 2, per: m.perOf(33000, 'Dozen', 0, '') }, 'S8', Date.now());
  assert.deepStrictEqual([T.prices.length, rowOf('S8', '2').retail, rowOf('S8', '2').unit, rowOf('S7', '2').wholesale], [6, 33000, 'Dozen', 35000]);
  // A size the item did not have goes last: every other size keeps its place.
  await m.priceFor(db, S, R2(), { productId: p.id, vi: null, newSize: ' 15m ', per: m.perOf(50000, 'Dozen', 0, '') }, 'S8', Date.now());
  assert.deepStrictEqual([T.products[0].variants.map((v) => v.combo.Size), T.products[0].variant_attributes[0].values, rowOf('S8', '4').retail], [['5M', '7.5m', '10M', '3M', '15m'], ['5M', '7.5m', '10M', '3M', '15m'], 50000]);
  // Typed again as a new size, it is the one it has.
  await m.priceFor(db, S, R2(), { productId: p.id, vi: null, newSize: '15M', per: m.perOf(49000, 'Dozen', 0, '') }, 'S8', Date.now());
  assert.deepStrictEqual([T.products[0].variants.length, T.prices.length, rowOf('S8', '4').retail], [5, 7, 49000]);
  // An item with sizes needs one; an item with one kind takes none.
  await assert.rejects(m.priceFor(db, S, R2(), { productId: p.id, vi: null, per: m.perOf(1, 'Pcs', 0, '') }, 'S8', Date.now()), /Which size/);
  await assert.rejects(m.priceFor(db, S, R2(), { productId: p.id, vi: 9, per: m.perOf(1, 'Pcs', 0, '') }, 'S8', Date.now()), /Which size/);
  console.log('All sourcing packing checks passed.');
})().catch((e) => { console.error(e); process.exit(1); });
