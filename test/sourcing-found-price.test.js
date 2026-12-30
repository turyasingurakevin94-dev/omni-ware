'use strict';
/* Found = one price in, another supplier still to answer: that supplier's row must offer Price (Kevin, 30 Dec 2026:
   "how can I add price and packing details" for a second supplier on a Found item). Uses the demo's own books. */
const path = require('path'), os = require('os'), fs = require('fs'), assert = require('assert');
const esbuild = require('esbuild');
(async () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'found-')), 'x.cjs');
  await esbuild.build({ stdin: { contents: "export { waitingOn, stageOf } from './src/core/sourcing/rules.ts';", resolveDir: path.join(__dirname, '..'), loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', outfile: out, logLevel: 'silent' });
  const m = require(out);
  const now = Date.now();
  const q = (supplierId, price) => ({ supplierId, askedAt: now - 60000, answeredAt: price ? now : null, price, unit: 'Litre', no: false });
  const ask = (quotes) => ({ id: 'A1', name: 'Wood stain', status: 'sourced', dropped: false, clientWaits: false, askers: [], quotes, at: now });
  const books = (quotes) => ({ asks: [ask(quotes)], pricesAsked: {}, prices: [], items: [], suppliers: [], said: [] });
  const found = books([q('S1', 46000), q('S2', null)]);
  assert.strictEqual(m.stageOf(found.asks[0]), 'found');
  const rows = m.waitingOn(found, now);
  assert.deepStrictEqual(rows.map((r) => [r.supplierId, r.pills]), [['S2', 'price']], 'the supplier still to answer on a Found ask gets Price');
  assert.deepStrictEqual(m.waitingOn(books([q('S1', null)]), now).map((r) => r.pills), ['price'], 'Looking: as before');
  assert.deepStrictEqual(m.waitingOn(books([q('S1', 46000)]), now), [], 'Priced: nobody waited on');
  console.log('Sourcing found-price checks passed.');
})().catch((e) => { console.error(e); process.exit(1); });
