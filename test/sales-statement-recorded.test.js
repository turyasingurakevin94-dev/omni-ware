#!/usr/bin/env node
'use strict';
/*
 * A statement Sales sends leaves the same record Accounts' does (the whole-project review, step 9: one job,
 * one write). Sales used to send it on WhatsApp and write nothing; Accounts wrote mark_sent (0197). Now both
 * call mark_sent, which makes the statements_sent row and the owner's log line, once per key.
 *
 * Run: node test/sales-statement-recorded.test.js   (or: npm test)
 * It reads the built sales.html scripts for the words.
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const { FakeDB } = require('./_fake-supabase');
const t = createReporter('sales statement recorded');
const W = require(path.join(ROOT, 'src/core/supabase/write.ts'));
const { salesScope } = require(path.join(ROOT, 'src/core/scope.ts'));
const S = { userId: 'u', shopId: 'shop', shopName: 'Sample Hardware', role: 'sales', name: 'Grace' };

(async () => {
  const calls = [];
  const d = new FakeDB({ rpcs: { mark_sent: (a) => { calls.push(a); return { ok: true, kind: 'statement', id: 1, customerId: a.p_id }; } } });
  await W.statementSent(d.client('sales'), S, 'C7', 'k-1');
  t.check(calls.length === 1 && calls[0].p_shop_id === 'shop' && calls[0].p_kind === 'statement' && calls[0].p_id === 'C7' && calls[0].p_key === 'k-1', 'one call to mark_sent: the shop, a statement, the customer, the key');
  t.check(!('p_ref' in calls[0]), 'and no transaction ID, which a statement has none of');

  let threw = null;
  const no = new FakeDB({ rpcs: { mark_sent: () => { const e = new Error('Sending a statement needs statement.send.'); e.code = '42501'; throw e; } } });
  try { await W.statementSent(no.client('sales'), S, 'C7', 'k-2'); } catch (e) { threw = e.message; }
  t.check(!!threw, 'a refusal is thrown, so the screen can say "not recorded"');

  t.check(salesScope('statementSent', ['C7', 'k-1']) === 'customer:C7', 'kept with no signal, it waits in that customer\'s line');
  const st = read('src/apps/sales/customers/statement.ts');
  t.check(/if \(r\.kept\) return 'Not sent yet · sends with signal';/.test(st) && st.indexOf("act('statementSent', c.id, newKey())") > st.indexOf('if (r.kept)'), 'it is recorded only once the message has gone');
  t.check(/· not recorded`/.test(st), 'and a record that fails says so, without unsending the message');
  t.check(/\('sales', 'statement\.send'\)/.test(read('supabase/migrations/0197_accounts_money.sql')) || /`statement\.send` \| Sales, Manager, Accounts/.test(read('docs/decision-rights.md')), 'Sales holds statement.send, which mark_sent asks for');
  t.check(/statementSent: \(customerId, key\) => W\.statementSent\(sb\(\), me\(\), customerId, key\)/.test(read('src/core/supabase/index.ts')), 'the real books call it');
  process.exit(t.done() ? 1 : 0);
})();
