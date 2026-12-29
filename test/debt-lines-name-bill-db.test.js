#!/usr/bin/env node
'use strict';
/*
 * 0195 on a real Postgres: old debt-log lines that name their bill only in the note get its quote_id, so
 * ow_customer_balance counts each bill once; amounts, customers.debt, other customers' and untagged lines stay;
 * running it twice changes nothing.
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/debt-lines-name-bill-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const t = createReporter('debt lines name their bill (0195)');
const conn = process.env.OW_PG;
if (!conn) { console.log('skip   - OW_PG is not set, so this is not run on a database (see the header of this file)'); process.exit(0); }
// Its own database, as every other database test makes: the Supabase stand-in, then every migration in order.
const db = 'ow_debt_lines_name_bill_test';
const PG = `${conn} dbname=${db}`;
{
  const made = spawnSync('psql', [conn, '-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`], { encoding: 'utf8' });
  if (made.status !== 0) { console.error(made.stderr); process.exit(1); }
  const on = (args, input) => spawnSync('psql', [PG, '-qAt', '-v', 'ON_ERROR_STOP=1', ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (on([], fs.readFileSync(path.join(__dirname, 'fixtures', 'supabase-shim.sql'), 'utf8')).status !== 0) { console.error('the Supabase stand-in did not apply'); process.exit(1); }
  const dir = path.join(ROOT, 'supabase/migrations');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    const r = on(['-f', path.join(dir, f)]);
    if (r.status !== 0) { console.error(`${f}: ${r.stderr}`); process.exit(1); }
  }
}
const mig = fs.readFileSync(path.join(ROOT, 'supabase/migrations/0195_old_debt_lines_name_their_bill.sql'), 'utf8');
const sh = '00000000-0000-4000-8000-0000000d0195';
const bill = (id, cust, price) => `insert into saved_quotes (id, shop_id, client_name, date, status, invoiced, invoiced_at, invoiced_ts, amount_paid, payload) values (${id}, '${sh}', '${cust}', '2026-08-20', 'completed', true, '2026-08-20', '2026-08-20T09:00:00Z', 0, '{"customerId":"${cust}","items":[{"qty":1,"price":1,"sellPrice":${price},"productName":"x"}]}');`;
const line = (cust, type, amount, note) => `insert into customer_debt_log (id, shop_id, customer_id, date, type, amount, note) values ((select coalesce(max(id), 0) + 1 from customer_debt_log), '${sh}', '${cust}', '2026-08-20', '${type}', ${amount}, '${note}');`;
const read = (tag) => `select '${tag}|' || (select ow_customer_balance('${sh}', 'A')) || '|' || (select ow_customer_balance('${sh}', 'B')) || '|' || (select sum(amount) from customer_debt_log where shop_id = '${sh}') || '|' || (select count(*) from customer_debt_log where shop_id = '${sh}' and quote_id is not null) || '|' || (select string_agg(debt::text, ',' order by id) from customers where shop_id = '${sh}');`;
const sql = `begin; set session_replication_role = replica;
insert into shops (id, name, created_by) values ('${sh}', 'T', '${sh}');
insert into customers (shop_id, id, name, debt) values ('${sh}', 'A', 'A', 660000), ('${sh}', 'B', 'B', 0);
${bill(990192, 'A', 210000)} ${bill(990300, 'B', 0)}
${line('A', 'charge', 450000, '')} ${line('A', 'charge', 210000, 'Auto-sync — INV-990192')}
${line('B', 'charge', 50000, 'Auto-sync — INV-990192')}
set session_replication_role = origin;
${read('before')} ${mig} ${read('after')} ${mig} ${read('twice')} rollback;`;
const res = spawnSync('psql', [PG, '-qAt', '-v', 'ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8' });
if (res.status !== 0) { console.error(res.stderr); process.exit(1); }
const got = Object.fromEntries(res.stdout.split('\n').filter((l) => l.includes('|')).map((l) => { const [k, ...v] = l.split('|'); return [k, v]; }));
t.check(got.before[0] === '870000', `before: the bill counts twice (${got.before[0]})`);
t.check(got.after[0] === '660000', `after: once, as customers.debt says (${got.after[0]})`);
t.check(got.after[1] === got.before[1], 'a line naming another customer\'s bill is left alone');
t.check(got.after[2] === got.before[2] && got.after[4] === got.before[4], 'no amount and no customers.debt changes');
t.check(got.after[3] === '1', 'only the one line is tied to its bill');
t.check(got.twice.join() === got.after.join(), 'twice changes nothing');
const bad = t.done();
spawnSync('psql', [conn, '-qAt', '-c', `drop database if exists ${db}`]);
process.exit(bad ? 1 : 0);
