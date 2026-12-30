'use strict';
/* What a price seen at a rival shop is for (src/core/sourcing/packing.ts), and what is written to the books. */
const path = require('path'), os = require('os'), fs = require('fs'), assert = require('assert');
const esbuild = require('esbuild');
(async () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pack-')), 'x.cjs');
  await esbuild.build({ stdin: { contents: "export * from './src/core/sourcing/packing.ts'; export { capture } from './src/core/sourcing/supabase/write.ts';", resolveDir: path.join(__dirname, '..'), loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', outfile: out, logLevel: 'error' });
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
  console.log('All sourcing packing checks passed.');
})().catch((e) => { console.error(e); process.exit(1); });
