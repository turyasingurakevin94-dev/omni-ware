#!/usr/bin/env node
'use strict';
/*
 * Two records of one customer merged keep both phones, and the place (0232, LINEUP Cu-1).
 * On a REAL database, when OW_PG names one.
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/merge-keeps-phones-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { read, createReporter } = require('./_extract');
const t = createReporter('A merge keeps both phones (0232)');
const eq = (a, b, what) => t.check(a === b, `${what} (got ${a || 'nothing'})`);
t.check(/\| 0232 \| /.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0232');
const conn = process.env.OW_PG;
if (!conn) { console.log('skip   - OW_PG is not set'); process.exit(t.done() ? 1 : 0); }
const db = 'ow_merge_phones_test', S = "'11111111-1111-1111-1111-111111111111'";
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
onDb(['-qAt'], fs.readFileSync(path.join(__dirname, 'fixtures/supabase-shim.sql'), 'utf8'));
const dir = path.join(__dirname, '../supabase/migrations'), failed = [];
fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().forEach((f) => { for (const n of f.startsWith('0232') ? [1, 2] : [1]) { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(dir, f)]); if (r.status) failed.push(`${f} (${n}) ${r.stderr.slice(0, 200)}`); } });
t.check(!failed.length, `every migration applied, 0232 twice ${failed.join('; ')}`);
const seed = fs.readFileSync(path.join(__dirname, 'fixtures/cancel-ask-scenario.sql'), 'utf8').split('create table _r(')[0];
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], seed).status === 0, 'the shop went in');
const sees = (sql) => onDb(['-qAt', '-c', sql]).stdout.trim();
const as = (who, sql) => { const r = onDb(['-qAt'], `set role authenticated;\nset request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000${who}';\n${sql};`); return (r.stderr.trim() || r.stdout.trim()); };


const sys = (sql) => { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], sql); if (r.status) throw new Error(r.stderr); return r.stdout.trim(); };
const mgr = sees(`select right(user_id::text, 1) from shop_members where shop_id = ${S} and role = 'manager' limit 1`);
const cust = (id, phone, phone2, place) => sys(`set session_replication_role = replica; insert into customers(id, shop_id, name, phone, phone2, location, debt) values ('${id}', ${S}, 'Twin', ${phone}, ${phone2}, ${place}, 0)`);
const merge = (k, d) => as(mgr, `select (merge_customers(${S}, '${k}', '${d}') ->> 'ok')`);
const now = (id) => sees(`select coalesce(phone,'') || '|' || coalesce(phone2,'') || '|' || coalesce(location,'') from customers where id = '${id}'`);
cust('M1', "'0700 000 001'", 'null', 'null'); cust('M2', "'0700 000 002'", 'null', "'Kawempe'");
t.check(/true/.test(merge('M1', 'M2')), `merged as the Manager`);
eq(now('M1'), '0700 000 001|0700 000 002|Kawempe', 'the other number is kept, and the place');
cust('M3', "'0700 000 003'", 'null', "'Ntinda'"); cust('M4', "'+256700000003'", 'null', "'Ggaba'"); merge('M3', 'M4');
eq(now('M3'), '0700 000 003||Ntinda', 'the same number written another way is not a second one; its own place stays');
cust('M5', "''", 'null', 'null'); cust('M6', "'0700 000 006'", "'0700 000 007'", 'null'); merge('M5', 'M6');
eq(now('M5'), '0700 000 006|0700 000 007|', 'no number of its own: both of the other\'s');
cust('M7', "'0700 000 008'", "'0700 000 009'", 'null'); cust('M8', "'0700 000 010'", 'null', 'null'); merge('M7', 'M8');
eq(now('M7'), '0700 000 008|0700 000 009|', 'two already: they stay as they are');
psql(['-qAt', '-c', `drop database if exists ${db}`]);
process.exit(t.done() ? 1 : 0);
