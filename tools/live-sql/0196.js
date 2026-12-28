'use strict';
/*
 * The Accounts money writes and pushes, 0196, for the LIVE shop: the words of
 * steps 1, 2 and 4 around the migration. tools/build-live-sql.js puts them
 * together and writes docs/live/apply-0196.sql; test/live-apply-0196.test.js
 * runs it.
 *
 * 0196 replaces nineteen functions whole; six of them get more arguments, so
 * their old forms go. Step 1 holds each to its migration's body, word for word
 * (spaces and line ends aside), or to 0196's own where 0196 is in already;
 * anything else stops it.
 */

// What 0196 replaces whole: the migration whose body it replaces, the function, its arguments before and after.
const REPLACES = [
  ['0143', 'cash_txns_accounts_guard', 'cash_txns_accounts_guard()', 'cash_txns_accounts_guard()'],
  ['0130', 'payment_asks_push', 'payment_asks_push()', 'payment_asks_push()'],
  ['0169', 'receive_payment', 'receive_payment(uuid, text, numeric, text, bigint[], bigint, text, text, date, text)', 'receive_payment(uuid, text, numeric, text, bigint[], bigint, text, text, date, text, text)'],
  ['0155', 'counter_sale', 'counter_sale(uuid, bigint, jsonb, text, numeric, text)', 'counter_sale(uuid, bigint, jsonb, text, numeric, text, text)'],
  ['0172', 'apply_momo_payment', 'apply_momo_payment(bigint)', 'apply_momo_payment(bigint)'],
  ['0165', 'ow_correct_payment', 'ow_correct_payment(uuid, bigint, text, numeric, date, text, bigint, boolean, boolean)', 'ow_correct_payment(uuid, bigint, text, numeric, date, text, bigint, boolean, boolean, text, uuid, text)'],
  ['0165', 'ow_settle_over', 'ow_settle_over(uuid, bigint, text)', 'ow_settle_over(uuid, bigint, text, uuid, text)'],
  ['0169', 'void_with_money', 'void_with_money(uuid, bigint, text, text)', 'void_with_money(uuid, bigint, text, text)'],
  ['0177', 'ow_settle_void_money', 'ow_settle_void_money(uuid, saved_quotes, text, text, text)', 'ow_settle_void_money(uuid, saved_quotes, text, text, text)'],
  ['0177', 'cancel_order', 'cancel_order(uuid, bigint, text, text, text)', 'cancel_order(uuid, bigint, text, text, text)'],
  ['0184', 'raise_credit_note', 'raise_credit_note(uuid, bigint, jsonb, text, boolean, uuid)', 'raise_credit_note(uuid, bigint, jsonb, text, boolean, uuid)'],
  ['0151', 'buyer_handoffs_guard', 'buyer_handoffs_guard()', 'buyer_handoffs_guard()'],
  ['0131', 'buyer_handoffs_ow_push2', 'buyer_handoffs_ow_push2()', 'buyer_handoffs_ow_push2()'],
  ['0138', 'trip_cash_count', 'trip_cash_count(uuid, text[], numeric)', 'trip_cash_count(uuid, text[], numeric, boolean, text)'],
  ['0141', 'settle_agent', 'settle_agent(uuid, text, text)', 'settle_agent(uuid, text, bigint[], text, numeric, text)'],
  ['0138', 'saved_quotes_ow_push4', 'saved_quotes_ow_push4()', 'saved_quotes_ow_push4()'],
  ['0184', 'saved_quotes_ow_mgr_push', 'saved_quotes_ow_mgr_push()', 'saved_quotes_ow_mgr_push()'],
  ['0183', 'collection_trips_ow_push', 'collection_trips_ow_push()', 'collection_trips_ow_push()'],
  ['0183', 'store_asks_ow_push', 'store_asks_ow_push()', 'store_asks_ow_push()'],
];
// 0109's body as 0165 and 0172 changed it in place (by its text, so no migration holds it whole).
const PATCHED = { apply_momo_payment: '9676c2d338c92cec7158f55756f0892c' };
// What it drops: as its migration left it, or gone already.
const DROPS = [['0131', 'ow_push_bills_due', 'ow_push_bills_due()']];
// What it leans on, unchanged.
const LEANS = [
];
// What it makes.
const OWN = [
  ['ow_key_seen', 'ow_key_seen(uuid, text, text)'],
  ['ow_key_keep', 'ow_key_keep(uuid, text, text, jsonb)'],
  ['ow_need', 'ow_need(uuid, text, text)'],
  ['ow_account', 'ow_account(text)'],
  ['ow_account_word', 'ow_account_word(text)'],
  ['ow_day_word', 'ow_day_word(date)'],
  ['ow_count_word', 'ow_count_word(numeric, text)'],
  ['ow_money_log', 'ow_money_log(uuid, text, text, numeric, jsonb, jsonb, jsonb)'],
  ['ow_tell', 'ow_tell(uuid, text, text, text, uuid, text, text, jsonb, text, boolean)'],
  ['ow_taker', 'ow_taker(uuid, bigint, text)'],
  ['ow_customer_word', 'ow_customer_word(uuid, text, bigint)'],
  ['ow_day_stop', 'ow_day_stop(uuid, date)'],
  ['ow_book_lock', 'ow_book_lock(uuid, boolean)'],
  ['ow_ref_free', 'ow_ref_free(uuid, text, text, bigint, text, bigint[])'],
  ['ow_tell_paid', 'ow_tell_paid(uuid, text, bigint, bigint, numeric, text, numeric, text)'],
  ['ow_ask_open', 'ow_ask_open(uuid, uuid)'],
  ['ow_ask_close', 'ow_ask_close(uuid, text, text, text)'],
  ['keep_payment_ask', 'keep_payment_ask(uuid, uuid, text, text)'],
  ['ow_pay_ref', 'ow_pay_ref(jsonb, text, text)'],
  ['ow_ref_put', 'ow_ref_put(uuid, cash_txns, text, text)'],
  ['ow_corrected_words', 'ow_corrected_words(uuid, text, bigint, cash_txns, numeric, date, text, bigint, boolean, boolean, text)'],
  ['ow_tell_corrected', 'ow_tell_corrected(uuid, uuid, text, text, bigint, bigint, uuid)'],
  ['ow_correct_loose', 'ow_correct_loose(uuid, bigint, numeric, date, text, bigint, boolean, text, boolean, text)'],
  ['mark_sent', 'mark_sent(uuid, text, text, text)'],
  ['ow_refund_due', 'ow_refund_due(uuid, text, bigint, numeric, text, bigint)'],
  ['ow_refund_drop', 'ow_refund_drop(uuid, bigint)'],
  ['pay_refund', 'pay_refund(uuid, uuid, text, text)'],
  ['give_trip_cash', 'give_trip_cash(uuid, uuid, numeric, text, text)'],
  ['ow_trip_paid', 'ow_trip_paid(collection_trips)'],
  ['ow_trip_link', 'ow_trip_link(uuid, text[], bigint)'],
  ['ow_bill_total', 'ow_bill_total(jsonb)'],
  ['purchase_invoices_zz_owed', 'purchase_invoices_zz_owed()'],
  ['record_bill', 'record_bill(uuid, jsonb, text)'],
  ['ow_wage_amount', 'ow_wage_amount(text, numeric, numeric, jsonb)'],
  ['ow_due_row', 'ow_due_row(uuid, text, text, text)'],
  ['mark_day_off', 'mark_day_off(uuid, text, date, text, text)'],
  ['ow_loan_due', 'ow_loan_due(loans, date)'],
  ['pay_bills', 'pay_bills(uuid, jsonb, text)'],
  ['ow_pay_one_bill', 'ow_pay_one_bill(uuid, purchase_invoices, numeric, text)'],
  ['agent_claims_ow_push', 'agent_claims_ow_push()'],
  ['agent_cash_coming', 'agent_cash_coming(uuid, bigint)'],
  ['book_money', 'book_money(uuid, text, numeric, text, text, jsonb, text)'],
  ['ow_account_key', 'ow_account_key(text)'],
  ['ow_with_buyer', 'ow_with_buyer(uuid, date, date)'],
  ['ow_cash_position', 'ow_cash_position(uuid, date)'],
  ['ow_counts', 'ow_counts(jsonb)'],
  ['close_day', 'close_day(uuid, date, jsonb, text)'],
  ['open_day_again', 'open_day_again(uuid, date, text)'],
  ['set_opening_money', 'set_opening_money(uuid, date, jsonb, text)'],
  ['ow_pay_due', 'ow_pay_due(uuid, date)'],
  ['ow_push_pay_due', 'ow_push_pay_due()'],
  ['ow_push_day_open', 'ow_push_day_open()'],
];

