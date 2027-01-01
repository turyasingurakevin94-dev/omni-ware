#!/usr/bin/env node
'use strict';
/*
 * Runs every *.test.js in this directory.
 *
 * The npm "test" script used to list the files by hand. Adding a test file
 * without also editing package.json meant it simply never ran, and the
 * suite stayed green while covering less than it appeared to -- the same
 * enumeration bug that let a third copy of applyMomoPaymentToOrder keep a
 * payment bug through a review that named two files.
 *
 * Discovery, not a list. A new test file runs the moment it exists.
 *
 * Two switches, both for the GitHub check (the whole-project review, step 11):
 *
 *   OW_PG_REQUIRED=1   a test that says it skipped its database half (no OW_PG)
 *                      FAILS. 67 files test the money and stock functions on a
 *                      real database; without one they printed "skip" and
 *                      counted as passed, so the check was green while no money
 *                      function had been run.
 *   OW_TEST_JOBS=4     run that many files side by side (each database test
 *                      makes its own database, by its own name). 1 when unset,
 *                      so a run at a desk reads top to bottom as before.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const dir = __dirname;
const files = fs.readdirSync(dir)
  .filter(f => f.endsWith('.test.js'))
  .sort();

if (!files.length) {
  console.error('No *.test.js files found in', dir);
  process.exit(1);
}

const needPg = process.env.OW_PG_REQUIRED === '1';
const jobs = Math.max(1, Math.min(16, Number(process.env.OW_TEST_JOBS) || 1));
/** What a test prints when it leaves its database half out. */
const SKIPPED = /^skip\s+- OW_PG is not set|skipped \(set OW_PG\)/m;

if (needPg && !process.env.OW_PG) {
  console.error('OW_PG_REQUIRED is set but OW_PG is not: the database tests would all skip. Give the run a database.');
  process.exit(1);
}

/** One file: its output held and printed whole when it ends, so side-by-side runs do not mix their lines. */
function run(f) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, [path.join(dir, f)], { stdio: ['ignore', 'pipe', 'pipe'] });
    const out = [];
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => out.push(d));
    child.on('close', (status) => {
      const text = Buffer.concat(out).toString('utf8');
      process.stdout.write(text);
      resolve({ f, status, skipped: SKIPPED.test(text), ms: Date.now() - t0 });
    });
  });
}

(async () => {
  const t0 = Date.now(), results = [];
  let next = 0;
  // The walks on the test shop (*-testshop) share one shop and each sets it up afresh: one after another, never two at once.
  const shop = files.filter((f) => /-testshop\.test\.js$/.test(f)), rest = files.filter((f) => !shop.includes(f));
  const worker = async () => { while (next < rest.length) results.push(await run(rest[next++])); };
  const inTurn = async () => { for (const f of shop) results.push(await run(f)); };
  if (jobs === 1) { await worker(); await inTurn(); } else await Promise.all([inTurn(), ...Array.from({ length: jobs - 1 }, worker)]);

  const failed = results.filter((r) => r.status !== 0).map((r) => r.f).sort();
  const skipped = results.filter((r) => r.skipped).map((r) => r.f).sort();
  console.log('');
  const slow = results.slice().sort((a, b) => b.ms - a.ms).slice(0, 10);
  console.log(`Slowest: ${slow.map((r) => `${r.f.replace(/\.test\.js$/, '')} ${Math.round(r.ms / 1000)} s`).join(', ')}`);
  console.log(`${files.length} files in ${Math.round((Date.now() - t0) / 1000)} s, ${jobs} at a time.`);
  if (skipped.length) console.log(`${skipped.length} file(s) left their database half out (no OW_PG)${needPg ? ': ' + skipped.join(', ') : '.'}`);
  if (needPg && skipped.length) {
    console.log('OW_PG_REQUIRED is set: a skipped database test is a failed run.');
    process.exit(1);
  }
  if (failed.length) {
    console.log(`${failed.length} of ${files.length} test file(s) failed: ${failed.join(', ')}`);
    process.exit(1);
  }
  console.log(`All ${files.length} test files passed.`);
})();
