#!/usr/bin/env node
'use strict';
/*
 * Store audit round 9, speed (store.html, store-sw.js, 0166; docs/audit/store/ROUND-9.md).
 *
 *   STO-SPD-01  store-sw.js: the page opens with no signal; a new build says "Update ready · Reload";
 *               the books are never cached by it.
 *   STO-SPD-02  Find: typing waits 120 ms and redraws only the results and the chip counts, 30 rows at a time.
 *   STO-SPD-03  boot asks the shop and its books at once, beside the sign-in check; the 45-second refresh
 *               reads store_live (0166) with the stock folded in, and falls back without it.
 *   STO-SPD-04  "Live" only after this session's fresh load; "Updating…" before it.
 *   STO-A11Y-03 Pack's header count, the bar's words and the Alerts times clear 4.5:1.
 *   STO-UI-10   on a short phone the slip and the panel are one scroll.
 *
 * Run: node test/store-round9.test.js
 *      OW_PG="host=/tmp port=5544 user=postgres" node test/store-round9.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { read, createReporter } = require('./_extract');

const t = createReporter('store audit round 9: speed');
const sql = read('supabase/migrations/0166_store_live_snapshot.sql');

(async () => {
  // STO-SPD-01 to STO-UI-10 were the old page's (old/store.html, old/store-sw.js); they went with it on 2026-12-24.
  // 0166, the text
  t.check(/create or replace function store_live\(p_shop uuid\)/.test(sql) && /return store_live\(p_shop\) \|\| jsonb_build_object\(/.test(sql) && /'stock', coalesce\(\(select jsonb_object_agg\(s\.key, s\.qty\) from stock s where s\.shop_id = p_shop\), '\{\}'::jsonb\)/.test(sql), '0166: the snapshot is store_live plus what rarely changes; the stock folded in');
  t.check(/since date := current_date - 28;/.test(sql) && /interval '30 days'/.test(sql) && /and \(not t\.voided or /.test(sql) && /jsonb_strip_nulls\(jsonb_build_object\('product_id', r\.product_id/.test(sql), '0166: 28 days of history, 30 days of deliveries, voided trips for 14 days, units without their id');
  t.check(/revoke all on function store_live\(uuid\) from public, anon;/.test(sql) && /grant execute on function store_live\(uuid\) to authenticated;/.test(sql) && /Safe to run twice/.test(sql) && /ROLLBACK/.test(sql) && /CHECK AFTERWARDS/.test(sql), '0166: for signed-in members only; runs twice; says how to check and roll back');
  t.check(/^\| 0166 \| /m.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0166');

  /* ---------------- on a real database ---------------- */
  const conn = process.env.OW_PG;
  if (!conn) {
    console.log('skip   - OW_PG is not set, so 0166 is not tried on a database (see the header of this file)');
    process.exit(t.done() ? 1 : 0);
  }
  const db = 'ow_store_round9_test';
  const psql = args => spawnSync('psql', [conn, ...args], { encoding: 'utf8' });
  const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8' });
  t.check(psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]).status === 0, 'a fresh database was made');
  t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], read('test/fixtures/supabase-shim.sql')).status === 0, 'the Supabase stand-in applied');
  const migDir = path.join(__dirname, '..', 'supabase', 'migrations');
  const failed = fs.readdirSync(migDir).filter(f => f.endsWith('.sql')).sort().filter(f => onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, f)]).status !== 0);
  t.check(!failed.length, `every migration applied, in order (${failed.join(', ')})`);
  t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, '0166_store_live_snapshot.sql')]).status === 0, '0166 is safe to run twice');
  const r = onDb(['-At', '-F', '|'], read('test/fixtures/store-round9-scenario.sql'));
  const out = (r.stdout || '') + (r.stderr || '');
  t.check(/^live keys\|asks,counts,holds,managers,me,members,orders,reports,returns,stock,trips$/m.test(out), 'store_live holds what changes all day, and the stock');
  t.check(/^snap keys\|agents,asks,counted,counts,customers,holds,log,managers,me,members,orders,presets,products,reports,returns,staff,stock,suppliers,trips,units$/m.test(out) && /^live part of snap\|t$/m.test(out), 'the snapshot keeps every key it had, plus the stock, and holds store_live whole');
  t.check(/^stock\|\{"P1": 14, "P2": 3\}$/m.test(out), 'the stock is { key: qty }');
  t.check(/^orders\|601,602$/m.test(out), 'an order delivered 29 days ago stays; one delivered 32 days ago goes');
  t.check(/^trips\|T1,T2$/m.test(out), 'a trip voided 3 days ago stays; one voided 15 days ago goes');
  t.check(/^log\|1$/m.test(out), 'stock history is 28 days');
  t.check(/^unit\|\{"unit": "Box", "pack_qty": 20, "pack_unit": "Ctn", "product_id": "P1"\}$/m.test(out), 'a unit row carries no id and no empty field');
  t.check(/^money\|none$/m.test(out), 'no money word in the snapshot');
  t.check(/stranger\|live\|refused\|42501/.test(out), 'someone outside the shop is refused');
  t.done();
})();
