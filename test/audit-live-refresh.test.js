#!/usr/bin/env node
'use strict';
// This test reads the built sales.html (switched 2026-12-29).
/*
 * The audit of 19 October 2026, part two: what the phones read, and how often.
 *
 * Measured on a shop of 1,500 orders and 3,000 cash lines (headless Chromium,
 * the real pages against a real database): every role app read the WHOLE
 * order history at boot (2 MB raw) and again on every poll -- Sales every 60 s,
 * Buyer/Store/Manager every 45 s, Accounts and Owner the whole books every
 * 90 s (29 reads, 3 MB) -- and rewrote a 3 MB snapshot each time. A bare
 * .limit() above 1,000 was cut at 1,000 rows by PostgREST with HTTP 200 and
 * no error (supabase/config.toml max_rows), so the month's cash book, the
 * stock log and the owner's log silently lost rows on a busy shop. The
 * database client came unpinned from a CDN, in front of first paint.
 *
 * What this pins:
 *   1. The polls read the orders that can still change (liveQuoteFilter)
 *      and merge them (mergeQuotes); the whole history is read at boot and on
 *      coming back, as before.
 *   2. Accounts and Owner poll a live set, not loadAll.
 *   3. Every read that used a bare limit above 1,000 is paged through
 *      selectAll (or its filter form).
 *   4. The WhatsApp poll runs only on a shop that has WhatsApp, and slows
 *      down when Chats is not open.
 *   5. supabase-js is pinned and preconnected; the Capacitor transform still
 *      swaps it for the bundled copy and drops the preconnect.
 *   6. 0137 adds the indexes the windows and the hourly run were missing.
 *
 * Run: node test/audit-live-refresh.test.js
 */
const { read, createReporter } = require('./_extract');

const t = createReporter('the audit\'s live refresh and paging (0137)');
// The Buyer and the Store old pages (old/buyer.html, old/store.html) went on 2026-12-24; the new apps read through src/core.
// The Manager is switched: its old page's code, in old/manager.html until it goes.
// (1-4. The old Sales, Manager, Accounts and Owner pages' live window, polls and page sizes went with old/ on 2026-12-29.)

/* ---------------- 5. the database client ---------------- */
const fs = require('fs'), path = require('path');
for (const a of ['sales', 'buyer', 'store', 'manager', 'accounts', 'sourcing', 'owner', 'agent']) {
  // The Buyer, the Store and the Manager ship the built pages (the Buyer's and the Store's old pages went on 2026-12-24): only the transform is checked for them.
  const built = ['sales', 'buyer', 'store', 'manager', 'sourcing', 'accounts', 'owner'].includes(a), src = built ? '' : read(a + '.html');
  if (!built) t.check(src.includes('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js"></script>') && !/supabase-js@2\/dist/.test(src), `${a}: supabase-js is pinned`);
  if (!built) t.check(src.includes('<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>'), `${a}: and preconnected`);
  const tr = require(path.join(__dirname, '..', 'apps', a, 'src', 'transform.js'));
  const out = tr(built ? read(`${a}.html`) : src);
  t.check(out.includes('<script src="vendor/supabase.js"></script>') && !/cdn\.jsdelivr\.net/.test(out), `${a}: the app's transform still swaps it for the bundled copy and drops the preconnect`);
}

/* ---------------- 6. the indexes ---------------- */
const sql = read('supabase/migrations/0137_audit_indexes.sql');
for (const ix of ['cash_txns_shop_date_idx on cash_txns (shop_id, date)', 'stock_log_shop_date_idx on stock_log (shop_id, date)', "stock_log_shop_counts_idx on stock_log (shop_id, id desc) where type in ('count', 'correction')", 'saved_quotes_shop_status_idx on saved_quotes (shop_id, status)', "saved_quotes_due_invoice_idx on saved_quotes (shop_id) where status = 'completed' and not invoiced and not voided", 'saved_quotes_live_idx on saved_quotes (shop_id, invoiced_ts)', 'push_outbox_to_user_idx on push_outbox (to_user, id desc) where to_user is not null']) {
  t.check(sql.includes('create index if not exists ' + ix), '0137: ' + ix.split(' on ')[0]);
}
t.check(/\| 0137 \| /.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0137 for it');

process.exit(t.done() ? 1 : 0);
