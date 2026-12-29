#!/usr/bin/env node
'use strict';
/*
 * The GitHub check runs the database tests on a real database, and a skipped one fails the run (the
 * whole-project review, step 11). Before, 67 files printed "skip - OW_PG is not set" on GitHub and counted as
 * passed, so every money function was checked there only by looking for words in its SQL.
 *
 * Run: node test/ci-database.test.js   (or: npm test)
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { read, createReporter } = require('./_extract');

const t = createReporter('ci database');
const yml = read('.github/workflows/test.yml');
const runAll = read('test/run-all.js');

/* ---- the workflow gives the run a database, and says a skip is a failure ---- */
t.check(/services:\s*\n\s+postgres:\s*\n\s+image: postgres:16/.test(yml), 'the check starts a Postgres 16 beside the tests');
t.check(/OW_PG: host=localhost port=5432 user=postgres password=postgres/.test(yml), 'OW_PG names it');
t.check(/OW_PG_REQUIRED: '1'/.test(yml), 'OW_PG_REQUIRED is on: a skipped database test fails the run');
t.check(/OW_TEST_JOBS: '\d+'/.test(yml), 'files run side by side');
t.check(/--health-cmd "pg_isready/.test(yml), 'the tests wait until the database answers');
t.check(/run: npm test/.test(yml) && /command -v psql/.test(yml), 'npm test runs, with psql to hand');

/* ---- every database test says "skipped" in words the runner knows ---- */
const dir = __dirname;
const dbTests = fs.readdirSync(dir).filter((f) => f.endsWith('.test.js') && f !== 'ci-database.test.js' && /process\.env\.OW_PG\b/.test(fs.readFileSync(path.join(dir, f), 'utf8')));
t.check(dbTests.length >= 60, `${dbTests.length} test files have a database half`);
const SKIP_SRC = /console\.log\('skip   - OW_PG is not set/;
const odd = dbTests.filter((f) => !SKIP_SRC.test(fs.readFileSync(path.join(dir, f), 'utf8')));
t.check(odd.length === 0, `each says "skip   - OW_PG is not set" when it leaves the database out${odd.length ? ' — not: ' + odd.join(', ') : ''}`);
t.check(/SKIPPED = \/\^skip\\s\+- OW_PG is not set/.test(runAll), 'the runner looks for those words');

/* ---- side by side, two tests may make the server's roles at the same moment ---- */
t.check((read('test/fixtures/supabase-shim.sql').match(/create role \w+ [^;]*; exception when duplicate_object or unique_violation then null;/g) || []).length === 3, 'the Supabase stand-in makes its three roles safely when two tests start together');

/* ---- the runner itself, on a folder of stand-in tests ---- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ow-run-all-'));
fs.copyFileSync(path.join(dir, 'run-all.js'), path.join(tmp, 'run-all.js'));
fs.writeFileSync(path.join(tmp, 'a-plain.test.js'), "console.log('ok     - plain');\n");
fs.writeFileSync(path.join(tmp, 'b-db.test.js'), "if (!process.env.OW_PG) { console.log('skip   - OW_PG is not set, so this is not run on a database'); process.exit(0); }\nconsole.log('ok     - on a database');\n");
const go = (env) => spawnSync(process.execPath, [path.join(tmp, 'run-all.js')], { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } });

const plain = go({});
t.check(plain.status === 0 && /All 2 test files passed/.test(plain.stdout) && /1 file\(s\) left their database half out/.test(plain.stdout), 'at a desk with no database: passes, and says one file left its database half out');
const need = go({ OW_PG_REQUIRED: '1' });
t.check(need.status === 1 && /OW_PG_REQUIRED is set but OW_PG is not/.test(need.stderr), 'OW_PG_REQUIRED with no OW_PG: the run fails at once');
const withDb = go({ OW_PG_REQUIRED: '1', OW_PG: 'host=nowhere' });
t.check(withDb.status === 0 && /All 2 test files passed/.test(withDb.stdout) && !/left their database half out/.test(withDb.stdout), 'with a database named: nothing skips, the run passes');
// A test that still skips though a database is named (its own bug) fails the run.
fs.writeFileSync(path.join(tmp, 'c-stuck.test.js'), "console.log('skip   - OW_PG is not set, so this is not run on a database');\n");
const stuck = go({ OW_PG_REQUIRED: '1', OW_PG: 'host=nowhere' });
t.check(stuck.status === 1 && /a skipped database test is a failed run/.test(stuck.stdout) && /c-stuck\.test\.js/.test(stuck.stdout), 'a test that skips anyway fails the run, and is named');
fs.unlinkSync(path.join(tmp, 'c-stuck.test.js'));
fs.writeFileSync(path.join(tmp, 'd-bad.test.js'), "console.error('not ok - broken'); process.exit(1);\n");
const bad = go({ OW_TEST_JOBS: '3' });
t.check(bad.status === 1 && /1 of 3 test file\(s\) failed: d-bad\.test\.js/.test(bad.stdout) && /3 at a time/.test(bad.stdout), 'side by side: a failed file still fails the run, and is named');
fs.rmSync(tmp, { recursive: true, force: true });

process.exit(t.done() ? 1 : 0);
