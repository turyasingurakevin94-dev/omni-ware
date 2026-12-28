#!/usr/bin/env node
'use strict';
/*
 * Store audit round 10, final polish (store.html, store-sw.js, 0168; docs/audit/store/ROUND-10.md).
 *
 *   STO-WORD-11 never "Someone": the name they chose, else their staff name, else their role, else "A colleague".
 *   STO-REL-12  two tabs on one order: the second pack and hand-over are refused; the yard's write limits hold (database).
 *   STO-UI-11   Alerts and You on the scale; Report a loss: the whole box is the field.
 *   STO-A11Y-04 a finished card dims its contents, never its stamp; empty text in ink-2.
 *   NAV-08      Back and the title stay on every long list.
 *   NAV-09      Remove a waiting item, after a confirm; a reload opens the same list or detail page.
 *   STO-UI-12   a check-in line: the name, then its tags; the service worker keeps one cache.
 *   Kevin       the light band at the top; the In page; shorter headers; On the road on one row.
 *
 * Run: node test/store-round10.test.js
 *      OW_PG="host=/tmp port=5544 user=postgres" node test/store-round10.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { read, createReporter } = require('./_extract');

const t = createReporter('store audit round 10: final polish');
const sql = read('supabase/migrations/0168_store_member_roles.sql');

// The old page's checks of this round (old/store.html, old/store-sw.js) went with it on 2026-12-24; the migration's stay.
t.check(/'name', nullif\(ow_member_name\(p_shop, m\.user_id\), 'The Store'\), 'role', m\.role\)/.test(sql) && /Safe to run twice/.test(sql) && /ROLLBACK/.test(sql) && /CHECK AFTERWARDS/.test(sql), '0168: members carry their role, and no name when they have none');
t.check(/^\| 0168 \| /m.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0168');

/* ---------------- on a real database ---------------- */
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so the scenario is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const db = 'ow_store_round10_test';
const psql = args => spawnSync('psql', [conn, ...args], { encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8' });
t.check(psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]).status === 0, 'a fresh database was made');
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], read('test/fixtures/supabase-shim.sql')).status === 0, 'the Supabase stand-in applied');
const migDir = path.join(__dirname, '..', 'supabase', 'migrations');
const failed = fs.readdirSync(migDir).filter(f => f.endsWith('.sql')).sort().filter(f => onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, f)]).status !== 0);
t.check(!failed.length, `every migration applied, in order (${failed.join(', ')})`);
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, '0168_store_member_roles.sql')]).status === 0, '0168 is safe to run twice');
const r = onDb(['-At', '-F', '|'], read('test/fixtures/store-round10-scenario.sql'));
const out = (r.stdout || '') + (r.stderr || '');
t.check(/^A packs\|done$/m.test(out) && /B packs\|40001 Someone else just changed this order\./.test(out), 'tab B packs after tab A: refused, "Someone else just changed this order"');
t.check(/^A hands over\|completed$/m.test(out) && /B hands over\|40001 Someone else just changed this order\./.test(out) && /^row\|completed\|Peter\|1$/m.test(out), 'tab B hands over after tab A: refused, and the order keeps tab A\'s carrier and bay');
for (const w of ['own role|0 rows', 'manager role|0 rows', 'order insert|refused 42501', 'order update|0 rows', 'customer update|0 rows', 'write_off_stock|refused 42501', 'accept_stock_count|refused 42501', 'decide_invoice_ask|refused 42501', 'accept_trip_difference|refused 42501'])
  t.check(out.includes('w|' + w), `a Store login: ${w.replace('|', ' — ')}`);
t.check(out.includes('w|own ask|written'), 'a Store login still sends its own asks');
t.check(/^member\|owner\|∅$/m.test(out) && /^member\|manager\|Ruth Nakato$/m.test(out), 'the snapshot\'s members: the owner with no name and the role "owner"; Ruth by name');
t.done();
