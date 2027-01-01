#!/usr/bin/env node
'use strict';
/*
 * The shop's markup sets the price of a "Price coming" line when its cost comes in (0198), and the words
 * that go with it: who finds the cost, and the unit in the message to a supplier.
 *
 * Run: node test/markup-sets-the-price.test.js
 *      OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/markup-sets-the-price.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { read, createReporter } = require('./_extract');

const t = createReporter('The markup sets the price (0198)');
const raw = read('supabase/migrations/0198_the_markup_sets_the_price.sql');

/* ---------------- 1. the text ---------------- */
t.check(/Safe to run twice/.test(raw) && /ROLLBACK/.test(raw) && /CHECK AFTERWARDS/.test(raw), 'the header says it runs twice, and how to check and roll back');
t.check(/^\| 0198 \| /m.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0198');
t.check('saved_quotes_ow_a_decisions' < 'saved_quotes_ow_b_shop_price' && 'saved_quotes_ow_b_shop_price' < 'saved_quotes_ow_checking_gate', 'it runs after who may write, before what still waits');
const sheet = read('src/apps/sales/sell/ComingSheet.tsx'), placed = read('src/apps/sales/sell/Placed.tsx');
t.check(/ml = buyer\(b\)/.test(sheet) && /\$\{d\.first\} finds the cost/.test(placed) && !/sourcing/.test(placed), 'Sales says the Buyer finds the cost');
t.check(/unit: sizesOf\(now0, r\.line\)\.unit/.test(read('src/apps/buyer/shell/ask.ts')) && /unit: sizesOf\(b, l\)\.unit/.test(read('src/apps/buyer/orders/ask-best.ts')), 'the message to a supplier takes the unit from the item\'s other sizes');

/* ---- Sales reads the shop's price as a price to tell, and marks it told ---- */
{
  const out = path.join(fs.mkdtempSync(path.join(require('os').tmpdir(), 'ow-mk-')), 'm.cjs');
  require('esbuild').buildSync({ stdin: { contents: "export { lineOf } from './src/core/supabase/rows.ts'; export { newPricesSaid, priceUntold, lineWaits } from './src/core/orders.ts'; export { shopPrice } from './src/core/price.ts'; export { askMessage } from './src/core/buyer/rules.ts';", resolveDir: path.join(__dirname, '..'), loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', outfile: out, logLevel: 'silent' });
  const M = require(out);
  const pb = { products: new Map(), rows: new Map(), stock: new Map(), shopDefault: {}, lots: new Map() };
  const it = { lineId: 1, productId: 'P', productName: 'Screws', unit: 'box', qty: 20, price: 11000, sellPrice: 11500, supplierId: '__stock__', priceBy: 'u', shopPriced: { price: 11500, cost: 11000, at: '2026-12-28T10:00:00.000Z' } };
  let l = null;
  try { l = M.lineOf(it, pb); } catch (e) { t.check(false, 'the line was read: ' + e.message); }
  if (l) {
    t.check(M.priceUntold(l) && !M.lineWaits(l) && M.newPricesSaid({ lines: [l] }) === 'Screws is 11,500 a box', `Sales is asked to tell it (${M.newPricesSaid({ lines: [l] })})`);
    t.check(!M.priceUntold(M.lineOf({ ...it, priceToldAt: '2026-12-28T11:00:00.000Z' }, pb)), 'once told, it is told');
  }
  const rule = { wholesaleMarkupType: 'fixed', wholesaleMarkupValue: 10000, retailMarkupType: 'percent', retailMarkupValue: 0, stockWholesaleMarkupValue: 0, stockRetailMarkupValue: 0, variants: [] };
  const at = (more) => M.shopPrice({ product: rule, variantIdx: null, supplierId: '__stock__', qty: 1, packQty: 0, cost: 11000, row: null, shopDefault: {}, ...more });
  t.check(at({}) === null, 'a carton markup and no carton size: price coming, not 21,000');
  t.check(at({ packQty: 20 }) === 11500, 'with 20 in a carton: 11,500');
  t.check(at({ supplierId: 's1', qty: 20, row: { wholesale: 11000, retail: null, packQty: 20, tiers: [] } }) === 11500, 'the carton size on the supplier\'s row counts');
  t.check(/- Screws: 20 boxes/.test(M.askMessage({ name: 'S' }, [{ name: 'Screws', qty: 20, unit: 'box', cost: 0 }], 'Shop')), 'the supplier reads "20 boxes"');
}

/* ---------------- 2. on a real database ---------------- */
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so the scenario is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const db = 'ow_markup_price_test';
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
const errs = (r) => (r.stderr || '').trim().split('\n').filter((l) => /ERROR/.test(l));

const reset = psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
t.check(reset.status === 0, `a fresh database was made (${(reset.stderr || '').trim().slice(0, 200)})`);
const shim = fs.readFileSync(path.join(__dirname, 'fixtures', 'supabase-shim.sql'), 'utf8');
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], shim).status === 0, 'the Supabase stand-in applied');

const migDir = path.join(__dirname, '..', 'supabase', 'migrations');
const failed = [];
fs.readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort().forEach((f) => {
  const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, f)]);
  if (r.status !== 0) failed.push(`${f}: ${(r.stderr || '').trim().split('\n')[0]}`);
});
t.check(failed.length === 0, `every migration applied, in order (${JSON.stringify(failed)})`);
const again9 = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, '0200_told_when_there_is_a_price_to_decide.sql')]);
t.check(again9.status === 0, `0200 runs a second time without error (${errs(again9)[0] || 'ok'})`);
const again = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, '0198_the_markup_sets_the_price.sql')]);
t.check(again.status === 0, `0198 runs a second time without error (${errs(again)[0] || 'ok'})`);

const r = onDb(['-qAt', '-F', '\t'], fs.readFileSync(path.join(__dirname, 'fixtures', 'markup-sets-the-price-scenario.sql'), 'utf8'));
const rows = (r.stdout || '').split('\n').filter((l) => /^(PASS|FAIL)\t/.test(l));
t.check(rows.length === 24, `the scenario ran (${rows.length} cases${errs(r).length ? '; ' + errs(r).slice(0, 2).join(' | ') : ''})`);
rows.forEach((l) => { const [verdict, label, got] = l.split('\t'); t.check(verdict === 'PASS', `${label} — ${got}`); });

psql(['-qAt', '-c', `drop database if exists ${db}`]);
process.exit(t.done() ? 1 : 0);
