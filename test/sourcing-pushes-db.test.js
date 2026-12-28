#!/usr/bin/env node
'use strict';
/*
 * The Sourcing redesign's pushes (0194; docs/audit/sourcing/handover.md
 * "### 0194 · the final list", D1 and D3; the Main board of
 * docs/canvas/sourcing-agent/Main.dc.html): each hand-off that waits on
 * someone pushes that person once, in the agreed words, and never the owner.
 *
 *   1. The SQL text: header, no role or task changes, every kind and its words.
 *   2. A REAL database, when OW_PG names one: every migration in order, 0194
 *      run twice, then test/fixtures/sourcing-pushes-scenario.sql.
 *
 * Run: node test/sourcing-pushes-db.test.js
 *      OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/sourcing-pushes-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { read, createReporter } = require('./_extract');

const t = createReporter('The Sourcing pushes (0194)');
const raw = read('supabase/migrations/0194_sourcing_pushes.sql');
const sql = raw.replace(/--[^\n]*/g, '');
const fn = (name) => {
  const at = sql.indexOf(`create or replace function ${name}(`);
  return at < 0 ? '' : sql.slice(at, sql.indexOf('$$;', sql.indexOf('$$', at) + 2) + 3);
};

/* ---------------- 1. the SQL text ---------------- */
{
  t.check(/Safe to run twice/.test(raw) && /ROLLBACK/.test(raw) && /CHECK AFTERWARDS/.test(raw), 'the header says it runs twice, and how to check and roll back');
  const row = (/^\| 0194 \| (.*)$/m.exec(read('docs/decision-rights.md')) || [])[1] || '';
  t.check(/0194_sourcing_pushes\.sql/.test(row) && /send_to_sales/.test(row), 'docs/decision-rights.md reserves 0194 and says what it holds');
  t.check(!/insert into role_tasks|delete from role_tasks|update role_tasks/i.test(sql), 'no role or task changes');
  t.check(!/create table/i.test(sql), 'no new table: every push rides what the schema has');
  t.check(/perform ow_push\(/.test(sql) && !/insert into push_outbox/.test(sql), 'every push goes through 0120\'s ow_push, never straight into the outbox');
  t.check(!/'prices\.help'/.test(sql), 'prices.help (optional, an open question) is left out');
  // The agreed words, kind by kind (title, then the body's fixed parts).
  const words = [
    ['request.found', "'Found'"], ['request.dropped', "'Not found'"], ['request.listed', "'Listed'"],
    ['markup.new', "'New item to price'", "' · cost '", "' · a rival shop '"],
    ['client.wants', "' wants '", "' on the shelf'"], ['cost.up', "'Cost up'", "' → '"],
    ['supplier.proposal', "' sent a price'", "' (was '"], ['name.ask', "'Teach a word?'", "' says “'", "'” is '"],
    ['sourcing.request', "'A new ask'", "'from a chat · '", "' asks for '"],
    ['sourcing.waits', "': the client waits'", "' · find a supplier'", "' is finding it'", "' · the client waits'"],
    ['sourcing.dropped', "'Removed at Checking'"], ['sourcing.found', "'Found'", "' a '"],
    ['prices.confirm', "'Confirm today’s prices'", "' to confirm'"],
  ];
  for (const [kind, ...parts] of words) {
    const missing = [`'${kind}'`, ...parts].filter((w) => !sql.includes(w));
    t.check(!missing.length, `${kind} in the agreed words (${missing.join(', ') || 'all there'})`);
  }
  t.check(!/We sell it now|A line was dropped at Checking|prices to confirm today|found a supplier/.test(sql), 'the old words are gone from what 0194 writes');
  t.check(/'quiet', true/.test(fn('sourcing_leads_ow_push')) && /'quiet', true/.test(fn('prices_ow_cost_up')), 'request.found and cost.up are marked quiet');
  t.check(/ow_req_waits\(e\)/.test(fn('sourcing_leads_ow_push4')) && /ow_lead_price\(o\) is not null\) then return null/.test(fn('sourcing_leads_ow_push4'))
    && /'found:' \|\| new\.id \|\| ':' \|\| coalesce\(r ->> 'orderId', ''\)/.test(fn('sourcing_leads_ow_push4')),
    'sourcing.found moved to the first saved price of a client-waits ask, under 0144\'s key');
  t.check(/drop trigger if exists products_ow_markup_push on products/.test(sql) && /'markup:' \|\| new\.product_id/.test(sql),
    'markup.new replaces 0184\'s markup.wanted, under its key: one push per item');
  t.check(/not like 'Joined %'/.test(fn('sourcing_leads_ow_push')), 'a merge ("Joined …") is not "Not found"');
  t.check(/has_task\(p_shop, 'sourcing\.lead'\)/.test(fn('send_to_sales')) && /'quote\.make'/.test(fn('send_to_sales')), 'send_to_sales: Sourcing only, to the client\'s salesperson, else Sales on duty');
  t.check(/"sourcing answers supplier proposals"[\s\S]*has_task\(shop_id, 'price\.list'\)/.test(sql), 'a supplier\'s price is answered by price.list (Sourcing), never the owner\'s queue');
  t.check(/"sourcing reads name asks"[\s\S]*has_task\(shop_id, 'product\.edit'\)/.test(sql), 'an agent\'s word is read and closed by product.edit (Sourcing)');
  t.check(/security definer set search_path = public/.test(sql) && (sql.match(/exception when others then/g) || []).length >= 10, 'triggers are security definer with a pinned search_path, and a failed push never stops the write');
}

/* ---------------- 2. on a real database ---------------- */
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so the scenario is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const db = 'ow_sourcing_pushes_test';
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
const errs = (r) => (r.stderr || '').trim().split('\n').filter((l) => /ERROR/.test(l));

const reset = psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
t.check(reset.status === 0, `a fresh database was made (${(reset.stderr || '').trim().slice(0, 200)})`);
const shim = fs.readFileSync(path.join(__dirname, 'fixtures', 'supabase-shim.sql'), 'utf8');
t.check(onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], shim).status === 0, 'the Supabase stand-in applied');

const migDir = path.join(__dirname, '..', 'supabase', 'migrations');
const failed = [];
fs.readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort().forEach((f) => {
  const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, f)]);
  if (r.status !== 0) failed.push(`${f}: ${(r.stderr || '').trim().split('\n')[0]}`);
});
t.check(failed.length === 0, `every migration applied, in order (${JSON.stringify(failed)})`);
const again = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, '0194_sourcing_pushes.sql')]);
t.check(again.status === 0, `0194 runs a second time without error (${errs(again)[0] || 'ok'})`);

const r = onDb(['-qAt', '-F', '\t'], fs.readFileSync(path.join(__dirname, 'fixtures', 'sourcing-pushes-scenario.sql'), 'utf8'));
const rows = (r.stdout || '').split('\n').filter((l) => /^(PASS|FAIL)\t/.test(l));
t.check(rows.length >= 70, `the scenario ran (${rows.length} cases${errs(r).length ? '; ' + errs(r).slice(0, 2).join(' | ') : ''})`);
rows.forEach((l) => { const [verdict, label, got] = l.split('\t'); t.check(verdict === 'PASS', `${label} — ${got}`); });

psql(['-qAt', '-c', `drop database if exists ${db}`]);
process.exit(t.done() ? 1 : 0);
