#!/usr/bin/env node
'use strict';
/*
 * The Accounts redesign's money writes and pushes (0197;
 * docs/spec/04-screens-accounts-data.md §1; docs/audit/accounts/handover.md
 * §1 and §4): each write books once, all or none, refuses the wrong role and
 * a closed day, still takes the calls today's apps make, and tells the person
 * who waits in the agreed words.
 *
 *   1. The SQL text: header, the contract's names and arguments, no old twin.
 *   2. A REAL database, when OW_PG names one: every migration in order, 0197
 *      run twice, then test/fixtures/accounts-money-scenario.sql, then two
 *      phones at once on one refund, one key and one transaction ID.
 *
 * Run: node test/accounts-money-db.test.js
 *      OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/accounts-money-db.test.js
 */
const { spawnSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { read, createReporter } = require('./_extract');

const t = createReporter('The Accounts money writes (0197)');
const FILE = '0197_accounts_money.sql';
const raw = read(`supabase/migrations/${FILE}`);
const sql = raw.replace(/--[^\n]*/g, '');

// The contract, §1: what the app calls each by, after the shop and before the key.
const CONTRACT = {
  receive_payment: 'p_customer_id text, p_amount numeric, p_method text, p_picks bigint[] default null, p_order_id bigint default null, p_ref text default null, p_over text default null, p_date date default null, p_label text default null',
  counter_sale: 'p_quote_id bigint, p_row jsonb, p_method text, p_given numeric, p_ref text default null',
  ow_correct_payment: 'p_order_id bigint, p_payment_id text, p_amount numeric default null, p_date date default null, p_account text default null, p_move_to bigint default null, p_to_deposit boolean default false, p_remove boolean default false, p_ref text default null, p_ask uuid default null',
  keep_payment_ask: 'p_ask uuid, p_why text default null',
  ow_settle_over: 'p_order_id bigint, p_how text, p_ask uuid default null',
  mark_sent: 'p_kind text, p_id text',
  pay_refund: 'p_refund uuid, p_account text',
  give_trip_cash: "p_ask uuid, p_amount numeric, p_account text default 'cash'",
  trip_cash_count: 'p_trip_ids text[], p_counted numeric, p_pay_back boolean default false',
  record_bill: 'p_bill jsonb',
  pay_bills: 'p_lines jsonb',
  settle_agent: 'p_agent_id text, p_orders bigint[] default null, p_account text default null, p_counted numeric default null',
  book_money: "p_kind text, p_amount numeric, p_account text, p_to text default null, p_row jsonb default '{}'::jsonb",
  mark_day_off: 'p_person text, p_day date, p_pay text',
  close_day: 'p_day date, p_counts jsonb',
  open_day_again: 'p_day date',
  set_opening_money: 'p_day date, p_counts jsonb',
};

/* ---------------- 1. the SQL text ---------------- */
{
  t.check(/Safe to run twice/.test(raw) && /ROLLBACK/.test(raw) && /CHECK AFTERWARDS/.test(raw), 'the header says it runs twice, and how to check and roll back');
  const row = (/^\| 0197 \| (.*)$/m.exec(read('docs/decision-rights.md')) || [])[1] || '';
  t.check(/0197_accounts_money\.sql/.test(row) && /refunds_due/.test(row), 'docs/decision-rights.md reserves 0197 and says what it holds');
  t.check(!/insert into role_tasks|delete from role_tasks|update role_tasks/i.test(sql), 'no role or task changes');
  for (const [name, args] of Object.entries(CONTRACT)) {
    t.check(sql.includes(`create or replace function ${name}(p_shop_id uuid, ${args}, p_key text default null) returns jsonb`), `${name} has the contract's arguments, the shop first and the key last`);
  }
  for (const old of ['receive_payment(uuid, text, numeric, text, bigint[], bigint, text, text, date, text)', 'counter_sale(uuid, bigint, jsonb, text, numeric, text)',
    'ow_correct_payment(uuid, bigint, text, numeric, date, text, bigint, boolean, boolean)', 'ow_settle_over(uuid, bigint, text)', 'trip_cash_count(uuid, text[], numeric)', 'settle_agent(uuid, text, text)']) {
    t.check(sql.includes(`drop function if exists ${old};`), `the old ${old.split('(')[0]} goes, so no call is ambiguous`);
  }
  t.check(/alter table money_keys enable row level security/.test(sql) && /alter table refunds_due enable row level security/.test(sql), 'both new tables have row-level security');
  t.check(/cron\.schedule\('ow-pay-due', '0 4 \* \* \*'/.test(sql) && /cron\.schedule\('ow-day-open', '0 5 \* \* \*'/.test(sql) && /'ow-bills-due'/.test(sql), '07:00 and 08:00 in Kampala, in place of the old bills push');
  t.check(!/insert into push_outbox/.test(sql), 'every push goes through ow_push, never straight into the outbox');
}

/* ---------------- 2. on a real database ---------------- */
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so the scenario is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const db = 'ow_accounts_money_test';
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
const errs = (r) => (r.stderr || '').trim().split('\n').filter((l) => /ERROR/.test(l));
const one = (q) => (onDb(['-qAt', '-c', q]).stdout || '').trim();

const reset = psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
t.check(reset.status === 0, `a fresh database was made (${(reset.stderr || '').trim().slice(0, 200)})`);
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], fs.readFileSync(path.join(__dirname, 'fixtures', 'supabase-shim.sql'), 'utf8')).status === 0, 'the Supabase stand-in applied');
const migDir = path.join(__dirname, '..', 'supabase', 'migrations');
const failed = [];
fs.readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort().forEach((f) => {
  const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, f)]);
  if (r.status !== 0) failed.push(`${f}: ${(r.stderr || '').trim().split('\n')[0]}`);
});
t.check(failed.length === 0, `every migration applied, in order (${JSON.stringify(failed)})`);
const again = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, FILE)]);
t.check(again.status === 0, `0197 runs a second time without error (${errs(again)[0] || 'ok'})`);
const twins = one(`select string_agg(proname || ' ' || n, ', ') from (select proname, count(*) n from pg_proc where proname in (${Object.keys(CONTRACT).map((n) => `'${n}'`).join(',')}) group by 1 having count(*) > 1) x`);
t.check(twins === '', `one of each function (${twins || 'no twins'})`);