const IN = `(to_regclass('public.refunds_due') is not null and to_regclass('public.money_keys') is not null
         and to_regprocedure('close_day(uuid, date, jsonb, text)') is not null
         and to_regprocedure('receive_payment(uuid, text, numeric, text, bigint[], bigint, text, text, date, text, text)') is not null
         and to_regprocedure('ow_push_bills_due()') is null
         and exists (select 1 from pg_trigger where tgname = 'agent_claims_ow_push')
         and exists (select 1 from pg_trigger where tgname = 'purchase_invoices_zz_owed'))`;

// A function's body in this database, read as ctx.fingerprint reads a migration's.
const fp = (sig) => `(select md5(translate(p.prosrc, chr(32) || chr(9) || chr(13) || chr(10), '')) from pg_proc p where p.oid = to_regprocedure('${sig}'))`;
const WIDER = REPLACES.filter(([, , was, now]) => was !== now);

module.exports = {
  first: 196,
  last: 196,

  header: `-- =====================================================================
-- The Accounts money writes and pushes, 0196, for the LIVE shop.
-- GENERATED by tools/build-live-sql.js 0196 from supabase/migrations.
-- Do not edit by hand: change the migration, then run the tool again.
--
--   0196  the new Accounts app's money writes (Kevin approved the canvas
--         28 Dec 2026): each books once however often it is sent, all or
--         none; a closed day refuses every line dated on it, from anyone; a
--         transaction ID books once in an account. It repairs no record:
--         what is in the books stays as it is. No role or task changes.
--
-- What today's apps do differently the moment it is in:
--   - A void, a cancel and a credit note no longer take the refund out of the
--     drawer. It waits for Accounts, who gives it in the NEW Accounts app:
--     the old one has no page for it. Put the new app out with this, or give
--     no refund until it is out.
--   - Once today is closed, Sales cannot take a payment or sell over the
--     counter until Accounts opens the day again.
--   - A transaction ID already in the books is refused.
--   - A credit note takes off what the bill owes first; only the rest is a
--     refund, or a deposit.
--   - A trip paid over what was given is owed to the Buyer, not an overage.
--   - The morning push is one line for the day, at 07:00; at 08:00 Accounts
--     hears of a day nobody closed.
--
-- How to run it, in the live project's SQL editor (Omni-ware, ref
-- hgywjaifdmgrcnwxstxg):
--   0. First, docs/live/which-migrations.sql (read-only): only 0196 should
--      be missing (0194 goes in first: docs/live/apply-0194.sql).
--   1. Paste and run STEP 1 alone. It changes nothing. If it stops, it
--      says what is missing or changed; do not go on.
--   2. Run the STEP 2 queries. They change nothing. Tell Accounts, Sales,
--      the Manager and the Buyer what they will notice before step 3.
--   3. Run STEP 3, from BEGIN to COMMIT, in one go, when nobody is taking
--      money. It is one transaction: if it stops with an error, nothing has
--      changed. Running it a second time is safe.
--   4. Run the STEP 4 query. Every row should say ok.
-- =====================================================================
`,

  step1: (ctx) => `-- =====================================================================
-- STEP 1  PREREQUISITES (read-only)
-- =====================================================================
${checks(ctx)}`,

  beforeApply: (ctx) => `-- Step 1's checks again: where step 1 stops, this stops before it writes anything.
${checks(ctx)}`,

  step2: () => `-- =====================================================================
-- STEP 2  PREVIEW (read-only): what the staff will notice. Counts only.
-- =====================================================================
select case when ${IN} then '0196 is in: step 3 puts it in again, changing nothing' else '0196 is not in: step 3 puts it in' end as state;

-- a) Is today closed? If it is, nobody takes money until Accounts opens it.
select s.id as shop, coalesce((select d.closed_at is not null from cash_days d where d.shop_id = s.id and d.date = ow_today()), false) as today_closed,
       (select max(d.date) from cash_days d where d.shop_id = s.id and d.closed_at is not null) as last_closed
  from shops s;

-- b) Trips back with shop cash and not counted yet: they are counted the new way.
select count(*) as trips_to_count, coalesce(sum(cash_given), 0) as given from collection_trips c where ow_trip_is_cash(c) and c.cash_count is null;

-- c) Cash asks open now, and cash given that no count has brought back: the
--    first close in the new app finds the second lot With the Buyer.
select status, count(*) as asks from buyer_handoffs where kind = 'trip_cash' and (status = 'open' or (status = 'done' and cash_back is null and payload ->> 'v' is not null)) group by status;

-- d) Payment asks waiting: answered from now on with an outcome Sales reads.
select what, count(*) as waiting from payment_asks where status = 'sent' group by what order by what;
`,

  step4: (ctx) => `-- =====================================================================
-- STEP 4  CHECK AFTERWARDS (read-only): every row says ok
-- =====================================================================
select m, case when ok then 'ok' else 'MISSING' end from (values
  ('0196 the money writes', ${IN}),
  ('0196 one of each function, no old twin', (select count(*) = ${WIDER.length} from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (${WIDER.map(([, fn]) => `'${fn}'`).join(', ')}))),
  ('0196 both tables are locked down', (select bool_and(c.relrowsecurity) from pg_class c where c.oid in (to_regclass('public.refunds_due'), to_regclass('public.money_keys')))
     and not has_table_privilege('authenticated', to_regclass('public.money_keys')::oid, 'select') and not has_table_privilege('authenticated', to_regclass('public.refunds_due')::oid, 'insert')),
  ('0196 the new columns', (select count(*) = 6 from information_schema.columns where table_schema = 'public'
     and (table_name, column_name) in (('cash_txns', 'ref'), ('cash_days', 'gap'), ('cash_days', 'reopened_at'), ('payment_asks', 'outcome'), ('payment_asks', 'answer'), ('statements_sent', 'sent_by')))),
  ('0196 the guard sees a delete', exists (select 1 from pg_trigger where tgname = 'cash_txns_accounts_guard' and (tgtype & 8) = 8)),
${REPLACES.map(([, fn, , sig]) => `  ('0196 ${fn}', ${fp(sig)} = '${ctx.fingerprint(fn, '0196')}')`).join(',\n')},
${OWN.map(([fn, sig]) => `  ('0196 ${fn}', ${fp(sig)} = '${ctx.fingerprint(fn, '0196')}')`).join(',\n')}
) as t(m, ok);

-- Where pg_cron is on: 'ow-pay-due' at 0 4 * * * and 'ow-day-open' at 0 5 * * *
-- (07:00 and 08:00 in Kampala), and no 'ow-bills-due'.
-- select jobname, schedule from cron.job where jobname in ('ow-pay-due', 'ow-day-open', 'ow-bills-due');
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
  if to_regprocedure('ow_num(text)') is null or to_regprocedure('ow_today()') is null then missing := missing || '0119'::text; end if;
  if to_regprocedure('ow_accounts_cash(uuid, text, text, text, numeric, text, bigint, text)') is null then missing := missing || '0141'::text; end if;
  if to_regprocedure('ow_customer_balance(uuid, text)') is null then missing := missing || '0169'::text; end if;
  if to_regprocedure('ow_who(uuid, uuid)') is null then missing := missing || '0183'::text; end if;
  if to_regprocedure('answer_from_push(bigint, text, uuid)') is null then missing := missing || '0184'::text; end if;
  if to_regprocedure('send_to_sales(uuid, text, numeric, text, text)') is null then missing := missing || '0194'::text; end if;
  foreach t in array array['cash_txns', 'cash_days', 'payment_asks', 'buyer_handoffs', 'collection_trips', 'store_asks', 'purchase_invoices', 'dues', 'loans',
                           'rent_agreements', 'staff', 'agent_commission_claims', 'agent_mobile_payments', 'statements_sent', 'customer_debt_log', 'push_outbox'] loop
    if to_regclass('public.' || t) is null then missing := missing || ('table ' || t); end if;
  end loop;
  if array_length(missing, 1) is not null then
    raise exception 'Not run: % not in this database yet. Run them first, in order, then this.', array_to_string(missing, ', ');
  end if;

  -- What 0196 replaces, drops or leans on must be as its migration left it (or as 0196 left it,
  -- where 0196 is in). Read without spaces and line ends, so a paste from Windows still matches.
${REPLACES.map(([no, fn, was, now]) => `  if ${fp(was)} is distinct from '${PATCHED[fn] || ctx.fingerprint(fn, no)}' and ${fp(now)} is distinct from '${ctx.fingerprint(fn, '0196')}' then
    shape := shape || '${fn} (${no})'::text; end if;`).join('\n')}
${WIDER.map(([, fn, was, now]) => `  if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = '${fn}'
             and p.oid is distinct from to_regprocedure('${was}') and p.oid is distinct from to_regprocedure('${now}')) then
    shape := shape || '${fn} with other arguments than the repo''s (step 3 would leave two: drop it first)'::text; end if;`).join('\n')}
${DROPS.map(([no, fn, sig]) => `  if to_regprocedure('${sig}') is not null and ${fp(sig)} is distinct from '${ctx.fingerprint(fn, no)}' then
    shape := shape || '${fn} (${no})'::text; end if;`).join('\n')}
${LEANS.map(([no, fn, sig]) => `  if ${fp(sig)} is distinct from '${ctx.fingerprint(fn, no)}' then
    shape := shape || '${fn} (${no})'::text; end if;`).join('\n')}
${OWN.map(([fn, sig]) => `  if to_regprocedure('${sig}') is not null and ${fp(sig)} is distinct from '${ctx.fingerprint(fn, '0196')}' then
    shape := shape || '${fn} (0196)'::text; end if;`).join('\n')}
  if array_length(shape, 1) is not null then
    raise exception 'Not run: % changed since its migration. Compare it with the repo before going on.', array_to_string(shape, '; ');
  end if;
  raise notice 'Ready. %', case when ${IN} then '0196 is in already: step 3 changes nothing.' else 'Step 3 puts 0196 in.' end;
end $pre$;
`;
}
