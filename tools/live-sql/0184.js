'use strict';
/*
 * The Manager's pushes, 0184, for the LIVE shop: the words of steps 1, 2 and
 * 4 around the migration. tools/build-live-sql.js puts them together and
 * writes docs/live/apply-0184.sql; test/live-apply-0184.test.js runs it.
 *
 * 0184 replaces thirteen functions whole (0120's order pushes as 0167 and 0174
 * patched them, 0153's price up, 0129's loss report, 0136's restock pushes,
 * 0169's 24-hour run, 0181's cancel ask pushes, 0157's answer_store_ask, so
 * that Keep it puts the goods on the shelf; 0176's raise_credit_note, so that
 * a credit note gives back the credit charge too; and, for the agreed answer words
 * of handover §3, 0131's credit.decided and invoice-ask pushes and 0183's
 * count and yard-return pushes and 0131's loss-report answer), changes two of 0183's in
 * place (one literal each: "Not paid yet · on credit?", "Cash first · it
 * stays"), takes two functions' push keys first (0183's trips, 0158's
 * refuse_restock_buy) and calls nine from answer_from_push; it adds the
 * credit-limit ask (customer_asks, once 0184b; Kevin, 24 Dec 2026). Step 1 holds
 * each to its migration's body, word for word (spaces and line ends aside),
 * or to 0184's own where 0184 is in already; anything else stops it.
 */

// What 0184 replaces whole, and the migration whose body it replaces.
const REPLACES = [
  ['0153', 'saved_quotes_ow_price_up', 'saved_quotes_ow_price_up()'],
  ['0129', 'stock_reports_ow_push', 'stock_reports_ow_push()'],
  ['0136', 'restock_buys_ow_push', 'restock_buys_ow_push()'],
  ['0169', 'ow_invoice_due_orders', 'ow_invoice_due_orders()'],
  ['0181', 'cancel_asks_ow_push', 'cancel_asks_ow_push()'],
  ['0157', 'answer_store_ask', 'answer_store_ask(uuid, text, text)'],
  // The agreed words (0184 §14): "On credit", "Voided" / "Kept as billed", "Count taken", "Credit note raised" / "Kept as sold",
  // "Written off" / "Kept on the shelf", and the asks "Return asked" / "Void asked".
  ['0131', 'saved_quotes_ow_push2', 'saved_quotes_ow_push2()'],
  ['0131', 'invoice_asks_ow_push2', 'invoice_asks_ow_push2()'],
  ['0183', 'stock_counts_ow_push', 'stock_counts_ow_push()'],
  ['0183', 'invoice_asks_ow_a_yard_push', 'invoice_asks_ow_a_yard_push()'],
  ['0131', 'stock_reports_ow_push2', 'stock_reports_ow_push2()'],
  // A credit note gives back the credit charge on what comes back (0184 §15; Kevin, 24 Dec 2026): only its amount changed.
  ['0176', 'raise_credit_note', 'raise_credit_note(uuid, bigint, jsonb, text, boolean, uuid)'],
];
// 0120's saved_quotes_ow_push, as 0167 and 0174 left it by a text replace: held by what those two wrote into it.
const ORDER_PUSH = 'saved_quotes_ow_push()';
// What it changes in place: 0183's two literals, from WAS to NOW.
const PATCHES = [['0183', 'saved_quotes_ow_a_yard_push', 'saved_quotes_ow_a_yard_push()'], ['0183', 'saved_quotes_ow_push_money', 'saved_quotes_ow_push_money()']];
const SWAPS = [['Not paid yet · let it go on credit?', 'Not paid yet · on credit?'], ["'Cash first · keep it'", "'Cash first · it stays'"]];
// What it leans on, unchanged: its push keys are taken first, or answer_from_push calls it.
const LEANS = [
  ['0183', 'collection_trips_ow_push', 'collection_trips_ow_push()'],
  ['0158', 'refuse_restock_buy', 'refuse_restock_buy(uuid)'],
  ['0122', 'accept_trip_difference', 'accept_trip_difference(text)'],
  ['0122', 'dismiss_stock_report', 'dismiss_stock_report(uuid)'],
  ['0122', 'decide_invoice_ask', 'decide_invoice_ask(uuid, text)'],
  ['0136', 'hold_restock_buy', 'hold_restock_buy(uuid, boolean)'],
  ['0181', 'answer_cancel_ask', 'answer_cancel_ask(uuid, boolean, text, text, text)'],
  ['0165', 'ow_patch_order', 'ow_patch_order(uuid, bigint, jsonb, text, text, text[], text)'],
];
// What it makes.
const OWN = [
  ['ow_push_ask_state', 'ow_push_ask_state(uuid, text, jsonb)'],
  ['ow_push_actions', 'ow_push_actions(uuid, text, text, jsonb)'],
  ['answer_from_push', 'answer_from_push(bigint, text, uuid)'],
  ['saved_quotes_ow_mgr_push', 'saved_quotes_ow_mgr_push()'],
  ['collection_trips_ow_a_mgr_push', 'collection_trips_ow_a_mgr_push()'],
  ['nudge_person', 'nudge_person(uuid, uuid, bigint, text)'],
  ['manager_notes_ow_push', 'manager_notes_ow_push()'],
  ['products_ow_markup_push', 'products_ow_markup_push()'],
  ['payment_promises_ow_push', 'payment_promises_ow_push()'],
  ['ask_credit_limit', 'ask_credit_limit(uuid, text, numeric, int, text)'],
  ['withdraw_customer_ask', 'withdraw_customer_ask(uuid)'],
  ['answer_credit_limit', 'answer_credit_limit(uuid, boolean, numeric, int, text)'],
  ['customer_asks_ow_push', 'customer_asks_ow_push()'],
  ['ow_invoice_ask_words', 'ow_invoice_ask_words(invoice_asks)'],
  ['ow_credit_charge_share', 'ow_credit_charge_share(jsonb, numeric)'],
];

