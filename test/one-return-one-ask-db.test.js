#!/usr/bin/env node
'use strict';
/*
 * One return is one ask (0227, LINEUP Ma-20): the yard's check takes the place of the Sales ask it answers.
 * On a REAL database, when OW_PG names one.
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/one-return-one-ask-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { read, createReporter } = require('./_extract');
const t = createReporter('One return, one ask (0227)');
const eq = (a, b, what) => t.check(a === b, `${what} (got ${a || 'nothing'})`);
t.check(/\| 0227 \| /.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0227');
// The phone's figure is the database's (raise_credit_note, 0197): only what is over is cash back or a deposit (Ma-21).
const out = path.join(require('os').tmpdir(), 'ow-return-money.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core/manager/decide-orders.ts')], bundle: true, format: 'cjs', platform: 'node', outfile: out, logLevel: 'silent' });
const { returnMoney } = require(out), rm = (owes, amount, total, paid, back) => JSON.stringify(Object.values(returnMoney(owes, amount, { total, paid }, back)));
eq(rm(22000, 46000, 92000, 70000, true), '[24000,24000,22000,0]', 'paid 70,000 of 92,000, 46,000 back: cash 24,000, and nothing is owed');
eq(rm(22000, 46000, 92000, 70000, false), '[24000,0,46000,-24000]', 'or 24,000 kept as a deposit');
eq(rm(92000, 46000, 92000, 0, true), '[0,0,46000,46000]', 'nothing paid: no cash, it comes off the bill');
eq(rm(0, 46000, 92000, 92000, true), '[46000,46000,0,0]', 'all paid: all of it');
t.check(/owes \+ \(o\.invoiced \? 0 : Math\.max\(0, o\.total - o\.paid\)\)/.test(read('src/apps/manager/decide/kinds/return.tsx')), 'a delivery not billed yet: the bill the yes makes is counted in what they owe (Ma-27)');
const conn = process.env.OW_PG;
if (!conn) { console.log('skip   - OW_PG is not set'); process.exit(t.done() ? 1 : 0); }
const db = 'ow_one_return_test', S = "'11111111-1111-1111-1111-111111111111'";
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
onDb(['-qAt'], fs.readFileSync(path.join(__dirname, 'fixtures/supabase-shim.sql'), 'utf8'));
const dir = path.join(__dirname, '../supabase/migrations'), failed = [];
fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().forEach((f) => { for (const n of /^(0227|0230)/.test(f) ? [1, 2] : [1]) { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(dir, f)]); if (r.status) failed.push(`${f} (${n}) ${r.stderr.slice(0, 200)}`); } });
t.check(!failed.length, `every migration applied, 0227 and 0230 twice ${failed.join('; ')}`);
const seed = fs.readFileSync(path.join(__dirname, 'fixtures/cancel-ask-scenario.sql'), 'utf8').split('create table _r(')[0];
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], seed).status === 0, 'the shop went in');
const sees = (sql) => onDb(['-qAt', '-c', sql]).stdout.trim();
const as = (who, sql) => { const r = onDb(['-qAt'], `set role authenticated;\nset request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000${who}';\n${sql};`); return (r.stderr.trim() || r.stdout.trim()); };
const SALES = 'd';
const YARD = 'e';
const order = (id) => { const r = onDb(['-qAt'], `set session_replication_role = replica; insert into saved_quotes(id, shop_id, client_name, date, status, invoiced, amount_paid, payload) overriding system value values (${id}, ${S}, 'Lineup One', current_date, 'completed', true, 0, '{"customerId":"C1","takenBy":"00000000-0000-0000-0000-00000000000d","items":[{"lineId":1,"productId":"P2","productName":"Hose","unit":"Roll","qty":2,"price":40000,"sellPrice":46000,"supplierId":"__stock__"}]}')`); if (r.stderr.trim()) throw new Error(r.stderr); };
const ask = (id, qty) => as(SALES, `insert into invoice_asks(shop_id, quote_id, customer_id, kind, lines, amount, reason, note, asked_by, asked_by_name, asked_role, status) values (${S}, ${id}, 'C1', 'credit', '[{"idx":0,"qty":${qty},"name":"Hose","unit":"Roll","price":46000,"amount":${qty * 46000},"condition":"good"}]', ${qty * 46000}, 'Not needed', 'Hose x${qty}', '00000000-0000-0000-0000-00000000000d', 'Grace', 'sales', 'sent')`);
const check = (id, qty) => as(YARD, `select store_return_ask(${S}, ${id}, '[{"idx":0,"qty":${qty},"condition":"good"}]', 'Good', null) ->> 'id'`);
const asks = (id) => sees(`select string_agg(asked_role || ' ' || (lines -> 0 ->> 'qty') || ' ' || status, ', ' order by asked_role) from invoice_asks where quote_id = ${id}`);

order(951);
eq(ask(951, 1), '', 'Sales asks 1 of 2 back');
const y1 = check(951, 1);
eq(asks(951), 'sales 1 withdrawn, store 1 sent', 'the yard checks it: the Manager has it once');
t.check(/0 left|1 left/.test(check(951, 2)), `and the yard cannot send a second of more than is left (${check(951, 2).slice(0, 80)})`);
eq(as(YARD, `select withdraw_invoice_ask('${y1}')`), '', 'the yard takes its check back');
eq(asks(951), 'sales 1 sent, store 1 withdrawn', 'and the Sales ask is open again');

order(952);
ask(952, 2);
t.check(/^[0-9a-f-]{36}$/.test(check(952, 2)), 'Sales asked for all of the line: the yard can still check it');
eq(asks(952), 'sales 2 withdrawn, store 2 sent', 'one ask waits');
order(953);
ask(953, 2); check(953, 1);
eq(asks(953), 'sales 2 withdrawn, store 1 sent', 'fewer came than Sales said: the count at the gate is what the Manager decides');
// 0230: the same return sent twice (a lost answer) is one.
order(955);
const first = check(955, 1);
eq(check(955, 1), first, 'sent again: the one that waits is given back');
eq(asks(955), 'store 1 sent', 'and only one waits');
order(954);
t.check(/^[0-9a-f-]{36}$/.test(check(954, 1)) && asks(954) === 'store 1 sent', 'a return nobody asked first works as before');
eq(sees("select count(*) from push_outbox where kind = 'invoice.ask.decided'"), '0', 'a withdrawn ask tells nobody it was decided');
psql(['-qAt', '-c', `drop database if exists ${db}`]);
process.exit(t.done() ? 1 : 0);
