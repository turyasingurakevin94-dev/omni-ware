#!/usr/bin/env node
'use strict';
/*
 * A trip that spent exactly what it was given closes itself (0222; Kevin, 1 Jan 2027), on a real database.
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/trip-closes-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { read, createReporter } = require('./_extract');
const t = createReporter('A trip spent exactly closes itself (0222)');
t.check(/\| 0222 \| /.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0222');
const conn = process.env.OW_PG;
if (!conn) { console.log('skip   - OW_PG is not set'); process.exit(t.done() ? 1 : 0); }
const db = 'ow_trip_closes_test', S = '11111111-1111-1111-1111-111111111111', u = (x) => `00000000-0000-0000-0000-00000000000${x}`;
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
onDb(['-qAt'], fs.readFileSync(path.join(__dirname, 'fixtures/supabase-shim.sql'), 'utf8'));
const dir = path.join(__dirname, '../supabase/migrations'), failed = [];
fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().concat('0222_a_trip_spent_exactly_closes_itself.sql').forEach((f) => { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(dir, f)]); if (r.status) failed.push(f + ' ' + r.stderr.split('\n')[0]); });
t.check(!failed.length, 'every migration applied, 0222 twice ' + failed.join('; '));
const run = (sql) => { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], sql); if (/ERROR/.test(r.stderr)) throw new Error(r.stderr.slice(0, 500)); return r.stdout.trim(); };
const line = (paid) => `[{"lineId":1,"orderId":1,"productId":"P1","productName":"Hose","qty":1,"gotQty":1,"cost":${paid},"paid":${paid}}]`;
// [trip, given, paid, status]
const T = [['TRIP-A', 45000, 45000], ['TRIP-B', 50000, 45000], ['TRIP-C', 40000, 45000], ['TRIP-R-1', 30000, 20000], ['TRIP-R-2', 10000, 20000], ['TRIP-D', 45000, 45000]];
run(`set session_replication_role = replica;
insert into auth.users values ('${u('a')}','owner@x'),('${u('b')}','sam@x'),('${u('c')}','warren@x');
insert into shops(id, name, created_by) values ('${S}','Shop','${u('a')}');
insert into shop_members(shop_id,user_id,role,display_name) values ('${S}','${u('a')}','owner','Owner'),('${S}','${u('b')}','buyer','Sam'),('${S}','${u('c')}','accounts','Warren');
insert into staff(id, shop_id, name, user_id) values ('ST1','${S}','Sam','${u('b')}');
insert into suppliers(id, shop_id, name) values ('S1','${S}','One');
insert into collection_trips(id, shop_id, supplier_id, assigned_worker_id, status, cash_given, lines, pay) values
${T.map(([id, g, p]) => `('${id}','${S}','S1','ST1','collecting',${g},'${line(p)}','{"amount":${p},"own":false}')`).join(',\n')};`);
const back = (id) => run(`set role authenticated; set request.jwt.claim.sub = '${u('b')}'; reset role; update collection_trips set status = 'collected', collected_at = now() where id = '${id}';`);
const see = (sql) => run(sql), booked = () => see(`select coalesce(sum(amount), 0) from cash_txns where type = 'payment'`), asked = () => see(`select count(*) from push_outbox where kind = 'trip.cash'`);
back('TRIP-A');
t.check(see(`select cash_count ->> 'given', cash_count ->> 'paid', cash_count ->> 'counted', cash_count ->> 'diff', cash_count ->> 'by' from collection_trips where id = 'TRIP-A'`) === '45000|45000|0|0|', '45,000 given, 45,000 paid: counted, in nobody\'s name');
t.check(Number(booked()) === 45000 && see(`select count(*) from cash_txns`) === '1', 'the 45,000 is booked as spent, once');
t.check(asked() === '0', 'Accounts is not asked');
run(`update collection_trips set status = 'confirmed', yard_checked_at = now() where id = 'TRIP-A'`);
t.check(Number(booked()) === 45000, 'checked in by the yard after: nothing booked again');
back('TRIP-B'); back('TRIP-C');
t.check(see(`select count(*) from collection_trips where id in ('TRIP-B','TRIP-C') and cash_count is null`) === '2' && asked() === '2', '5,000 left over, and 5,000 paid over: Accounts counts both, and is told');
back('TRIP-R-1');
t.check(see(`select cash_count is null from collection_trips where id = 'TRIP-R-1'`) === 't', 'one stop of a round back: it waits for the other');
back('TRIP-R-2');
t.check(see(`select count(*) from collection_trips where id like 'TRIP-R-%' and (cash_count ->> 'given')::numeric = 40000`) === '2' && Number(booked()) === 85000, 'the round is back and agrees as a whole: closed together, 40,000 more booked');
run(`set session_replication_role = replica; insert into cash_days(shop_id, date, closed_at) values ('${S}', ow_today(), now());`);
back('TRIP-D');
t.check(see(`select cash_count is null, status from collection_trips where id = 'TRIP-D'`) === 't|collected' && Number(booked()) === 85000, 'the day is closed: the trip still comes back, and waits for Accounts');
const no = onDb(['-qAt', '-v', 'VERBOSITY=sqlstate'], `set role authenticated; set request.jwt.claim.sub = '${u('b')}'; select trip_cash_count('${S}', array['TRIP-B'], 0);`);
t.check(/42501/.test(no.stderr), 'the Buyer still cannot count his own trip');
psql(['-qAt', '-c', `drop database if exists ${db}`]);
process.exit(t.done() ? 1 : 0);