const IN = `(to_regprocedure('answer_from_push(bigint, text, uuid)') is not null
         and exists (select 1 from pg_trigger where tgname = 'push_outbox_ow_actions')
         and exists (select 1 from pg_trigger where tgname = 'saved_quotes_ow_mgr_push')
         and exists (select 1 from pg_trigger where tgname = 'collection_trips_ow_a_mgr_push')
         and exists (select 1 from pg_trigger where tgname = 'customer_asks_ow_push')
         and position('Count taken' in coalesce((select p.prosrc from pg_proc p where p.oid = to_regprocedure('stock_counts_ow_push()')), '')) > 0)`;

const q = (s) => s.replace(/'/g, "''");
// A function's body in this database, read as ctx.fingerprint reads a migration's.
const fp = (sig) => `(select md5(translate(p.prosrc, chr(32) || chr(9) || chr(13) || chr(10), '')) from pg_proc p where p.oid = to_regprocedure('${sig}'))`;
// The same, with 0184's literals undone (a function 0184 changed in place, read as it was).
const fpUndone = (sig) => `(select md5(translate(${SWAPS.reduce((acc, [was, now]) => `replace(${acc}, '${q(now)}', '${q(was)}')`, 'p.prosrc')}, chr(32) || chr(9) || chr(13) || chr(10), '')) from pg_proc p where p.oid = to_regprocedure('${sig}'))`;
const src = (sig) => `coalesce((select p.prosrc from pg_proc p where p.oid = to_regprocedure('${sig}')), '')`;
// 0120's order pushes as 0167 and 0174 left them.
const ORDER_OLD = `(position('no limit set' in ${src(ORDER_PUSH)}) > 0 and position('ow_oldest_debt_days' in ${src(ORDER_PUSH)}) > 0
         and position('Delivered — ready to invoice' in ${src(ORDER_PUSH)}) > 0)`;

module.exports = {
  first: 184,
  last: 184,

  header: `-- =====================================================================
-- The Manager's pushes, 0184, for the LIVE shop.
-- GENERATED by tools/build-live-sql.js 0184 from supabase/migrations.
-- Do not edit by hand: change the migration, then run the tool again.
--
--   0184  every ask that waits on the Manager pushes her with who asks and
--         the evidence; every answer is told by her name to the people it
--         changes (a cancel to the Buyer, a void and a credit note to
--         Accounts and Sales, an agent's answer to the Buyer, a check-in's
--         answer to the trip's runner too, a goal, a new item to price, a
--         promise); a nudge is a push (nudge_person); a push may carry its
--         one safe answer (push_outbox.actions, answer_from_push), never a
--         money move. "Delivered — ready to invoice" stops: the 24-hour run
--         bills it. Sales or Accounts may ask the Manager for a credit limit
--         (customer_asks); Keep it on goods not on the list now puts them on
--         the shelf at the supplier's cost (Kevin, 24 Dec 2026). A credit
--         note on a bill on credit gives back the goods and their share of
--         the credit charge (5 × 42,500 = 212,500 + 2% → 216,750 off; Kevin,
--         24 Dec 2026); a bill not on credit is unchanged. The answers
--         the Store and Sales hear say the agreed words: "On credit", "Cash
--         first", "Count taken", "Count it again", "Credit note raised",
--         "Kept as sold", "Voided", "Kept as billed", "Written off", "Kept on
--         the shelf"; a void or return asked of the Manager reads "Grace ·
--         Void asked · #0548" with its evidence. No role or task changes.
--
-- How to run it, in the live project's SQL editor (Omni-ware, ref
-- hgywjaifdmgrcnwxstxg):
--   0. First, docs/live/which-migrations.sql (read-only): only 0184 should
--      be missing (0183 goes in first: docs/live/apply-0183.sql).
--   1. Paste and run STEP 1 alone. It changes nothing. If it stops, it
--      says what is missing or changed; do not go on.
--   2. Run the STEP 2 queries. They change nothing. They list what the
--      staff will notice: tell the Manager, Sales, the Buyer and Accounts
--      before step 3.
--   3. Run STEP 3, from BEGIN to COMMIT, in one go. It is one transaction:
--      if it stops with an error, nothing has changed. Running it a
--      second time is safe.
--   4. Run the STEP 4 query. Every row should say ok.
--   5. When the new Manager app ships: turn off the Database Webhook for
--      notify-stock-count (stock.count.sent replaces it).
-- =====================================================================
`,

  step1: (ctx) => `-- =====================================================================
-- STEP 1  PREREQUISITES (read-only)
-- =====================================================================
${checks(ctx)}`,

  beforeApply: (ctx) => `-- Step 1's checks again: where step 1 stops, this stops before it writes anything.
${checks(ctx)}`,

  step2: () => `-- =====================================================================
-- STEP 2  PREVIEW (read-only): what the staff will notice
-- =====================================================================
select case when ${IN} then '0184 is in: step 3 puts it in again, changing nothing' else '0184 is not in: step 3 puts it in' end as state;

-- a) New and re-worded pushes, by who gets them: the Manager (every ask,
--    with who asks and the evidence; no more "Delivered — ready to
--    invoice"), Sales (a void, a credit note, a nudge, a goal, a new price
--    only when it moved), the Buyer (a cancel, an agent's answer, a
--    check-in's answer), Accounts (a void, a credit note). By role:
select m.role, count(*) as people
  from shop_members m where m.role in ('manager', 'sales', 'buyer', 'accounts', 'store', 'sourcing')
 group by m.role order by m.role;

-- b) Delivered orders not yet billed: they bill themselves 24 hours after
--    delivery as before; the Manager is no longer pushed for each.
select count(*) as delivered_not_billed
  from saved_quotes q where q.status = 'completed' and not q.invoiced and not coalesce(q.voided, false);

-- c) Goods not on the list that still wait on Keep it: once kept after this,
--    they go on the shelf at the supplier's cost (the ones kept before stay
--    as they are: count them in if they are on the shelf).
select a.status, count(*) as extras
  from store_asks a where a.kind = 'extra' group by a.status order by a.status;

-- d) Credit notes already raised on bills on credit: they keep their amount
--    (the charge on those goods stays on the bill); the ones raised after
--    this give the charge back too. How many, and the charge they left:
select count(*) as notes_on_credit_bills,
       coalesce(sum(round(ow_num(c ->> 'amount') * ow_num(q.payload -> 'credit' ->> 'pct') / 100)), 0) as charge_left_on_them
  from saved_quotes q, jsonb_array_elements(case when jsonb_typeof(q.payload -> 'creditNotes') = 'array' then q.payload -> 'creditNotes' else '[]'::jsonb end) c
 where jsonb_typeof(c) = 'object' and coalesce(c ->> 'voided', 'false') <> 'true' and not (c ? 'charge')
   and coalesce(ow_num(q.payload -> 'credit' ->> 'pct'), 0) > 0;
`,

  step4: (ctx) => `-- =====================================================================
-- STEP 4  CHECK AFTERWARDS (read-only): every row says ok
-- =====================================================================
select m, case when ok then 'ok' else 'MISSING' end from (values
  ('0184 the pushes and push answers', ${IN}),
  ('0184 push_outbox.actions, answered, push_subscriptions.app_build', (select count(*) = 3 from information_schema.columns c where c.table_schema = 'public'
     and (c.table_name, c.column_name) in (('push_outbox', 'actions'), ('push_outbox', 'answered'), ('push_subscriptions', 'app_build')))),
  ('0184 customer_asks', to_regclass('public.customer_asks') is not null),
  ('0184 saved_quotes_ow_push', ${fp(ORDER_PUSH)} = '${ctx.fingerprint('saved_quotes_ow_push', '0184')}'),
${REPLACES.map(([, fn, sig]) => `  ('0184 ${fn}', ${fp(sig)} = '${ctx.fingerprint(fn, '0184')}')`).join(',\n')},
${PATCHES.map(([no, fn, sig]) => `  ('0184 ${fn} in the new words', position('${q(SWAPS[0][1])}' in ${src(sig)}) > 0 and ${fpUndone(sig)} = '${ctx.fingerprint(fn, no)}')`).join(',\n')},
${OWN.map(([fn, sig]) => `  ('0184 ${fn}', ${fp(sig)} = '${ctx.fingerprint(fn, '0184')}')`).join(',\n')}
) as t(m, ok);
`,
};

// Step 1's checks; step 3 starts with them too.
function checks(ctx) {
  return `do $pre$
declare
  missing text[] := '{}';
  shape text[] := '{}';
  t text;
begin
  if to_regprocedure('ow_num(text)') is null or to_regprocedure('ow_pick_shortfall(jsonb)') is null
     or to_regprocedure('ow_line_waits_price(uuid, jsonb, jsonb)') is null
     or to_regprocedure('ow_stock_move(uuid, text, numeric, text, numeric, text, text, numeric, text)') is null then missing := missing || '0119'::text; end if;
  if to_regprocedure('ow_last_known_cost(uuid, text, text, text)') is null then missing := missing || '0143'::text; end if;
  if to_regprocedure('ow_push(uuid, text, text, text, uuid, text, text, jsonb, text)') is null or to_regprocedure('ow_push_recipients(bigint)') is null then missing := missing || '0120'::text; end if;
  if to_regprocedure('manager_log_decision(uuid, text, text, numeric, jsonb, jsonb, jsonb)') is null then missing := missing || '0122'::text; end if;
  if to_regprocedure('ow_line_under_cost(uuid, jsonb, jsonb)') is null then missing := missing || '0153'::text; end if;
  if to_regprocedure('ow_member_name(uuid, uuid)') is null then missing := missing || '0164'::text; end if;
  if to_regprocedure('ow_order_total(uuid, jsonb, boolean)') is null then missing := missing || '0165'::text; end if;
  if to_regprocedure('raise_credit_note(uuid, bigint, jsonb, text, boolean, uuid)') is null then missing := missing || '0176'::text; end if;
  if to_regprocedure('ow_oldest_debt_days(uuid, text)') is null then missing := missing || '0174'::text; end if;
  if to_regclass('public.cancel_asks') is null then missing := missing || '0181'::text; end if;
  if to_regprocedure('ow_who(uuid, uuid)') is null or to_regprocedure('ow_order_label(bigint)') is null then missing := missing || '0183'::text; end if;
  foreach t in array array['saved_quotes', 'collection_trips', 'stock_counts', 'stock_reports', 'invoice_asks', 'restock_buys', 'store_asks',
                           'manager_notes', 'payment_promises', 'products', 'push_outbox', 'push_subscriptions', 'decision_log'] loop
    if to_regclass('public.' || t) is null then missing := missing || ('table ' || t); end if;
  end loop;
  if array_length(missing, 1) is not null then
    raise exception 'Not run: % not in this database yet. Run them first, in order, then this.', array_to_string(missing, ', ');
  end if;

  -- What 0184 replaces, changes or leans on must be as its migration left it (or as 0184 left it,
  -- where 0184 is in). Read without spaces and line ends, so a paste from Windows still matches.
  if not ${ORDER_OLD} and ${fp(ORDER_PUSH)} is distinct from '${ctx.fingerprint('saved_quotes_ow_push', '0184')}' then
    shape := shape || 'saved_quotes_ow_push (0120, 0167, 0174)'::text; end if;
${REPLACES.map(([no, fn, sig]) => `  if ${fp(sig)} is distinct from '${ctx.fingerprint(fn, no)}' and ${fp(sig)} is distinct from '${ctx.fingerprint(fn, '0184')}' then
    shape := shape || '${fn} (${no})'::text; end if;`).join('\n')}
${PATCHES.map(([no, fn, sig]) => `  if ${fpUndone(sig)} is distinct from '${ctx.fingerprint(fn, no)}' then
    shape := shape || '${fn} (${no})'::text; end if;`).join('\n')}
${LEANS.map(([no, fn, sig]) => `  if ${fp(sig)} is distinct from '${ctx.fingerprint(fn, no)}' then
    shape := shape || '${fn} (${no})'::text; end if;`).join('\n')}
${OWN.map(([fn, sig]) => `  if to_regprocedure('${sig}') is not null and ${fp(sig)} is distinct from '${ctx.fingerprint(fn, '0184')}' then
    shape := shape || '${fn} (0184)'::text; end if;`).join('\n')}
  if array_length(shape, 1) is not null then
    raise exception 'Not run: % changed since its migration. Compare it with the repo before going on.', array_to_string(shape, '; ');
  end if;
  raise notice 'Ready. %', case when ${IN} then '0184 is in already: step 3 changes nothing.' else 'Step 3 puts 0184 in.' end;
end $pre$;
`;
}
