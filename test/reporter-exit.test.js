#!/usr/bin/env node
'use strict';
/*
 * A failed check must fail the run. run-all.js reads only exit codes, and
 * manager-core and manager-live-fixes ended with a bare `t.done()`: they
 * printed seven failed checks and exited 0, so npm test and CI stayed green.
 *
 * Run: node test/reporter-exit.test.js   (or: npm test)
 */
const { spawnSync } = require('child_process');
const path = require('path');
const { createReporter } = require('./_extract');

const t = createReporter('reporter exit code');
const exitOf = (body) => spawnSync(process.execPath, ['-e',
  `const t = require(${JSON.stringify(path.join(__dirname, '_extract.js'))}).createReporter('x'); ${body}`]).status;

t.check(exitOf("t.check(false, 'no'); t.done();") === 1, 'a failed check with a bare t.done() exits 1');
t.check(exitOf("t.check(false, 'no');") === 1, 'a failed check that never reaches t.done() exits 1');
t.check(exitOf("t.check(true, 'yes'); t.done();") === 0, 'all checks passed exits 0');

process.exit(t.done() ? 1 : 0);
