'use strict';
/*
 * An ask from Sales says its sizes (Kevin, 30 Dec 2026: "there is no step along such a path where the packing and
 * prices and variants can be set"). The sizes go on the ask itself, as Sourcing's own asks keep them
 * (sourcing_leads.variant_attrs), so the Price sheet lists them and the supplier is asked for the right ones.
 */
const path = require('path'), os = require('os'), fs = require('fs'), assert = require('assert');
const esbuild = require('esbuild');
(async () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'asksz-')), 'x.cjs');
  await esbuild.build({ stdin: { contents: "export { askSourcing } from './src/core/supabase/write.ts'; export { message } from './src/core/sourcing/prices.ts'; export { withDraft } from './src/ui/SizeChips.tsx';", resolveDir: path.join(__dirname, '..'), loader: 'ts' }, bundle: true, format: 'cjs', platform: 'node', outfile: out, logLevel: 'silent', loader: { '.css': 'empty' }, jsx: 'automatic', jsxImportSource: 'preact' });
  const m = require(out);
  const rows = [];
  const q = () => {
    let act = null; const f = [];
    const hit = () => rows.filter((r) => f.every(([k, v]) => String(r[k]) === String(v)));
    const o = {
      select: () => o, eq: (k, v) => { f.push([k, v]); return o; },
      insert: (r) => { act = () => { rows.push(structuredClone(r)); return null; }; return o; },
      update: (r) => { act = () => { hit().forEach((x) => Object.assign(x, structuredClone(r))); return null; }; return o; },
      maybeSingle: () => Promise.resolve({ data: structuredClone(hit()[0] || null), error: null }),
      then: (a, b) => Promise.resolve({ data: act ? act() : structuredClone(hit()), error: null }).then(a, b),
    };
    return o;
  };
  const sb = { from: q }, S = { shopId: 's', userId: 'u', name: 'Scovia' };
  // A new ask with two colours and its unit.
  await m.askSourcing(sb, S, { name: 'Ridge caps', qty: 10, customerId: null, chatId: null, sizes: [' Red ', 'Blue'], unit: 'Pcs' }, null, 1000);
  const lead = rows[0];
  assert.deepStrictEqual(lead.variant_attrs, [{ name: 'Colour', values: ['Red', 'Blue'] }]);
  assert.deepStrictEqual([lead.requests[0].sizes, lead.requests[0].unit, lead.requests[0].qty, lead.requests[0].variant], [['Red', 'Blue'], 'Pcs', 10, '']);
  // Another client joins it and wants one more: places never move, a size named twice is kept once.
  await m.askSourcing(sb, S, { name: 'Ridge caps', qty: 4, customerId: null, chatId: null, sizes: ['blue', 'Green'] }, lead.id, 2000);
  assert.deepStrictEqual(rows[0].variant_attrs, [{ name: 'Colour', values: ['Red', 'Blue', 'Green'] }]);
  assert.deepStrictEqual([rows[0].requests.length, rows[0].requests[1].variant, 'unit' in rows[0].requests[1]], [2, '', false]);
  // No size said: nothing is made up, the ask is as before.
  await m.askSourcing(sb, S, { name: 'Crane filler', qty: 1, customerId: null, chatId: null }, null, 3000);
  assert.deepStrictEqual(['variant_attrs' in rows[1], 'sizes' in rows[1].requests[0], rows[1].requests[0].variant], [false, false, '']);
  await m.askSourcing(sb, S, { name: 'Ridge caps', qty: 1, customerId: null, chatId: null }, lead.id, 4000);
  assert.deepStrictEqual(rows[0].variant_attrs[0].values, ['Red', 'Blue', 'Green']);
  // One size is also the request's own variant, as the old app writes it.
  await m.askSourcing(sb, S, { name: 'Gate valve', qty: 2, customerId: null, chatId: null, sizes: ['1/2 in'] }, null, 5000);
  assert.deepStrictEqual([rows[2].requests[0].variant, rows[2].variant_attrs], ['1/2 in', [{ name: 'Size', values: ['1/2 in'] }]]);
  // The message to the supplier names the sizes.
  const ask = (x) => ({ name: 'Ridge caps', qty: null, unit: '', ...x });
  const text = (a) => m.message({ name: 'Namanve Sheets' }, [a], [], 'Moses Lubega', 'Mukasa Hardware');
  assert(/Do you have Ridge caps \(Red, Blue\)\?.* Your price for each\?/.test(text(ask({ sizes: ['Red', 'Blue'] }))), text(ask({ sizes: ['Red', 'Blue'] })));
  assert(/Do you have Ridge caps \(Red\)\?.* Your price\?/.test(text(ask({ sizes: ['Red'] }))) && /Do you have Ridge caps\?.* Your price\?/.test(text(ask({}))), text(ask({})));
  // What is still being typed counts; "1/2 in" keeps its space.
  assert.deepStrictEqual(m.withDraft(['Red'], 'blue, 1/2 in'), ['Red', 'blue', '1/2 in']);
  console.log('All sales ask sizes checks passed.');
})().catch((e) => { console.error(e); process.exit(1); });
