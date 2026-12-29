#!/usr/bin/env node
'use strict';
/*
 * The Supabase CLI in the workflows: a fixed version, and commands that say
 * which project they change and that the answer is yes.
 *
 * On 29 Dec 2026 `version: latest` became CLI v3, which will not change a
 * hosted project from a run that cannot be asked, unless it is given --yes.
 * The deploy stopped. `db push` had changed too: with no --remote it now
 * means a local database.
 *
 * Run: node test/supabase-cli.test.js   (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('Supabase CLI in the workflows');
const DIR = '.github/workflows';
const versions = new Set();
let changes = 0;

fs.readdirSync(path.join(ROOT, DIR)).filter((f) => /\.ya?ml$/.test(f)).forEach((f) => {
  const src = read(`${DIR}/${f}`);
  src.split(/uses: supabase\/setup-cli@/).slice(1).forEach((step) => {
    const v = (/^\S+\s+with:\s+version: (\S+)/.exec(step) || [])[1];
    versions.add(v);
    t.check(/^\d+\.\d+\.\d+$/.test(v || ''), `${f} installs one fixed CLI version (${v})`);
  });
  src.split('\n').filter((l) => !/^\s*#/.test(l) && /\bsupabase (functions deploy|db push)\b/.test(l)).forEach((l) => {
    changes++;
    t.check(/ --remote="\$[A-Z_]+"/.test(l) && / --yes\b/.test(l), `${f} names the project and answers yes: ${l.trim()}`);
  });
});

t.check(changes >= 3, `the commands that change a project were found (${changes})`);
t.check(versions.size === 1, `every workflow uses the same CLI version (${[...versions].join(', ')})`);

process.exit(t.done() ? 1 : 0);
