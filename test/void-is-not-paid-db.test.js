#!/usr/bin/env node
'use strict';
/*
 * A bill taken off is not money paid, and one thing is told once (0229, LINEUP Ac-18, X-9).
 * On a REAL database, when OW_PG names one.
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/void-is-not-paid-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { read, createReporter } = require('./_extract');
const t = createReporter('A void is not a payment (0229)');
const eq = (a, b, what) => t.check(a === b, `${what} (got ${a || 'nothing'})`);
t.check(/\| 0229 \| /.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0229');

const { isPaid, promiseState } = (() => { const out = path.join(require('os').tmpdir(), 'ow-is-paid.cjs'); require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core/money.ts')], bundle: true, format: 'cjs', platform: 'node', outfile: out, logLevel: 'silent' }); return require(out); })();
const log = (off) => [{ id: 1, day: '2027-01-01', type: 'payment', amount: 95400, orderId: 1, paymentId: null, note: '', off }];
t.check(isPaid(log(null)[0]) && !isPaid(log('void')[0]) && !isPaid(log('credit note')[0]), 'the phone: a void or a credit note is no payment');
const P = { on: '2027-01-02', madeOn: '2027-01-01', amount: 95400 };
t.check(promiseState(P, { owes: 10000, debtLog: log(null) }, '2027-01-01') === 'kept' && promiseState(P, { owes: 10000, debtLog: log('void') }, '2027-01-01') === 'open', 'and keeps no promise');
const conn = process.env.OW_PG;
if (!conn) { console.log('skip   - OW_PG is not set'); process.exit(t.done() ? 1 : 0); }
const db = 'ow_void_paid_test', S = "'11111111-1111-1111-1111-111111111111'";
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
onDb(['-qAt'], fs.readFileSync(path.join(__dirname, 'fixtures/supabase-shim.sql'), 'utf8'));
const dir = path.join(__dirname, '../supabase/migrations'), failed = [];
fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().forEach((f) => { for (const n of f.startsWith('0229') ? [1, 2] : [1]) { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(dir, f)]); if (r.status) failed.push(`${f} (${n}) ${r.stderr.slice(0, 200)}`); } });
t.check(!failed.length, `every migration applied, 0229 twice ${failed.join('; ')}`);
const seed = fs.readFileSync(path.join(__dirname, 'fixtures/cancel-ask-scenario.sql'), 'utf8').split('create table _r(')[0];
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], seed).status === 0, 'the shop went in');
const sees = (sql) => onDb(['-qAt', '-c', sql]).stdout.trim();
const as = (who, sql) => { const r = onDb(['-qAt'], `set role authenticated;\nset request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000${who}';\n${sql};`); return (r.stderr.trim() || r.stdout.trim()); };

const sys = (sql) => { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], sql); if (r.status) throw new Error(r.stderr); return r.stdout.trim(); };
const order = (id) => sys(`set session_replication_role = replica; insert into saved_quotes(id, shop_id, client_name, date, status, invoiced, amount_paid, payload) overriding system value values (${id}, ${S}, 'Lineup One', current_date, 'completed', true, 0, '{"customerId":"C1","debtCharged":92000,"takenBy":"00000000-0000-0000-0000-00000000000d","items":[{"lineId":1,"productId":"P2","productName":"Hose","unit":"Roll","qty":2,"price":40000,"sellPrice":46000,"supplierId":"__stock__"}]}')`);
const last = (id) => sees(`select type || ' ' || amount::int || ' ' || coalesce(off, 'money') from customer_debt_log where quote_id = ${id} order by id desc limit 1`);
const SRV = "set request.jwt.claims = '{\"role\":\"service_role\"}'; select set_config('ow.system','on',false);";
// Only the trigger under test: a payment's receipt and the rest have their own tests.
sys('alter table saved_quotes disable trigger user; alter table saved_quotes enable trigger saved_quotes_zz_sync_debt');
order(961); sys(`${SRV} update saved_quotes set amount_paid = 50000, payload = payload || '{"payments":[{"id":1,"amount":50000,"method":"cash","date":"2027-01-01"}]}' where id = 961`);
eq(last(961), 'payment 50000 money', 'money paid is money');
sys(`${SRV} update saved_quotes set payload = payload || '{"creditNotes":[{"id":1,"no":1,"amount":22000,"lines":[]}]}' where id = 961`);
eq(last(961), 'payment 22000 credit note', 'a credit note says so');
order(962);
sys(`set session_replication_role = origin; ${SRV} update saved_quotes set voided = true where id = 962`);
eq(last(962), 'payment 92000 void', 'a voided bill says so');

// One thing, told once.
const ask = (id, kind, role, who) => { order(id); sys(`insert into invoice_asks(shop_id, quote_id, customer_id, kind, lines, amount, reason, asked_by, asked_by_name, asked_role, status) values (${S}, ${id}, 'C1', '${kind}', '[{"idx":0,"qty":1,"name":"Hose","unit":"Roll"}]', 46000, 'x', '00000000-0000-0000-0000-00000000000${who}', 'A', '${role}', 'sent')`); };
const told = (id) => sees(`select coalesce(string_agg(right(to_user::text, 1), ',' order by right(to_user::text, 1)), 'nobody') from push_outbox where kind = 'invoice.ask.decided' and ref ->> 'quote' = '${id}'`);
const decide = (id, st) => sys(`update invoice_asks set status = '${st}', decided_by = '00000000-0000-0000-0000-00000000000b' where quote_id = ${id}`);
ask(971, 'credit', 'store', 'e'); decide(971, 'accepted'); eq(told(971), 'e', 'a return the yard checked, accepted: the yard; Sales hears credit_note.raised');
ask(972, 'credit', 'store', 'e'); decide(972, 'declined'); eq(told(972), 'd,e', 'kept as sold: both');
ask(973, 'void', 'accounts', 'f'); decide(973, 'accepted'); eq(told(973), 'nobody', 'a void Accounts asked, accepted: they hear invoice.voided');
ask(974, 'void', 'accounts', 'f'); decide(974, 'declined'); eq(told(974), 'f', 'kept as billed: told');
// 0231: a bill already paid tells nobody; one that owes tells Accounts and Sales.
sys('alter table saved_quotes enable trigger user; alter table saved_quotes disable trigger saved_quotes_zz_sync_debt');
const bill = (id, paid) => { order(id); sys(`set session_replication_role = replica; update saved_quotes set invoiced = false, amount_paid = ${paid}, payload = payload || '{"debtCharged":${92000 - paid}}' where id = ${id}`);
  const fns = sees("select string_agg(tgname, ',') from pg_trigger where tgrelid = 'saved_quotes'::regclass and not tgisinternal and tgfoid <> 'saved_quotes_ow_push4'::regproc").split(',');
  sys(fns.map((x) => `alter table saved_quotes disable trigger "${x}";`).join(' ') + ` update saved_quotes set invoiced = true where id = ${id}`);
  return sees(`select count(*) from push_outbox where kind = 'order.invoiced' and ref ->> 'id' = '${id}'`); };
eq(bill(981, 92000), '0', 'billed and paid in full: nobody is pushed');
t.check(Number(bill(982, 0)) >= 2, 'billed and owed: Accounts and Sales are');
psql(['-qAt', '-c', `drop database if exists ${db}`]);
process.exit(t.done() ? 1 : 0);
