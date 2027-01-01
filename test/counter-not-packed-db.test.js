#!/usr/bin/env node
'use strict';
/*
 * A counter sale is never the yard's (0221, LINEUP A5-1): the Store app's rule, and the messages on a real database.
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/counter-not-packed-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { read, createReporter } = require('./_extract');
const t = createReporter('A counter sale is never packed (0221)');
const out = path.join(os.tmpdir(), 'ow-yard-counter.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core/store/yard.ts')], bundle: true, platform: 'node', outfile: out });
const { stageOf } = require(out), now = Date.now();
const o = (x) => ({ id: 1, status: 'preparing', invoiced: false, voided: false, lines: [], customerId: null, date: '', counter: false, copyOf: null, createdAt: now, stageEnteredAt: now, ...x });
const at = (x) => stageOf(o(x), { customers: [], agents: [] }, null, now);
t.check(at({}) === 'to-pack' && at({ counter: true }) === 'gone', 'an order in Packing is packed; a counter sale waiting to be paid is not shown');
t.check(at({ counter: true, status: 'completed', deliveredAt: now }) === 'delivered', 'sold, it is still among what went out');
t.check(/\| 0221 \| /.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0221');
const conn = process.env.OW_PG;
if (!conn) { console.log('skip   - OW_PG is not set'); process.exit(t.done() ? 1 : 0); }
const db = 'ow_counter_pack_test', S = '11111111-1111-1111-1111-111111111111';
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
onDb(['-qAt'], fs.readFileSync(path.join(__dirname, 'fixtures/supabase-shim.sql'), 'utf8'));
const dir = path.join(__dirname, '../supabase/migrations'), failed = [];
fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().concat('0221_a_counter_sale_is_never_packed.sql').forEach((f) => { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(dir, f)]); if (r.status) failed.push(f + ' ' + r.stderr.split('\n')[0]); });
t.check(!failed.length, 'every migration applied, 0221 twice ' + failed.join('; '));
onDb(['-qAt'], fs.readFileSync(path.join(__dirname, 'fixtures/cancel-ask-scenario.sql'), 'utf8').split('create table _r(')[0]);
const q = (sql) => onDb(['-qAt', '-c', sql]).stdout.trim();
q(`update saved_quotes set payload = payload || '{"counter":true}' where id = 808`);
q(`update saved_quotes set status = 'preparing' where id in (808, 809)`);
t.check(q(`select string_agg(ref ->> 'id', ',' order by ref ->> 'id') from push_outbox where title = 'New to pack'`) === '809', 'only the ordinary order is told to the yard');
onDb(['-qAt'], `set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b'; select cancel_order('${S}', 808, 'They left'); select cancel_order('${S}', 809, 'They left');`);
t.check(q(`select string_agg(id::text, ',' order by id) from saved_quotes where id in (808, 809) and status = 'cancelled'`) === '808,809'
  && q(`select string_agg(distinct ref ->> 'id', ',') from push_outbox where kind = 'order.cancelled' and dedupe like '%:yard'`) === '809', 'called off: the yard puts back only what it packs');
psql(['-qAt', '-c', `drop database if exists ${db}`]);
process.exit(t.done() ? 1 : 0);
