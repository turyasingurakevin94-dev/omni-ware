#!/usr/bin/env node
'use strict';
/*
 * Shut the open doors (the whole-project review, step 1).
 *
 *   1. The live site serves only what a browser loads: .vercelignore keeps the papers, the tests, the
 *      tools, the database's files, the apps' source and the old role apps off it, and hides nothing a
 *      served page loads.
 *   2. 0206 switches the old yard hook off (0183's header: off when the new Store app replaces the old).
 *      On a REAL database, when OW_PG names one: off where the hook is, nothing where it is not, twice.
 *
 * Run: node test/shut-the-open-doors.test.js
 *      OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/shut-the-open-doors.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('shut the open doors');

/* ---------------- 1. the site ---------------- */
const ignored = read('.vercelignore').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
for (const d of ['/docs', '/.design', '/test', '/tools', '/supabase', '/src', '/old', '/apps', '/CLAUDE.md']) t.check(ignored.includes(d), `${d} is kept off the site`);
t.check(ignored.every((l) => l.startsWith('/')), 'every line names one thing at the top, so no page deeper down is hidden by chance');
// What Vercel needs to build the two server functions stays.
for (const d of ['/api', '/package.json', '/package-lock.json', '/vercel.json', '/fonts']) t.check(!ignored.includes(d), `${d} stays`);
// No served file is hidden, and no served page loads a hidden one.
const hidden = ignored.map((l) => l.slice(1));
const served = fs.readdirSync(ROOT).filter((f) => /\.(html|js|json)$/.test(f) && !hidden.includes(f) && !/^(package|package-lock|tsconfig|capacitor\.config|vercel)\.json$/.test(f));
t.check(served.length > 40 && ['index.html', 'agent.html', 'client.html', 'worker.html', 'shared-worker.js', ...fs.readdirSync(path.join(ROOT, 'src/apps')).map((a) => a + '.html')].every((f) => served.includes(f)), `${served.length} pages and scripts are still served`);
const dirs = hidden.filter((h) => !/\./.test(h.slice(1))).map((h) => h.replace(/\./g, '\\.')).join('|');
const loads = new RegExp(`(?:src|href)=["'](?:\\./|/)?(?:${dirs})/|(?:fetch|import|importScripts|register)\\(\\s*["'\`](?:\\./|/)?(?:${dirs})/`);
const bad = served.filter((f) => loads.test(read(f)));
t.check(bad.length === 0, `no served page loads from a hidden folder${bad.length ? ' — ' + bad.join(', ') : ''}`);
const api = fs.readdirSync(path.join(ROOT, 'api')).filter((f) => new RegExp(`require\\(['"]\\.\\./(?:${dirs})/|from ['"]\\.\\./(?:${dirs})/`).test(read('api/' + f)));
t.check(api.length === 0, 'no server function needs a hidden folder');

/* ---------------- 2. the old hook ---------------- */
const FILE = '0206_old_yard_hook_off.sql';
const raw = read('supabase/migrations/' + FILE);
const sql = raw.replace(/--[^\n]*/g, '');
t.check(/Safe to run twice/.test(raw) && /ROLLBACK/.test(raw) && /CHECK AFTERWARDS/.test(raw), 'the header says it runs twice, and how to check and roll back');
t.check(/disable trigger "omni-my-webhook"/.test(sql) && !/drop trigger/.test(sql), 'the hook is switched off, not dropped');
t.check(!/push-send/.test(sql) && !/push_outbox/.test(sql) && !/role_tasks/.test(sql) && !/\b(insert|update|delete)\b/i.test(sql), 'the apps\' own push hook, rights and rows are not touched');
t.check(/\| 0206 \| /.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0206');
t.check(read('docs/live/which-migrations.sql').includes("'0206'"), 'docs/live/which-migrations.sql knows 0206');
t.check(/switched it off/.test(read('docs/spec/04-screens-store-data.md')) && /switched off by `0206`/.test(read('docs/spec/06-offline-sync-push.md')), 'the spec says the hook is off');

const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so 0206 is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const db = 'ow_open_doors_test';
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, '-v', 'ON_ERROR_STOP=1', ...args], { input, encoding: 'utf8' });
t.check(psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]).status === 0, 'a fresh database was made');
const state = () => onDb(['-qAt', '-c', `select coalesce(string_agg(tgname::text || '=' || tgenabled::text, ',' order by tgname), 'none') from pg_trigger where not tgisinternal`]).stdout.trim();
// A database built from the repo has the table and no hook.
t.check(onDb(['-q'], 'create table public.saved_quotes (id bigint primary key, payload jsonb);').status === 0 && onDb(['-q'], raw).status === 0 && state() === 'none', 'with no hook, 0206 does nothing');
// The live one has the hook, and another trigger that must stay on.
const live = `create function public.noop() returns trigger language plpgsql as $f$ begin return null; end $f$;
create trigger "omni-my-webhook" after update on public.saved_quotes for each row execute function public.noop();
create trigger saved_quotes_ow_push after insert or update on public.saved_quotes for each row execute function public.noop();`;
t.check(onDb(['-q'], live).status === 0 && state() === 'omni-my-webhook=O,saved_quotes_ow_push=O', 'the hook is on beside the apps\' own trigger');
t.check(onDb(['-q'], raw).status === 0 && state() === 'omni-my-webhook=D,saved_quotes_ow_push=O', '0206 switches the hook off and leaves the apps\' trigger on');
t.check(onDb(['-q'], raw).status === 0 && state() === 'omni-my-webhook=D,saved_quotes_ow_push=O', 'run twice, the same');
t.check(onDb(['-q', '-c', 'alter table public.saved_quotes enable trigger "omni-my-webhook"']).status === 0 && state().startsWith('omni-my-webhook=O'), 'the rollback line switches it back on');
psql(['-qAt', '-c', `drop database if exists ${db}`]);

process.exit(t.done() ? 1 : 0);
