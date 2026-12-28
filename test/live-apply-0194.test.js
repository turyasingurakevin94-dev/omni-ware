#!/usr/bin/env node
'use strict';
/*
 * The live script for the Sourcing redesign's pushes (docs/live/apply-0194.sql,
 * made by `node tools/build-live-sql.js 0194`): what Kevin pastes into the live
 * project's SQL editor.
 *
 *   1. The script is the tool's output now; step 3 is one transaction that
 *      starts with step 1's checks and carries 0194 whole; steps 1, 2 and 4
 *      only read.
 *   2. On a REAL database, when OW_PG names one:
 *        - made from migrations 0001-0184 (live once apply-0184 is in):
 *          which-migrations.sql names 0194 alone; steps 1-4 run in order;
 *          run again, nothing changes; the Sourcing pushes scenario passes;
 *        - made from 0001-0183: step 1 stops and names 0184;
 *        - a function 0194 replaces (0146's agent_requests_ow_push) changed by
 *          hand: step 1 stops and names it, and step 3 run anyway writes nothing;
 *        - pasted from Windows (CRLF): steps 1, 3 and 4 still pass.
 *
 * Run: node test/live-apply-0194.test.js
 *      OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/live-apply-0194.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { read, createReporter } = require('./_extract');

const t = createReporter('The live script for 0194');
const ROOT = path.join(__dirname, '..');
const committed = read('docs/live/apply-0194.sql');
const made = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build-live-sql.js'), '0194'], { encoding: 'utf8' });
const migDir = path.join(ROOT, 'supabase', 'migrations');
const mig = fs.readFileSync(path.join(migDir, fs.readdirSync(migDir).find((f) => f.startsWith('0194_'))), 'utf8');

/* ---------------- 1. the script ---------------- */
t.check(made.status === 0 && made.stdout === committed, 'docs/live/apply-0194.sql is what `node tools/build-live-sql.js 0194` makes now (run the tool after changing a migration)');
const cut = (txt, n) => {
  const a = txt.indexOf(`-- STEP ${n} `), b = txt.indexOf(`-- STEP ${n + 1} `);
  return txt.slice(txt.lastIndexOf('-- ====', a), b < 0 ? undefined : txt.lastIndexOf('-- ====', b));
};
const step = (n) => cut(committed, n);
t.check(read('docs/live/which-migrations.sql').includes("'0194_sourcing_pushes'"), 'which-migrations.sql knows 0194');
const apply = step(3);
t.check(/\nbegin;\n/.test(apply) && /\ncommit;\n\n$/.test(apply), 'step 3 is one transaction, BEGIN to COMMIT');
const pre = (s) => (s.match(/do \$pre\$[\s\S]*?end \$pre\$;/) || [''])[0];
t.check(pre(step(1)) !== '' && apply.indexOf(pre(step(1))) > apply.indexOf('\nbegin;\n') && apply.indexOf(pre(step(1))) < apply.indexOf('-- 0194_'), 'step 3 starts with step 1\'s checks, before it writes anything');
t.check(apply.includes(mig.trim()), 'step 3 carries 0194 whole');
const writes = (s) => /\b(insert|update|delete|create|alter|drop|grant|revoke|execute)\b/i.test(s.replace(/--[^\n]*/g, '').replace(/'[^']*'/g, ''));
t.check(!writes(step(1)) && !writes(step(2)) && !writes(step(4)), 'steps 1, 2 and 4 only read');
t.check(/hgywjaifdmgrcnwxstxg/.test(committed) && /Do not edit by hand/.test(committed), 'it names the live project, and says it is generated');

/* ---------------- 2. on a real database ---------------- */
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so the script is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const shim = fs.readFileSync(path.join(__dirname, 'fixtures', 'supabase-shim.sql'), 'utf8');
const errs = (r) => (r.stderr || '').trim().split('\n').filter((l) => /ERROR/.test(l));
const onDb = (db) => (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
const drop = (...dbs) => psql(['-qAt', ...dbs.flatMap((d) => ['-c', `drop database if exists ${d}`])]);

function makeDb(db, upTo) {
  drop(db);
  psql(['-qAt', '-c', `create database ${db}`]);
  const on = onDb(db);
  on(['-qAt', '-v', 'ON_ERROR_STOP=1'], shim);
  const failed = [];
  fs.readdirSync(migDir).filter((f) => f.endsWith('.sql') && f.slice(0, 4) <= upTo).sort().forEach((f) => {
    if (on(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(migDir, f)]).status !== 0) failed.push(f);
  });
  return { on, failed };
}
const BASE = 'ow_live194_base';
function copyDb(db) {
  drop(db);
  psql(['-qAt', '-c', `create database ${db} template ${BASE}`]);
  return onDb(db);
}
const run = (on, n, text = committed) => on(['-qAt', '-v', 'ON_ERROR_STOP=1'], cut(text, n));
const oks = (r) => ((r.stdout || '').match(/\|ok\r?$/gm) || []).length;
const ROWS = (cut(committed, 4).match(/^ {2}\('0194 /gm) || []).length;

const base = makeDb(BASE, '0184');
t.check(base.failed.length === 0, `a database from 0001-0184 (${base.failed.join(', ') || 'all applied'})`);

{
  const on = copyDb('ow_live194_fresh');
  const missing = (on(['-qAt', '-F', '|'], read('docs/live/which-migrations.sql')).stdout || '').split('\n')
    .filter((l) => /\|(missing|partly)\|/.test(l)).map((l) => l.slice(0, 4)).filter((n) => n <= '0194');
  t.check(JSON.stringify(missing) === '["0194"]', `which-migrations.sql names 0194 alone as missing (${missing.join(', ')})`);
  const s1 = run(on, 1);
  t.check(s1.status === 0 && /Ready\. Step 3 puts 0194 in/.test(s1.stderr), `step 1: ready (${errs(s1)[0] || 'ok'})`);
  const s2 = run(on, 2);
  t.check(s2.status === 0 && /0194 is not in/.test(s2.stdout), `step 2 runs, reading only (${errs(s2)[0] || 'ok'})`);
  const s3 = run(on, 3);
  t.check(s3.status === 0, `step 3 applies 0194 (${errs(s3)[0] || 'ok'})`);
  const s4 = run(on, 4);
  t.check(s4.status === 0 && ROWS >= 10 && oks(s4) === ROWS && !/MISSING/.test(s4.stdout), `step 4: ok on every row (${oks(s4)} of ${ROWS}; ${errs(s4)[0] || (s4.stdout || '').split('\n').filter((l) => /MISSING/.test(l)).join('; ')})`);
  const again1 = run(on, 1), again3 = run(on, 3), again4 = run(on, 4);
  t.check(/0194 is in already/.test(again1.stderr) && again3.status === 0 && oks(again4) === ROWS, `run again: step 1 says it is in; steps 3 and 4 ok (${errs(again1)[0] || errs(again3)[0] || 'ok'})`);
  const left = (on(['-qAt', '-F', '|'], read('docs/live/which-migrations.sql')).stdout || '').split('\n').filter((l) => /\|(missing|partly)\|/.test(l) && l.slice(0, 4) <= '0194');
  t.check(left.length === 0, `then which-migrations.sql names nothing missing (${left.join('; ') || 'none'})`);
  const sc = on(['-qAt', '-F', '\t'], fs.readFileSync(path.join(__dirname, 'fixtures', 'sourcing-pushes-scenario.sql'), 'utf8'));
  const rows = (sc.stdout || '').split('\n').filter((l) => /^(PASS|FAIL)\t/.test(l));
  t.check(rows.length >= 70 && rows.every((l) => l.startsWith('PASS')), `the Sourcing pushes scenario passes on the database the script made (${rows.filter((l) => !l.startsWith('PASS')).slice(0, 2).join(' | ') || rows.length + ' cases'})`);
  drop('ow_live194_fresh');
}

{
  const { on } = makeDb('ow_live194_old', '0183');
  const s1 = run(on, 1);
  t.check(s1.status !== 0 && /Not run: 0184 not in this database yet/.test(s1.stderr), `before 0184, step 1 stops and names it (${(errs(s1)[0] || '').slice(0, 120)})`);
  drop('ow_live194_old');
}

{
  const lit = (x) => `'${x.replace(/'/g, "''")}'`;
  const on = copyDb('ow_live194_drift');
  const [sig, name, from, to] = ['agent_requests_ow_push()', 'agent_requests_ow_push (0146)', ' (agent) asks for ', ' asks for '];
  const edit = on(['-qAt', '-v', 'ON_ERROR_STOP=1', '-c', `do $x$ declare src text := pg_get_functiondef('${sig}'::regprocedure);
    begin if position(${lit(from)} in src) = 0 then raise exception 'nothing to change'; end if;
    execute replace(src, ${lit(from)}, ${lit(to)}); end $x$`]);
  const e1 = run(on, 1);
  t.check(edit.status === 0 && e1.status !== 0 && e1.stderr.includes(`${name} changed since its migration`), `${name} changed by hand: step 1 stops and names it (${(errs(edit)[0] || errs(e1)[0] || '').slice(0, 140)})`);
  const e3 = run(on, 3);
  const after = (on(['-qAt', '-c', `select to_regprocedure('send_to_sales(uuid, text, numeric, text, text)') is null and exists (select 1 from pg_trigger where tgname = 'products_ow_markup_push')`]).stdout || '').trim();
  t.check(e3.status !== 0 && after === 't', `step 3 run anyway stops first: nothing of 0194 is left (${after})`);
  drop('ow_live194_drift');
}

{
  const on = copyDb('ow_live194_crlf');
  const crlf = committed.replace(/\r?\n/g, '\r\n');
  const s1 = run(on, 1, crlf), s3 = run(on, 3, crlf), s4 = run(on, 4, crlf);
  t.check(s1.status === 0 && s3.status === 0 && oks(s4) === ROWS, `pasted from Windows: steps 1, 3 and 4 pass (${errs(s1)[0] || errs(s3)[0] || oks(s4)})`);
  drop('ow_live194_crlf');
}

drop(BASE);
process.exit(t.done() ? 1 : 0);
