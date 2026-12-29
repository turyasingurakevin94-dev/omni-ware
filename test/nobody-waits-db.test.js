#!/usr/bin/env node
'use strict';
/*
 * Nobody waits unseen (0205; the whole-project review, step 4; docs/spec/06-offline-sync-push.md §6b):
 * the Buyer is told once of a new order in Checking with a line to ask a supplier for (order.to_ask), and
 * the Manager's "Approve" of a price as asked tells the salesperson (price.decided).
 *
 *   1. The SQL text, the decision-rights row, the spec, and the apps that open the pushes.
 *   2. A REAL database, when OW_PG names one: every migration in order, 0205 run twice, then
 *      test/fixtures/nobody-waits-scenario.sql.
 *
 * Run: node test/nobody-waits-db.test.js
 *      OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/nobody-waits-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('Nobody waits unseen (0205)');
const FILE = '0205_nobody_waits_unseen.sql';
const raw = read('supabase/migrations/' + FILE);
const sql = raw.replace(/--[^\n]*/g, '');

/* ---------------- 1. the text ---------------- */
{
  t.check(/Safe to run twice/.test(raw) && /ROLLBACK/.test(raw) && /CHECK AFTERWARDS/.test(raw), 'the header says it runs twice, and how to check and roll back');
  t.check(/\| 0205 \| /.test(read('docs/decision-rights.md')) && /0205 adds two handoffs/.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0205 and names its two pushes');
  t.check(/create or replace function saved_quotes_ow_push\(\)/.test(sql) && !/pg_get_functiondef/.test(sql), 'saved_quotes_ow_push is written out whole, not patched in place');
  t.check(/'order\.to_ask'/.test(sql) && /null, 'supplier\.confirm', null, ref, 'toask:' \|\| new\.id\)/.test(sql), 'order.to_ask goes to the Buyer\'s task, once an order');
  t.check(/not counter and \(tg_op = 'INSERT' or old\.status is distinct from 'draft'\)/.test(sql) && /<> '__stock__'/.test(sql), 'only as the order enters Checking; not a counter sale; shelf lines are not counted');
  t.check(/r ->> 'state' = 'approved'/.test(sql) && /' approved your price'/.test(sql) && /case when counter then ' Sell it\.' else '' end/.test(sql), '"Approve" tells the salesperson; at the counter, "Sell it."');
  t.check(/r ->> 'state' = 'changed'/.test(sql) && /' set a new price'/.test(sql) && /Tell them\./.test(sql), 'a changed price still says "set a new price … Tell them."');
  t.check(!/insert into role_tasks/.test(sql) && !/create table/.test(sql), 'no rights, no role_tasks, no table');
  // Everything the function did before is still in it.
  for (const k of ['price.waits', 'credit.hold', 'pick.short', 'agent.change', 'agent.cancel']) t.check(sql.includes(`'${k}'`), `${k} is still sent`);
  t.check(/0200: no cost yet is the Buyer's to find/.test(raw), '0200\'s rule is kept');
  const spec = read('docs/spec/06-offline-sync-push.md');
  t.check(/\| `order\.to_ask` \| Buyer \(`supplier\.confirm`\)/.test(spec) && /approved as asked \(0205/.test(spec), 'spec 06 §6b has both');
  const buyer = require(path.join(ROOT, 'src/apps/buyer/shell/pushes.ts'));
  const books = { orders: [{ id: 701, lines: [] }] };
  t.check(buyer.pushRoute({ kind: 'order.to_ask', table: 'saved_quotes', id: '701', orderId: '701' }, books).id === 'orders/order', 'the Buyer app opens the order it names');
  const sales = require(path.join(ROOT, 'src/apps/sales/shell/pushes.ts'));
  t.check(sales.routeOf({ kind: 'price.decided', orderId: '710' }, null).id === 'orders/order', 'the Sales app opens the order a price answer names');
  t.check(read('docs/live/which-migrations.sql').includes("'0205'"), 'docs/live/which-migrations.sql knows 0205');
}

/* ---------------- 2. on a real database ---------------- */
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so the scenario is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const db = 'ow_nobody_waits_test';
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
const errs = (r) => (r.stderr || '').trim().split('\n').filter((l) => /ERROR/.test(l));

const reset = psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
t.check(reset.status === 0, `a fresh database was made (${(reset.stderr || '').trim().slice(0, 200)})`);
const shim = fs.readFileSync(path.join(__dirname, 'fixtures', 'supabase-shim.sql'), 'utf8');
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], shim).status === 0, 'the Supabase stand-in applied');
const migDir = path.join(ROOT, 'supabase', 'migrations');
let bad = '';
for (const f of fs.readdirSync(migDir).filter((x) => x.endsWith('.sql')).sort()) {
  const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, f)]);
  if (r.status !== 0) { bad = `${f}: ${errs(r).slice(0, 1).join('')}`; break; }
}
t.check(!bad, `every migration applied in order${bad ? ' — ' + bad : ''}`);
const again = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, FILE)]);
t.check(again.status === 0, `0205 runs a second time${again.status ? ' — ' + errs(again).slice(0, 1).join('') : ''}`);
const marked = onDb(['-qAt', '-c', "select position('0205' in pg_get_functiondef('saved_quotes_ow_push()'::regprocedure)) > 0"]);
t.check((marked.stdout || '').trim() === 't', 'its own check afterwards says true');

const r = onDb(['-qAt', '-F', '\t'], fs.readFileSync(path.join(__dirname, 'fixtures', 'nobody-waits-scenario.sql'), 'utf8'));
const rows = (r.stdout || '').split('\n').filter((l) => /^(PASS|FAIL)\t/.test(l));
t.check(rows.length >= 13, `the scenario ran (${rows.length} cases${errs(r).length ? '; ' + errs(r).slice(0, 2).join(' | ') : ''})`);
rows.forEach((l) => { const [verdict, label, got] = l.split('\t'); t.check(verdict === 'PASS', `${label}${got ? ' — ' + got : ''}`); });

psql(['-qAt', '-c', `drop database if exists ${db}`]);
process.exit(t.done() ? 1 : 0);