const r = onDb(['-qAt', '-F', '\t'], fs.readFileSync(path.join(__dirname, 'fixtures', 'accounts-money-scenario.sql'), 'utf8'));
const rows = (r.stdout || '').split('\n').filter((l) => /^(PASS|FAIL)\t/.test(l));
t.check(rows.length >= 200 && !errs(r).length, `the scenario ran (${rows.length} cases${errs(r).length ? '; ' + errs(r).slice(0, 2).join(' | ') : ''})`);
rows.forEach((l) => { const [verdict, label, got] = l.split('\t'); t.check(verdict === 'PASS', `${label} — ${got}`); });

/* ---------------- 3. two phones at once ---------------- */
const S = '11111111-1111-1111-1111-111111111111';
const phone = (call) => new Promise((done) => {
  const p = spawn('psql', [`${conn} dbname=${db}`, '-qAt', '-v', 'ON_ERROR_STOP=1']);
  let out = ''; let err = '';
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
  p.on('close', (code) => done({ code, out: out.trim(), err: err.trim() }));
  p.stdin.end(`begin; set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f'; select ${call}; select pg_sleep(0.7); commit;`);
});
(async () => {
  const due = one("select id from refunds_due where order_id = 574 and paid_at is null");
  let two = await Promise.all([1, 2].map(() => phone(`pay_refund(p_shop_id => '${S}', p_refund => '${due}', p_account => 'cash')`)));
  t.check(two.filter((x) => x.code === 0).length === 1 && two.some((x) => /given already/.test(x.err)), `two phones give one refund: one does, one is told it was given (${two.map((x) => x.code).join(',')})`);
  t.check(one("select count(*) from cash_txns where quote_id = 574 and category = 'Refund'") === '1', 'and the money left once');

  two = await Promise.all([1, 2].map(() => phone(`book_money(p_shop_id => '${S}', p_kind => 'income', p_amount => 777, p_account => 'cash', p_key => 'race-1')`)));
  t.check(two.every((x) => x.code === 0) && two.filter((x) => /"again": true/.test(x.out)).length === 1 && one('select count(*) from cash_txns where amount = 777') === '1', 'one slide sent twice at once books one line, and both get the answer');

  two = await Promise.all([11, 12].map((n) => phone(`receive_payment(p_shop_id => '${S}', p_customer_id => 'C3', p_amount => ${n}, p_method => 'momo', p_ref => 'RACE1')`)));
  t.check(two.filter((x) => x.code === 0).length === 1 && one("select count(*) from cash_txns where ref = 'RACE1'") === '1', 'one transaction ID typed on two phones books once');

  two = await Promise.all([1, 2].map(() => phone(`pay_bills(p_shop_id => '${S}', p_lines => '[{"kind":"supplier","id":702,"amount":150000,"account":"bank"}]')`)));
  t.check(two.filter((x) => x.code === 0).length === 1 && one("select payload ->> 'amountPaid' from purchase_invoices where id = 702") === '300000', 'one bill paid on two phones is paid once');

  // A payment being taken while the day is closed: either it is under the count, or it is refused.
  two = await Promise.all([phone(`close_day(p_shop_id => '${S}', p_day => ow_today(), p_counts => '{"cash":1,"momo":1,"bank":1}')`),
    new Promise((ok) => setTimeout(ok, 250)).then(() => phone(`receive_payment(p_shop_id => '${S}', p_customer_id => 'C3', p_amount => 13, p_method => 'cash')`))]);
  t.check(two[0].code === 0 && two[1].code !== 0 && /closed/.test(two[1].err) && !/deadlock/.test(two.map((x) => x.err).join()), `a payment that arrives during the close waits and is refused (${two[1].err.split('\n')[0]})`);

  psql(['-qAt', '-c', `drop database if exists ${db}`]);
  process.exit(t.done() ? 1 : 0);
})();
