#!/usr/bin/env node
'use strict';
/*
 * Goods that left on credit count toward the limit (0226; Kevin, 1 Jan 2027).
 *   1. The phones' rule (src/core/owing.ts outOwed, src/core/money.ts creditHold); decision-rights names 0226.
 *   2. A REAL database, when OW_PG names one: the gate's own answer, order by order.
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/goods-out-limit-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { read, createReporter } = require('./_extract');
const t = createReporter('Goods out count to the limit (0226)');
const out = path.join(os.tmpdir(), 'ow-goods-out.cjs');
require('esbuild').buildSync({ stdin: { contents: "export { outOwed } from './src/core/owing.ts'; export { creditHold } from './src/core/money.ts';", resolveDir: path.join(__dirname, '..') }, bundle: true, platform: 'node', outfile: out });
const { outOwed, creditHold } = require(out);
const o = (x) => ({ id: 1, customerId: 'A', stage: 'delivered', deliverTo: null, lines: [{ price: 100000, qty: 4, state: 'packed' }], charges: [], discount: 0, credit: null, credited: 0, paid: 0, invoiced: false, voided: false, cancelled: false, ...x });
t.check(outOwed([o({})], 'A') === 400000, 'delivered, not billed, not paid: counted');
t.check(outOwed([o({ paid: 150000 })], 'A') === 250000, 'only the unpaid part');
t.check(outOwed([o({ stage: 'road', deliverTo: 'Lineup Road' })], 'A') === 400000, 'on the truck: it has left');
t.check(outOwed([o({ stage: 'road' }), o({ stage: 'packing' }), o({ invoiced: true }), o({ voided: true }), o({ cancelled: true }), o({ customerId: 'B' })], 'A') === 0, 'at the gate, in the yard, billed, voided, cancelled, someone else\'s: not counted');
t.check(outOwed([o({})], 'A', 1) === 0, 'never itself');
const c = { owes: 22000, creditLimit: 500000, debtLog: [] };
t.check(creditHold(c, 95400, false, '2027-01-01') === null && creditHold(c, 95400, false, '2027-01-01', 21, 524700).over === true, 'the same order: inside on the bill alone, over with the goods out');
t.check(/\| 0226 \| /.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0226');

const conn = process.env.OW_PG;
if (!conn) { console.log('skip   - OW_PG is not set'); process.exit(t.done() ? 1 : 0); }
const db = 'ow_goods_out_test', S = "'11111111-1111-1111-1111-111111111111'", u = (x) => `set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000${x}';`;
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
onDb(['-qAt'], fs.readFileSync(path.join(__dirname, 'fixtures/supabase-shim.sql'), 'utf8'));
const dir = path.join(__dirname, '../supabase/migrations'), failed = [];
fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().forEach((f) => { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(dir, f)]); if (r.status) failed.push(f + ' ' + r.stderr.split('\n')[0]); });
const twice = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(dir, '0226_goods_out_count_to_the_limit.sql')]);
t.check(!failed.length && twice.status === 0, `every migration applied, 0226 twice ${failed.join('; ')} ${twice.stderr.slice(0, 200)}`);
const seed = fs.readFileSync(path.join(__dirname, 'fixtures/cancel-ask-scenario.sql'), 'utf8').split('create table _r(')[0];
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], seed).status === 0, 'the orders went in');
// Each step runs as that login; the answer is the function's own, or its error code.
const as = (who, sql) => { const r = onDb(['-qAt', '-v', 'VERBOSITY=sqlstate'], `set role authenticated;\n${u(who)}\n${sql};`); return r.stderr.trim() ? r.stderr.trim().split(/\s+/).pop() : r.stdout.trim(); };
const sees = (sql) => onDb(['-qAt', '-c', sql]).stdout.trim();


const gate = (id) => sees(`select coalesce(ow_gate_reason(shop_id, payload, amount_paid), 'none') from saved_quotes where id = ${id}`);
sees(`insert into customers(shop_id, id, name, credit_limit, debt) values (${S}, 'LIM', 'Lineup Limit', 500000, 22000)`);
const P = (n, price, more) => `'${JSON.stringify({ customerId: 'LIM', createdAt: n, items: [{ lineId: 1, productName: 'Hose', qty: 1, sellPrice: price, supplierId: '__stock__', pickStatus: 'done', pickedQty: 1 }], ...more })}'::jsonb`;
const add = (id, st, price, more, paid) => { const r = onDb(['-qAt'], `set session_replication_role = replica; insert into saved_quotes(shop_id, id, status, client_name, payload, amount_paid) values (${S}, ${id}, '${st}', 'Lineup Limit', ${P(id, price, more)}, ${paid || 0});`); if (r.stderr.trim()) console.log(r.stderr.trim().slice(0, 300)); };
add(901, 'draft', 95400);
t.check(gate(901) !== 'credit', 'owes 22,000, asks 95,400 of 500,000: not held for credit');
add(902, 'completed', 400000, { deliveredAt: '2027-01-01T09:00:00Z' });
t.check(gate(901) === 'credit', '400,000 delivered and not billed: now it is over, and held');
t.check(gate(902) !== 'x' && sees(`select ow_out_on_credit(${S}, 'LIM', '902')`) === '0', 'an order is never counted against itself');
sees('set session_replication_role = replica; update saved_quotes set amount_paid = 400000 where id = 902');
t.check(gate(901) !== 'credit', 'paid: it counts no more');
sees("set session_replication_role = replica; update saved_quotes set amount_paid = 0, status = 'pending_delivery', payload = payload || '{\"pickingStatus\":\"done\"}' where id = 902");
t.check(gate(901) !== 'credit', 'waiting at the gate: it has not left');
sees("set session_replication_role = replica; update saved_quotes set payload = payload || '{\"carrier\":{\"kind\":\"staff\",\"at\":1}}' where id = 902");
t.check(gate(901) === 'credit', 'on the truck: it has');
sees("set session_replication_role = replica; update saved_quotes set amount_paid = 95400 where id = 901");
t.check(gate(901) !== 'credit', 'the order itself is paid: no credit is asked, nobody waits');
sees("set session_replication_role = replica; update saved_quotes set amount_paid = 0 where id = 901; update saved_quotes set invoiced = true where id = 902");
t.check(gate(901) !== 'credit', 'billed: the debt carries it, never counted twice');
psql(['-qAt', '-c', `drop database if exists ${db}`]);
process.exit(t.done() ? 1 : 0);
