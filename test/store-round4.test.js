#!/usr/bin/env node
'use strict';
/*
 * Audit round 4, search and navigation (0163; docs/audit/store/ROUND-4.md).
 *
 *   NAV-03 a size like 1 1/4" is one tag: variants split on " / " only.
 *   NAV-02 phone and browser Back walk the app's own stack; on Today, "Leave Omni-ware?".
 *   NAV-04 only an order the yard can act on opens Pack; red packs the full line only.
 *   REL-05 hand over and pack say "Handing over…" / "Packing #…" until the server says yes.
 *   NAV-05 every order row in Find opens a screen.
 *   NAV-06 "hindge", "4x20" and "silcone" find the right items; "Did you mean" on nothing.
 *   NAV-07 no row cap in Find, so the counts are the rows; no chips before a query.
 *   NAV-08 a long aisle keeps Back in reach: a sticky bar and "back to the top".
 *
 * Run: node test/store-round4.test.js
 *      OW_PG="host=/tmp port=5544 user=postgres" node test/store-round4.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { read, createReporter } = require('./_extract');

const t = createReporter('audit round 4: search and navigation (0163)');
const sql = read('supabase/migrations/0163_store_find_forgives.sql');

// The app's side (Back, Find, Pack) was the old Store page's; it went with old/store.html on 2026-12-24.

// 0163
t.check(/update products p set name = 'Silicone Clear'\s+where p\.id = 'P550' and p\.name = 'Silcone Clear';/.test(sql), '0163 renames P550 by id and its old name');
t.check(/^\| 0163 \| /m.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0163');

/* ---------------- on a real database ---------------- */
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so 0163 is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const db = 'ow_store_round4_test';
const psql = args => spawnSync('psql', [conn, ...args], { encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8' });
t.check(psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]).status === 0, 'a fresh database was made');
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], read('test/fixtures/supabase-shim.sql')).status === 0, 'the Supabase stand-in applied');
const migDir = path.join(__dirname, '..', 'supabase', 'migrations');
const all = fs.readdirSync(migDir).filter(f => f.endsWith('.sql')).sort();
const before = all.filter(f => f < '0163');
const failed = before.filter(f => onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, f)]).status !== 0);
t.check(!failed.length, `every migration before 0163 applied, in order (${failed.join(', ')})`);
const seed = `\\set ON_ERROR_STOP 1
insert into auth.users values ('00000000-0000-0000-0000-00000000000a','o@x');
insert into shops(id,name,created_by) values ('11111111-1111-1111-1111-111111111111','M','00000000-0000-0000-0000-00000000000a');
insert into products(shop_id,id,name,category) values ('11111111-1111-1111-1111-111111111111','P550','Silcone Clear','Furniture'),('11111111-1111-1111-1111-111111111111','P551','Silcone Clear','Furniture');`;
t.check(onDb(['-qAt'], seed).status === 0, 'P550 and a look-alike P551 are seeded');
const mig = path.join(migDir, '0163_store_find_forgives.sql');
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', mig]).status === 0 && onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', mig]).status === 0, '0163 applies, and is safe to run twice');
const rows = onDb(['-At', '-F', '|', '-c', 'select id, name, category from products order by id']).stdout || '';
t.check(/^P550\|Silicone Clear\|Furniture$/m.test(rows) && /^P551\|Silcone Clear\|Furniture$/m.test(rows), 'only P550 is renamed, and it stays in Furniture');
const after = all.filter(f => f > '0163').filter(f => onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, f)]).status !== 0);
t.check(!after.length, `every migration after 0163 applied (${after.join(', ')})`);
psql(['-qAt', '-c', `drop database if exists ${db}`]);
process.exit(t.done() ? 1 : 0);
