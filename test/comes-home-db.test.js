#!/usr/bin/env node
'use strict';
/*
 * A delivery that could not be made comes home (0225; LINEUP E-2).
 *   1. The place, the day and the phone are read one way (src/core/deliver.ts); decision-rights names 0225.
 *   2. A REAL database, when OW_PG names one: the yard's one step back, and nobody else's.
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/comes-home-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { read, createReporter } = require('./_extract');
const t = createReporter('A delivery comes home (0225)');
const out = path.join(os.tmpdir(), 'ow-deliver.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core/deliver.ts')], bundle: true, platform: 'node', outfile: out });
const { readDeliver } = require(out), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
t.check(same(readDeliver('Lineup Road · today afternoon · 0700 000 001'), { place: 'Lineup Road', when: 'today afternoon', phone: '0700 000 001', who: null }), 'place, day, phone');
t.check(same(readDeliver('Plot 4 · Block 2, Lineup Road'), { place: 'Plot 4 · Block 2, Lineup Road', when: null, phone: null, who: null }), 'an address with a dot in it stays whole');
t.check(/\| 0225 \| /.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0225');

const conn = process.env.OW_PG;
if (!conn) { console.log('skip   - OW_PG is not set'); process.exit(t.done() ? 1 : 0); }
const db = 'ow_comes_home_test', S = "'11111111-1111-1111-1111-111111111111'", u = (x) => `set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000${x}';`;
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
onDb(['-qAt'], fs.readFileSync(path.join(__dirname, 'fixtures/supabase-shim.sql'), 'utf8'));
const dir = path.join(__dirname, '../supabase/migrations'), failed = [];
fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().forEach((f) => { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(dir, f)]); if (r.status) failed.push(f + ' ' + r.stderr.split('\n')[0]); });
const twice = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(dir, '0225_a_delivery_comes_home.sql')]);
t.check(!failed.length && twice.status === 0, `every migration applied, 0225 twice ${failed.join('; ')} ${twice.stderr.slice(0, 200)}`);
const seed = fs.readFileSync(path.join(__dirname, 'fixtures/cancel-ask-scenario.sql'), 'utf8').split('create table _r(')[0];
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], seed).status === 0, 'the orders went in');
// Each step runs as that login; the answer is the function's own, or its error code.
const as = (who, sql) => { const r = onDb(['-qAt', '-v', 'VERBOSITY=sqlstate'], `set role authenticated;\n${u(who)}\n${sql};`); return r.stderr.trim() ? r.stderr.trim().split(/\s+/).pop() : r.stdout.trim(); };
const sees = (sql) => onDb(['-qAt', '-c', sql]).stdout.trim();

const now = Date.now(), one = (sql) => sees(sql);
sees(`update saved_quotes set payload = payload || '{"pickingStatus":"done","bay":1,"assignedDeliveryId":"x","creditCheck":{"decision":"release"},"carrier":{"kind":"staff","name":"Peter Ssali","at":1}}' where id = 807`);
const patch = (p, st) => `select store_patch_order(${S}, 807, '${JSON.stringify(p)}', ${st ? `'${st}'` : 'null'}, null) ->> 'status'`;
const r0 = as('e', patch({}, 'preparing')); if (r0 !== 'P0001') console.log('got', r0);
t.check(r0 === 'P0001', 'on the road and nothing said: it cannot be taken back');
t.check(as('e', patch({ comingBack: { why: 'Nobody there', at: now } })) === 'pending_delivery', 'can\'t deliver: still on the road');
t.check(as('d', patch({}, 'preparing')) === '42501', 'Sales cannot say it is back');
t.check(as('e', patch({ stageEnteredAt: now }, 'preparing')) === 'preparing', 'the yard: it is back');
t.check(one("select payload ? 'carrier', payload ? 'assignedDeliveryId', payload ->> 'pickingStatus', payload ->> 'bay', payload -> 'comingBack' ->> 'why', (payload -> 'comingBack' ->> 'home')::bigint > 1600000000000 from saved_quotes where id = 807") === 'f|f|done|1|Nobody there|t', 'no carrier, packed on its bay, and why it came back');
t.check(one("select count(*) from push_outbox where kind = 'order.pick' and title = 'New to pack' and ref ->> 'id' = '807'") === '0', 'the yard is not told to pack it again');
t.check(as('e', patch({ carrier: { kind: 'staff', name: 'Peter Ssali', at: now } }, 'pending_delivery')) === 'pending_delivery' && one("select payload ? 'comingBack' from saved_quotes where id = 807") === 'f', 'loaded again: the old try is over');
t.check(as('e', patch({}, 'preparing')) === 'P0001', 'and it cannot be taken back again without a reason');
psql(['-qAt', '-c', `drop database if exists ${db}`]);
process.exit(t.done() ? 1 : 0);
