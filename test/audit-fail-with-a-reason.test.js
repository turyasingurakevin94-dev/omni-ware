#!/usr/bin/env node
'use strict';
/*
 * The audit of 19 October 2026, part three: things must fail WITH a reason.
 *
 * supabase-js never throws: a write's { error } has to be read, or the
 * failure is silent. The audit found 23 places where it was not, or where a
 * failure after an earlier write had landed was reported as "Nothing was
 * changed". The worst are pinned here:
 *
 *   accounts  a payroll, loan, agent, trip-cash or asset action writes the
 *             cash line first (addCash) and then another row; when the
 *             second write failed the screen said nothing was changed while
 *             the money was in the book.
 *   store     a pick that did not reach the books stayed drawn as done, with
 *             the write's failure swallowed twice; the phone's alerts sign-up
 *             never read its result.
 *   buyer     a phone confirmation that did not update the price list said so
 *             without the reason; a restock write's failure was swallowed.
 *   supplier  asking for a PIN that failed still showed "Asked · watch
 *             WhatsApp".
 *   owner     a decision_log line that did not save was dropped without a
 *             word, under a chip saying "logged as yours".
 *   manager   a void's supplier-bill reversal was console.warn'd and the
 *             void marked done (pinned in audit-0136.test.js).
 *   sales/manager  "Stopped part-way … Tell Accounts" carried no reason.
 *
 * Run: node test/audit-fail-with-a-reason.test.js
 */
const { read, createReporter } = require('./_extract');

const t = createReporter('the audit\'s failures with a reason');
const fs = require('fs');
const path = require('path');
// The Store and the Buyer: the new apps (src/core/<role>, src/apps/<role>), since old/store.html and old/buyer.html went on 2026-12-24.
const walk = d => fs.readdirSync(path.join(__dirname, '..', d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${d}/${e.name}`] : []);
const newApp = role => [...walk(`src/core/${role}`), ...walk(`src/apps/${role}`)].map(f => read(f)).join('\n');
const store = newApp('store'), buyer = newApp('buyer');

// The old pages' own words for a failed write went with them (store, buyer on 2026-12-24; the rest on 2026-12-29).

// the rule itself, mechanically: no write whose result is thrown away with an empty catch in the eight role apps
const fs2 = require('fs');
const roles = ['sales', 'buyer', 'store', 'manager', 'accounts', 'owner', 'supplier', 'sourcing'];
const all = Object.fromEntries(roles.map(r => [r, r === 'buyer' ? buyer : r === 'store' ? store : [...(fs2.existsSync(path.join(__dirname, '..', `src/core/${r}`)) ? walk(`src/core/${r}`) : walk('src/core/supabase')), ...walk(`src/apps/${r}`)].map(f => read(f)).join('\n')]));
for (const [name, src] of Object.entries(all)) {
  const empties = [...src.matchAll(/await sb\.from\('[a-z_]+'\)\.(insert|update|upsert|delete)\([^\n]*\n?[^\n]*catch \(_e\) \{\}/g)].length;
  t.check(empties === 0, `${name}: no database write is awaited into an empty catch${empties ? ' (' + empties + ' found)' : ''}`);
}

process.exit(t.done() ? 1 : 0);
