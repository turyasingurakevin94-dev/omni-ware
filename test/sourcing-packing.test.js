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
  const per = m.perOf(60000, 'Ctn', 24, 'Pcs');
  await m.capture(sb, { shopId: 's', userId: 'u' }, {}, { asks: [] }, { words: 'Elephant King', qty: null, unit: '', how: 'spotted', customerId: null, client: null, rival: per.price, rivalPer: per, shop: 'Mukwano Hardware', suppliers: [], join: null }, Date.now());
  const { at, ...rival } = row.candidates.find((c) => c.kind === 'rival');
  assert.deepStrictEqual(rival, { kind: 'rival', price: 2500, unit: 'Pcs', packUnit: 'Ctn', packQty: 24, forPack: true, said: 60000, shop: 'Mukwano Hardware' });
  assert.strictEqual(row.requests[0].shop, 'Mukwano Hardware');
  assert.deepStrictEqual(m.rivalShops([{ seenShop: 'Mukwano Hardware', rivalShop: 'Mukwano Hardware' }, { seenShop: '' }]), ['Mukwano Hardware']);
  assert.strictEqual(m.shopWord(' mukwano  hardware', ['Mukwano Hardware']), 'Mukwano Hardware');
  console.log('All sourcing packing checks passed.');
})().catch((e) => { console.error(e); process.exit(1); });
