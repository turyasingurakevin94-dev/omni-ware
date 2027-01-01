#!/usr/bin/env node
'use strict';
/*
 * 0215, 0216: a function that writes or reads with the owner's rights and checks nobody's is for the database alone.
 * ow_accounts_cash could be called with the site's public key and put a line in any shop's cash book.
 * Run: node test/internal-writers.test.js   (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const t = createReporter('internal writers');
const READERS = ['ow_cash_rows', 'ow_staff_name_of', 'ow_staff_user', 'cash_day_is_closed', 'ow_held_gone'];
const INSIDE = [...READERS, 'ow_accounts_cash', 'ow_accounts_log', 'ow_reserve_row_ids', 'sourcing_take_dropped_lines', 'sourcing_take_waiting_lines'];
const files = fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort();
const closing = read('supabase/migrations/0215_internal_writers_are_not_public.sql') + read('supabase/migrations/0216_internal_readers_are_not_public.sql');
t.check(/revoke all on function %s from public, anon, authenticated/.test(closing), '0215 and 0216 close them to the outside');
for (const f of INSIDE) {
  t.check(closing.includes(`'${f}'`), `${f} is one of them`);
  const again = files.filter((x) => x > '0216_z' && new RegExp('(drop function[^;]*|grant execute on function )' + f + '\\b').test(read('supabase/migrations/' + x)));
  t.check(!again.length, `${f}: no later migration drops it or opens it again${again.length ? ' (' + again.join(', ') + ')' : ''}`);
}
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]));
const apps = [...walk('src').filter((f) => /\.tsx?$/.test(f)), 'index.html', 'agent.html', 'client.html'];
const callers = apps.filter((f) => { const x = read(f); return INSIDE.some((n) => x.includes(`'${n}'`) || x.includes(`"${n}"`)); });
t.check(!callers.length, `no app calls any of them${callers.length ? ' (' + callers.join(', ') + ')' : ''}`);
process.exit(t.done() ? 1 : 0);
