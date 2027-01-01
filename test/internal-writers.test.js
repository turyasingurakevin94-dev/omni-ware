#!/usr/bin/env node
'use strict';
/*
 * 0215: a function that writes with the owner's rights and checks nobody's is for the database alone.
 * ow_accounts_cash could be called with the site's public key and put a line in any shop's cash book.
 * Run: node test/internal-writers.test.js   (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const t = createReporter('internal writers');
const FIVE = ['ow_accounts_cash', 'ow_accounts_log', 'ow_reserve_row_ids', 'sourcing_take_dropped_lines', 'sourcing_take_waiting_lines'];
const files = fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort();
const closing = read('supabase/migrations/0215_internal_writers_are_not_public.sql');
t.check(/revoke all on function %s from public, anon, authenticated/.test(closing), '0215 closes them to the outside');
for (const f of FIVE) {
  t.check(closing.includes(`'${f}'`), `${f} is one of them`);
  const again = files.filter((x) => x > '0215_z' && new RegExp('(drop function[^;]*|grant execute on function )' + f + '\\b').test(read('supabase/migrations/' + x)));
  t.check(!again.length, `${f}: no later migration drops it or opens it again${again.length ? ' (' + again.join(', ') + ')' : ''}`);
}
for (const app of ['index.html', 'agent.html', 'client.html', 'sales.html', 'accounts.html', 'store.html', 'buyer.html', 'manager.html', 'sourcing.html', 'owner.html', 'supplier.html'])
  t.check(!FIVE.some((f) => read(app).includes(`'${f}'`) || read(app).includes(`"${f}"`)), `${app} calls none of them`);
process.exit(t.done() ? 1 : 0);
