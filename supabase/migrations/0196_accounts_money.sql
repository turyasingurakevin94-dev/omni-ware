-- 0196 · The Accounts redesign: the money writes of the new Accounts app, and
-- its pushes (docs/audit/accounts/GOAL.md; docs/audit/accounts/handover.md §1
-- and §4; docs/spec/04-screens-accounts-data.md §1, the names and arguments;
-- Kevin approved the canvas on 28 Dec 2026).
--
-- THE MONEY. Each write is one transaction and one booking. The last argument
-- of each is a key made on the phone: the same key again returns the first
-- answer with "again": true and books nothing. A closed day refuses a line
-- dated on it from everyone, a delete too (0143 refused only Accounts).
--
--   WIDER   receive_payment, counter_sale (a key; a transaction ID books once)
--           ow_correct_payment (a transaction ID, the ask it answers, a key; a receipt with no bill yet)
--           ow_settle_over (the ask it answers, a key)
--           trip_cash_count (what was paid at each stop, a carton's shelf part too; paid over what
--             was given is owed to the Buyer, not an overage; the pay-back; a key)
--           settle_agent (the orders ticked and what was counted; as before when neither is sent)
--   NEW     keep_payment_ask, mark_sent, pay_refund, give_trip_cash, record_bill, pay_bills,
--           book_money, mark_day_off, close_day, open_day_again, set_opening_money,
--           agent_cash_coming (the agent says cash is on its way)
--   CHANGED void_with_money, cancel_order and raise_credit_note book no money out: the refund waits
--           in refunds_due until pay_refund gives it. A credit note takes off what the bill owes
--           first; only the rest is money back, or a deposit.
--           apply_momo_payment dates by the shop's own day, and never on a closed one.
--
-- THE PUSHES (title · body, split at the first " · "; q = quiet, ref.quiet)
--   NEW     payment.taken q · refund.due · refund.given · bill.sent q · trip.cash.withdrawn q ·
--           trip.cash.counted · bill.recorded q · agent.bonus.asked · agent.cash.coming · agent.paid ·
--           pay.due (07:00, in place of bill.due) · day.open (08:00)
--   WORDS   payment.ask · payment.ask.decided · order.invoiced (to Accounts; none for a paid counter
--           sale) · credit_note.raised · invoice.voided · trip.cash.ask · trip.cash.ready · trip.cash
--           (none for a trip with no shop cash) · delivery.checked and store.ask.decided (to Accounts) ·
--           trip.difference.decided (to Accounts too)
--
-- It repairs no record: what is in the books stays as it is. No role or task changes.
-- Needs 0194 and everything before it. Safe to run twice.
--
-- CHECK AFTERWARDS (read-only):
--   select count(*) from pg_proc where proname in ('receive_payment', 'counter_sale', 'ow_correct_payment',
--     'ow_settle_over', 'trip_cash_count', 'settle_agent');                          -- 6: one of each, no old twin
--   select to_regclass('public.refunds_due') is not null, to_regclass('public.money_keys') is not null;
--   select jobname, schedule from cron.job where jobname in ('ow-pay-due', 'ow-day-open', 'ow-bills-due');
--     -- 'ow-pay-due' '0 4 * * *' and 'ow-day-open' '0 5 * * *' (07:00 and 08:00 in Kampala), no 'ow-bills-due'
--
-- ROLLBACK: give every refund in refunds_due that has no paid_at first (the functions before this
--   one booked it at once and never read the table). Then drop the wider functions by their new
--   arguments, run again the latest file before this one that holds each function named above
--   (0109, 0130, 0131, 0138, 0141, 0143, 0151, 0155, 0165, 0169, 0177, 0183, 0184), and drop the new ones. The
--   new table and columns can stay.
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- 1. What the writes need: keys, refunds that wait, a transaction ID
-- ---------------------------------------------------------------------

-- A slide's key and the answer it got.
create table if not exists money_keys (
  shop_id uuid not null references shops(id) on delete cascade,
  key text not null,
  fn text not null,
  by uuid,
  result jsonb not null,
  at timestamptz not null default now(),
  primary key (shop_id, key)
);
alter table money_keys enable row level security;
revoke all on money_keys from public, anon, authenticated;

-- Money to give back: due when the Manager decides it, paid when it leaves the drawer.
create table if not exists refunds_due (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  customer_id text,
  order_id bigint,
  amount numeric not null check (amount > 0),
  why text not null check (why in ('voided', 'cancelled', 'credit note')),
  credit_note bigint,
  due_at timestamptz not null default now(),
  due_by uuid,
  paid_at timestamptz,
  paid_by uuid,
  account text check (account in ('cash', 'momo', 'bank')),
  cash_txn_id bigint
);
create index if not exists refunds_due_open_idx on refunds_due (shop_id, order_id) where paid_at is null;
alter table refunds_due enable row level security;
drop policy if exists "members read refunds due" on refunds_due;
create policy "members read refunds due" on refunds_due for select to authenticated
  using (is_shop_member(shop_id) and not ow_yard_only(shop_id) and not ow_yard_worker(shop_id));
revoke all on refunds_due from public, anon, authenticated;
grant select on refunds_due to authenticated;

-- The transaction ID on the receipt. Lines from before keep theirs in their words.
alter table cash_txns add column if not exists ref text;
create index if not exists cash_txns_ref_idx on cash_txns (shop_id, account, ref) where ref is not null;
-- The lines a close booked for a count that differed, so opening the day again can reverse them.
alter table cash_days add column if not exists gap jsonb;
-- A day opened again and not closed since. A day nobody ever closed holds a count too, so the count cannot say it.
alter table cash_days add column if not exists reopened_at timestamptz;
-- Who sent a statement: "Statement sent" on their own Today, as a bill's send names its sender.
alter table statements_sent add column if not exists sent_by uuid;
-- What became of an ask, in the words Sales reads, and what goes with it.
alter table payment_asks add column if not exists outcome text;
alter table payment_asks add column if not exists answer text;

-- The answer this key got, or null for a new one. Two phones with one key wait for each other here.
create or replace function ow_key_seen(p_shop uuid, p_fn text, p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k money_keys%rowtype;
begin
  if nullif(btrim(coalesce(p_key, '')), '') is null then return null; end if;
  perform pg_advisory_xact_lock(hashtext('ow:key:' || p_shop), hashtext(p_key));
  select * into k from money_keys where shop_id = p_shop and key = p_key;
  if not found then return null; end if;
  if k.fn <> p_fn then raise exception 'That slide was used for something else. Try it again.' using errcode = '22023'; end if;
  return k.result || jsonb_build_object('again', true);
end $$;

create or replace function ow_key_keep(p_shop uuid, p_fn text, p_key text, p_result jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if nullif(btrim(coalesce(p_key, '')), '') is not null then
    insert into money_keys (shop_id, key, fn, by, result) values (p_shop, p_key, p_fn, auth.uid(), p_result);
  end if;
  return p_result;
end $$;

-- Who may, in the words of the refusal.
create or replace function ow_need(p_shop uuid, p_task text, p_words text) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not is_shop_member(p_shop) then raise exception 'Not a member of this shop.' using errcode = '42501'; end if;
  if not (is_shop_admin(p_shop) or has_task(p_shop, p_task)) then
    raise exception '% needs %.', p_words, p_task using errcode = '42501';
  end if;
end $$;

create or replace function ow_account(p_account text) returns text
language plpgsql immutable as $$
declare a text := lower(btrim(coalesce(p_account, '')));
begin
  if a not in ('cash', 'momo', 'bank') then raise exception 'Pick cash, mobile money or the bank.' using errcode = '22023'; end if;
  return a;
end $$;

create or replace function ow_account_word(p_account text) returns text
language sql immutable as $$ select case lower(btrim(coalesce(p_account, ''))) when 'momo' then 'mobile' when 'bank' then 'bank' else 'cash' end $$;

-- "Fri 16 Oct".
create or replace function ow_day_word(p_day date) returns text
language sql immutable as $$ select to_char(p_day, 'Dy FMDD Mon') $$;

-- "20 bags", "1 bag", "5 kg".
create or replace function ow_count_word(p_qty numeric, p_unit text) returns text
language sql immutable as $$
  select btrim(trim_scale(coalesce(p_qty, 0))::text || ' ' || case
    when p_qty = 1 or lower(p_unit) not in ('bag', 'box', 'piece', 'roll', 'sheet', 'tin', 'length', 'carton', 'packet', 'pair', 'bucket', 'drum', 'bundle', 'trip', 'set') then coalesce(p_unit, '')
    when lower(p_unit) = 'box' then p_unit || 'es' else p_unit || 's' end) $$;

-- The owner's log line of a money write.
create or replace function ow_money_log(p_shop uuid, p_task text, p_what text, p_amount numeric, p_ref jsonb, p_before jsonb, p_after jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform ow_log(p_shop, auth.uid(), ow_member_name(p_shop, auth.uid()),
    (select m.role from shop_members m where m.shop_id = p_shop and m.user_id = auth.uid() limit 1),
    p_task, p_what, round(p_amount), p_ref, p_before, p_after);
end $$;

-- A push in the agreed words: the title is what stands before the first " · "; p_more is the body
-- of words that are all title. Quiet ones carry ref.quiet, as 0194's do.
create or replace function ow_tell(p_shop uuid, p_kind text, p_words text, p_more text, p_user uuid, p_task text, p_role text, p_ref jsonb, p_dedupe text, p_quiet boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare at int := position(' · ' in p_words);
begin
  perform ow_push(p_shop, p_kind,
    case when at > 0 then left(p_words, at - 1) else p_words end,
    case when at > 0 then substr(p_words, at + 3) else coalesce(p_more, '') end,
    p_user, p_task, p_role, p_ref || case when p_quiet then jsonb_build_object('quiet', true) else '{}'::jsonb end, p_dedupe);
end $$;

-- Who looks after an order, or a customer: whoever took it, or took their last one.
create or replace function ow_taker(p_shop uuid, p_order bigint, p_customer text) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select ow_uuid(q.payload ->> 'takenBy') from saved_quotes q where q.shop_id = p_shop and q.id = p_order),
    (select ow_uuid(q.payload ->> 'takenBy') from saved_quotes q
      where q.shop_id = p_shop and coalesce(p_customer, '') <> '' and q.payload ->> 'customerId' = p_customer
        and ow_uuid(q.payload ->> 'takenBy') is not null
      order by q.id desc limit 1)) $$;

create or replace function ow_customer_word(p_shop uuid, p_customer text, p_order bigint) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select ow_first_word(c.name) from customers c where c.shop_id = p_shop and c.id = p_customer),
    (select ow_first_word(coalesce(nullif(q.client_name, ''), q.payload -> 'client' ->> 'name')) from saved_quotes q where q.shop_id = p_shop and q.id = p_order),
    'A customer') $$;

-- ---------------------------------------------------------------------
-- 2. A closed day is closed for everyone
-- ---------------------------------------------------------------------
create or replace function ow_day_stop(p_shop uuid, p_day date) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if cash_day_is_closed(p_shop, p_day) then
    raise exception '% is closed. Accounts opens it again first.', ow_day_word(p_day) using errcode = '42501';
  end if;
end $$;

-- A write on the book and the close of its day wait for each other: a line never lands under a count.
create or replace function ow_book_lock(p_shop uuid, p_whole boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_whole then
    -- The next cash line's number first, in the order every other write takes the two.
    perform ow_next_row_id(p_shop, 'row:cash_txn', 0);
    perform pg_advisory_xact_lock(hashtext('ow:cashbook'), hashtext(p_shop::text));
  else
    perform pg_advisory_xact_lock_shared(hashtext('ow:cashbook'), hashtext(p_shop::text));
  end if;
end $$;

-- 0143, now for every login and none (the counter sale and mobile money write with no login), and for a delete.
create or replace function cash_txns_accounts_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare accounts boolean;
begin
  if tg_op = 'DELETE' then
    -- A whole shop taken away takes its book with it.
    if cash_day_is_closed(old.shop_id, old.date) and exists (select 1 from shops s where s.id = old.shop_id) then
      perform ow_day_stop(old.shop_id, old.date);
    end if;
    return old;
  end if;
  perform ow_book_lock(new.shop_id, false);
  accounts := is_shop_accounts(new.shop_id);
  if tg_op = 'INSERT' then
    -- An upsert of a line that is there already is judged by its update.
    if cash_day_is_closed(new.shop_id, new.date) and (accounts or not exists (select 1 from cash_txns x where x.id = new.id)) then
      if accounts then raise exception 'That day is closed. Reopen it from Days first.' using errcode = '42501'; end if;
      perform ow_day_stop(new.shop_id, new.date);
    end if;
    return new;
  end if;
  if accounts and (to_jsonb(new) - 'amount' - 'account' - 'date' - 'time' - 'quote_id' - 'description' - 'category' - 'ref')
     is distinct from (to_jsonb(old) - 'amount' - 'account' - 'date' - 'time' - 'quote_id' - 'description' - 'category' - 'ref') then
    raise exception 'A correction changes the amount, account, day or invoice of a payment, nothing else.' using errcode = '42501';
  end if;
  if accounts or (new.amount, new.account, new.date, new.type) is distinct from (old.amount, old.account, old.date, old.type) then
    if cash_day_is_closed(old.shop_id, old.date) or cash_day_is_closed(new.shop_id, new.date) then
      if accounts then raise exception 'That day is closed. Reopen it from Days first.' using errcode = '42501'; end if;
      perform ow_day_stop(old.shop_id, old.date);
      perform ow_day_stop(new.shop_id, new.date);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists cash_txns_accounts_guard on cash_txns;
create trigger cash_txns_accounts_guard before insert or update or delete on cash_txns
  for each row execute function cash_txns_accounts_guard();

-- ---------------------------------------------------------------------
-- 3. A transaction ID books once in an account
-- ---------------------------------------------------------------------
-- One payment over several bills is several receipts with one ID, and Sales sends a payment over a
-- customer's bills and their live orders as one call each: the rest of that payment (the same
-- person, the same customer, within ten minutes, an order that has not had this ID) goes through.
create or replace function ow_ref_free(p_shop uuid, p_account text, p_ref text, p_order bigint, p_customer text, p_skip bigint[] default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  if p_ref is null then return; end if;
  perform pg_advisory_xact_lock(hashtext('ow:ref:' || p_shop || ':' || lower(coalesce(p_account, ''))), hashtext(upper(p_ref)));
  for c in select x.id, x.ref, x.date, x.time, x.amount, x.quote_id, x.entered_by,
                  coalesce((select q.payload ->> 'customerId' from saved_quotes q where q.shop_id = x.shop_id and q.id = x.quote_id),
                           (select l.customer_id from customer_debt_log l where l.shop_id = x.shop_id and l.cash_txn_id = x.id limit 1)) as cust
             from cash_txns x
            where x.shop_id = p_shop and x.type = 'receipt' and lower(coalesce(x.account, '')) = lower(coalesce(p_account, ''))
              and not (x.id = any(p_skip))
              and (upper(x.ref) = upper(p_ref)
                   or (x.ref is null and upper(right(coalesce(x.description, ''), length(p_ref) + 7)) = upper(' · ref ' || p_ref)))
  loop
    continue when p_order is not null and p_customer is not null and c.ref is not null
      and c.quote_id is distinct from p_order and c.cust = p_customer and c.entered_by = auth.uid()::text
      and c.time ~ '^\d{2}:\d{2}' and ((c.date + left(c.time, 5)::time) at time zone ow_shop_tz()) > now() - interval '11 minutes';
    raise exception 'That transaction ID is in the books already: % on %.', ow_money(c.amount), ow_day_word(c.date) using errcode = '22023';
  end loop;
end $$;

-- "Kato paid · 1,200,000 cash · Grace" to Accounts when Sales took it, or nobody did (mobile money);
-- "Kyaligonza paid · 860,000 mobile · owes 1,450,000" to the salesperson when Accounts took it.
create or replace function ow_tell_paid(p_shop uuid, p_customer text, p_order bigint, p_cash_id bigint, p_amount numeric, p_account text, p_owes numeric, p_by text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  ref jsonb := jsonb_build_object('table', 'cash_txns', 'id', p_cash_id, 'customer', p_customer, 'order', p_order);
  words text := ow_customer_word(p_shop, p_customer, p_order) || ' paid · ' || ow_money(p_amount) || ' ' || ow_account_word(p_account) || ' · ';
begin
  if p_cash_id is null then return; end if;
  if is_shop_accounts(p_shop) then
    perform ow_tell(p_shop, 'payment.taken', words || case when coalesce(p_owes, 0) > 0 then 'owes ' || ow_money(p_owes) else 'owes nothing' end, null,
      ow_taker(p_shop, p_order, p_customer), null, null, ref, 'paid:' || p_cash_id, true);
  else
    perform ow_tell(p_shop, 'payment.taken', words || case when p_order is null then 'no bill' else coalesce(p_by, ow_who(p_shop, auth.uid()), 'mobile money') end, null,
      null, 'payment.edit', null, ref, 'paid:' || p_cash_id, true);
  end if;
exception when others then raise notice 'push (payment taken): % (%)', sqlerrm, sqlstate;
end $$;

-- ---------------------------------------------------------------------
-- 4. Asks to correct a payment: answered once, told in the agreed words
-- ---------------------------------------------------------------------
create or replace function ow_ask_open(p_shop uuid, p_ask uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a payment_asks%rowtype;
begin
  if p_ask is null then return; end if;
  select * into a from payment_asks where id = p_ask and shop_id = p_shop for update;
  if not found then raise exception 'That ask is gone.' using errcode = 'P0002'; end if;
  if a.status <> 'sent' then raise exception 'That ask is answered already.' using errcode = '22023'; end if;
end $$;

create or replace function ow_ask_close(p_ask uuid, p_status text, p_outcome text, p_answer text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update payment_asks set status = p_status, outcome = p_outcome, answer = p_answer, decided_by = auth.uid(),
         decided_by_name = ow_member_name(shop_id, auth.uid()), decided_at = now()
   where id = p_ask;
end $$;

create or replace function payment_asks_push() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  w jsonb := coalesce(new.want, '{}'::jsonb);
  who text := coalesce(ow_first_word(new.asked_by_name), ow_who(new.shop_id, new.asked_by), 'Sales');
  ord bigint := coalesce(new.quote_id, ow_num(coalesce(new.want ->> 'orderId', new.want ->> 'quoteId'))::bigint);
  bill bigint := coalesce(ow_num(coalesce(new.want ->> 'orderId', new.want ->> 'quoteId'))::bigint, new.quote_id);
  cust text := ow_customer_word(new.shop_id, new.customer_id, coalesce(new.quote_id, ow_num(coalesce(new.want ->> 'orderId', new.want ->> 'quoteId'))::bigint));
  ref jsonb;
  bill_day text;
  words text;
  taker uuid;
begin
  begin
    ref := jsonb_build_object('table', 'payment_asks', 'id', new.id, 'customer', new.customer_id, 'order', ord);
    select ow_day_word(coalesce(q.invoiced_at, q.date)) into bill_day from saved_quotes q where q.shop_id = new.shop_id and q.id = bill;
    if tg_op = 'INSERT' then
      words := case
        when new.what = 'balance' then 'Being checked · ' || cust || ' · ' || ow_money(new.amount) || ' apart'
        when new.what = 'over' then who || ' · Paid over ' || ow_money(coalesce(ow_num(w ->> 'over'), new.amount))
          || case w ->> 'how' when 'change' then ' · Give change' when 'deposit' then ' · Deposit' else '' end
        when w ->> 'paidAlready' = 'true' then who || ' · Already paid · ' || cust || coalesce(', ' || bill_day, '')
        else who || ' · Correct · ' || cust || ' ' || ow_money(new.amount) || coalesce(nullif(concat_ws(',',
          case when nullif(w ->> 'method', '') is not null then ' was ' || ow_account_word(w ->> 'method') end,
          case when ow_num(w ->> 'amount') is not null then ' was ' || ow_money(ow_num(w ->> 'amount')) end,
          case when new.what = 'bill' and bill_day is not null then ' was for ' || bill_day end,
          case when coalesce(w ->> 'day', w ->> 'date', '') ~ '^\d{4}-\d{2}-\d{2}' then ' was on ' || ow_day_word(left(coalesce(w ->> 'day', w ->> 'date'), 10)::date) end), ''), '')
        end;
      perform ow_tell(new.shop_id, 'payment.ask', words, null, null, 'payment.edit', null, ref, 'payask:' || new.id);
    elsif new.status in ('done', 'declined') and old.status = 'sent' then
      -- The old Accounts page answers with decide_payment_ask, which says only done or declined.
      words := coalesce(new.outcome, case new.status when 'done' then 'Corrected' when 'declined' then
          case when w ->> 'paidAlready' = 'true' then 'Still owed' else 'Kept as it was' end end)
        || ' · ' || case when new.status = 'done' and new.answer is not null then new.answer
                         else cust || ' ' || ow_money(new.amount) || coalesce(' · ' || nullif(new.answer, ''), '') end;
      perform ow_tell(new.shop_id, 'payment.ask.decided', words, null, new.asked_by, null, null, ref, 'payaskdone:' || new.id);
      -- A balance put right: the Manager who asked and the customer's salesperson both hear it.
      if new.what = 'balance' then
        taker := ow_taker(new.shop_id, new.quote_id, new.customer_id);
        if taker is distinct from new.asked_by then
          perform ow_tell(new.shop_id, 'payment.ask.decided', words, null, taker, null, null, ref, 'payaskdone:' || new.id || ':sales');
        end if;
        if not exists (select 1 from shop_members m where m.shop_id = new.shop_id and m.user_id = new.asked_by and m.role = 'manager') then
          perform ow_tell(new.shop_id, 'payment.ask.decided', words, null, null, null, 'manager', ref, 'payaskdone:' || new.id || ':manager');
        end if;
      end if;
    end if;
  exception when others then raise notice 'push (payment ask %): % (%)', new.id, sqlerrm, sqlstate;
  end;
  return null;
end $$;

-- The ask answered with nothing changed: the payment, or the debt, stays as it was.
create or replace function keep_payment_ask(p_shop_id uuid, p_ask uuid, p_why text default null, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  a payment_asks%rowtype;
  why text := left(nullif(btrim(coalesce(p_why, '')), ''), 200);
  v_out text;
begin
  perform ow_need(p_shop_id, 'payment.edit', 'Answering an ask about a payment');
  seen := ow_key_seen(p_shop_id, 'keep_payment_ask', p_key);
  if seen is not null then return seen; end if;
  if p_ask is null then raise exception 'That ask is gone.' using errcode = 'P0002'; end if;
  perform ow_ask_open(p_shop_id, p_ask);
  select * into a from payment_asks where id = p_ask;
  v_out := case when a.want ->> 'paidAlready' = 'true' then 'Still owed' else 'Kept as it was' end;
  perform ow_ask_close(p_ask, 'declined', v_out, why);
  perform ow_money_log(p_shop_id, 'payment.edit', v_out || ' · ' || ow_customer_word(p_shop_id, a.customer_id, a.quote_id) || ' ' || ow_money(a.amount) || coalesce(' · ' || why, ''),
    a.amount, jsonb_build_object('table', 'payment_asks', 'id', a.id), null, null);
  return ow_key_keep(p_shop_id, 'keep_payment_ask', p_key, jsonb_build_object('ok', true, 'id', a.id, 'outcome', v_out));
end $$;

-- ---------------------------------------------------------------------
-- 5. Money in: 0169's receive_payment and 0155's counter_sale, with a key
-- ---------------------------------------------------------------------
drop function if exists receive_payment(uuid, text, numeric, text, bigint[], bigint, text, text, date, text);
-- 0165's, which 0169 dropped: back only where someone ran 0165 again.
drop function if exists receive_payment(uuid, text, numeric, text, bigint[], bigint, text, text);
create or replace function receive_payment(p_shop_id uuid, p_customer_id text, p_amount numeric, p_method text, p_picks bigint[] default null, p_order_id bigint default null, p_ref text default null, p_over text default null, p_date date default null, p_label text default null, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  -- 0169: the day it was paid (never after today).
  d date := coalesce(p_date, ow_today());
  hm text := to_char(now() at time zone ow_shop_tz(), 'HH24:MI');
  method text := coalesce(nullif(btrim(p_method), ''), 'cash');
  amount numeric := round(coalesce(p_amount, 0));
  over_how text := nullif(lower(btrim(coalesce(p_over, ''))), '');
  c customers%rowtype;
  q saved_quotes%rowtype;
  pay_q numeric;
  total numeric;
  due numeric;
  left_amt numeric;
  lower_by numeric;
  over_amt numeric := 0;
  debt0 numeric;
  debt numeric;
  cash_id bigint;
  pays jsonb;
  next_pay_id integer;
  label text;
  bills jsonb := '[]'::jsonb;
  cash_ids bigint[] := '{}';
  open_ids bigint[];
  ordered_ids bigint[];
  i integer;
  one_name boolean;
  cid text;
  floor_id bigint;
  v_ref text := nullif(left(regexp_replace(btrim(coalesce(p_ref, '')), '[^A-Za-z0-9._/:-]', '', 'g'), 40), '');
  -- 0169: 'Deposit' for money paid before the order (its label and its note).
  v_label text := nullif(left(btrim(coalesce(p_label, '')), 40), '');
  v_tag jsonb := case when nullif(left(btrim(coalesce(p_label, '')), 40), '') is null then '{}'::jsonb
                      else jsonb_build_object('label', left(btrim(p_label), 40), 'note', left(btrim(p_label), 40)) end;
  -- 0196
  seen jsonb;
  told bigint;
  -- 'change_picks': what the ticked bills don't take is handed back, never put on an older balance.
  only_picks boolean := over_how = 'change_picks' and p_picks is not null and p_order_id is null;
begin
  if over_how = 'change_picks' then over_how := 'change'; end if;
  if uid is null or not is_shop_member(p_shop_id) then
    raise exception 'Not a member of this shop.' using errcode = '42501';
  end if;
  if not (is_shop_admin(p_shop_id) or has_task(p_shop_id, 'payment.receive')) then
    raise exception 'Taking a payment needs payment.receive.' using errcode = '42501';
  end if;
  if not (amount > 0) then
    raise exception 'Nothing to record: the amount is zero.' using errcode = '22023';
  end if;
  if over_how is not null and over_how not in ('change', 'deposit') then
    raise exception 'Over what is owed is change or a deposit.' using errcode = '22023';
  end if;
  if d > ow_today() then
    raise exception 'A payment can''t be dated after today.' using errcode = '22023';
  end if;
  -- 0196: the same slide again gets its first answer; a closed day and a used transaction ID are refused.
  seen := ow_key_seen(p_shop_id, 'receive_payment', p_key);
  if seen is not null then return seen; end if;
  perform ow_day_stop(p_shop_id, d);
  perform ow_ref_free(p_shop_id, method, v_ref, p_order_id, (select x.payload ->> 'customerId' from saved_quotes x where x.shop_id = p_shop_id and x.id = p_order_id));
  -- The balance's own log line (saved_quotes_zz_sync_debt) carries the same day.
  perform set_config('ow.pay_date', d::text, true);

  /* ---------------- an order before its invoice ---------------- */
  if p_order_id is not null then
    select * into q from saved_quotes where shop_id = p_shop_id and id = p_order_id for update;
    if not found then raise exception 'This order is no longer in the books.' using errcode = 'P0002'; end if;
    if coalesce(q.voided, false) then raise exception 'The order was cancelled.' using errcode = '22023'; end if;
    if q.invoiced then raise exception 'This order has just been invoiced — take it from the customer''s bills.' using errcode = '22023'; end if;
    total := round(ow_order_total(p_shop_id, coalesce(q.payload, '{}'::jsonb), true));
    due := greatest(0, total - coalesce(q.amount_paid, 0));
    over_amt := greatest(0, amount - due);
    if over_amt > 0 and over_how is null then
      raise exception 'Paid over by %: give change, or keep it as a deposit.', over_amt using errcode = 'OWOVR';
    end if;
    cid := nullif(q.payload ->> 'customerId', '');
    if over_amt > 0 and over_how = 'deposit' and cid is null then
      raise exception 'Name the customer to keep a deposit.' using errcode = 'OWDEP';
    end if;
    pay_q := least(amount, due);
    if not (pay_q > 0) and not (over_amt > 0 and over_how = 'deposit') then
      raise exception 'Nothing is left to pay on this order.' using errcode = '22023';
    end if;
    label := '#' || case when length(q.id::text) < 4 then lpad(q.id::text, 4, '0') else q.id::text end;
    if pay_q > 0 then
      cash_id := ow_next_row_id(p_shop_id, 'row:cash_txn', 0);
      insert into cash_txns (id, shop_id, date, account, type, category, amount, description, time, quote_id, entered_by)
           values (cash_id, p_shop_id, d, method, 'receipt', 'Invoice Payment', pay_q, 'Payment — order ' || label || coalesce(' · ref ' || v_ref, ''), hm, q.id, uid);
      cash_ids := cash_ids || cash_id;
      pays := case when jsonb_typeof(q.payload -> 'payments') = 'array' then q.payload -> 'payments' else '[]'::jsonb end;
      select coalesce(max(ow_num(p ->> 'id')), 0) + 1 into next_pay_id from jsonb_array_elements(pays) p;
      pays := pays || (jsonb_build_object('date', d, 'amount', pay_q, 'note', '', 'cashTxnId', cash_id, 'method', method, 'id', next_pay_id) || case when v_ref is null then '{}'::jsonb else jsonb_build_object('ref', v_ref) end || v_tag);
      update saved_quotes set amount_paid = coalesce(amount_paid, 0) + pay_q, payload = coalesce(payload, '{}'::jsonb) || jsonb_build_object('payments', pays)
       where shop_id = p_shop_id and id = q.id;
    end if;
    if over_amt > 0 and over_how = 'deposit' then
      select * into c from customers where shop_id = p_shop_id and id = cid for update;
      if not found then raise exception 'Name the customer to keep a deposit.' using errcode = 'OWDEP'; end if;
      cash_ids := cash_ids || ow_deposit_in(p_shop_id, c.id, over_amt, method, 'Deposit — ' || coalesce(c.name, c.id) || ' · order ' || label || coalesce(' · ref ' || v_ref, ''), d, hm, uid);
    end if;
    perform set_config('ow.pay_date', '', true);
    if v_ref is not null then update cash_txns set ref = v_ref where shop_id = p_shop_id and id = any(cash_ids); end if;
    perform ow_tell_paid(p_shop_id, cid, q.id, cash_ids[1], pay_q + case when over_how = 'deposit' then over_amt else 0 end, method, due - pay_q);
    return ow_key_keep(p_shop_id, 'receive_payment', p_key, jsonb_build_object('kind', 'order', 'orderId', q.id, 'amount', pay_q + case when over_how = 'deposit' then over_amt else 0 end, 'method', method, 'time', hm, 'date', d,
                              'name', coalesce(nullif(q.client_name, ''), 'Walk-in'), 'phone', coalesce(q.client_phone, ''),
                              'id', cid, 'before', due, 'after', due - pay_q, 'label', v_label,
                              'change', case when over_how = 'change' then over_amt else 0 end,
                              'deposit', case when over_how = 'deposit' then over_amt else 0 end,
                              'bills', jsonb_build_array(jsonb_build_object('quoteId', q.id, 'label', 'Order ' || label, 'pay', pay_q, 'cleared', pay_q >= due, 'left', due - pay_q, 'total', total))
                                       || case when over_how = 'deposit' and over_amt > 0 then jsonb_build_array(jsonb_build_object('label', 'Deposit', 'pay', over_amt, 'deposit', true)) else '[]'::jsonb end,
                              'cashRows', (select coalesce(jsonb_agg(to_jsonb(x) order by x.id), '[]'::jsonb) from cash_txns x where x.id = any(cash_ids))));
  end if;

  /* ---------------- a customer's payment ---------------- */
  if coalesce(p_customer_id, '') = '' then
    raise exception 'Whose payment is it? Pick the customer.' using errcode = '22023';
  end if;
  select * into c from customers where shop_id = p_shop_id and id = p_customer_id for update;
  if not found then raise exception 'That customer is no longer in the books.' using errcode = 'P0002'; end if;
  debt0 := coalesce(c.debt, 0);
  select count(*) = 1 into one_name from customers x where x.shop_id = p_shop_id and lower(btrim(coalesce(x.name, ''))) = lower(btrim(coalesce(c.name, '')));
  select coalesce(array_agg(s.id order by coalesce(s.invoiced_ts, (coalesce(s.invoiced_at, s.date) + time '00:00') at time zone ow_shop_tz()), s.id), '{}')
    into open_ids
    from saved_quotes s
   where s.shop_id = p_shop_id and s.invoiced and not coalesce(s.voided, false)
     and (s.payload ->> 'customerId' = c.id
          or (coalesce(s.payload ->> 'customerId', '') = '' and one_name and lower(btrim(coalesce(s.client_name, ''))) = lower(btrim(coalesce(c.name, '')))))
     and round(ow_order_total(p_shop_id, coalesce(s.payload, '{}'::jsonb), false)) - coalesce(s.amount_paid, 0) > 0;
  if p_picks is not null then
    ordered_ids := '{}';
    foreach i in array p_picks loop
      if i = any(open_ids) and not (i = any(ordered_ids)) then ordered_ids := ordered_ids || i; end if;
    end loop;
  else
    ordered_ids := open_ids;
  end if;
  left_amt := amount;
  foreach i in array ordered_ids loop
    exit when not (left_amt > 0);
    select * into q from saved_quotes where shop_id = p_shop_id and id = i for update;
    total := round(ow_order_total(p_shop_id, coalesce(q.payload, '{}'::jsonb), false));
    due := greatest(0, total - coalesce(q.amount_paid, 0));
    pay_q := least(left_amt, due);
    continue when not (pay_q > 0);
    label := 'INV-' || case when length(q.id::text) < 4 then lpad(q.id::text, 4, '0') else q.id::text end;
    cash_id := ow_next_row_id(p_shop_id, 'row:cash_txn', 0);
    insert into cash_txns (id, shop_id, date, account, type, category, amount, description, time, quote_id, entered_by)
         values (cash_id, p_shop_id, d, method, 'receipt', 'Debt Payment', pay_q, 'Payment — ' || label || coalesce(' · ref ' || v_ref, ''), hm, q.id, uid);
    cash_ids := cash_ids || cash_id;
    pays := case when jsonb_typeof(q.payload -> 'payments') = 'array' then q.payload -> 'payments' else '[]'::jsonb end;
    select coalesce(max(ow_num(p ->> 'id')), 0) + 1 into next_pay_id from jsonb_array_elements(pays) p;
    pays := pays || (jsonb_build_object('date', d, 'amount', pay_q, 'note', '', 'cashTxnId', cash_id, 'method', method, 'id', next_pay_id) || case when v_ref is null then '{}'::jsonb else jsonb_build_object('ref', v_ref) end || v_tag);
    -- The balance follows the invoice down: saved_quotes_zz_sync_debt moves it and logs it.
    update saved_quotes
       set amount_paid = coalesce(amount_paid, 0) + pay_q,
           payload = coalesce(payload, '{}'::jsonb) || jsonb_build_object('payments', pays, 'customerId', c.id)
     where shop_id = p_shop_id and id = q.id;
    bills := bills || jsonb_build_object('quoteId', q.id, 'label', label, 'pay', pay_q, 'cleared', pay_q >= due, 'left', greatest(0, due - pay_q), 'total', total);
    left_amt := left_amt - pay_q;
  end loop;
  select coalesce(x.debt, 0) into debt from customers x where x.shop_id = p_shop_id and x.id = c.id;
  if left_amt > 0 then
    lower_by := least(left_amt, greatest(debt, 0));          -- an older balance, not on a bill
    if coalesce(only_picks, false) then
      -- The opening balance only where it was ticked (0): what is owed less what is left on every open bill.
      lower_by := case when 0 = any(p_picks) then least(left_amt, greatest(0, debt - (select coalesce(sum(round(ow_order_total(p_shop_id, coalesce(s.payload, '{}'::jsonb), false)) - coalesce(s.amount_paid, 0)), 0)
                                                                                         from saved_quotes s where s.shop_id = p_shop_id and s.id = any(open_ids)))) else 0 end;
      if not (lower_by > 0) and cardinality(cash_ids) = 0 then raise exception 'Nothing is left to pay on that bill.' using errcode = '22023'; end if;
    end if;
    over_amt := left_amt - lower_by;                          -- more than they owe at all
    if over_amt > 0 and over_how is null then
      raise exception 'Paid over by %: give change, or keep it as a deposit.', over_amt using errcode = 'OWOVR';
    end if;
    if lower_by > 0 or (over_amt > 0 and over_how = 'deposit') then
      left_amt := lower_by + case when over_how = 'deposit' then over_amt else 0 end;
      cash_ids := cash_ids || ow_deposit_in(p_shop_id, c.id, left_amt, method,
        case when over_amt > 0 and over_how = 'deposit' then 'Deposit — ' else 'Payment — ' end || coalesce(c.name, c.id) || coalesce(' · ref ' || v_ref, ''), d, hm, uid);
      if lower_by > 0 then bills := bills || jsonb_build_object('label', 'Older balance', 'pay', lower_by, 'cleared', lower_by >= debt, 'left', greatest(0, debt - lower_by), 'onAccount', true); end if;
      if over_amt > 0 and over_how = 'deposit' then bills := bills || jsonb_build_object('label', 'Deposit', 'pay', over_amt, 'deposit', true); end if;
    end if;
    select coalesce(x.debt, 0) into debt from customers x where x.shop_id = p_shop_id and x.id = c.id;
  end if;
  perform set_config('ow.pay_date', '', true);
  if v_ref is not null then update cash_txns set ref = v_ref where shop_id = p_shop_id and id = any(cash_ids); end if;
  told := (select (b ->> 'quoteId')::bigint from jsonb_array_elements(bills) b where b ->> 'quoteId' is not null limit 1);
  perform ow_tell_paid(p_shop_id, c.id, told, cash_ids[1], amount - case when over_how = 'change' then over_amt else 0 end, method, debt);
  return ow_key_keep(p_shop_id, 'receive_payment', p_key, jsonb_build_object('kind', 'cust', 'id', c.id, 'name', coalesce(c.name, c.id), 'phone', coalesce(nullif(c.phone, ''), c.phone2, ''),
                            'amount', amount - case when over_how = 'change' then over_amt else 0 end, 'method', method, 'time', hm, 'date', d, 'bills', bills,
                            'before', debt0, 'after', debt, 'label', v_label,
                            'change', case when over_how = 'change' then over_amt else 0 end,
                            'deposit', case when over_how = 'deposit' then over_amt else 0 end,
                            'cashRows', (select coalesce(jsonb_agg(to_jsonb(x) order by x.id), '[]'::jsonb) from cash_txns x where x.id = any(cash_ids))));
end $$;
drop function if exists counter_sale(uuid, bigint, jsonb, text, numeric, text);
create or replace function counter_sale(p_shop_id uuid, p_quote_id bigint, p_row jsonb, p_method text, p_given numeric, p_ref text default null, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  q saved_quotes;
  p jsonb;
  items jsonb;
  v_name text;
  v_role text;
  v_task text;
  total numeric;
  pay numeric;
  floor_id bigint;
  cash_id bigint := null;
  pay_id int;
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
  now_iso text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  d date := ow_today();
  hm text := to_char(now() at time zone ow_shop_tz(), 'HH24:MI');
  why text;
  saved jsonb;
  res jsonb;
  short jsonb;
  v_ref text := nullif(left(regexp_replace(btrim(coalesce(p_ref, '')), '[^A-Za-z0-9._/:-]', '', 'g'), 40), '');
begin
  if uid is null or not is_shop_member(p_shop_id) then
    raise exception 'Sign in to this shop first.' using errcode = '42501';
  end if;
  if has_task(p_shop_id, 'counter.sell') then v_task := 'counter.sell';
  elsif has_task(p_shop_id, 'invoice.make') then v_task := 'invoice.make';
  else raise exception 'Selling over the counter is Sales'' (counter.sell).' using errcode = '42501';
  end if;
  if coalesce(p_method, '') not in ('cash', 'momo', 'bank') then
    raise exception 'They pay by cash, MoMo or bank.' using errcode = '22023';
  end if;
  -- 0196: the same slide again gets its first answer; a closed day and a used transaction ID are refused.
  res := ow_key_seen(p_shop_id, 'counter_sale', p_key);
  if res is not null then return res; end if;
  perform ow_day_stop(p_shop_id, d);
  perform ow_ref_free(p_shop_id, p_method, v_ref, null, null);
  select s.name into v_name from staff s where s.shop_id = p_shop_id and s.user_id = uid limit 1;
  select m.role into v_role from shop_members m where m.shop_id = p_shop_id and m.user_id = uid limit 1;

  -- The sale: placed now from p_row, or the one already waiting.
  if p_quote_id is null then
    if jsonb_typeof(p_row) <> 'object' or jsonb_typeof(p_row -> 'payload') <> 'object' then
      raise exception 'Nothing to sell.' using errcode = '22023';
    end if;
    p := p_row -> 'payload';
    select coalesce(max(id), 0) into floor_id from saved_quotes;  -- ids are one sequence across shops (0001)
    q.id := ow_next_row_id(p_shop_id, 'row:saved_quote', floor_id);
    q.shop_id := p_shop_id;
    q.client_name := coalesce(nullif(btrim(coalesce(p_row ->> 'client_name', '')), ''), nullif(btrim(coalesce(p -> 'client' ->> 'name', '')), ''), 'Walk-in');
    q.client_phone := nullif(btrim(coalesce(p_row ->> 'client_phone', p -> 'client' ->> 'phone', '')), '');
    q.date := d;
    q.status := 'draft';
    q.invoiced := false; q.voided := false; q.amount_paid := 0;
    p := p || jsonb_build_object('counter', true, 'savedAt', now_iso, 'createdAt', now_iso, 'stageEnteredAt', now_ms,
           'takenBy', uid::text, 'payments', coalesce(case when jsonb_typeof(p -> 'payments') = 'array' then p -> 'payments' end, '[]'::jsonb),
           'debtCharged', 0, 'stageLog', jsonb_build_array(jsonb_build_object('status', 'draft', 'at', now_ms)));
    q.payload := p;
  else
    select * into q from saved_quotes where id = p_quote_id and shop_id = p_shop_id for update;
    if not found then raise exception 'That sale is not in this shop.' using errcode = 'P0002'; end if;
    p := coalesce(q.payload, '{}'::jsonb);
  end if;

  if coalesce(q.voided, false) then raise exception 'That sale was cancelled.' using errcode = 'OWCTR'; end if;
  if coalesce(q.invoiced, false) then raise exception 'That sale is already invoiced.' using errcode = 'OWCTR'; end if;
  if q.status not in ('draft', 'preparing') then raise exception 'That sale has moved on (%).', q.status using errcode = 'OWCTR'; end if;
  if coalesce(p ->> 'counter', '') <> 'true' then raise exception 'Only a counter sale is sold this way.' using errcode = 'OWCTR'; end if;
  items := case when jsonb_typeof(p -> 'items') = 'array' then p -> 'items' else '[]'::jsonb end;
  if jsonb_array_length(items) = 0 then raise exception 'Nothing is on the counter.' using errcode = 'OWCTR'; end if;
  if exists (select 1 from jsonb_array_elements(items) e where coalesce(e ->> 'supplierId', '') <> '__stock__') then
    raise exception 'A counter sale is only for goods on the shelf.' using errcode = 'OWCTR';
  end if;

  -- A price under the shop's price waits for the Manager: the sale is
  -- placed (so the push goes out and the Manager sees it) and nothing is
  -- taken yet.
  why := ow_gate_reason(p_shop_id, p, q.amount_paid);
  if why = 'price' then
    if p_quote_id is null then
      insert into saved_quotes (id, shop_id, client_name, client_phone, date, status, invoiced, invoiced_at, invoiced_ts, amount_paid, voided, payload)
           values (q.id, q.shop_id, q.client_name, q.client_phone, q.date, 'draft', false, null, null, 0, false, q.payload);
    end if;
    return ow_key_keep(p_shop_id, 'counter_sale', p_key, jsonb_build_object('ok', true, 'waiting', 'price', 'id', q.id));
  end if;

  total := round(ow_order_total(p_shop_id, p, false));
  pay := greatest(0, total - coalesce(q.amount_paid, 0));

  -- From here the shop's own hand writes: the gate and the role guards
  -- have been answered above, and a paid counter sale is never a credit
  -- question.
  saved := ow_system_begin();
  if p_quote_id is null then
    insert into saved_quotes (id, shop_id, client_name, client_phone, date, status, invoiced, invoiced_at, invoiced_ts, amount_paid, voided, payload)
         values (q.id, q.shop_id, q.client_name, q.client_phone, q.date, 'draft', false, null, null, 0, false, q.payload);
  end if;
  if pay > 0 then
    select coalesce(max(id), 0) into floor_id from cash_txns;
    cash_id := ow_next_row_id(p_shop_id, 'row:cash_txn', floor_id);
    insert into cash_txns (id, shop_id, date, account, type, category, amount, description, time, quote_id, entered_by, ref)
         values (cash_id, p_shop_id, d, p_method, 'receipt', 'Sales Revenue', pay, 'Counter sale — order #' || lpad(q.id::text, 4, '0') || coalesce(' · ref ' || v_ref, ''), hm, q.id, uid, v_ref);
    select coalesce(max((e ->> 'id')::int), 0) + 1 into pay_id
      from jsonb_array_elements(case when jsonb_typeof(p -> 'payments') = 'array' then p -> 'payments' else '[]'::jsonb end) e;
    p := p || jsonb_build_object('payments',
           coalesce(case when jsonb_typeof(p -> 'payments') = 'array' then p -> 'payments' end, '[]'::jsonb)
           || jsonb_build_array(jsonb_build_object('id', pay_id, 'date', d, 'amount', pay, 'note', 'Counter sale', 'cashTxnId', cash_id, 'method', p_method) || case when v_ref is null then '{}'::jsonb else jsonb_build_object('ref', v_ref) end));
  end if;
  p := p || jsonb_build_object('deliveredAt', now_ms, 'stageEnteredAt', now_ms,
         'stageLog', coalesce(case when jsonb_typeof(p -> 'stageLog') = 'array' then p -> 'stageLog' end, '[]'::jsonb)
                     || jsonb_build_array(jsonb_build_object('status', 'completed', 'at', now_ms, 'counter', true)));
  update saved_quotes
     set status = 'completed', amount_paid = coalesce(amount_paid, 0) + pay, payload = p
   where shop_id = p_shop_id and id = q.id;

  res := ow_invoice_core(p_shop_id, q.id, 'counter_sale', uid, nullif(btrim(coalesce(v_name, '')), ''));
  if coalesce((res ->> 'shortOnShelf')::boolean, false) then
    -- The shelf had less than the counter believed: nothing is sold.
    select jsonb_agg(coalesce(e ->> 'productName', e ->> 'productId')) into short
      from jsonb_array_elements(items) e
      left join stock s on s.shop_id = p_shop_id
       and s.key = case when coalesce(e ->> 'variantIdx', '') = '' then e ->> 'productId' else (e ->> 'productId') || '::' || (e ->> 'variantIdx') end
     where coalesce(s.qty, 0) < coalesce((e ->> 'qty')::numeric, 0);
    raise exception 'Not enough on the shelf: %', coalesce((select string_agg(x, ', ') from jsonb_array_elements_text(coalesce(short, '[]'::jsonb)) x), 'a line')
      using errcode = 'OWSHP';
  end if;
  perform ow_system_end(saved);

  perform ow_log(p_shop_id, uid, nullif(btrim(coalesce(v_name, '')), ''), v_role, v_task,
    'Sold over the counter ' || (res ->> 'invoice') || coalesce(' to ' || nullif(q.client_name, ''), '') || ' · ' || ow_money(pay) || ' ' || p_method,
    pay, jsonb_build_object('table', 'saved_quotes', 'id', q.id),
    jsonb_build_object('status', q.status, 'invoiced', false),
    jsonb_build_object('status', 'completed', 'invoiced', true, 'cashTxnId', cash_id, 'method', p_method));

  return ow_key_keep(p_shop_id, 'counter_sale', p_key, jsonb_build_object('ok', true, 'id', q.id, 'invoice', res ->> 'invoice', 'total', total, 'pay', pay,
    'cashTxnId', cash_id, 'change', greatest(0, coalesce(p_given, 0) - pay), 'invoiced', true));
end $$;
-- 0109: called by the payment functions with the service role, and by nobody else.
create or replace function apply_momo_payment(p_payment_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  pay agent_mobile_payments%rowtype;
  ord saved_quotes%rowtype;
  agent_name text;
  label text;
  cash_id bigint;
  new_paid numeric;
  next_payload jsonb;
  t timestamptz := now();
  d date := ow_today();
begin
  select * into pay from agent_mobile_payments where id = p_payment_id for update;
  if not found then return jsonb_build_object('applied', false, 'reason', 'not_found'); end if;
  if pay.status <> 'successful' then return jsonb_build_object('applied', false, 'reason', 'not_successful'); end if;
  if pay.applied_at is not null then
    return jsonb_build_object('applied', false, 'reason', 'already_applied', 'cash_txn_id', pay.cash_txn_id);
  end if;
  if pay.order_id is null then
    update agent_mobile_payments set applied_at = t where id = pay.id;
    return jsonb_build_object('applied', true, 'reason', 'no_order');
  end if;

  -- 0196: the shop's own day. The money came whatever the book says, so on a closed day it goes on the next open one.
  while cash_day_is_closed(pay.shop_id, d) loop d := d + 1; end loop;
  select * into ord from saved_quotes where shop_id = pay.shop_id and id = pay.order_id for update;
  if not found then raise exception 'order % not found for payment %', pay.order_id, pay.id; end if;

  select name into agent_name from agents where shop_id = pay.shop_id and id = pay.agent_id;
  label := case when pay.provider = 'mtn' then 'MTN MoMo' else 'Airtel Money' end;
  insert into cash_txns(shop_id, date, account, type, category, amount, description, time, quote_id, ref)
  values (pay.shop_id, d, 'momo', 'receipt', 'Mobile Money', pay.amount,
          label || ' payment from ' || coalesce(agent_name, pay.agent_id) || ' -- order #' || pay.order_id,
          to_char(t at time zone ow_shop_tz(), 'HH24:MI:SS'), pay.order_id, nullif(btrim(coalesce(pay.provider_transaction_id, '')), ''))
  returning id into cash_id;

  new_paid := coalesce(ord.amount_paid, 0) + pay.amount;
  next_payload := jsonb_set(ord.payload, '{payments}',
    (case when jsonb_typeof(ord.payload -> 'payments') = 'array' then ord.payload -> 'payments' else '[]'::jsonb end)
    || jsonb_build_array(jsonb_build_object('date', to_char(d, 'YYYY-MM-DD'), 'amount', pay.amount,
                                            'note', label, 'cashTxnId', cash_id)));
  if new_paid + 0.5 >= public.order_shop_total(ord.payload) then
    next_payload := jsonb_set(next_payload, '{agentPaymentStatus}', '"paid"');
  end if;
  update saved_quotes set amount_paid = new_paid, payload = next_payload
   where shop_id = pay.shop_id and id = pay.order_id;
  update agent_mobile_payments set applied_at = t, cash_txn_id = cash_id where id = pay.id;
  perform ow_tell_paid(pay.shop_id, ord.payload ->> 'customerId', pay.order_id, cash_id, pay.amount, 'momo', null, ow_first_word(agent_name));
  return jsonb_build_object('applied', true, 'cash_txn_id', cash_id);
end; $$;
-- ---------------------------------------------------------------------
-- 6. A payment put right (0165), its transaction ID and its ask with it
-- ---------------------------------------------------------------------
create or replace function ow_pay_ref(p jsonb, p_ref text, p_account text) returns jsonb
language sql immutable as $$
  select case when p_account = 'cash' then p - 'ref' when p_ref is null then p else p || jsonb_build_object('ref', p_ref) end $$;

-- c is the receipt as it was. One payment over several bills has one ID: all its receipts follow.
create or replace function ow_ref_put(p_shop uuid, c cash_txns, p_ref text, p_account text) returns void
language plpgsql security definer set search_path = public as $$
declare
  acct text := coalesce(p_account, c.account);
  ids bigint[] := array[c.id];
begin
  if c.id is null then return; end if;
  if p_account = 'cash' then update cash_txns set ref = null where id = c.id and ref is not null; return; end if;
  if p_ref is null or p_ref = c.ref then
    if c.ref is not null and acct is distinct from c.account then perform ow_ref_free(p_shop, acct, c.ref, null, null, ids); end if;
    return;
  end if;
  if c.ref is not null then
    select array_agg(x.id) || ids into ids from cash_txns x
     where x.shop_id = p_shop and x.type = 'receipt' and x.ref = c.ref and x.account = c.account and x.date = c.date;
    ids := coalesce(ids, array[c.id]);
  end if;
  perform ow_ref_free(p_shop, acct, p_ref, null, null, ids);
  update cash_txns set ref = p_ref, description = case when c.ref is null then description else replace(description, ' · ref ' || c.ref, ' · ref ' || p_ref) end
   where shop_id = p_shop and id = any(ids);
  update saved_quotes q set payload = q.payload || jsonb_build_object('payments', (
           select jsonb_agg(case when ow_num(e ->> 'cashTxnId') = any(ids) then e || jsonb_build_object('ref', p_ref) else e end order by k)
             from jsonb_array_elements(q.payload -> 'payments') with ordinality as x(e, k)))
   where q.shop_id = p_shop and q.id in (select t.quote_id from cash_txns t where t.shop_id = p_shop and t.id = any(ids) and t.id <> c.id and t.quote_id is not null)
     and jsonb_typeof(q.payload -> 'payments') = 'array';
end $$;

create or replace function ow_corrected_words(p_shop uuid, p_customer text, p_order bigint, c cash_txns, p_amount numeric, p_date date, p_account text, p_move_to bigint, p_deposit boolean, p_remove boolean, p_ref text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when p_remove then who || ' ' || ow_money(p_amount) || ' taken off'
    when p_deposit then who || ' ' || ow_money(p_amount) || ' · Deposit'
    when p_move_to is not null then who || ' ' || ow_money(p_amount) || ' · for ' || ow_order_label(p_move_to)
    when p_date is distinct from c.date and p_date is not null then ow_money(p_amount) || ' on ' || ow_day_word(p_date)
    when p_account is distinct from c.account and p_account is not null then who || ' ' || ow_money(p_amount) || ' · ' || initcap(ow_account_word(p_account))
    when p_ref is not null and p_amount is not distinct from c.amount then who || ' ' || ow_money(p_amount) || ' · ID ' || p_ref
    else who || ' ' || ow_money(p_amount) end
  from (select ow_customer_word(p_shop, p_customer, p_order) as who) x $$;

create or replace function ow_tell_corrected(p_shop uuid, p_ask uuid, p_words text, p_customer text, p_order bigint, p_cash_id bigint, p_taker uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_ask is not null then
    perform ow_ask_close(p_ask, 'done', 'Corrected', p_words);
  else
    perform ow_tell(p_shop, 'payment.ask.decided', 'Corrected · ' || p_words, null, p_taker, null, null,
      jsonb_build_object('table', 'cash_txns', 'id', p_cash_id, 'customer', p_customer, 'order', p_order), null);
  end if;
end $$;

-- A receipt on no bill yet: money on a customer's account, or from nobody the book knows. What it took
-- off their balance goes back with a line of its own; a bill it moves to takes it off again.
drop function if exists ow_correct_loose(uuid, bigint, numeric, date, text, bigint, boolean, text);
create or replace function ow_correct_loose(p_shop uuid, p_cash_id bigint, p_amount numeric, p_date date, p_account text, p_move_to bigint, p_remove boolean, p_ref text, p_to_deposit boolean, p_customer text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c cash_txns%rowtype;
  t saved_quotes%rowtype;
  cid text;
  -- Kept on a customer's account: on it already, or from nobody the book knew until the ask named them.
  held boolean := coalesce(p_to_deposit, false) and p_move_to is null and not p_remove;
  new_on boolean := false;
  amt numeric;
  back numeric := 0;
  due numeric;
  pays jsonb;
  words text;
begin
  select * into c from cash_txns where shop_id = p_shop and id = p_cash_id for update;
  if c.type <> 'receipt' or c.quote_id is not null or c.transfer_id is not null
     or c.category not in ('Debt Payment', 'Invoice Payment', 'Customer Payment', 'Mobile Money', 'Agent Payment', 'Sales Revenue') then
    raise exception 'That line is not a customer''s payment.' using errcode = '22023';
  end if;
  amt := round(coalesce(p_amount, c.amount));
  if not (amt > 0) and not p_remove then raise exception 'A payment must be more than 0.' using errcode = '22023'; end if;
  select l.customer_id into cid from customer_debt_log l where l.shop_id = p_shop and l.cash_txn_id = c.id order by l.id limit 1;
  if held and cid is null then
    select x.id into cid from customers x where x.shop_id = p_shop and x.id = p_customer for update;
    if cid is null then raise exception 'Name the customer to keep a deposit.' using errcode = 'OWDEP'; end if;
    new_on := true;
  end if;
  words := ow_corrected_words(p_shop, cid, p_move_to, c, amt, p_date, p_account, p_move_to, held, p_remove, p_ref);
  if p_move_to is not null and not p_remove then
    select * into t from saved_quotes where shop_id = p_shop and id = p_move_to for update;
    if not found or coalesce(t.voided, false) then raise exception 'That bill is not open.' using errcode = 'P0002'; end if;
    due := round(ow_order_total(p_shop, t.payload, not t.invoiced)) - round(coalesce(t.amount_paid, 0));
    if amt > due then raise exception '% owes only %.', ow_order_label(t.id), ow_money(greatest(due, 0)) using errcode = '22023'; end if;
  end if;
  if new_on then
    update customers set debt = coalesce(debt, 0) - amt where shop_id = p_shop and id = cid;
    insert into customer_debt_log (id, shop_id, customer_id, date, type, amount, note, quote_id, cash_txn_id)
         values (ow_next_row_id(p_shop, 'row:debt_log', 0), p_shop, cid, coalesce(p_date, c.date), 'payment', amt, 'Deposit', null, c.id);
  elsif cid is not null then
    back := case when p_remove or p_move_to is not null then c.amount else c.amount - amt end;
    if back <> 0 then
      update customers set debt = coalesce(debt, 0) + back where shop_id = p_shop and id = cid;
      insert into customer_debt_log (id, shop_id, customer_id, date, type, amount, note, quote_id)
           values (ow_next_row_id(p_shop, 'row:debt_log', 0), p_shop, cid, ow_today(), case when back > 0 then 'charge' else 'payment' end, abs(back),
                   case when p_remove then 'Payment taken off' when p_move_to is not null then 'Payment moved to ' || ow_order_label(p_move_to) else 'Payment corrected' end, null);
    end if;
  end if;
  perform set_config('ow.money_fix', 'on', true);
  if p_remove then
    delete from cash_txns where shop_id = p_shop and id = c.id;
  else
    update cash_txns set amount = amt, date = coalesce(p_date, date), account = coalesce(p_account, account), quote_id = p_move_to,
           description = case when new_on then 'Deposit — ' || coalesce((select x.name from customers x where x.shop_id = p_shop and x.id = cid), cid) || coalesce(' · ref ' || ref, '')
                              when p_move_to is null then description else 'Payment — INV-' || lpad(p_move_to::text, greatest(4, length(p_move_to::text)), '0') || coalesce(' · ref ' || ref, '') end
     where shop_id = p_shop and id = c.id;
    perform ow_ref_put(p_shop, c, p_ref, p_account);
  end if;
  perform set_config('ow.money_fix', '', true);
  if p_move_to is not null and not p_remove then
    pays := case when jsonb_typeof(t.payload -> 'payments') = 'array' then t.payload -> 'payments' else '[]'::jsonb end;
    update saved_quotes set amount_paid = coalesce(amount_paid, 0) + amt,
           payload = payload || jsonb_build_object('payments', pays || (jsonb_build_object('id', (select coalesce(max(ow_num(e ->> 'id')), 0) + 1 from jsonb_array_elements(pays) e),
             'date', coalesce(p_date, c.date), 'amount', amt, 'note', '', 'cashTxnId', c.id, 'method', coalesce(p_account, c.account))
             || case when coalesce(p_ref, c.ref) is null or p_account = 'cash' then '{}'::jsonb else jsonb_build_object('ref', coalesce(p_ref, c.ref)) end))
             || case when cid is not null and coalesce(t.payload ->> 'customerId', '') = '' then jsonb_build_object('customerId', cid) else '{}'::jsonb end
     where shop_id = p_shop and id = t.id;
  end if;
  perform ow_money_log(p_shop, 'payment.edit', 'Corrected · ' || words, amt, jsonb_build_object('table', 'cash_txns', 'id', c.id), to_jsonb(c),
    jsonb_build_object('amount', amt, 'date', p_date, 'account', p_account, 'moveTo', p_move_to, 'deposit', held, 'removed', p_remove));
  return jsonb_build_object('ok', true, 'orderId', p_move_to, 'amount', amt, 'customerId', cid, 'words', words, 'cashRows', ow_cash_rows(array[c.id]));
end $$;

drop function if exists ow_correct_payment(uuid, bigint, text, numeric, date, text, bigint, boolean, boolean);
create or replace function ow_correct_payment(p_shop_id uuid, p_order_id bigint, p_payment_id text, p_amount numeric default null, p_date date default null, p_account text default null, p_move_to bigint default null, p_to_deposit boolean default false, p_remove boolean default false, p_ref text default null, p_ask uuid default null, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  q saved_quotes%rowtype;
  t saved_quotes%rowtype;
  pays jsonb;
  p jsonb;
  rest jsonb;
  amt numeric;
  cash_id bigint;
  cid text;
  floor_id bigint;
  next_pay_id integer;
  label text;
  -- 0196
  res jsonb;
  c cash_txns%rowtype;
  v_ref text := nullif(left(regexp_replace(btrim(coalesce(p_ref, '')), '[^A-Za-z0-9._/:-]', '', 'g'), 40), '');
  acct text := lower(nullif(btrim(coalesce(p_account, '')), ''));
begin
  if uid is null or not is_shop_member(p_shop_id) then
    raise exception 'Not a member of this shop.' using errcode = '42501';
  end if;
  if not (is_shop_admin(p_shop_id) or has_task(p_shop_id, 'payment.edit')) then
    raise exception 'Correcting a payment needs payment.edit.' using errcode = '42501';
  end if;
  -- 0196: the same slide again gets its first answer; the ask must be open.
  res := ow_key_seen(p_shop_id, 'ow_correct_payment', p_key);
  if res is not null then return res; end if;
  perform ow_ask_open(p_shop_id, p_ask);
  if p_date > ow_today() then raise exception 'A payment can''t be dated after today.' using errcode = '22023'; end if;
  if acct is not null then acct := ow_account(acct); end if;
  -- 0196: named by its receipt. One on no bill yet is put right on its own (below); one on a bill, on that bill.
  if p_order_id is null then
    select * into c from cash_txns where shop_id = p_shop_id and id = ow_num(p_payment_id)::bigint;
    if not found then raise exception 'That payment is no longer in the books.' using errcode = 'P0002'; end if;
    if c.quote_id is null then
      res := ow_correct_loose(p_shop_id, c.id, p_amount, p_date, acct, p_move_to, p_remove, v_ref, p_to_deposit,
        (select a.customer_id from payment_asks a where a.shop_id = p_shop_id and a.id = p_ask));
      perform ow_tell_corrected(p_shop_id, p_ask, res ->> 'words', res ->> 'customerId', p_move_to, c.id, ow_uuid(c.entered_by));
      return ow_key_keep(p_shop_id, 'ow_correct_payment', p_key, res - 'words');
    end if;
    p_order_id := c.quote_id;
    select coalesce(e ->> 'id', e ->> 'cashTxnId') into p_payment_id
      from saved_quotes s, jsonb_array_elements(case when jsonb_typeof(s.payload -> 'payments') = 'array' then s.payload -> 'payments' else '[]'::jsonb end) e
     where s.shop_id = p_shop_id and s.id = c.quote_id and e ->> 'cashTxnId' = c.id::text limit 1;
  end if;
  select * into q from saved_quotes where shop_id = p_shop_id and id = p_order_id for update;
  if not found then raise exception 'This order is no longer in the books.' using errcode = 'P0002'; end if;
  pays := case when jsonb_typeof(q.payload -> 'payments') = 'array' then q.payload -> 'payments' else '[]'::jsonb end;
  -- By its id; a payment from before ids were given is found by its receipt.
  select e into p from jsonb_array_elements(pays) e where e ->> 'id' = p_payment_id limit 1;
  if p is null then select e into p from jsonb_array_elements(pays) e where e ->> 'id' is null and e ->> 'cashTxnId' = p_payment_id limit 1; end if;
  if p is null then raise exception 'That payment is not on the order.' using errcode = 'P0002'; end if;
  select coalesce(jsonb_agg(e), '[]'::jsonb) into rest from jsonb_array_elements(pays) e where e is distinct from p;
  amt := round(coalesce(p_amount, ow_num(p ->> 'amount')));
  if not (amt > 0) and not p_remove then raise exception 'A payment must be more than 0.' using errcode = '22023'; end if;
  cash_id := ow_num(p ->> 'cashTxnId')::bigint;
  cid := nullif(q.payload ->> 'customerId', '');
  select * into c from cash_txns where shop_id = p_shop_id and id = cash_id;
  -- The receipt moves first, inside this transaction only (cash_txns_zz_payment_check lets this one through).
  perform set_config('ow.money_fix', 'on', true);
  if cash_id is not null then
    if p_remove then
      delete from cash_txns where shop_id = p_shop_id and id = cash_id;
    else
      update cash_txns
         set amount = amt, date = coalesce(p_date, date), account = coalesce(acct, account),
             quote_id = case when p_to_deposit then null else coalesce(p_move_to, p_order_id) end,
             description = case when p_to_deposit then 'Deposit — ' || coalesce((select name from customers where shop_id = p_shop_id and id = cid), cid, '')
                                when p_move_to is not null then 'Payment — INV-' || lpad(p_move_to::text, 4, '0') else description end
       where shop_id = p_shop_id and id = cash_id;
    end if;
  end if;
  if not p_remove then perform ow_ref_put(p_shop_id, c, v_ref, acct); end if;
  perform set_config('ow.money_fix', '', true);
  if p_remove or p_to_deposit or p_move_to is not null then
    -- Off this order: what is paid comes down, and the sync trigger raises the balance by the same.
    update saved_quotes set amount_paid = coalesce(amount_paid, 0) - round(ow_num(p ->> 'amount')),
           payload = payload || jsonb_build_object('payments', rest)
     where shop_id = p_shop_id and id = q.id;
  else
    update saved_quotes set amount_paid = coalesce(amount_paid, 0) - round(ow_num(p ->> 'amount')) + amt,
           payload = payload || jsonb_build_object('payments', (
             select jsonb_agg(case when e = p
                                   then ow_pay_ref(e, v_ref, acct) || jsonb_build_object('amount', amt, 'date', coalesce(p_date::text, e ->> 'date'), 'method', coalesce(acct, e ->> 'method'))
                                   else e end) from jsonb_array_elements(pays) e))
     where shop_id = p_shop_id and id = q.id;
  end if;
  if p_move_to is not null and not p_remove then
    select * into t from saved_quotes where shop_id = p_shop_id and id = p_move_to for update;
    if not found or coalesce(t.voided, false) then raise exception 'That bill is not open.' using errcode = 'P0002'; end if;
    pays := case when jsonb_typeof(t.payload -> 'payments') = 'array' then t.payload -> 'payments' else '[]'::jsonb end;
    select coalesce(max(ow_num(e ->> 'id')), 0) + 1 into next_pay_id from jsonb_array_elements(pays) e;
    update saved_quotes set amount_paid = coalesce(amount_paid, 0) + amt,
           payload = payload || jsonb_build_object('payments', pays || (ow_pay_ref(p, v_ref, acct) || jsonb_build_object('id', next_pay_id, 'amount', amt, 'date', coalesce(p_date::text, p ->> 'date')) || case when acct is null then '{}'::jsonb else jsonb_build_object('method', acct) end))
     where shop_id = p_shop_id and id = t.id;
  end if;
  if p_to_deposit and not p_remove then
    if cid is null then raise exception 'Name the customer to keep a deposit.' using errcode = 'OWDEP'; end if;
    update customers set debt = coalesce(debt, 0) - amt where shop_id = p_shop_id and id = cid;
    select coalesce(max(id), 0) into floor_id from customer_debt_log where shop_id = p_shop_id;
    insert into customer_debt_log (id, shop_id, customer_id, date, type, amount, note, quote_id, cash_txn_id)
         values (ow_next_row_id(p_shop_id, 'row:debt_log', floor_id), p_shop_id, cid, coalesce(p_date, ow_today()), 'payment', amt, 'Deposit', null, cash_id);
  end if;
  label := 'INV-' || lpad(q.id::text, 4, '0');
  perform ow_log(p_shop_id, uid, null, null, 'payment.edit',
    'Corrected a payment on ' || label || case when p_remove then ': taken off' when p_to_deposit then ': now a deposit'
                                               when p_move_to is not null then ': moved to INV-' || lpad(p_move_to::text, 4, '0') else '' end,
    amt, jsonb_build_object('table', 'saved_quotes', 'id', q.id), p, jsonb_build_object('amount', amt, 'moveTo', p_move_to, 'deposit', p_to_deposit, 'removed', p_remove));
  -- 0196: the salesperson hears it, by the ask it answers or without one.
  perform ow_tell_corrected(p_shop_id, p_ask, ow_corrected_words(p_shop_id, cid, q.id, c, amt, p_date, acct, p_move_to, p_to_deposit, p_remove, v_ref),
    cid, coalesce(p_move_to, q.id), cash_id, coalesce(ow_uuid(c.entered_by), ow_uuid(q.payload ->> 'takenBy')));
  return ow_key_keep(p_shop_id, 'ow_correct_payment', p_key, jsonb_build_object('ok', true, 'orderId', q.id, 'amount', amt, 'cashRows', ow_cash_rows(array[cash_id])));
end $$;
drop function if exists ow_settle_over(uuid, bigint, text);
create or replace function ow_settle_over(p_shop_id uuid, p_order_id bigint, p_how text, p_ask uuid default null, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  q saved_quotes%rowtype;
  total numeric;
  over_amt numeric;
  p jsonb;
  cash_id bigint;
  c cash_txns%rowtype;
  cid text;
  cname text;
  label text;
  out_id bigint;
  res jsonb;
  owed_back numeric;
begin
  if uid is null or not is_shop_member(p_shop_id) then
    raise exception 'Not a member of this shop.' using errcode = '42501';
  end if;
  if not (is_shop_admin(p_shop_id) or has_task(p_shop_id, 'payment.edit')) then
    raise exception 'Settling a payment needs payment.edit.' using errcode = '42501';
  end if;
  if p_how not in ('deposit', 'change') then raise exception 'Settle it as a deposit or as change.' using errcode = '22023'; end if;
  -- 0196: the same slide again gets its first answer; the ask must be open.
  res := ow_key_seen(p_shop_id, 'ow_settle_over', p_key);
  if res is not null then return res; end if;
  perform ow_ask_open(p_shop_id, p_ask);
  select * into q from saved_quotes where shop_id = p_shop_id and id = p_order_id for update;
  if not found then raise exception 'This order is no longer in the books.' using errcode = 'P0002'; end if;
  total := round(ow_order_total(p_shop_id, q.payload, false));
  over_amt := round(coalesce(q.amount_paid, 0)) - total;
  -- 0196: what waits as a refund on this bill is not paid over twice.
  select coalesce(sum(r.amount), 0) into owed_back from refunds_due r where r.shop_id = p_shop_id and r.order_id = q.id and r.paid_at is null;
  if over_amt > 0 and owed_back >= over_amt then raise exception 'The % is a refund due already: give it from there.', ow_money(owed_back) using errcode = '22023'; end if;
  over_amt := over_amt - owed_back;
  if not (over_amt > 0) then raise exception 'Nothing is paid over on this order.' using errcode = '22023'; end if;
  select e into p from jsonb_array_elements(case when jsonb_typeof(q.payload -> 'payments') = 'array' then q.payload -> 'payments' else '[]'::jsonb end) e
   where coalesce(e ->> 'cashTxnId', '') <> '' and ow_num(e ->> 'amount') >= over_amt
   order by ow_num(e ->> 'id') desc nulls last limit 1;
  if p is null then raise exception 'No one payment on this order is big enough to take the %: correct the payments first.', over_amt using errcode = '22023'; end if;
  cash_id := ow_num(p ->> 'cashTxnId')::bigint;
  select * into c from cash_txns where shop_id = p_shop_id and id = cash_id;
  if not found then raise exception 'That payment''s receipt is missing: correct it first.' using errcode = 'P0002'; end if;
  cid := nullif(q.payload ->> 'customerId', '');
  if p_how = 'deposit' and cid is null then raise exception 'Name the customer to keep a deposit.' using errcode = 'OWDEP'; end if;
  label := '#' || lpad(q.id::text, 4, '0');
  select name into cname from customers where shop_id = p_shop_id and id = cid;
  perform set_config('ow.money_fix', 'on', true);
  update cash_txns set amount = amount - over_amt where shop_id = p_shop_id and id = cash_id;
  update saved_quotes set amount_paid = coalesce(amount_paid, 0) - over_amt,
         payload = payload || jsonb_build_object('payments', (
           select jsonb_agg(case when e ->> 'cashTxnId' = cash_id::text then e || jsonb_build_object('amount', ow_num(e ->> 'amount') - over_amt) else e end)
             from jsonb_array_elements(q.payload -> 'payments') e))
   where shop_id = p_shop_id and id = q.id;
  perform set_config('ow.money_fix', '', true);
  if p_how = 'deposit' then
    out_id := ow_deposit_in(p_shop_id, cid, over_amt, c.account, 'Deposit — ' || coalesce(cname, cid) || ' · paid over on ' || label, c.date, c.time, uid);
  else
    out_id := ow_next_row_id(p_shop_id, 'row:cash_txn', 0);
    insert into cash_txns (id, shop_id, date, account, type, category, amount, description, time, quote_id, entered_by)
         values (out_id, p_shop_id, c.date, c.account, 'receipt', 'Customer Payment', over_amt, 'Paid over on ' || label || ' · given back', c.time, null, uid);
    insert into cash_txns (id, shop_id, date, account, type, category, amount, description, time, quote_id, entered_by)
         values (ow_next_row_id(p_shop_id, 'row:cash_txn', 0), p_shop_id, ow_today(), c.account, 'payment', 'Change given back', over_amt,
                 'Change given back · paid over on ' || label, to_char(now() at time zone ow_shop_tz(), 'HH24:MI'), null, uid);
  end if;
  perform ow_log(p_shop_id, uid, null, null, 'payment.edit',
    'Settled ' || over_amt || ' paid over on ' || label || case when p_how = 'deposit' then ' as a deposit' else ' as change given back' end,
    over_amt, jsonb_build_object('table', 'saved_quotes', 'id', q.id), jsonb_build_object('amountPaid', q.amount_paid), jsonb_build_object('how', p_how));
  if p_ask is not null then
    perform ow_ask_close(p_ask, 'done', case when p_how = 'deposit' then 'Deposit' else 'Change given' end,
      ow_customer_word(p_shop_id, cid, q.id) || ' ' || ow_money(over_amt));
  end if;
  return ow_key_keep(p_shop_id, 'ow_settle_over', p_key, jsonb_build_object('ok', true, 'orderId', q.id, 'over', over_amt, 'how', p_how));
end $$;
-- ---------------------------------------------------------------------
-- 7. A bill or a statement went: one record, seen by Sales too
-- ---------------------------------------------------------------------
create or replace function mark_sent(p_shop_id uuid, p_kind text, p_id text, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  q saved_quotes%rowtype;
  c customers%rowtype;
  sid bigint;
begin
  if coalesce(p_kind, '') not in ('bill', 'statement') then raise exception 'A bill or a statement is sent.' using errcode = '22023'; end if;
  perform ow_need(p_shop_id, case p_kind when 'bill' then 'invoice.send' else 'statement.send' end, 'Sending a ' || p_kind);
  seen := ow_key_seen(p_shop_id, 'mark_sent', p_key);
  if seen is not null then return seen; end if;
  if p_kind = 'bill' then
    select * into q from saved_quotes where shop_id = p_shop_id and id = ow_num(p_id)::bigint for update;
    if not found then raise exception 'This order is no longer in the books.' using errcode = 'P0002'; end if;
    if not q.invoiced or coalesce(q.voided, false) then raise exception '% has no bill to send.', ow_order_label(q.id) using errcode = '22023'; end if;
    update saved_quotes set payload = payload || jsonb_build_object('invoiceSends',
             case when jsonb_typeof(payload -> 'invoiceSends') = 'array' then payload -> 'invoiceSends' else '[]'::jsonb end
             || jsonb_build_object('at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'by', auth.uid(), 'via', 'share'))
     where shop_id = p_shop_id and id = q.id;
    perform ow_tell(p_shop_id, 'bill.sent', 'Bill sent · ' || ow_order_label(q.id), null, ow_uuid(q.payload ->> 'takenBy'), null, null,
      jsonb_build_object('table', 'saved_quotes', 'id', q.id), 'billsent:' || q.id, true);
    perform ow_money_log(p_shop_id, 'invoice.send', 'Bill sent · ' || ow_order_label(q.id) || coalesce(' · ' || nullif(q.client_name, ''), ''), null,
      jsonb_build_object('table', 'saved_quotes', 'id', q.id), null, null);
    return ow_key_keep(p_shop_id, 'mark_sent', p_key, jsonb_build_object('ok', true, 'kind', 'bill', 'id', q.id));
  end if;
  select * into c from customers where shop_id = p_shop_id and id = p_id;
  if not found then raise exception 'That customer is no longer in the books.' using errcode = 'P0002'; end if;
  sid := ow_next_row_id(p_shop_id, 'row:statement_sent', (select coalesce(max(s.id), 0) from statements_sent s where s.shop_id = p_shop_id));
  insert into statements_sent (shop_id, id, customer_id, sent_on, due, sent_by) values (p_shop_id, sid, c.id, ow_today(), round(coalesce(c.debt, 0)), auth.uid());
  perform ow_money_log(p_shop_id, 'statement.send', 'Statement sent · ' || coalesce(c.name, c.id), c.debt, jsonb_build_object('table', 'statements_sent', 'id', sid), null, null);
  return ow_key_keep(p_shop_id, 'mark_sent', p_key, jsonb_build_object('ok', true, 'kind', 'statement', 'id', sid, 'customerId', c.id));
end $$;

-- ---------------------------------------------------------------------
-- 8. Refunds: due when decided, booked when the money leaves
-- ---------------------------------------------------------------------
create or replace function ow_refund_due(p_shop uuid, p_customer text, p_order bigint, p_amount numeric, p_why text, p_credit_note bigint) returns uuid
language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  insert into refunds_due (shop_id, customer_id, order_id, amount, why, credit_note, due_by)
       values (p_shop, p_customer, p_order, round(p_amount), p_why, p_credit_note, auth.uid()) returning id into rid;
  perform ow_tell(p_shop, 'refund.due', 'Refund ' || ow_money(p_amount) || ' · ' || ow_customer_word(p_shop, p_customer, p_order) || ' · ' || ow_order_label(p_order) || ' ' || p_why,
    null, null, 'payment.edit', null, jsonb_build_object('table', 'refunds_due', 'id', rid, 'customer', p_customer, 'order', p_order), 'refund:' || rid);
  return rid;
end $$;

-- A whole order voided gives all its money back: what a credit note on it left waiting is part of that.
create or replace function ow_refund_drop(p_shop uuid, p_order bigint) returns void
language sql security definer set search_path = public as $$
  delete from refunds_due where shop_id = p_shop and order_id = p_order and paid_at is null and why = 'credit note' $$;

create or replace function pay_refund(p_shop_id uuid, p_refund uuid, p_account text, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  r refunds_due%rowtype;
  q saved_quotes%rowtype;
  acct text;
  cid bigint;
  pays jsonb;
  saved jsonb;
  ref jsonb;
begin
  perform ow_need(p_shop_id, 'payment.edit', 'Giving a refund');
  seen := ow_key_seen(p_shop_id, 'pay_refund', p_key);
  if seen is not null then return seen; end if;
  acct := ow_account(p_account);
  perform ow_day_stop(p_shop_id, ow_today());
  -- The order first, then the refund, as a void takes them.
  select * into r from refunds_due where shop_id = p_shop_id and id = p_refund;
  if not found then raise exception 'That refund is not due any more.' using errcode = 'P0002'; end if;
  select * into q from saved_quotes where shop_id = p_shop_id and id = r.order_id for update;
  select * into r from refunds_due where shop_id = p_shop_id and id = p_refund for update;
  if not found then raise exception 'That refund is not due any more.' using errcode = 'P0002'; end if;
  if r.paid_at is not null then
    raise exception 'That refund was given already, by %.', coalesce(ow_who(p_shop_id, r.paid_by), 'Accounts') using errcode = '22023';
  end if;
  cid := ow_accounts_cash(p_shop_id, acct, 'payment', 'Refund', r.amount,
    'Refund — ' || r.why || ' ' || ow_order_label(r.order_id) || coalesce(' · ' || nullif(q.client_name, ''), ''), r.order_id);
  update refunds_due set paid_at = now(), paid_by = auth.uid(), account = acct, cash_txn_id = cid where id = r.id;
  if q.id is not null then
    -- The order says it was given: on the void, or as money out on the bill its credit note is on.
    saved := ow_system_begin();
    if r.why = 'credit note' then
      pays := case when jsonb_typeof(q.payload -> 'payments') = 'array' then q.payload -> 'payments' else '[]'::jsonb end;
      update saved_quotes set amount_paid = coalesce(amount_paid, 0) - r.amount,
             payload = payload || jsonb_build_object(
               'payments', pays || jsonb_build_object('id', (select coalesce(max(ow_num(e ->> 'id')), 0) + 1 from jsonb_array_elements(pays) e),
                 'date', ow_today(), 'amount', -r.amount, 'note', 'Refund', 'refund', true, 'cashTxnId', cid, 'method', acct),
               'creditNotes', (select jsonb_agg(case when ow_num(e ->> 'no') = r.credit_note and jsonb_typeof(e -> 'refund') = 'object'
                                                     then jsonb_set(e, '{refund}', (e -> 'refund') || jsonb_build_object('due', false, 'account', acct, 'cashTxnId', cid)) else e end order by k)
                                 from jsonb_array_elements(q.payload -> 'creditNotes') with ordinality as x(e, k)))
       where shop_id = p_shop_id and id = q.id;
    else
      update saved_quotes set payload = payload || jsonb_build_object('voidMoney', coalesce(payload -> 'voidMoney', '{}'::jsonb)
               || jsonb_build_object('due', false, 'account', acct, 'cashTxnId', cid))
       where shop_id = p_shop_id and id = q.id;
    end if;
    perform ow_system_end(saved);
  end if;
  ref := jsonb_build_object('table', 'saved_quotes', 'id', r.order_id, 'refund', r.id, 'customer', r.customer_id, 'order', r.order_id);
  perform ow_tell(p_shop_id, 'refund.given', 'Refund given · ' || ow_money(r.amount) || ' ' || ow_account_word(acct), null,
    ow_taker(p_shop_id, r.order_id, r.customer_id), null, null, ref, 'refundgiven:' || r.id || ':sales');
  perform ow_tell(p_shop_id, 'refund.given', 'Refund given · ' || ow_money(r.amount) || ' ' || ow_account_word(acct), null,
    null, null, 'manager', ref, 'refundgiven:' || r.id || ':manager');
  perform ow_money_log(p_shop_id, 'payment.edit', 'Refund given · ' || ow_money(r.amount) || ' ' || ow_account_word(acct) || ' · ' || ow_order_label(r.order_id) || ' ' || r.why,
    r.amount, jsonb_build_object('table', 'refunds_due', 'id', r.id), null, jsonb_build_object('cashTxnId', cid));
  return ow_key_keep(p_shop_id, 'pay_refund', p_key, jsonb_build_object('ok', true, 'id', r.id, 'orderId', r.order_id, 'amount', r.amount, 'account', acct,
    'cashTxnId', cid, 'cashRows', ow_cash_rows(array[cid])));
end $$;

-- 0169's void and 0177's cancel: the refund is due, not booked. p_account is no longer read (Accounts
-- picks it as it is given); it stays for the apps that send it.
create or replace function void_with_money(p_shop_id uuid, p_order bigint, p_choice text, p_account text default 'cash') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  q saved_quotes%rowtype;
  cu customers%rowtype;
  choice text := nullif(lower(btrim(coalesce(p_choice, ''))), '');
  amt numeric;
  cid text;
  lbl text;
  floor_id bigint;
  saved jsonb;
  vm jsonb;
  bills jsonb;
  debt0 numeric;
  refund_id uuid;
begin
  if uid is null or not is_shop_member(p_shop_id) then
    raise exception 'Not a member of this shop.' using errcode = '42501';
  end if;
  if not has_task(p_shop_id, 'invoice.void') then
    raise exception 'Voiding an order is the Manager''s (invoice.void).' using errcode = '42501';
  end if;
  if choice is not null and choice not in ('refund', 'deposit') then
    raise exception 'The money is refunded or kept as a deposit.' using errcode = '22023';
  end if;
  select * into q from saved_quotes where shop_id = p_shop_id and id = p_order for update;
  if not found then raise exception 'This order is no longer in the books.' using errcode = 'P0002'; end if;
  if coalesce(q.voided, false) then raise exception 'This order is voided already.' using errcode = '22023'; end if;
  amt := round(coalesce(q.amount_paid, 0));
  lbl := '#' || lpad(q.id::text, 4, '0');
  cid := nullif(q.payload ->> 'customerId', '');
  if amt > 0 and choice is null then
    raise exception '% was paid on %: refund it, or keep it as a deposit.', amt, lbl using errcode = 'OWVMN';
  end if;
  if amt > 0 and choice = 'deposit' then
    select * into cu from customers where shop_id = p_shop_id and id = cid for update;
    if cid is null or not found then raise exception 'Name the customer to keep a deposit.' using errcode = 'OWDEP'; end if;
  end if;
  vm := jsonb_build_object('done', true, 'choice', case when amt > 0 then choice else 'none' end, 'amount', amt,
                           'account', null, 'cashTxnId', null, 'due', refund_id is not null, 'refundId', refund_id,
                           'at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'by', uid);
  -- 0196: a refund waits for Accounts to give it (pay_refund); nothing leaves the book here.
  perform ow_refund_drop(p_shop_id, q.id);
  if amt > 0 and choice = 'refund' then
    refund_id := ow_refund_due(p_shop_id, cid, q.id, amt, case when q.invoiced then 'voided' else 'cancelled' end, null);
  end if;
  -- The void and what was done with the money, in one write (saved_quotes_zz_void_money reads it).
  update saved_quotes set voided = true, payload = coalesce(payload, '{}'::jsonb) || jsonb_build_object('voidMoney', vm)
   where shop_id = p_shop_id and id = q.id;
  if amt > 0 and choice = 'deposit' then
    debt0 := (select debt from customers where shop_id = p_shop_id and id = cid);
    saved := ow_system_begin();
    update customers set debt = coalesce(debt, 0) - amt where shop_id = p_shop_id and id = cid;
    select coalesce(max(id), 0) into floor_id from customer_debt_log where shop_id = p_shop_id;
    insert into customer_debt_log (id, shop_id, customer_id, date, type, amount, note, quote_id)
         values (ow_next_row_id(p_shop_id, 'row:debt_log', floor_id), p_shop_id, cid, ow_today(), 'payment', amt, 'Deposit — void ' || lbl, null);
    perform ow_system_end(saved);
  end if;
  bills := void_sale_bills(p_shop_id, q.id);
  if amt > 0 then
    perform manager_log_decision(p_shop_id, 'invoice.void',
      'Voided ' || lbl || coalesce(' for ' || nullif(q.client_name, ''), '') || ' with ' || amt || ' paid: '
        || case when choice = 'refund' then 'to refund' else 'kept as ' || coalesce(cu.name, cid) || '''s deposit' end,
      amt, jsonb_build_object('table', 'saved_quotes', 'id', q.id),
      jsonb_build_object('voided', false, 'amountPaid', amt, 'debt', debt0),
      jsonb_build_object('voided', true, 'voidMoney', vm, 'debt', (select debt from customers where shop_id = p_shop_id and id = cid)));
  end if;
  return jsonb_build_object('ok', true, 'orderId', q.id, 'choice', vm ->> 'choice', 'amount', amt, 'account', vm ->> 'account',
                            'cashTxnId', null, 'refundId', refund_id, 'bills', bills,
                            'cashRows', '[]'::jsonb);
end $$;
create or replace function ow_settle_void_money(p_shop_id uuid, q saved_quotes, p_choice text, p_account text, p_label text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  choice text := nullif(lower(btrim(coalesce(p_choice, ''))), '');
  amt numeric := round(coalesce(q.amount_paid, 0));
  cid text := nullif(q.payload ->> 'customerId', '');
  floor_id bigint;
  saved jsonb;
  refund_id uuid;
begin
  if choice is not null and choice not in ('refund', 'deposit') then
    raise exception 'The money is refunded or kept as a deposit.' using errcode = '22023';
  end if;
  if amt > 0 and choice is null then
    raise exception '% was paid on %: refund it, or keep it as a deposit.', ow_money(amt), p_label using errcode = 'OWVMN';
  end if;
  if amt > 0 and choice = 'deposit' then
    perform 1 from customers where shop_id = p_shop_id and id = cid for update;
    if cid is null or not found then raise exception 'Name the customer to keep a deposit.' using errcode = 'OWDEP'; end if;
    saved := ow_system_begin();
    update customers set debt = coalesce(debt, 0) - amt where shop_id = p_shop_id and id = cid;
    select coalesce(max(id), 0) into floor_id from customer_debt_log where shop_id = p_shop_id;
    insert into customer_debt_log (id, shop_id, customer_id, date, type, amount, note, quote_id)
         values (ow_next_row_id(p_shop_id, 'row:debt_log', floor_id), p_shop_id, cid, ow_today(), 'payment', amt, 'Deposit — ' || p_label, null);
    perform ow_system_end(saved);
  end if;
  if amt > 0 and choice = 'refund' then
    -- 0196: it waits for Accounts to give it (pay_refund).
    refund_id := ow_refund_due(p_shop_id, cid, q.id, amt, 'cancelled', null);
  end if;
  return jsonb_build_object('done', true, 'choice', case when amt > 0 then choice else 'none' end, 'amount', amt,
                            'account', null, 'cashTxnId', null, 'due', refund_id is not null, 'refundId', refund_id,
                            'at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'by', uid);
end $$;
create or replace function cancel_order(p_shop_id uuid, p_order bigint, p_why text, p_choice text default null, p_account text default 'cash') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  q saved_quotes%rowtype;
  why text := nullif(btrim(coalesce(p_why, '')), '');
  lbl text;
  who text;
  client text;
  now_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  now_iso text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  vm jsonb;
  in_yard boolean;
  taker uuid;
  ref jsonb;
begin
  if uid is null or not is_shop_member(p_shop_id) then
    raise exception 'Not a member of this shop.' using errcode = '42501';
  end if;
  if not has_task(p_shop_id, 'order.cancel') then
    raise exception 'Cancelling an order is the Manager''s (order.cancel).' using errcode = '42501';
  end if;
  if why is null then raise exception 'Say why it is cancelled.' using errcode = '22023'; end if;
  select * into q from saved_quotes where shop_id = p_shop_id and id = p_order for update;
  if not found then raise exception 'This order is no longer in the books.' using errcode = 'P0002'; end if;
  lbl := '#' || lpad(q.id::text, 4, '0');
  if coalesce(q.voided, false) then raise exception '% is called off already.', lbl using errcode = '22023'; end if;
  if coalesce(q.invoiced, false) then raise exception '% is invoiced: void it instead (invoice.void).', lbl using errcode = '22023'; end if;
  if q.status = 'completed' then raise exception '% was delivered: invoice it, then void it.', lbl using errcode = '22023'; end if;
  -- manager.html obVoidBlock: goods bought for it came in, or a buying trip carries it.
  if exists (select 1 from jsonb_array_elements(case when jsonb_typeof(q.payload -> 'items') = 'array' then q.payload -> 'items' else '[]'::jsonb end) e
              where jsonb_typeof(e) = 'object' and coalesce(e ->> 'supplierId', '') not in ('', '__stock__')
                and coalesce(e ->> 'receivedAt', '') <> '' and coalesce(ow_num(e ->> 'receivedQty'), 0) > 0) then
    raise exception 'Goods bought for % came in: their supplier is billed first.', lbl using errcode = '22023';
  end if;
  if exists (select 1 from collection_trips t, jsonb_array_elements(case when jsonb_typeof(t.lines) = 'array' then t.lines else '[]'::jsonb end) l
              where t.shop_id = p_shop_id and not t.voided and t.status <> 'confirmed' and l ->> 'orderId' = q.id::text) then
    raise exception 'A buying trip carries %: take it off the trip first.', lbl using errcode = '22023';
  end if;

  vm := ow_settle_void_money(p_shop_id, q, p_choice, p_account, 'cancel ' || lbl);
  who := ow_member_name(p_shop_id, uid);
  in_yard := q.status in ('preparing', 'pending_delivery');
  -- One write: the stage, the void, the money, who and why (the void guard logs it as a cancel).
  update saved_quotes
     set status = 'cancelled', voided = true,
         payload = (coalesce(payload, '{}'::jsonb) - 'gateHeldMove') || jsonb_build_object(
           'voidMoney', vm, 'cancelledAt', now_ms, 'cancelledBy', uid, 'cancelledByName', who, 'cancelWhy', left(why, 200),
           'stageEnteredAt', now_ms,
           'stageLog', coalesce(case when jsonb_typeof(payload -> 'stageLog') = 'array' then payload -> 'stageLog' end, '[]'::jsonb)
                       || jsonb_build_array(jsonb_build_object('status', 'cancelled', 'at', now_ms, 'by', 'manager')),
           'docLog', (select coalesce(jsonb_agg(e order by k), '[]'::jsonb) from (
                        select e, k from jsonb_array_elements(
                          coalesce(case when jsonb_typeof(payload -> 'docLog') = 'array' then payload -> 'docLog' end, '[]'::jsonb)
                          || jsonb_build_array(jsonb_build_object('at', now_iso, 'kind', 'cancelled', 'what', 'Cancelled · ' || left(why, 100))))
                          with ordinality as x(e, k) order by k desc limit 60) d))
   where shop_id = p_shop_id and id = q.id;

  -- Who must stop: the yard, if it was packing or out; the salesperson who took it.
  client := coalesce(nullif(btrim(coalesce(q.client_name, '')), ''), nullif(btrim(coalesce(q.payload -> 'client' ->> 'name', '')), ''), 'An order');
  ref := jsonb_build_object('table', 'saved_quotes', 'id', q.id);
  if in_yard then
    perform ow_push(p_shop_id, 'order.cancelled', 'Called off · stop packing',
      lbl || ' · ' || client || ' — ' || coalesce(split_part(who, ' ', 1), 'The Manager') || ' cancelled it. Put back what is out.',
      null, 'order.pick', null, ref, 'cancel:' || q.id || ':yard');
  end if;
  taker := ow_uuid(q.payload ->> 'takenBy');
  if taker is not null and taker is distinct from uid then
    perform ow_push(p_shop_id, 'order.cancelled', 'Order cancelled',
      client || ' ' || lbl || ' — ' || coalesce(split_part(who, ' ', 1), 'The Manager') || ' cancelled it: ' || left(why, 100),
      taker, null, null, ref, 'cancel:' || q.id || ':sales');
  end if;
  if (vm ->> 'amount')::numeric > 0 then
    perform manager_log_decision(p_shop_id, 'order.cancel',
      'Cancelled ' || lbl || ' for ' || client || ' with ' || ow_money((vm ->> 'amount')::numeric) || ' paid: '
        || case when vm ->> 'choice' = 'refund' then 'to refund' else 'kept as a deposit' end,
      (vm ->> 'amount')::numeric, ref, jsonb_build_object('amountPaid', q.amount_paid), jsonb_build_object('voidMoney', vm));
  end if;
  return jsonb_build_object('ok', true, 'orderId', q.id, 'status', 'cancelled', 'wasInYard', in_yard, 'money', vm);
end $$;
-- 0184 §15.
create or replace function raise_credit_note(p_shop_id uuid, p_order bigint, p_lines jsonb, p_reason text, p_cash_back boolean default false, p_ask uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  q saved_quotes%rowtype;
  presets jsonb;
  items jsonb;
  it jsonb;
  l jsonb;
  idx int;
  qty numeric;
  room numeric;
  price numeric;
  lines jsonb := '[]'::jsonb;
  back jsonb := '[]'::jsonb;
  seen int[] := '{}';
  amount numeric;
  goods numeric;
  no bigint;
  floor_no bigint;
  cn jsonb;
  lbl text;
  cnl text;
  before_total numeric;
  now_iso text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  -- 0196
  cid text;
  back_amt numeric := 0;
  as_refund boolean;
  refund_id uuid;
  pays jsonb;
  saved jsonb;
begin
  if uid is null or not is_shop_member(p_shop_id) then
    raise exception 'Not a member of this shop.' using errcode = '42501';
  end if;
  if not has_task(p_shop_id, 'credit_note.raise') then
    raise exception 'A credit note is the Manager''s to raise (credit_note.raise).' using errcode = '42501';
  end if;
  select * into q from saved_quotes where shop_id = p_shop_id and id = p_order for update;
  if not found then raise exception 'This order is no longer in the books.' using errcode = 'P0002'; end if;
  if coalesce(q.voided, false) or not coalesce(q.invoiced, false) then
    raise exception 'A credit note is raised on a live invoice.' using errcode = '22023';
  end if;
  if p_ask is not null then perform ow_open_ask(p_ask, q.id, 'credit'); end if;
  lbl := 'INV-' || case when length(q.id::text) < 4 then lpad(q.id::text, 4, '0') else q.id::text end;
  presets := coalesce((select a.presets from app_settings a where a.shop_id = p_shop_id), '{}'::jsonb);
  items := case when jsonb_typeof(q.payload -> 'items') = 'array' then q.payload -> 'items' else '[]'::jsonb end;

  for l in select e from jsonb_array_elements(case when jsonb_typeof(p_lines) = 'array' then p_lines else '[]'::jsonb end) e loop
    idx := (l ->> 'idx')::int;
    qty := coalesce(ow_num(l ->> 'qty'), 0);
    continue when not (qty > 0);
    it := items -> idx;
    if idx is null or idx < 0 or jsonb_typeof(it) is distinct from 'object' then
      raise exception 'A line on the credit note is not on %.', lbl using errcode = '22023';
    end if;
    if idx = any(seen) then raise exception 'A line is named twice on the credit note.' using errcode = '22023'; end if;
    seen := seen || idx;
    -- What the line has left to credit (manager.html creditedQty: notes not voided).
    select coalesce(ow_num(it ->> 'qty'), 0) - coalesce(sum(coalesce(ow_num(cl ->> 'qty'), 0)), 0) into room
      from jsonb_array_elements(case when jsonb_typeof(q.payload -> 'creditNotes') = 'array' then q.payload -> 'creditNotes' else '[]'::jsonb end) c,
           jsonb_array_elements(case when jsonb_typeof(c -> 'lines') = 'array' then c -> 'lines' else '[]'::jsonb end) cl
     where jsonb_typeof(c) = 'object' and coalesce(c ->> 'voided', 'false') <> 'true' and (cl ->> 'idx')::int = idx;
    if qty > room + 0.000001 then
      raise exception '%: only % left to credit.', coalesce(it ->> 'productName', 'A line'), trim_scale(greatest(room, 0)) using errcode = '22023';
    end if;
    -- What it sold at, each (manager.html linePriceNow).
    price := round(case when coalesce(ow_num(it ->> 'sellPrice'), 0) > 0 then ow_num(it ->> 'sellPrice')
                        else coalesce(ow_line_sell_price(p_shop_id, it, presets), 0) end);
    lines := lines || jsonb_build_array(jsonb_build_object('idx', idx, 'qty', qty, 'price', price, 'name', coalesce(it ->> 'productName', 'Item')));
    if coalesce(l ->> 'restock', '') = 'true' and coalesce(it ->> 'productId', '') <> '' then
      back := back || jsonb_build_array(jsonb_build_object(
        'key', (it ->> 'productId') || case when coalesce(it ->> 'variantIdx', '') <> '' then '::' || (it ->> 'variantIdx') else '' end,
        'productId', it ->> 'productId', 'variantIdx', it -> 'variantIdx', 'name', coalesce(it ->> 'productName', 'Item'),
        'delta', qty, 'cost', nullif(ow_num(it ->> 'price'), 0)));
    end if;
  end loop;
  if jsonb_array_length(lines) = 0 then raise exception 'Pick at least one line.' using errcode = '22023'; end if;
  select round(sum(ow_num(x ->> 'qty') * ow_num(x ->> 'price'))) into goods from jsonb_array_elements(lines) x;
  before_total := round(ow_order_total(p_shop_id, q.payload, false));
  -- The goods back and their share of the credit charge (Kevin, 24 Dec 2026), never past what is left on the bill.
  amount := goods + least(ow_credit_charge_share(q.payload, goods), greatest(0, before_total - goods));

  -- 0196: the note comes off what this bill still owes; only the rest is money back, or their deposit
  -- (a customer nobody named has nowhere to keep one). What waits from an earlier note is not counted again.
  cid := nullif(q.payload ->> 'customerId', '');
  back_amt := greatest(0, round(coalesce(q.amount_paid, 0))
    - (select coalesce(sum(r.amount), 0) from refunds_due r where r.shop_id = p_shop_id and r.order_id = q.id and r.paid_at is null)
    - greatest(0, before_total - amount));
  back_amt := least(back_amt, amount);
  as_refund := back_amt > 0 and (coalesce(p_cash_back, false) or cid is null or not exists (select 1 from customers x where x.shop_id = p_shop_id and x.id = cid));

  -- One number for the shop, as the console numbers credit notes.
  select coalesce(max(ow_num(c ->> 'no')), 0)::bigint into floor_no
    from saved_quotes s, jsonb_array_elements(case when jsonb_typeof(s.payload -> 'creditNotes') = 'array' then s.payload -> 'creditNotes' else '[]'::jsonb end) c
   where s.shop_id = p_shop_id and jsonb_typeof(c) = 'object';
  no := ow_reserve_row_ids(p_shop_id, 'row:credit_note', floor_no, 1);
  cnl := 'CN-' || lpad(no::text, 4, '0');
  if as_refund then refund_id := ow_refund_due(p_shop_id, cid, q.id, back_amt, 'credit note', no); end if;
  cn := jsonb_build_object('id', no, 'no', no, 'date', ow_today()::text, 'reason', left(coalesce(btrim(p_reason), ''), 300),
          'lines', lines, 'amount', amount, 'charge', amount - goods, 'restocked', jsonb_array_length(back) > 0,
          'refund', case when as_refund then jsonb_build_object('amount', back_amt, 'due', true, 'account', null, 'refundId', refund_id) end,
          'off', amount - back_amt, 'deposit', case when back_amt > 0 and not as_refund then back_amt end,
          'askId', p_ask, 'by', uid, 'byName', ow_member_name(p_shop_id, uid));
  -- The note on the invoice: the bill and the balance follow it (0165, 0169 refuse one past the bill).
  update saved_quotes
     set payload = coalesce(payload, '{}'::jsonb) || jsonb_build_object(
           'creditNotes', coalesce(case when jsonb_typeof(payload -> 'creditNotes') = 'array' then payload -> 'creditNotes' end, '[]'::jsonb) || jsonb_build_array(cn),
           'docLog', (select coalesce(jsonb_agg(e order by k), '[]'::jsonb) from (
                        select e, k from jsonb_array_elements(
                          coalesce(case when jsonb_typeof(payload -> 'docLog') = 'array' then payload -> 'docLog' end, '[]'::jsonb)
                          || jsonb_build_array(jsonb_build_object('at', now_iso, 'kind', 'credited', 'what', cnl || ' raised · ' || ow_money(amount))))
                          with ordinality as x(e, k) order by k desc limit 60) d))
   where shop_id = p_shop_id and id = q.id
  returning * into q;
  -- 0196: kept for them: off this bill, and onto their balance as a deposit.
  if back_amt > 0 and not as_refund then
    saved := ow_system_begin();
    perform set_config('ow.money_fix', 'on', true);
    pays := case when jsonb_typeof(q.payload -> 'payments') = 'array' then q.payload -> 'payments' else '[]'::jsonb end;
    update saved_quotes set amount_paid = coalesce(amount_paid, 0) - back_amt,
           payload = payload || jsonb_build_object('payments', pays || jsonb_build_object('id', (select coalesce(max(ow_num(e ->> 'id')), 0) + 1 from jsonb_array_elements(pays) e),
             'date', ow_today(), 'amount', -back_amt, 'note', 'Kept as a deposit · ' || cnl, 'method', 'deposit', 'toDeposit', true))
     where shop_id = p_shop_id and id = q.id returning * into q;
    perform set_config('ow.money_fix', '', true);
    update customers set debt = coalesce(debt, 0) - back_amt where shop_id = p_shop_id and id = cid;
    insert into customer_debt_log (id, shop_id, customer_id, date, type, amount, note, quote_id)
         values (ow_next_row_id(p_shop_id, 'row:debt_log', 0), p_shop_id, cid, ow_today(), 'payment', back_amt, 'Deposit — ' || cnl, null);
    perform ow_system_end(saved);
  end if;
  if jsonb_array_length(back) > 0 then
    perform manager_stock_move(p_shop_id, back, 'reversal', 'Returned — ' || cnl || ' on ' || lbl, 'credit_note.raise');
  end if;
  if p_ask is not null then perform decide_invoice_ask(p_ask, 'accepted'); end if;
  perform manager_log_decision(p_shop_id, 'credit_note.raise',
    'Credit note ' || cnl || ' · ' || ow_money(amount) || ' on ' || lbl || coalesce(' for ' || nullif(q.client_name, ''), '')
      || case when as_refund then ' · ' || ow_money(back_amt) || ' to refund' when back_amt > 0 then ' · ' || ow_money(back_amt) || ' kept as a deposit' else '' end,
    amount, jsonb_build_object('table', 'saved_quotes', 'id', q.id, 'creditNote', no),
    jsonb_build_object('total', before_total), jsonb_build_object('total', round(ow_order_total(p_shop_id, q.payload, false))));
  return jsonb_build_object('ok', true, 'orderId', q.id, 'no', no, 'label', cnl, 'amount', amount,
                            'restocked', jsonb_array_length(back), 'creditNote', cn,
                            'off', amount - back_amt, 'refund', case when as_refund then back_amt else 0 end, 'deposit', case when as_refund then 0 else back_amt end);
end $$;
-- ---------------------------------------------------------------------
-- 9. The Buyer's cash: given, With the Buyer, counted
-- ---------------------------------------------------------------------
create or replace function buyer_handoffs_guard() returns trigger
language plpgsql as $$
begin
  -- 0196: give_trip_cash alone writes what was given over what was asked (payload.asked keeps it).
  -- 0151: a trip_cash hand-off may gain, once, the round its cash was used
  -- for (payload.round, with payload.v); nothing else in a hand-off changes.
  if (new.kind, new.for_role, new.ref, new.created_by, new.created_at, new.shop_id)
     is distinct from (old.kind, old.for_role, old.ref, old.created_by, old.created_at, old.shop_id)
     or (new.payload is distinct from old.payload and coalesce(current_setting('ow.cash_give', true), '') <> '1' and not (
          old.kind = 'trip_cash' and coalesce(old.payload ->> 'round', '') = ''
          and coalesce(new.payload ->> 'round', '') <> ''
          and (new.payload - 'round' - 'v') = (old.payload - 'round' - 'v'))) then
    raise exception 'A hand-off says what it said; only its status changes.' using errcode = '42501';
  end if;
  if new.status = 'withdrawn' and old.created_by is distinct from auth.uid() and not is_shop_admin(old.shop_id) then
    raise exception 'Only whoever passed it on can withdraw it.' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    new.done_by := auth.uid();
    new.done_at := now();
  end if;
  return new;
end $$;
-- Out of the drawer and with the Buyer. Nothing is spent, so no money out is booked; the close counts
-- it apart (ow_with_buyer). From mobile money or the bank it is drawn to cash first, two lines.
create or replace function give_trip_cash(p_shop_id uuid, p_ask uuid, p_amount numeric, p_account text default 'cash', p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  h buyer_handoffs%rowtype;
  amt numeric := round(coalesce(p_amount, 0));
  acct text;
  who text;
  out_id bigint;
  in_id bigint;
  saved jsonb;
begin
  perform ow_need(p_shop_id, 'trip.cash', 'Giving cash for a trip');
  seen := ow_key_seen(p_shop_id, 'give_trip_cash', p_key);
  if seen is not null then return seen; end if;
  acct := ow_account(p_account);
  if not (amt > 0) then raise exception 'How much are you giving?' using errcode = '22023'; end if;
  perform ow_day_stop(p_shop_id, ow_today());
  select * into h from buyer_handoffs where id = p_ask and shop_id = p_shop_id for update;
  if not found or h.kind <> 'trip_cash' then raise exception 'That cash ask is gone.' using errcode = 'P0002'; end if;
  who := coalesce(ow_first_word(h.payload ->> 'for'), ow_who(p_shop_id, h.created_by), 'The Buyer');
  if h.status = 'withdrawn' then raise exception '% took the ask back.', who using errcode = '22023'; end if;
  if h.status <> 'open' then raise exception 'That cash was given already.' using errcode = '22023'; end if;
  if acct <> 'cash' then
    out_id := ow_accounts_cash(p_shop_id, acct, 'payment', 'Account Transfer', amt, initcap(ow_account_word(acct)) || ' → Cash — for ' || who || '''s trip');
    in_id := ow_accounts_cash(p_shop_id, 'cash', 'receipt', 'Account Transfer', amt, initcap(ow_account_word(acct)) || ' → Cash — for ' || who || '''s trip');
    -- The two lines name each other; transfer_id is not an Accounts login's to correct.
    saved := ow_system_begin();
    update cash_txns set transfer_id = case id when out_id then in_id else out_id end where id in (out_id, in_id);
    perform ow_system_end(saved);
  end if;
  -- The hand-off carries what was given, so the round takes that and not what was asked.
  perform set_config('ow.cash_give', '1', true);
  update buyer_handoffs set status = 'done', payload = payload || jsonb_build_object('amount', amt, 'asked', ow_num(h.payload ->> 'amount'), 'from', acct)
   where id = h.id returning * into h;
  perform set_config('ow.cash_give', '', true);
  -- Asked for on the road: the stop it was asked from carries it, or the trip could never be counted.
  if h.payload ->> 'roundOf' is not null then
    saved := ow_system_begin();
    update collection_trips set cash_given = coalesce(cash_given, 0) + amt
     where shop_id = p_shop_id and id = h.payload ->> 'roundOf' and not coalesce(voided, false) and cash_count is null;
    perform ow_system_end(saved);
  end if;
  perform ow_money_log(p_shop_id, 'trip.cash', 'Gave ' || who || ' ' || ow_money(amt) || ' for a trip' || case when acct = 'cash' then '' else ', from ' || ow_account_word(acct) end,
    amt, jsonb_build_object('table', 'buyer_handoffs', 'id', h.id), jsonb_build_object('asked', ow_num(h.payload ->> 'asked')), jsonb_build_object('given', amt, 'account', acct));
  return ow_key_keep(p_shop_id, 'give_trip_cash', p_key, jsonb_build_object('ok', true, 'id', h.id, 'amount', amt, 'account', acct, 'givenAt', h.done_at,
    'cashRows', ow_cash_rows(array_remove(array[out_id, in_id], null))));
end $$;

create or replace function buyer_handoffs_ow_push2() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p jsonb := coalesce(new.payload, '{}'::jsonb);
  who text := coalesce(ow_first_word(p ->> 'for'), ow_who(new.shop_id, new.created_by), 'The Buyer');
  sup text := coalesce(nullif(p ->> 'supplier', ''), (select s.name from suppliers s where s.shop_id = new.shop_id and s.id = p ->> 'supplierId'), 'the supplier');
  amt numeric := coalesce(ow_num(p ->> 'amount'), 0);
  stops int := coalesce(ow_num(case when jsonb_typeof(p -> 'stops') = 'array' then jsonb_array_length(p -> 'stops')::text else p ->> 'stops' end),
                        case when jsonb_typeof(p -> 'supplierIds') = 'array' then jsonb_array_length(p -> 'supplierIds') end, 1)::int;
  ref jsonb := jsonb_build_object('table', 'buyer_handoffs', 'id', new.id);
begin
  if new.kind <> 'trip_cash' then return null; end if;
  begin
    if tg_op = 'INSERT' and new.status = 'open' then
      perform ow_tell(new.shop_id, 'trip.cash.ask', who || ' needs ' || case when amt > 0 then ow_money(amt) else 'cash' end
          || ' · ' || stops || case when stops = 1 then ' stop' else ' stops' end, null,
        null, 'trip.cash', null, ref, 'tripcash:' || new.id);
    end if;
    if tg_op = 'UPDATE' and old.status = 'open' and new.status = 'done' and new.done_by is distinct from new.created_by then
      perform ow_tell(new.shop_id, 'trip.cash.ready', 'Gave ' || case when amt > 0 then ow_money(amt) else 'the cash' end
          || ' · ' || to_char(coalesce(new.done_at, now()) at time zone ow_shop_tz(), 'FMHH24:MI'), null,
        new.created_by, null, null, ref, 'tripcashdone:' || new.id);
    end if;
    -- 0196: nothing to give any more.
    if tg_op = 'UPDATE' and old.status = 'open' and new.status = 'withdrawn' then
      perform ow_tell(new.shop_id, 'trip.cash.withdrawn', who || ' took the cash ask back', case when amt > 0 then ow_money(amt) || ' for ' || sup else sup end,
        null, 'trip.cash', null, ref, 'tripcashback:' || new.id, true);
    end if;
  exception when others then
    raise notice 'push (trip cash): % (%)', sqlerrm, sqlstate;
  end;
  return null;
end $$;

-- What was paid at a stop: the Buyer's own figure (a carton's shelf part in it), else its lines.
create or replace function ow_trip_paid(t collection_trips) returns numeric
language sql immutable as $$
  select round(coalesce(ow_num(t.pay ->> 'amount'),
    (select sum(ow_trip_line_paid(l)) from jsonb_array_elements(case when jsonb_typeof(t.lines) = 'array' then t.lines else '[]'::jsonb end) l), 0)) $$;

-- 0126's count. Given less paid should come back; a gap is booked. Paid over what was given, the shop
-- owes the Buyer the rest: only the shop's own cash is booked as spent, and the rest when it is paid
-- back, now (p_pay_back) or later (the same trips again, with p_pay_back).
drop function if exists trip_cash_count(uuid, text[], numeric);
create or replace function trip_cash_count(p_shop_id uuid, p_trip_ids text[], p_counted numeric, p_pay_back boolean default false, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  uid uuid := auth.uid();
  d date := ow_today();
  t collection_trips%rowtype;
  trips collection_trips[] := '{}';
  given numeric := 0;
  paid numeric := 0;
  counted numeric := round(coalesce(p_counted, 0));
  owes numeric := 0;
  cover numeric;
  diff numeric := 0;
  paid_t numeric;
  from_shop numeric;
  left_t numeric;
  who text;
  buyer uuid;
  sup_name text;
  line_id bigint;
  back_id bigint := null;
  diff_id bigint := null;
  lines jsonb := '[]'::jsonb;
  cnt jsonb;
  b record;
  bill_paid numeric;
  pays jsonb;
  linked boolean;
  i integer;
  bills jsonb := '[]'::jsonb;
  words text;
  ref jsonb;
begin
  if uid is null or not (is_shop_admin(p_shop_id) or has_task(p_shop_id, 'trip.cash')) then
    raise exception 'Counting a trip''s cash needs trip.cash.' using errcode = '42501';
  end if;
  seen := ow_key_seen(p_shop_id, 'trip_cash_count', p_key);
  if seen is not null then return seen; end if;
  if p_trip_ids is null or array_length(p_trip_ids, 1) is null then
    raise exception 'No trip to count.' using errcode = '22023';
  end if;
  if counted < 0 then raise exception 'Cash counted is never below 0.' using errcode = '22023'; end if;
  perform ow_day_stop(p_shop_id, d);
  for t in select * from collection_trips where shop_id = p_shop_id and id = any(p_trip_ids) order by collected_at, id for update loop
    if not ow_trip_is_cash(t) then
      raise exception 'Trip % carried no shop cash, or is not back yet.', t.id using errcode = '22023';
    end if;
    trips := trips || t;
    given := given + coalesce(t.cash_given, 0);
    paid := paid + ow_trip_paid(t);
  end loop;
  if array_length(trips, 1) is null then raise exception 'No such trip.' using errcode = 'P0002'; end if;
  select s.name, s.user_id into who, buyer from staff s where s.shop_id = p_shop_id and s.id = trips[1].assigned_worker_id;
  who := coalesce(ow_first_word(who), 'the Buyer');
  ref := jsonb_build_object('table', 'collection_trips', 'id', trips[1].id, 'round', ow_trip_round(trips[1].id));

  -- Counted already: only what we still owe the Buyer from that count can follow.
  if exists (select 1 from unnest(trips) x where x.cash_count is not null) then
    cnt := trips[1].cash_count;
    owes := coalesce(ow_num(cnt ->> 'owes'), 0);
    if not p_pay_back or not (owes > 0) or cnt ->> 'owesPaid' = 'true' then
      raise exception 'Trip % is counted already.', (select x.id from unnest(trips) x where x.cash_count is not null limit 1) using errcode = '22023';
    end if;
    back_id := ow_accounts_cash(p_shop_id, 'cash', 'payment', 'Stock Purchase', owes, 'Paid back to ' || who || ' for trip ' || trips[1].id);
    cnt := cnt || jsonb_build_object('owesPaid', true, 'owesTxnId', back_id);
    update collection_trips set cash_count = cnt where shop_id = p_shop_id and cash_count -> 'group' = cnt -> 'group';
    perform ow_trip_link(p_shop_id, array(select jsonb_array_elements_text(cnt -> 'group')), back_id);
    perform ow_tell(p_shop_id, 'trip.cash.counted', 'Paid back ' || ow_money(owes), who || '''s trip', buyer, null, null, ref, 'tripowed:' || trips[1].id);
    perform ow_money_log(p_shop_id, 'trip.cash', 'Paid ' || who || ' back ' || ow_money(owes) || ' for a trip', owes, jsonb_build_object('table', 'collection_trips', 'id', trips[1].id), null, cnt);
    return ow_key_keep(p_shop_id, 'trip_cash_count', p_key, jsonb_build_object('given', ow_num(cnt ->> 'given'), 'paid', ow_num(cnt ->> 'paid'), 'counted', ow_num(cnt ->> 'counted'),
      'diff', ow_num(cnt ->> 'diff'), 'owes', owes, 'paidBack', owes, 'cashTxnId', null, 'paidTxns', '[]'::jsonb, 'bills', '[]'::jsonb, 'count', cnt, 'cashRows', ow_cash_rows(array[back_id])));
  end if;

  if paid > given then
    owes := paid - given + counted;
    cover := greatest(0, given - counted);
  else
    cover := given;
    diff := counted - (given - paid);
  end if;
  if owes > 0 and p_pay_back then
    back_id := ow_accounts_cash(p_shop_id, 'cash', 'payment', 'Stock Purchase', owes, 'Paid back to ' || who || ' for trip ' || trips[1].id);
  end if;

  -- One line per stop: the shop's cash that stayed at the supplier.
  foreach t in array trips loop
    paid_t := ow_trip_paid(t);
    if paid_t <= 0 then continue; end if;
    from_shop := least(paid_t, cover);
    cover := cover - from_shop;
    sup_name := coalesce((select s.name from suppliers s where s.shop_id = p_shop_id and s.id = t.supplier_id), t.supplier_id, 'the supplier');
    line_id := null;
    if from_shop > 0 then
      line_id := ow_accounts_cash(p_shop_id, 'cash', 'payment', 'Stock Purchase', from_shop, 'Paid at ' || sup_name || ' on ' || who || '''s trip ' || t.id);
      lines := lines || jsonb_build_object('tripId', t.id, 'cashTxnId', line_id, 'amount', from_shop, 'supplierId', t.supplier_id);
    end if;
    line_id := coalesce(line_id, back_id);
    left_t := paid_t;
    -- The bills already raised for orders on this trip: paid by it.
    for b in select pi.id, pi.payload, pi.quote_id from purchase_invoices pi
              where pi.shop_id = p_shop_id and pi.payload ->> 'supplierId' = t.supplier_id
                and coalesce(pi.payload ->> 'voided', 'false') <> 'true'
                and pi.quote_id in (select ow_num(l ->> 'orderId')::bigint from jsonb_array_elements(coalesce(t.lines, '[]'::jsonb)) l where ow_num(l ->> 'orderId') is not null)
              order by pi.id for update
    loop
      select coalesce(sum(ow_trip_line_paid(l)), 0) into bill_paid
        from jsonb_array_elements(coalesce(t.lines, '[]'::jsonb)) l where ow_num(l ->> 'orderId')::bigint = b.quote_id;
      bill_paid := least(round(bill_paid), left_t);
      if bill_paid <= 0 then continue; end if;
      left_t := left_t - bill_paid;
      pays := case when jsonb_typeof(b.payload -> 'payments') = 'array' then b.payload -> 'payments' else '[]'::jsonb end;
      linked := false;
      -- Born paid by this trip at invoicing (0126's trigger): link the cash line, add nothing.
      for i in 0 .. jsonb_array_length(pays) - 1 loop
        if pays -> i ->> 'tripId' = t.id then
          if (pays -> i ->> 'cashTxnId') is null and line_id is not null then pays := jsonb_set(pays, array[i::text, 'cashTxnId'], to_jsonb(line_id)); end if;
          linked := true;
        end if;
      end loop;
      if linked then
        update purchase_invoices set payload = b.payload || jsonb_build_object('payments', pays) where shop_id = p_shop_id and id = b.id;
      else
        update purchase_invoices
           set payload = b.payload || jsonb_build_object('payments', pays || jsonb_build_object('date', d, 'amount', bill_paid, 'note', 'Paid on trip ' || t.id, 'via', 'trip', 'tripId', t.id, 'cashTxnId', line_id),
                                                         'amountPaid', coalesce(ow_num(b.payload ->> 'amountPaid'), 0) + bill_paid)
         where shop_id = p_shop_id and id = b.id;
      end if;
      bills := bills || jsonb_build_object('id', b.id, 'amount', bill_paid, 'linked', linked);
    end loop;
  end loop;

  -- The difference, booked the way a close difference is.
  if abs(diff) >= 1 then
    diff_id := ow_accounts_cash(p_shop_id, 'cash', case when diff < 0 then 'payment' else 'receipt' end, case when diff < 0 then 'Cash Shortage' else 'Cash Overage' end, abs(diff),
      (case when diff < 0 then 'Short' else 'Over' end) || ' on ' || who || '''s trip cash — ' || array_to_string(p_trip_ids, ', '));
  end if;
  cnt := jsonb_build_object('group', to_jsonb(p_trip_ids), 'given', given, 'paid', paid, 'expected', greatest(0, given - paid), 'counted', counted, 'diff', diff,
                            'cashTxnId', diff_id, 'paidTxns', lines, 'by', uid, 'byName', ow_member_name(p_shop_id, uid), 'at', now())
         || case when owes > 0 then jsonb_build_object('owes', owes, 'owesPaid', back_id is not null, 'owesTxnId', back_id) else '{}'::jsonb end;
  update collection_trips set cash_count = cnt where shop_id = p_shop_id and id = any(p_trip_ids);

  words := case when owes > 0 and back_id is not null then 'Paid back ' || ow_money(owes)
                when owes > 0 then 'Counted · we owe you ' || ow_money(owes)
                when diff <= -1 then ow_money(abs(diff)) || ' short' when diff >= 1 then ow_money(diff) || ' over' else 'Counted · agrees' end;
  perform ow_tell(p_shop_id, 'trip.cash.counted', words, who || '''s trip · given ' || ow_money(given) || ', back ' || ow_money(counted), buyer, null, null, ref, 'tripcounted:' || trips[1].id);
  if abs(diff) >= 1 then
    perform ow_tell(p_shop_id, 'trip.cash.counted', words, who || '''s trip · given ' || ow_money(given) || ', back ' || ow_money(counted), null, null, 'manager', ref, 'tripcounted:' || trips[1].id || ':manager');
  end if;
  perform ow_money_log(p_shop_id, 'trip.cash', 'Counted a trip''s cash · ' || who || ' · given ' || ow_money(given) || ', paid ' || ow_money(paid) || ', back ' || ow_money(counted)
      || case when owes > 0 then ', ' || ow_money(owes) || case when back_id is null then ' owed to them' else ' paid back' end
              when abs(diff) >= 1 then ' — ' || case when diff < 0 then 'short ' else 'over ' end || ow_money(abs(diff)) || ', booked' else ', agrees' end,
    diff, jsonb_build_object('table', 'collection_trips', 'id', trips[1].id), null, cnt);
  return ow_key_keep(p_shop_id, 'trip_cash_count', p_key, jsonb_build_object('given', given, 'paid', paid, 'counted', counted, 'diff', diff, 'owes', owes,
    'paidBack', case when back_id is null then 0 else owes end, 'cashTxnId', diff_id, 'paidTxns', lines, 'bills', bills, 'count', cnt,
    'cashRows', ow_cash_rows(array_remove(array[diff_id, back_id], null) || array(select (x ->> 'cashTxnId')::bigint from jsonb_array_elements(lines) x))));
end $$;

-- Bills these trips paid that name no cash line yet: the pay-back is theirs.
create or replace function ow_trip_link(p_shop uuid, p_trips text[], p_cash_id bigint) returns void
language sql security definer set search_path = public as $$
  update purchase_invoices pi set payload = pi.payload || jsonb_build_object('payments', (
           select jsonb_agg(case when e ->> 'tripId' = any(p_trips) and e ->> 'cashTxnId' is null then e || jsonb_build_object('cashTxnId', p_cash_id) else e end order by k)
             from jsonb_array_elements(pi.payload -> 'payments') with ordinality as x(e, k)))
   where pi.shop_id = p_shop and jsonb_typeof(pi.payload -> 'payments') = 'array'
     and exists (select 1 from jsonb_array_elements(pi.payload -> 'payments') e where e ->> 'tripId' = any(p_trips) and e ->> 'cashTxnId' is null) $$;

-- ---------------------------------------------------------------------
-- 10. A supplier's bill, and what a supplier owes us
-- ---------------------------------------------------------------------
create or replace function ow_bill_total(p jsonb) returns numeric
language sql immutable as $$
  select round(greatest(0, coalesce((select sum(coalesce(ow_num(i ->> 'qty'), 0) * coalesce(ow_num(i ->> 'price'), 0))
                          from jsonb_array_elements(case when jsonb_typeof(p -> 'items') = 'array' then p -> 'items' else '[]'::jsonb end) i), 0)
    + greatest(0, coalesce(ow_num(p ->> 'transport'), 0))
    - coalesce((select sum(coalesce(ow_num(c ->> 'amount'), 0))
                  from jsonb_array_elements(case when jsonb_typeof(p -> 'credits') = 'array' then p -> 'credits' else '[]'::jsonb end) c
                 where coalesce(c ->> 'voided', '') <> 'true'), 0))) $$;

-- What a supplier owes us waits on a row of its own (payload.owesUs, owedLeft; it bills nothing), and
-- comes off their next bill, one Accounts records or one an order raises.
create or replace function purchase_invoices_zz_owed() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r record;
  due numeric;
  take numeric;
  no bigint;
  saved jsonb;
begin
  if coalesce(new.payload ->> 'owesUs', '') = 'true' or coalesce(new.payload ->> 'consignSettlement', '') = 'true'
     or coalesce(new.payload ->> 'voided', '') = 'true' or coalesce(new.payload ->> 'supplierId', '') = ''
     or exists (select 1 from purchase_invoices x where x.id = new.id) then return new; end if;
  due := ow_bill_total(new.payload) - round(coalesce(ow_num(new.payload ->> 'amountPaid'), 0));
  for r in select pi.id, pi.payload from purchase_invoices pi
            where pi.shop_id = new.shop_id and pi.payload ->> 'owesUs' = 'true' and pi.payload ->> 'supplierId' = new.payload ->> 'supplierId'
              and coalesce(pi.payload ->> 'voided', '') <> 'true' and ow_num(pi.payload ->> 'owedLeft') > 0
            order by pi.id for update
  loop
    exit when not (due > 0);
    take := least(due, ow_num(r.payload ->> 'owedLeft'));
    no := ow_next_row_id(new.shop_id, 'row:supplier_credit', (select coalesce(max(ow_num(c ->> 'no')), 0)::bigint from purchase_invoices x,
            jsonb_array_elements(case when jsonb_typeof(x.payload -> 'credits') = 'array' then x.payload -> 'credits' else '[]'::jsonb end) c where x.shop_id = new.shop_id));
    new.payload := new.payload || jsonb_build_object('credits', case when jsonb_typeof(new.payload -> 'credits') = 'array' then new.payload -> 'credits' else '[]'::jsonb end
      || jsonb_build_object('id', no, 'no', no, 'date', ow_today(), 'reason', coalesce(nullif(r.payload ->> 'why', ''), 'They owed us from before'),
                            'lines', '[]'::jsonb, 'amount', take, 'returned', false, 'refund', null, 'owedFrom', r.id));
    saved := ow_system_begin();
    update purchase_invoices set payload = payload || jsonb_build_object('owedLeft', ow_num(payload ->> 'owedLeft') - take) where shop_id = new.shop_id and id = r.id;
    perform ow_system_end(saved);
    due := due - take;
  end loop;
  return new;
end $$;
drop trigger if exists purchase_invoices_zz_owed on purchase_invoices;
create trigger purchase_invoices_zz_owed before insert on purchase_invoices for each row execute function purchase_invoices_zz_owed();

create or replace function record_bill(p_shop_id uuid, p_bill jsonb, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  s suppliers%rowtype;
  b purchase_invoices%rowtype;
  num text := left(nullif(btrim(coalesce(p_bill ->> 'number', '')), ''), 60);
  src text := nullif(btrim(coalesce(p_bill ->> 'deliveryId', '')), '');
  dif text := nullif(btrim(coalesce(p_bill ->> 'differenceId', '')), '');
  owes boolean := coalesce(p_bill ->> 'owesUs', '') = 'true';
  items jsonb := '[]'::jsonb;
  l jsonb;
  goods numeric := 0;
  total numeric;
  bid bigint;
  prev bigint;
  src_sup text;
  pay jsonb;
  words text;
begin
  perform ow_need(p_shop_id, 'bill.record', 'Recording a supplier''s bill');
  seen := ow_key_seen(p_shop_id, 'record_bill', p_key);
  if seen is not null then return seen; end if;
  perform ow_day_stop(p_shop_id, ow_today());
  select * into s from suppliers where shop_id = p_shop_id and id = p_bill ->> 'supplierId';
  if not found then raise exception 'Which supplier is it from?' using errcode = '22023'; end if;
  if nullif(p_bill ->> 'due', '') is not null and p_bill ->> 'due' !~ '^\d{4}-\d{2}-\d{2}' then raise exception 'When is it due?' using errcode = '22023'; end if;
  for l in select e from jsonb_array_elements(case when jsonb_typeof(p_bill -> 'lines') = 'array' then p_bill -> 'lines' else '[]'::jsonb end) e loop
    if not (coalesce(ow_num(l ->> 'qty'), 0) > 0) or coalesce(ow_num(l ->> 'price'), -1) < 0 then
      raise exception '% needs its count and its price.', coalesce(nullif(l ->> 'name', ''), 'A line') using errcode = '22023';
    end if;
    items := items || jsonb_build_object('productId', l -> 'productId', 'variantIdx', l -> 'variantIdx', 'productName', coalesce(l ->> 'name', ''), 'unit', coalesce(l ->> 'unit', ''),
      'packUnit', '', 'packQty', 0, 'qty', ow_num(l ->> 'qty'), 'price', ow_num(l ->> 'price'));
    goods := goods + ow_num(l ->> 'qty') * ow_num(l ->> 'price');
  end loop;
  goods := round(goods);
  total := round(coalesce(ow_num(p_bill ->> 'total'), goods));
  if not (total > 0) then raise exception 'What does the bill come to?' using errcode = '22023'; end if;
  -- One at a time per supplier, so two phones never record one paper twice.
  perform pg_advisory_xact_lock(hashtext('ow:bill:' || p_shop_id), hashtext(s.id));

  -- Where it came from: a delivery or trip, or goods the Manager kept.
  if coalesce(src, dif) is not null then
    select c.supplier_id into src_sup from collection_trips c where c.shop_id = p_shop_id and c.id = coalesce(src, dif) and not coalesce(c.voided, false);
    if not found then
      select coalesce(a.payload ->> 'supplierId', s.id) into src_sup from store_asks a where a.shop_id = p_shop_id and a.id::text = coalesce(src, dif) and a.kind = 'extra' and a.status = 'accepted';
      if not found then raise exception 'That delivery is not in the books.' using errcode = 'P0002'; end if;
    end if;
    if src_sup is distinct from s.id then raise exception 'That delivery came from another supplier.' using errcode = '22023'; end if;
  end if;

  if owes then
    if dif is not null then
      select pi.id into prev from purchase_invoices pi where pi.shop_id = p_shop_id and pi.payload ->> 'differenceId' = dif and coalesce(pi.payload ->> 'voided', '') <> 'true' limit 1;
      if found then raise exception 'That difference is recorded already.' using errcode = '22023'; end if;
    end if;
    bid := ow_next_row_id(p_shop_id, 'row:purchase_invoice', 0);
    insert into purchase_invoices (id, shop_id, quote_id, date, payload)
         values (bid, p_shop_id, null, ow_today(), jsonb_build_object('customerName', '', 'supplierId', s.id, 'supplierName', coalesce(s.name, s.id), 'items', '[]'::jsonb,
           'amountPaid', 0, 'payments', '[]'::jsonb, 'voided', false, 'noStock', true, 'owesUs', true, 'owed', total, 'owedLeft', total, 'owedLines', items,
           'differenceId', dif, 'deliveryId', src,
           'why', 'Paid for and never came' || coalesce(' · ' || nullif(items -> 0 ->> 'productName', ''), ''), 'recordedBy', auth.uid()))
      returning * into b;
    words := 'Taken off ' || coalesce(ow_first_word(s.name), s.id) || '''s next bill';
  else
    if num is not null then
      select pi.id into prev from purchase_invoices pi
       where pi.shop_id = p_shop_id and pi.payload ->> 'supplierId' = s.id and lower(btrim(coalesce(pi.payload ->> 'supplierRef', ''))) = lower(num) and coalesce(pi.payload ->> 'voided', '') <> 'true' limit 1;
      if found then raise exception 'Bill % from % is recorded already.', num, coalesce(s.name, s.id) using errcode = '22023'; end if;
    end if;
    if src is not null then
      select pi.id into prev from purchase_invoices pi
       where pi.shop_id = p_shop_id and coalesce(pi.payload ->> 'owesUs', '') <> 'true' and src in (pi.payload ->> 'deliveryId', pi.payload ->> 'tripId') and coalesce(pi.payload ->> 'voided', '') <> 'true' limit 1;
      if found then raise exception 'That delivery''s bill is recorded already.' using errcode = '22023'; end if;
    end if;
    -- The paper is what we owe: what it adds or takes off beside its lines is a line of its own.
    if total <> goods then
      items := items || jsonb_build_object('productId', null, 'variantIdx', null, 'productName', case when jsonb_array_length(items) = 0 then 'Goods' when total > goods then 'Other on the bill' else 'Off the bill' end,
        'unit', '', 'packUnit', '', 'packQty', 0, 'qty', 1, 'price', total - goods);
    end if;
    bid := ow_next_row_id(p_shop_id, 'row:purchase_invoice', 0);
    insert into purchase_invoices (id, shop_id, quote_id, date, payload)
         values (bid, p_shop_id, null, ow_today(), jsonb_build_object('customerName', '', 'supplierId', s.id, 'supplierName', coalesce(s.name, s.id), 'items', items,
           'amountPaid', 0, 'payments', '[]'::jsonb, 'voided', false, 'noStock', true, 'supplierRef', num, 'deliveryId', src, 'recordedBy', auth.uid(),
           'dueDate', coalesce(left(nullif(p_bill ->> 'due', ''), 10), to_char(ow_today() + s.terms_days, 'YYYY-MM-DD')), 'photo', p_bill -> 'photo',
           'docLog', jsonb_build_array(jsonb_build_object('at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'kind', 'recorded', 'what', 'Recorded from their paper by ' || ow_member_name(p_shop_id, auth.uid())))))
      returning * into b;
    -- The Buyer's paper for this trip is dealt with.
    if src is not null then
      update buyer_handoffs set status = 'done' where shop_id = p_shop_id and kind = 'paper_bill' and status = 'open' and src in (ref, payload ->> 'tripId');
    end if;
    words := 'Bill recorded · ' || coalesce(ow_first_word(s.name), s.id) || ' ' || ow_money(total);
  end if;
  perform ow_tell(p_shop_id, 'bill.recorded', words, ow_money(total), null, 'trip.plan', null, jsonb_build_object('table', 'purchase_invoices', 'id', b.id, 'trip', src), 'billrec:' || b.id, true);
  perform ow_money_log(p_shop_id, 'bill.record', case when owes then coalesce(s.name, s.id) || ' owes us ' || ow_money(total) || ': off their next bill' else words || coalesce(' · no. ' || num, '') end,
    total, jsonb_build_object('table', 'purchase_invoices', 'id', b.id), null, null);
  return ow_key_keep(p_shop_id, 'record_bill', p_key, jsonb_build_object('ok', true, 'id', b.id, 'total', total, 'owesUs', owes, 'toPay', case when owes then 0 else ow_bill_total(b.payload) end, 'bill', to_jsonb(b)));
end $$;

-- ---------------------------------------------------------------------
-- 11. Wages, rent and loans: what is due
-- ---------------------------------------------------------------------
-- A month's wage on a 30-day month, less the days off not paid (a half day half).
create or replace function ow_wage_amount(p_basis text, p_rate numeric, p_days numeric, p_absences jsonb) returns numeric
language sql immutable as $$
  select round(case when p_rate is null then null
    when p_basis = 'daily' then coalesce(p_days, 30 - x.off) * p_rate
    when p_basis = 'weekly' then greatest(0, p_rate / 7 * (30 - x.off))
    else greatest(0, p_rate / 30 * (30 - x.off)) end)
  from (select coalesce(sum(case when a ->> 'paid' = 'true' then 0 when a ->> 'half' = 'true' then 0.5 else 1 end), 0) as off
          from jsonb_array_elements(case when jsonb_typeof(p_absences) = 'array' then p_absences else '[]'::jsonb end) a) x $$;

-- The month's row for one person or one tenancy, made now if nobody wrote on it yet.
create or replace function ow_due_row(p_shop uuid, p_kind text, p_ref text, p_period text) returns dues
language plpgsql security definer set search_path = public as $$
declare
  d dues%rowtype;
  s staff%rowtype;
  r rent_agreements%rowtype;
begin
  if coalesce(p_period, '') !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'Which month is it for?' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('ow:due:' || p_shop), hashtext(p_kind || ':' || p_ref || ':' || p_period));
  select * into d from dues where shop_id = p_shop and kind = p_kind and ref_id = p_ref and period = p_period order by id limit 1 for update;
  if found then return d; end if;
  if p_kind = 'rent' then
    select * into r from rent_agreements where shop_id = p_shop and id::text = p_ref;
    if not found then raise exception 'That rent is not in the books.' using errcode = 'P0002'; end if;
    insert into dues (id, shop_id, kind, ref_id, period, due_date, amount, rate, paid, payload)
         values (ow_next_row_id(p_shop, 'row:due', 0), p_shop, 'rent', p_ref, p_period, (p_period || '-' || lpad(least(28, greatest(1, coalesce(r.due_day, 1)))::text, 2, '0'))::date,
                 round(r.amount), round(r.amount), 0, '{"payments": [], "absences": [], "basis": null}') returning * into d;
  else
    select * into s from staff where shop_id = p_shop and id = p_ref;
    if not found then raise exception 'That person is not on the team.' using errcode = 'P0002'; end if;
    if s.pay_rate is null then raise exception '% has no pay set.', coalesce(ow_first_word(s.name), 'This person') using errcode = '22023'; end if;
    insert into dues (id, shop_id, kind, ref_id, period, due_date, amount, days, rate, paid, payload)
         values (ow_next_row_id(p_shop, 'row:due', 0), p_shop, 'wage', p_ref, p_period, ((p_period || '-01')::date + interval '1 month - 1 day')::date,
                 ow_wage_amount(s.pay_basis, s.pay_rate, null, null), case when s.pay_basis = 'daily' then 30 end, s.pay_rate, 0,
                 jsonb_build_object('payments', '[]'::jsonb, 'absences', '[]'::jsonb, 'basis', s.pay_basis)) returning * into d;
  end if;
  return d;
end $$;

create or replace function mark_day_off(p_shop_id uuid, p_person text, p_day date, p_pay text, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  d dues%rowtype;
  s staff%rowtype;
  basis text;
  abs0 jsonb;
  abs1 jsonb;
  off0 numeric;
  off1 numeric;
  days1 numeric;
  amt numeric;
begin
  perform ow_need(p_shop_id, 'payroll.run', 'Marking a day off');
  seen := ow_key_seen(p_shop_id, 'mark_day_off', p_key);
  if seen is not null then return seen; end if;
  if coalesce(p_pay, '') not in ('full', 'half', 'none') then raise exception 'Full pay, half pay or no pay?' using errcode = '22023'; end if;
  if p_day is null then raise exception 'Which day?' using errcode = '22023'; end if;
  select * into s from staff where shop_id = p_shop_id and id = p_person;
  if not found then raise exception 'That person is not on the team.' using errcode = 'P0002'; end if;
  d := ow_due_row(p_shop_id, 'wage', p_person, to_char(p_day, 'YYYY-MM'));
  basis := coalesce(d.payload ->> 'basis', s.pay_basis, 'monthly');
  abs0 := case when jsonb_typeof(d.payload -> 'absences') = 'array' then d.payload -> 'absences' else '[]'::jsonb end;
  abs1 := (select coalesce(jsonb_agg(a), '[]'::jsonb) from jsonb_array_elements(abs0) a where left(a ->> 'date', 10) <> p_day::text)
          || jsonb_build_object('date', p_day, 'reason', '', 'paid', p_pay = 'full', 'half', p_pay = 'half');
  select coalesce(sum(case when a ->> 'paid' = 'true' then 0 when a ->> 'half' = 'true' then 0.5 else 1 end), 0) into off0 from jsonb_array_elements(abs0) a;
  select coalesce(sum(case when a ->> 'paid' = 'true' then 0 when a ->> 'half' = 'true' then 0.5 else 1 end), 0) into off1 from jsonb_array_elements(abs1) a;
  if basis = 'daily' then days1 := greatest(0, coalesce(d.days, 30 - off0) - (off1 - off0)); end if;
  amt := ow_wage_amount(basis, d.rate, days1, abs1);
  if amt < coalesce(d.paid, 0) then
    raise exception '% has % of this month already: that is more than it would come to.', coalesce(ow_first_word(s.name), 'This person'), ow_money(d.paid) using errcode = '22023';
  end if;
  update dues set amount = amt, days = coalesce(days1, days), payload = coalesce(payload, '{}'::jsonb) || jsonb_build_object('absences', abs1)
   where shop_id = p_shop_id and id = d.id returning * into d;
  perform ow_money_log(p_shop_id, 'payroll.run', coalesce(s.name, p_person) || ' off on ' || ow_day_word(p_day) || ', ' || case p_pay when 'full' then 'full pay' when 'half' then 'half pay' else 'no pay' end
    || ' · the month is ' || ow_money(amt), amt, jsonb_build_object('table', 'dues', 'id', d.id), null, null);
  return ow_key_keep(p_shop_id, 'mark_day_off', p_key, jsonb_build_object('ok', true, 'person', p_person, 'day', p_day, 'pay', p_pay, 'amount', amt, 'due', to_jsonb(d)));
end $$;

-- What a loan asks for by a day, less what was repaid (accounts.html loanSchedule, loanDuePosition).
create or replace function ow_loan_due(l loans, p_day date) returns table (amount numeric, due date)
language plpgsql stable set search_path = public as $$
declare
  p numeric := greatest(0, coalesce(l.principal, 0));
  n int := greatest(1, coalesce(l.term_months, 1));
  per numeric := case l.frequency when 'weekly' then 52 when 'fortnightly' then 26 else 12 end;
  r numeric := greatest(0, coalesce(l.rate_pct, 0)) / 100 / case l.frequency when 'weekly' then 52 when 'fortnightly' then 26 else 12 end;
  step numeric := greatest(0, coalesce(l.round_to, 0));
  bal numeric := greatest(0, coalesce(l.principal, 0));
  repaid numeric;
  interest numeric;
  part numeric;
  level_pay numeric;
  asked numeric := 0;
  first_due date;
  on_day date;
  i int;
begin
  if l.closed_on is not null or p <= 0 or l.started_on is null then return; end if;
  select coalesce(sum(ow_num(e ->> 'amount')), 0) into repaid
    from jsonb_array_elements(case when jsonb_typeof(l.payload -> 'repayments') = 'array' then l.payload -> 'repayments' else '[]'::jsonb end) e;
  level_pay := case when l.method = 'flat' then (p + p * r * n) / n when r = 0 then p / n else p * r / (1 - power(1 + r, -n)) end;
  for i in 1 .. n loop
    on_day := case l.frequency when 'weekly' then l.started_on + 7 * i when 'fortnightly' then l.started_on + 14 * i
                               else (date_trunc('month', l.started_on) + make_interval(months => i))::date end;
    exit when on_day > p_day or bal <= 0;
    interest := case when l.method = 'flat' then p * r when step > 0 then round(bal * r / step) * step else bal * r end;
    part := case when i = n then bal when l.method = 'equal_principal' then least(bal, case when step > 0 then round(p / n / step) * step else p / n end)
                 else least(bal, level_pay - interest) end;
    asked := asked + part + interest + coalesce(l.fee_per_instalment, 0);
    bal := bal - part;
    if first_due is null and asked - repaid > 0.5 then first_due := on_day; end if;
  end loop;
  if asked - repaid > 0.5 then amount := round(asked - repaid); due := first_due; return next; end if;
end $$;

-- ---------------------------------------------------------------------
-- 12. Everything ticked paid in one go, all or none
-- ---------------------------------------------------------------------
create or replace function pay_bills(p_shop_id uuid, p_lines jsonb, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  l jsonb;
  kind text;
  id text;
  acct text;
  amt numeric;
  due numeric;
  left_amt numeric;
  part numeric;
  b purchase_invoices%rowtype;
  c agent_commission_claims%rowtype;
  d dues%rowtype;
  s suppliers%rowtype;
  nm text;
  cid bigint;
  res jsonb;
  pays jsonb;
  accrued numeric;
  settled numeric;
  items jsonb;
  bid bigint;
  total numeric := 0;
  ids bigint[] := '{}';
  mine bigint[];
  out_lines jsonb := '[]'::jsonb;
begin
  if auth.uid() is null or not is_shop_member(p_shop_id) then raise exception 'Not a member of this shop.' using errcode = '42501'; end if;
  if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'Nothing is ticked to pay.' using errcode = '22023'; end if;
  -- Who may, before anything is answered or written.
  for l in select e from jsonb_array_elements(p_lines) e loop
    kind := l ->> 'kind';
    perform ow_need(p_shop_id, case kind when 'supplier' then 'bill.pay' when 'consignor' then 'consign.settle' when 'bonus' then 'agent.pay'
                                         when 'rent' then 'payroll.run' when 'wages' then 'payroll.run' when 'loan' then 'loan.edit' else 'bill.pay' end, 'Paying this');
  end loop;
  seen := ow_key_seen(p_shop_id, 'pay_bills', p_key);
  if seen is not null then return seen; end if;
  perform ow_day_stop(p_shop_id, ow_today());
  -- Two phones paying at once take turns.
  perform pg_advisory_xact_lock(hashtext('ow:pay'), hashtext(p_shop_id::text));

  for l in select e from jsonb_array_elements(p_lines) e order by e ->> 'kind', e ->> 'id' loop
    kind := coalesce(l ->> 'kind', '');
    id := btrim(coalesce(l ->> 'id', ''));
    acct := ow_account(l ->> 'account');
    amt := round(ow_num(l ->> 'amount'));
    if amt is not null and not (amt > 0) then raise exception 'An amount to pay is more than 0.' using errcode = '22023'; end if;
    mine := '{}';
    if kind = 'supplier' then
      select * into b from purchase_invoices p where p.shop_id = p_shop_id and p.id = ow_num(l ->> 'id')::bigint for update;
      if not found or coalesce(b.payload ->> 'voided', '') = 'true' then raise exception 'That bill is no longer in the books.' using errcode = 'P0002'; end if;
      nm := coalesce(nullif(b.payload ->> 'supplierName', ''), 'A supplier');
      due := ow_bill_total(b.payload) - round(coalesce(ow_num(b.payload ->> 'amountPaid'), 0));
      amt := coalesce(amt, due);
      if not (due > 0) then raise exception '% is paid already.', nm using errcode = '22023'; end if;
      if amt > due then raise exception '% is owed %, not %.', nm, ow_money(due), ow_money(amt) using errcode = '22023'; end if;
      mine := array[ow_pay_one_bill(p_shop_id, b, amt, acct)];
      perform ow_money_log(p_shop_id, 'bill.pay', 'Paid ' || nm || ' ' || ow_money(amt) || ' ' || ow_account_word(acct), amt, jsonb_build_object('table', 'purchase_invoices', 'id', b.id), null, null);

    elsif kind = 'consignor' then
      select * into s from suppliers x where x.shop_id = p_shop_id and x.id = l ->> 'id';
      if not found then raise exception 'That supplier is no longer in the books.' using errcode = 'P0002'; end if;
      nm := coalesce(s.name, s.id);
      -- What sold of theirs, less what was settled (accounts.html consignmentRows).
      select coalesce(sum(x.qty * x.cost), 0),
             coalesce(jsonb_agg(jsonb_build_object('productId', x.pid, 'variantIdx', x.v, 'productName', x.nm, 'unit', x.unit, 'packUnit', '', 'packQty', 0, 'qty', x.qty, 'price', x.cost) order by x.nm), '[]'::jsonb)
        into accrued, items
        from (select it ->> 'productId' as pid, it -> 'variantIdx' as v, coalesce(it ->> 'productName', '') as nm, coalesce(it ->> 'unit', '') as unit,
                     coalesce(ow_num(lot ->> 'cost'), 0) as cost, sum(coalesce(ow_num(lot ->> 'qty'), 0)) as qty
                from saved_quotes q, jsonb_array_elements(case when jsonb_typeof(q.payload -> 'items') = 'array' then q.payload -> 'items' else '[]'::jsonb end) it,
                     jsonb_array_elements(case when jsonb_typeof(it -> '_stockLots') = 'array' then it -> '_stockLots' else '[]'::jsonb end) lot
               where q.shop_id = p_shop_id and q.invoiced and not coalesce(q.voided, false) and lot ->> 'consign' = s.id
               group by 1, 2, 3, 4, 5) x;
      select coalesce(sum(ow_bill_total(p.payload)), 0) into settled from purchase_invoices p
       where p.shop_id = p_shop_id and p.payload ->> 'supplierId' = s.id and p.payload ->> 'consignSettlement' = 'true' and coalesce(p.payload ->> 'voided', '') <> 'true';
      if round(accrued) - settled > 0 then
        if settled > 0 then
          items := items || jsonb_build_object('productId', null, 'variantIdx', null, 'productName', 'Less: already settled', 'unit', '', 'packUnit', '', 'packQty', 0, 'qty', 1, 'price', -settled);
        end if;
        bid := ow_next_row_id(p_shop_id, 'row:purchase_invoice', 0);
        insert into purchase_invoices (id, shop_id, quote_id, date, payload)
             values (bid, p_shop_id, null, ow_today(), jsonb_build_object('customerName', '', 'supplierId', s.id, 'supplierName', nm, 'items', items, 'amountPaid', 0, 'payments', '[]'::jsonb, 'voided', false, 'consignSettlement', true));
      end if;
      select coalesce(sum(greatest(0, ow_bill_total(p.payload) - round(coalesce(ow_num(p.payload ->> 'amountPaid'), 0)))), 0) into due from purchase_invoices p
       where p.shop_id = p_shop_id and p.payload ->> 'supplierId' = s.id and p.payload ->> 'consignSettlement' = 'true' and coalesce(p.payload ->> 'voided', '') <> 'true';
      amt := coalesce(amt, due);
      if not (due > 0) then raise exception 'Nothing of %''s has sold since they were paid.', nm using errcode = '22023'; end if;
      if amt > due then raise exception '% is owed %, not %.', nm, ow_money(due), ow_money(amt) using errcode = '22023'; end if;
      left_amt := amt;
      for b in select * from purchase_invoices p where p.shop_id = p_shop_id and p.payload ->> 'supplierId' = s.id and p.payload ->> 'consignSettlement' = 'true'
                and coalesce(p.payload ->> 'voided', '') <> 'true' order by p.id for update loop
        part := least(left_amt, ow_bill_total(b.payload) - round(coalesce(ow_num(b.payload ->> 'amountPaid'), 0)));
        continue when not (part > 0);
        mine := mine || ow_pay_one_bill(p_shop_id, b, part, acct);
        left_amt := left_amt - part;
      end loop;
      perform ow_money_log(p_shop_id, 'consign.settle', 'Settled ' || nm || ' ' || ow_money(amt) || ' for what sold, ' || ow_account_word(acct), amt, jsonb_build_object('table', 'suppliers', 'id', s.id), null, null);

    elsif kind = 'bonus' then
      select * into c from agent_commission_claims x where x.shop_id = p_shop_id and x.id = ow_num(l ->> 'id')::bigint for update;
      if not found then raise exception 'That bonus is no longer in the books.' using errcode = 'P0002'; end if;
      nm := coalesce((select a.name from agents a where a.shop_id = p_shop_id and a.id = c.agent_id), 'The agent');
      if c.status = 'paid' then raise exception '%''s bonus is paid already.', nm using errcode = '22023'; end if;
      amt := coalesce(amt, round(c.bonus_amount));
      if amt <> round(c.bonus_amount) then raise exception '%''s bonus is %: it is paid whole.', nm, ow_money(c.bonus_amount) using errcode = '22023'; end if;
      cid := ow_accounts_cash(p_shop_id, acct, 'payment', 'Agent Commission', amt, 'Bonus commission — ' || nm || ' — ' || split_part(ow_period_word(c.month), ' ', 1));
      update agent_commission_claims set status = 'paid', paid_at = now(), cash_txn_id = cid where shop_id = p_shop_id and agent_commission_claims.id = c.id;
      mine := array[cid];
      perform ow_money_log(p_shop_id, 'agent.pay', 'Bonus paid · ' || nm || ' ' || ow_money(amt) || ' ' || ow_account_word(acct), amt, jsonb_build_object('table', 'agent_commission_claims', 'id', c.id), null, null);

    elsif kind in ('rent', 'wages') then
      -- By its row, or by who and which month ("W4:2026-10") where nobody has written on that month yet.
      if l ->> 'period' is not null or id ~ ':\d{4}-\d{2}$' then
        d := ow_due_row(p_shop_id, case kind when 'rent' then 'rent' else 'wage' end, coalesce(l ->> 'refId', regexp_replace(id, ':\d{4}-\d{2}$', '')), coalesce(l ->> 'period', right(id, 7)));
      else
        select * into d from dues x where x.shop_id = p_shop_id and x.id = ow_num(l ->> 'id')::bigint and x.kind = case l ->> 'kind' when 'rent' then 'rent' else 'wage' end for update;
        if not found then raise exception 'That % is no longer in the books.', case kind when 'rent' then 'rent' else 'wage' end using errcode = 'P0002'; end if;
      end if;
      due := round(coalesce(d.amount, 0)) - round(coalesce(d.paid, 0));
      amt := coalesce(amt, due);
      if not (due > 0) then raise exception '% for % is paid already.', case kind when 'rent' then 'Rent' else 'The wage' end, ow_period_word(d.period) using errcode = '22023'; end if;
      if amt > due then raise exception '% is due, not %.', ow_money(due), ow_money(amt) using errcode = '22023'; end if;
      res := pay_dues(p_shop_id, jsonb_build_array(jsonb_build_object('id', d.id, 'kind', d.kind, 'refId', d.ref_id, 'period', d.period, 'pay', amt)), acct);
      mine := array(select (x ->> 'id')::bigint from jsonb_array_elements(res -> 'cashRows') x);

    elsif kind = 'loan' then
      if amt is null then
        select x.amount into amt from loans ln, lateral ow_loan_due(ln, ow_today()) x where ln.shop_id = p_shop_id and ln.id = ow_num(l ->> 'id')::bigint;
        if amt is null then raise exception 'Nothing is due on that loan today.' using errcode = '22023'; end if;
      end if;
      res := repay_loan(p_shop_id, ow_num(l ->> 'id')::bigint, amt, acct);
      mine := array[(res ->> 'cashTxnId')::bigint];
    else
      raise exception 'What is being paid?' using errcode = '22023';
    end if;
    total := total + amt;
    ids := ids || mine;
    out_lines := out_lines || jsonb_build_object('kind', kind, 'id', l -> 'id', 'amount', amt, 'account', acct, 'cashTxnIds', to_jsonb(mine));
  end loop;
  return ow_key_keep(p_shop_id, 'pay_bills', p_key, jsonb_build_object('ok', true, 'total', total, 'lines', out_lines, 'cashRows', ow_cash_rows(ids)));
end $$;

create or replace function ow_pay_one_bill(p_shop uuid, b purchase_invoices, p_amount numeric, p_account text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  nm text := coalesce(nullif(b.payload ->> 'supplierName', ''), 'A supplier');
  cid bigint;
begin
  cid := ow_accounts_cash(p_shop, p_account, 'payment', 'Stock Purchase', p_amount, 'Payment — PINV-' || lpad(b.id::text, greatest(4, length(b.id::text)), '0') || ' — ' || nm);
  update purchase_invoices set payload = payload || jsonb_build_object(
           'payments', case when jsonb_typeof(payload -> 'payments') = 'array' then payload -> 'payments' else '[]'::jsonb end
             || jsonb_build_object('date', ow_today(), 'amount', p_amount, 'note', '', 'account', p_account, 'cashTxnId', cid),
           'amountPaid', round(coalesce(ow_num(payload ->> 'amountPaid'), 0)) + p_amount)
   where shop_id = p_shop and id = b.id;
  return cid;
end $$;

-- ---------------------------------------------------------------------
-- 13. Agents: the cash they bring, the bonus they ask for
-- ---------------------------------------------------------------------
drop function if exists settle_agent(uuid, text, text);
create or replace function settle_agent(p_shop_id uuid, p_agent_id text, p_orders bigint[] default null, p_account text default null, p_counted numeric default null, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  ag agents%rowtype;
  q saved_quotes%rowtype;
  owed numeric;
  part numeric;
  due numeric := 0;
  left_amt numeric;
  cash_in numeric := 0;
  paid_out numeric := 0;
  cid bigint;
  pays jsonb;
  c record;
  acct text;
  cash_ids bigint[] := '{}';
  orders jsonb := '[]'::jsonb;
  claims jsonb := '[]'::jsonb;
  want bigint[] := case when p_orders is null then null else array(select distinct x from unnest(p_orders) x where x is not null order by x) end;
begin
  if auth.uid() is null or not (is_shop_admin(p_shop_id) or has_task(p_shop_id, 'agent.pay')) then
    raise exception 'Settling with an agent needs agent.pay.' using errcode = '42501';
  end if;
  seen := ow_key_seen(p_shop_id, 'settle_agent', p_key);
  if seen is not null then return seen; end if;
  select * into ag from agents where shop_id = p_shop_id and id = p_agent_id;
  if not found then raise exception 'That agent is not on the books.' using errcode = 'P0002'; end if;
  perform ow_day_stop(p_shop_id, ow_today());
  if want is not null and cardinality(want) = 0 then raise exception 'No order is ticked.' using errcode = '22023'; end if;
  -- The old Accounts page names no order: every prepaid order the shop confirmed, in cash, as before.
  acct := case when want is null then 'cash' else ow_account(coalesce(p_account, 'cash')) end;
  if want is not null then
    for q in select * from saved_quotes s where s.shop_id = p_shop_id and s.id = any(want) order by s.id for update loop
      if q.payload ->> 'originAgentId' is distinct from ag.id then raise exception '% is not %''s order.', ow_order_label(q.id), coalesce(ag.name, 'this agent') using errcode = '22023'; end if;
      if coalesce(q.voided, false) or q.status = 'cancelled' then raise exception '% was cancelled.', ow_order_label(q.id) using errcode = '22023'; end if;
      if coalesce(q.payload ->> 'shopConfirmedAt', '') = '' then raise exception '% is not confirmed by the shop yet.', ow_order_label(q.id) using errcode = '22023'; end if;
      owed := greatest(0, round(ow_order_total(p_shop_id, q.payload, false)) - round(coalesce(q.amount_paid, 0)));
      if not (owed > 0) then raise exception '% is paid already.', ow_order_label(q.id) using errcode = '22023'; end if;
      due := due + owed;
      want := array_remove(want, q.id);
    end loop;
    if cardinality(want) > 0 then raise exception '% is no longer in the books.', ow_order_label(want[1]) using errcode = 'P0002'; end if;
    want := array(select distinct x from unnest(p_orders) x where x is not null);
    left_amt := round(coalesce(p_counted, due));
    if not (left_amt > 0) then raise exception 'Count what they brought.' using errcode = '22023'; end if;
    if left_amt > due then raise exception 'They brought % and owe %: give back % first.', ow_money(left_amt), ow_money(due), ow_money(left_amt - due) using errcode = '22023'; end if;
  end if;

  -- Money for each order, onto the order; short money pays the oldest first.
  if want is not null or coalesce(ag.payment_term, 'prepay') = 'prepay' then
    for q in select * from saved_quotes s
              where s.shop_id = p_shop_id and s.payload ->> 'originAgentId' = ag.id and not coalesce(s.voided, false) and s.status is distinct from 'cancelled'
                and coalesce(s.payload ->> 'shopConfirmedAt', '') <> ''
                and case when want is null then coalesce(s.payload ->> 'agentPaymentStatus', '') <> 'paid' else s.id = any(want) end
              order by s.id for update
    loop
      owed := greatest(0, round(ow_order_total(p_shop_id, coalesce(q.payload, '{}'::jsonb), false)) - round(coalesce(q.amount_paid, 0)));
      part := case when want is null then owed else least(owed, left_amt) end;
      continue when not (part > 0);
      cid := ow_accounts_cash(p_shop_id, acct, 'receipt', 'Agent Payment', part, initcap(ow_account_word(acct)) || ' payment from ' || coalesce(ag.name, ag.id) || ' — order #' || q.id, q.id);
      cash_ids := cash_ids || cid;
      pays := case when jsonb_typeof(q.payload -> 'payments') = 'array' then q.payload -> 'payments' else '[]'::jsonb end;
      update saved_quotes set amount_paid = coalesce(amount_paid, 0) + part,
             payload = coalesce(payload, '{}'::jsonb) || jsonb_build_object('payments', pays || jsonb_build_object('id', (select coalesce(max(ow_num(e ->> 'id')), 0) + 1 from jsonb_array_elements(pays) e),
               'date', ow_today(), 'amount', part, 'note', initcap(ow_account_word(acct)), 'cashTxnId', cid, 'method', acct))
             || case when part >= owed then jsonb_build_object('agentPaymentStatus', 'paid') else '{}'::jsonb end
       where shop_id = p_shop_id and id = q.id;
      cash_in := cash_in + part;
      left_amt := left_amt - part;
      orders := orders || jsonb_build_object('id', q.id, 'amount', part, 'left', owed - part, 'cashTxnId', cid);
      if part >= owed then
        perform ow_tell(p_shop_id, 'agent.paid', 'Paid · ' || ow_order_label(q.id), ow_money(part), ag.user_id, null, null,
          jsonb_build_object('table', 'saved_quotes', 'id', q.id, 'agentId', ag.id), 'agentpaid:' || cid);
      end if;
    end loop;
  end if;

  -- Without orders named, each claim is paid too (the new app pays a bonus with pay_bills).
  if want is null then
    select coalesce(sum(bonus_amount), 0) into paid_out from agent_commission_claims where shop_id = p_shop_id and agent_id = ag.id and status = 'requested';
    acct := case when cash_in - paid_out >= 0 then 'cash' else coalesce(nullif(btrim(p_account), ''), 'cash') end;
    for c in select * from agent_commission_claims where shop_id = p_shop_id and agent_id = ag.id and status = 'requested' order by month, id for update loop
      continue when not (coalesce(c.bonus_amount, 0) > 0);
      cid := ow_accounts_cash(p_shop_id, acct, 'payment', 'Agent Commission', c.bonus_amount,
                              'Bonus commission — ' || coalesce(ag.name, ag.id) || ' — ' || split_part(ow_period_word(c.month), ' ', 1));
      cash_ids := cash_ids || cid;
      update agent_commission_claims set status = 'paid', paid_at = now(), cash_txn_id = cid where shop_id = p_shop_id and id = c.id;
      claims := claims || jsonb_build_object('id', c.id, 'amount', c.bonus_amount, 'cashTxnId', cid);
    end loop;
  end if;
  if jsonb_array_length(orders) = 0 and jsonb_array_length(claims) = 0 then
    raise exception 'Nothing is due between the shop and %.', coalesce(ag.name, 'this agent') using errcode = '22023';
  end if;
  perform ow_money_log(p_shop_id, 'agent.pay',
    'Settled with ' || coalesce(ag.name, ag.id) || ': ' || concat_ws(', ', case when jsonb_array_length(orders) > 0 then ow_money(cash_in) || ' in' end, case when jsonb_array_length(claims) > 0 then ow_money(paid_out) || ' commission paid' end),
    cash_in - paid_out, jsonb_build_object('table', 'agents', 'id', ag.id), null, null);
  return ow_key_keep(p_shop_id, 'settle_agent', p_key, jsonb_build_object('cashIn', cash_in, 'paidOut', paid_out, 'orders', orders, 'claims', claims, 'cashRows', ow_cash_rows(cash_ids)));
end $$;

-- "Peter · Bonus asked · September · 84,000" to Accounts; "Bonus paid · 84,000" to the agent's own login
-- (it reaches them once agent-nudge sends the rows with ref.agentId, as 0194's do).
create or replace function agent_claims_ow_push() returns trigger
language plpgsql security definer set search_path = public as $$
declare ag agents%rowtype;
begin
  begin
    select * into ag from agents where shop_id = new.shop_id and id = new.agent_id;
    if tg_op = 'INSERT' and new.status = 'requested' then
      perform ow_tell(new.shop_id, 'agent.bonus.asked', coalesce(ow_first_word(ag.name), 'An agent') || ' · Bonus asked · ' || split_part(ow_period_word(new.month), ' ', 1) || ' · ' || ow_money(new.bonus_amount),
        null, null, 'agent.pay', null, jsonb_build_object('table', 'agent_commission_claims', 'id', new.id, 'agent', new.agent_id), 'bonusasked:' || new.id);
    elsif tg_op = 'UPDATE' and new.status = 'paid' and old.status <> 'paid' then
      perform ow_tell(new.shop_id, 'agent.paid', 'Bonus paid · ' || ow_money(new.bonus_amount), null, ag.user_id, null, null,
        jsonb_build_object('table', 'agent_commission_claims', 'id', new.id, 'agentId', new.agent_id), 'bonuspaid:' || new.id);
    end if;
  exception when others then raise notice 'push (agent bonus): % (%)', sqlerrm, sqlstate;
  end;
  return null;
end $$;
drop trigger if exists agent_claims_ow_push on agent_commission_claims;
create trigger agent_claims_ow_push after insert or update on agent_commission_claims for each row execute function agent_claims_ow_push();

-- The agent picks "Cash at the counter": Accounts hears what is coming. Books nothing.
create or replace function agent_cash_coming(p_shop_id uuid, p_order bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  aid text := current_agent_id(p_shop_id);
  q saved_quotes%rowtype;
  owed numeric;
begin
  if aid is null then raise exception 'Only the agent says their cash is coming.' using errcode = '42501'; end if;
  select * into q from saved_quotes where shop_id = p_shop_id and id = p_order;
  if not found or q.payload ->> 'originAgentId' is distinct from aid or coalesce(q.voided, false) then raise exception 'That is not your order.' using errcode = 'P0002'; end if;
  if coalesce(q.payload ->> 'shopConfirmedAt', '') = '' then raise exception 'The shop has not confirmed this order yet.' using errcode = '22023'; end if;
  owed := round(ow_order_total(p_shop_id, q.payload, false)) - round(coalesce(q.amount_paid, 0));
  if not (owed > 0) then raise exception 'This order is paid.' using errcode = '22023'; end if;
  perform ow_tell(p_shop_id, 'agent.cash.coming', coalesce(ow_first_word((select a.name from agents a where a.shop_id = p_shop_id and a.id = aid)), 'An agent') || ' brings ' || ow_money(owed) || ' · ' || ow_order_label(q.id),
    null, null, 'agent.pay', null, jsonb_build_object('table', 'saved_quotes', 'id', q.id, 'agent', aid), 'agentcash:' || q.id || ':' || ow_today());
  return jsonb_build_object('ok', true, 'orderId', q.id, 'amount', owed);
end $$;

-- ---------------------------------------------------------------------
-- 14. Any other money in or out
-- ---------------------------------------------------------------------
create or replace function book_money(p_shop_id uuid, p_kind text, p_amount numeric, p_account text, p_to text default null, p_row jsonb default '{}'::jsonb, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  r jsonb := coalesce(p_row, '{}'::jsonb);
  amt numeric := round(coalesce(p_amount, 0));
  acct text;
  dest text;
  note text := left(nullif(btrim(coalesce(p_row ->> 'note', '')), ''), 300);
  cat text := left(nullif(btrim(coalesce(p_row ->> 'category', '')), ''), 60);
  photo text := nullif(p_row ->> 'photo', '');
  cid bigint;
  in_id bigint;
  res jsonb := '{}'::jsonb;
  saved jsonb;
begin
  if coalesce(p_kind, '') not in ('cost', 'income', 'owner_in', 'owner_out', 'loan_in', 'asset_bought', 'asset_sold', 'move') then
    raise exception 'What kind of money is it?' using errcode = '22023';
  end if;
  perform ow_need(p_shop_id, case p_kind when 'cost' then 'cash.expense' when 'owner_out' then 'cash.expense' when 'loan_in' then 'loan.edit'
    when 'asset_bought' then 'asset.edit' when 'asset_sold' then 'asset.edit' when 'move' then 'cash.transfer' else 'cash.income' end, 'Booking this');
  seen := ow_key_seen(p_shop_id, 'book_money', p_key);
  if seen is not null then return seen; end if;
  acct := ow_account(p_account);
  if not (amt > 0) then raise exception 'Type the amount.' using errcode = '22023'; end if;
  perform ow_day_stop(p_shop_id, ow_today());
  if p_kind = 'move' then
    dest := ow_account(p_to);
    if dest = acct then raise exception 'Pick two different places.' using errcode = '22023'; end if;
    note := initcap(ow_account_word(acct)) || ' → ' || initcap(ow_account_word(dest)) || coalesce(' — ' || note, '');
    cid := ow_accounts_cash(p_shop_id, acct, 'payment', 'Account Transfer', amt, note);
    in_id := ow_accounts_cash(p_shop_id, dest, 'receipt', 'Account Transfer', amt, note, null, photo);
    -- The two lines name each other; transfer_id is not an Accounts login's to correct.
    saved := ow_system_begin();
    update cash_txns set transfer_id = case id when cid then in_id else cid end where id in (cid, in_id);
    perform ow_system_end(saved);
    perform ow_money_log(p_shop_id, 'cash.transfer', 'Moved ' || ow_money(amt) || ': ' || note, amt, jsonb_build_object('table', 'cash_txns', 'id', cid), null, null);
  elsif p_kind = 'loan_in' then
    if nullif(btrim(coalesce(r ->> 'lender', '')), '') is null then raise exception 'Who lent it?' using errcode = '22023'; end if;
    res := receive_loan(p_shop_id, jsonb_build_object('lender', r ->> 'lender', 'principal', amt, 'termMonths', r -> 'months', 'ratePct', coalesce(r -> 'rate', to_jsonb(0)), 'fees', r -> 'fees'), acct);
    cid := (res ->> 'cashTxnId')::bigint;
  elsif p_kind = 'asset_bought' then
    res := buy_asset(p_shop_id, jsonb_build_object('name', coalesce(r ->> 'name', r ->> 'assetName'), 'category', cat, 'cost', amt, 'years', r -> 'years', 'from', r ->> 'from'), acct, photo);
    cid := (res ->> 'cashTxnId')::bigint;
  elsif p_kind = 'asset_sold' then
    if ow_num(coalesce(r ->> 'assetId', r ->> 'id')) is null then raise exception 'Which asset was sold?' using errcode = '22023'; end if;
    res := dispose_asset(p_shop_id, ow_num(coalesce(r ->> 'assetId', r ->> 'id'))::bigint, 'sold', amt, acct, ow_num(r ->> 'nbv'));
    cid := (res ->> 'cashTxnId')::bigint;
  else
    if p_kind = 'cost' then
      if cat is null then raise exception 'What was it for?' using errcode = '22023'; end if;
      -- These have a page of their own, where the thing they pay is marked paid.
      if lower(cat) in ('rent', 'salaries & wages', 'stock purchase', 'supplier payment', 'loan repayment', 'agent commission', 'refund', 'customer refund', 'change given back',
                        'cash shortage', 'cash overage', 'account transfer', 'equipment purchase', 'capital withdrawal', 'owner withdrawal') then
        raise exception '% is paid from its own page, not as a cost.', cat using errcode = '22023';
      end if;
    else
      cat := case p_kind when 'owner_in' then 'Owner Investment' when 'owner_out' then 'Capital Withdrawal' else 'Other Income' end;
    end if;
    cid := ow_accounts_cash(p_shop_id, acct, case when p_kind in ('cost', 'owner_out') then 'payment' else 'receipt' end, cat, amt,
      coalesce(note, case p_kind when 'income' then nullif(btrim(coalesce(r ->> 'category', '')), '') end, cat), null, photo);
    perform ow_money_log(p_shop_id, case when p_kind in ('cost', 'owner_out') then 'cash.expense' else 'cash.income' end,
      cat || ' ' || ow_money(amt) || ' ' || ow_account_word(acct) || coalesce(' · ' || note, ''), amt, jsonb_build_object('table', 'cash_txns', 'id', cid), null, null);
  end if;
  return ow_key_keep(p_shop_id, 'book_money', p_key, (res - 'cashRows' - 'cashTxnId') || jsonb_build_object('ok', true, 'kind', p_kind, 'amount', amt, 'account', acct, 'to', dest,
    'cashTxnId', cid, 'cashRows', ow_cash_rows(array_remove(array[cid, in_id], null))));
end $$;

-- ---------------------------------------------------------------------
-- 15. The day: opened, counted and closed together, opened again
-- ---------------------------------------------------------------------
create or replace function ow_account_key(p_account text) returns text
language sql immutable as $$
  select case when lower(coalesce(p_account, '')) ~ 'momo|mobile money|airtel|mtn' then 'momo' when lower(coalesce(p_account, '')) ~ 'bank' then 'bank' else 'cash' end $$;

-- Cash given to the Buyer and not counted back by the end of a day: ours, and not in the drawer.
-- p_from: money given before a drawer was counted without it (the old page's way) is not looked for again.
create or replace function ow_with_buyer(p_shop uuid, p_day date, p_from date) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(round(ow_num(h.payload ->> 'amount'))), 0)
    from buyer_handoffs h, lateral (select (h.done_at at time zone ow_shop_tz())::date as given_on) g
   where h.shop_id = p_shop and h.kind = 'trip_cash' and h.status = 'done' and ow_num(h.payload ->> 'v') >= 2 and ow_num(h.payload ->> 'amount') > 0
     and g.given_on <= p_day and (p_from is null or g.given_on >= p_from)
     and (h.cash_back is null or ((h.cash_back ->> 'at')::timestamptz at time zone ow_shop_tz())::date > p_day)
     and (coalesce(h.payload ->> 'round', '') = '' or exists (
           select 1 from collection_trips c where c.shop_id = p_shop and ow_trip_round(c.id) = h.payload ->> 'round' and not coalesce(c.voided, false) and coalesce(c.cash_given, 0) > 0
              and (c.cash_count is null or ((c.cash_count ->> 'at')::timestamptz at time zone ow_shop_tz())::date > p_day))) $$;

-- What the book says each account holds at the end of a day: from the last count before it, or the
-- opening somebody set, plus every line since (index.html cashAnchorFor). withBuyer is in cash and not
-- in the drawer.
create or replace function ow_cash_position(p_shop uuid, p_day date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  a text;
  r record;
  base numeric;
  from_day date;
  with_from date := null;
  before_amt numeric;
  came numeric;
  went numeric;
  res jsonb := '{}'::jsonb;
begin
  foreach a in array array['cash', 'momo', 'bank'] loop
    base := 0; from_day := null;
    select x.date, x.actual, ow_num(x.actual ->> a) as counted, ow_num(x.opening ->> a) as opened into r
      from cash_days x
     where x.shop_id = p_shop and ((x.date < p_day and ow_num(x.actual ->> a) is not null)
        or (x.date <= p_day and x.opening_set and ow_num(x.opening ->> a) is not null))
     order by x.date desc limit 1;
    if found and r.date < p_day and r.counted is not null then
      base := r.counted; from_day := r.date + 1;
      if a = 'cash' then
        -- close_day keeps the drawer and what was With the Buyer apart; any other count was of the drawer alone.
        with_from := case when ow_num(r.actual ->> 'drawer') + ow_num(r.actual ->> 'withBuyer') = r.counted then (r.actual ->> 'withFrom')::date else from_day end;
      end if;
    elsif found then
      base := r.opened; from_day := r.date;
      if a = 'cash' then with_from := from_day; end if;
    end if;
    select coalesce(sum(case when t.date < p_day then case when t.type in ('receipt', 'in') then t.amount else -t.amount end end), 0),
           coalesce(sum(t.amount) filter (where t.date = p_day and t.type in ('receipt', 'in')), 0),
           coalesce(sum(t.amount) filter (where t.date = p_day and t.type not in ('receipt', 'in')), 0)
      into before_amt, came, went
      from cash_txns t where t.shop_id = p_shop and t.date <= p_day and (from_day is null or t.date >= from_day) and ow_account_key(t.account) = a;
    res := res || jsonb_build_object(a, jsonb_build_object('opening', base + before_amt, 'in', came, 'out', went, 'book', base + before_amt + came - went));
  end loop;
  return res || jsonb_build_object('withBuyer', ow_with_buyer(p_shop, p_day, with_from), 'withFrom', with_from);
end $$;

create or replace function ow_counts(p_counts jsonb) returns jsonb
language plpgsql immutable as $$
declare a text; n numeric; res jsonb := '{}'::jsonb;
begin
  foreach a in array array['cash', 'momo', 'bank'] loop
    n := round(ow_num(p_counts ->> a));
    if n is null then raise exception 'Count the % first.', case a when 'momo' then 'mobile money' else a end using errcode = '22023'; end if;
    if n < 0 then raise exception 'A count is never below 0.' using errcode = '22023'; end if;
    res := res || jsonb_build_object(a, n);
  end loop;
  return res;
end $$;

create or replace function close_day(p_shop_id uuid, p_day date, p_counts jsonb, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  counts jsonb;
  pos jsonb;
  d cash_days%rowtype;
  a text;
  should jsonb := '{}'::jsonb;
  gap numeric;
  net numeric := 0;
  cid bigint;
  gaps jsonb := '[]'::jsonb;
  words text;
begin
  perform ow_need(p_shop_id, 'day.close', 'Closing a day');
  seen := ow_key_seen(p_shop_id, 'close_day', p_key);
  if seen is not null then return seen; end if;
  if p_day is null or p_day > ow_today() then raise exception 'That day is not over yet.' using errcode = '22023'; end if;
  counts := ow_counts(p_counts);
  perform ow_book_lock(p_shop_id, true);
  select * into d from cash_days where shop_id = p_shop_id and date = p_day for update;
  if d.closed_at is not null then raise exception '% is closed already.', ow_day_word(p_day) using errcode = '22023'; end if;
  pos := ow_cash_position(p_shop_id, p_day);
  foreach a in array array['cash', 'momo', 'bank'] loop
    should := should || jsonb_build_object(a, round((pos -> a ->> 'book')::numeric - case when a = 'cash' then (pos ->> 'withBuyer')::numeric else 0 end));
    gap := (counts ->> a)::numeric - (should ->> a)::numeric;
    continue when gap = 0;
    if not has_task(p_shop_id, 'variance.book') then raise exception 'Booking a short or over needs variance.book.' using errcode = '42501'; end if;
    cid := ow_next_row_id(p_shop_id, 'row:cash_txn', 0);
    insert into cash_txns (id, shop_id, date, account, type, category, amount, description, time, entered_by)
         values (cid, p_shop_id, p_day, a, case when gap < 0 then 'payment' else 'receipt' end, case when gap < 0 then 'Cash Shortage' else 'Cash Overage' end, abs(gap),
                 case when gap < 0 then 'Short' else 'Over' end || ' on the count of ' || p_day, to_char(now() at time zone ow_shop_tz(), 'HH24:MI'), auth.uid());
    gaps := gaps || jsonb_build_object('account', a, 'amount', gap, 'cashTxnId', cid);
    net := net + gap;
  end loop;
  -- Cash on the book is the drawer and what is With the Buyer; each is kept beside it.
  insert into cash_days (shop_id, date, opening, actual, opening_set, closed_at, closed_by, gap)
       values (p_shop_id, p_day, jsonb_build_object('cash', pos -> 'cash' -> 'opening', 'momo', pos -> 'momo' -> 'opening', 'bank', pos -> 'bank' -> 'opening'),
               counts || jsonb_build_object('cash', (counts ->> 'cash')::numeric + (pos ->> 'withBuyer')::numeric, 'drawer', counts -> 'cash', 'withBuyer', pos -> 'withBuyer', 'withFrom', pos -> 'withFrom'),
               false, now(), auth.uid(), nullif(gaps, '[]'::jsonb))
  on conflict (shop_id, date) do update set
       opening = case when cash_days.opening_set then cash_days.opening else excluded.opening end, actual = excluded.actual, closed_at = excluded.closed_at, closed_by = excluded.closed_by, reopened_at = null,
       gap = nullif(coalesce(cash_days.gap, '[]'::jsonb) || coalesce(excluded.gap, '[]'::jsonb), '[]'::jsonb);
  words := case jsonb_array_length(gaps) when 0 then 'agrees'
    when 1 then ow_money(abs(net)) || case when net < 0 then ' short' else ' over' end || case gaps -> 0 ->> 'account' when 'cash' then '' else ' ' || ow_account_word(gaps -> 0 ->> 'account') end
    else (select string_agg(ow_account_word(g ->> 'account') || ' ' || ow_money(abs((g ->> 'amount')::numeric)) || case when (g ->> 'amount')::numeric < 0 then ' short' else ' over' end, ', ') from jsonb_array_elements(gaps) g) end;
  perform ow_money_log(p_shop_id, 'day.close', 'Closed · ' || words || case when p_day = ow_today() then '' else ' · ' || ow_day_word(p_day) end, net,
    jsonb_build_object('table', 'cash_days', 'id', p_day), null, jsonb_build_object('counts', counts, 'book', should, 'withBuyer', pos -> 'withBuyer', 'gaps', gaps));
  return ow_key_keep(p_shop_id, 'close_day', p_key, jsonb_build_object('ok', true, 'day', p_day, 'counts', counts, 'book', should, 'withBuyer', pos -> 'withBuyer', 'gap', net, 'gaps', gaps,
    'cashRows', ow_cash_rows(array(select (g ->> 'cashTxnId')::bigint from jsonb_array_elements(gaps) g))));
end $$;

create or replace function open_day_again(p_shop_id uuid, p_day date, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  d cash_days%rowtype;
  g jsonb;
  cid bigint;
  amt numeric;
  ids bigint[] := '{}';
begin
  perform ow_need(p_shop_id, 'day.open', 'Opening a closed day');
  seen := ow_key_seen(p_shop_id, 'open_day_again', p_key);
  if seen is not null then return seen; end if;
  perform ow_book_lock(p_shop_id, true);
  select * into d from cash_days where shop_id = p_shop_id and date = p_day for update;
  if not found or d.closed_at is null then raise exception '% is not closed.', ow_day_word(p_day) using errcode = '22023'; end if;
  update cash_days set closed_at = null, closed_by = null, gap = null, reopened_at = now() where shop_id = p_shop_id and date = p_day;
  -- The gap it booked is reversed by a line the other way: nothing in the book is rubbed out.
  for g in select e from jsonb_array_elements(coalesce(d.gap, '[]'::jsonb)) e loop
    amt := (g ->> 'amount')::numeric;
    cid := ow_next_row_id(p_shop_id, 'row:cash_txn', 0);
    insert into cash_txns (id, shop_id, date, account, type, category, amount, description, time, entered_by)
         values (cid, p_shop_id, p_day, g ->> 'account', case when amt < 0 then 'receipt' else 'payment' end, case when amt < 0 then 'Cash Overage' else 'Cash Shortage' end, abs(amt),
                 'Reversed: ' || p_day || ' was opened again', to_char(now() at time zone ow_shop_tz(), 'HH24:MI'), auth.uid());
    ids := ids || cid;
  end loop;
  perform ow_money_log(p_shop_id, 'day.open', 'Opened ' || ow_day_word(p_day) || ' again', null, jsonb_build_object('table', 'cash_days', 'id', p_day), to_jsonb(d), null);
  return ow_key_keep(p_shop_id, 'open_day_again', p_key, jsonb_build_object('ok', true, 'day', p_day, 'cashRows', ow_cash_rows(ids)));
end $$;

create or replace function set_opening_money(p_shop_id uuid, p_day date, p_counts jsonb, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  counts jsonb;
begin
  perform ow_need(p_shop_id, 'day.open', 'Setting the opening money');
  seen := ow_key_seen(p_shop_id, 'set_opening_money', p_key);
  if seen is not null then return seen; end if;
  if p_day is null or p_day > ow_today() then raise exception 'That day has not come yet.' using errcode = '22023'; end if;
  counts := ow_counts(p_counts);
  perform ow_book_lock(p_shop_id, true);
  if exists (select 1 from cash_txns where shop_id = p_shop_id) or exists (select 1 from cash_days where shop_id = p_shop_id and closed_at is not null) then
    raise exception 'The cash book has started: its opening money stays as it is.' using errcode = '22023';
  end if;
  insert into cash_days (shop_id, date, opening, opening_set) values (p_shop_id, p_day, counts, true)
  on conflict (shop_id, date) do update set opening = excluded.opening, opening_set = true;
  perform ow_money_log(p_shop_id, 'day.open', 'Opening money · cash ' || ow_money((counts ->> 'cash')::numeric) || ', mobile ' || ow_money((counts ->> 'momo')::numeric) || ', bank ' || ow_money((counts ->> 'bank')::numeric),
    (counts ->> 'cash')::numeric + (counts ->> 'momo')::numeric + (counts ->> 'bank')::numeric, jsonb_build_object('table', 'cash_days', 'id', p_day), null, counts);
  return ow_key_keep(p_shop_id, 'set_opening_money', p_key, jsonb_build_object('ok', true, 'day', p_day, 'opening', counts));
end $$;

-- ---------------------------------------------------------------------
-- 16. The other pushes, in the agreed words
-- ---------------------------------------------------------------------
-- order.invoiced to Accounts (0138).
create or replace function saved_quotes_ow_push4() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  client text;
  total numeric;
  label text;
  ref jsonb;
  money_words text;
begin
  if tg_op <> 'UPDATE' or not new.invoiced or old.invoiced or coalesce(new.voided, false) then return null; end if;
  client := coalesce(nullif(new.client_name, ''), 'an order');
  total := coalesce(ow_num(new.payload ->> 'debtCharged'), 0) + coalesce(new.amount_paid, 0);
  label := 'INV-' || case when length(new.id::text) < 4 then lpad(new.id::text, 4, '0') else new.id::text end;
  ref := jsonb_build_object('table', 'saved_quotes', 'id', new.id);
  money_words := case when coalesce(new.amount_paid, 0) >= total then ow_money(total) || ', paid'
                      when coalesce(new.amount_paid, 0) > 0 then ow_money(total) || ' · ' || ow_money(new.amount_paid) || ' paid, ' || ow_money(total - new.amount_paid) || ' due'
                      else ow_money(total) || ' due' end;
  -- 0196: a counter sale paid and handed over tells nobody. Else "Bill to send · #0548 · Kato 430,000".
  if (coalesce(new.payload ->> 'counter', '') = 'true' or coalesce(new.payload ->> 'counterSale', '') = 'true') and coalesce(new.amount_paid, 0) >= total then return null; end if;
  perform ow_tell(new.shop_id, 'order.invoiced', 'Bill to send · ' || ow_order_label(new.id) || ' · ' || coalesce(ow_first_word(client), client) || ' ' || ow_money(total),
    null, null, 'invoice.send', null, ref, 'invoiced:acc:' || new.id);
  if ow_uuid(new.payload ->> 'takenBy') is not null then
    perform ow_push(new.shop_id, 'order.invoiced', 'Your order is invoiced',
      label || ' for ' || client || ' — ' || replace(money_words, ' due', ' to collect'),
      ow_uuid(new.payload ->> 'takenBy'), null, null, ref, 'invoiced:sales:' || new.id);
  end if;
  return null;
exception when others then
  raise notice 'push (invoiced %): % (%)', new.id, sqlerrm, sqlstate;
  return null;
end $$;
-- invoice.voided and credit_note.raised (0184).
create or replace function saved_quotes_ow_mgr_push() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p jsonb := coalesce(new.payload, '{}'::jsonb);
  o jsonb := coalesce(old.payload, '{}'::jsonb);
  lbl text := ow_order_label(new.id);
  client text := coalesce(nullif(btrim(coalesce(new.client_name, '')), ''), nullif(btrim(coalesce(p -> 'client' ->> 'name', '')), ''), 'An order');
  taker uuid := ow_uuid(p ->> 'takenBy');
  ref jsonb := jsonb_build_object('table', 'saved_quotes', 'id', new.id);
  who text;
  asker uuid;
  cn jsonb;
  l jsonb;
  amt numeric;
  n int;
  dec text;
  nm text;
  b text;
  bought boolean;
begin
  begin
    who := ow_name_of(new.shop_id, auth.uid());
    bought := exists (select 1 from jsonb_array_elements(ow_items(o) || ow_items(p)) e
                       where jsonb_typeof(e) = 'object' and coalesce(e ->> 'supplierId', '') not in ('', '__stock__'));

    -- P-5: cancelled while the Buyer may still be buying for it.
    if new.status = 'cancelled' and old.status is distinct from 'cancelled' and old.status in ('draft', 'awaiting_goods')
       and exists (select 1 from jsonb_array_elements(ow_items(o)) e
                    where jsonb_typeof(e) = 'object' and coalesce(e ->> 'supplierId', '') not in ('', '__stock__') and not ow_line_received(e)) then
      perform ow_push(new.shop_id, 'order.cancelled', 'Cancelled · stop buying',
        lbl || ' · ' || client || ' — ' || coalesce(nullif(split_part(btrim(coalesce(p ->> 'cancelledByName', '')), ' ', 1), ''), who)
          || ' cancelled it. Off To ask and the trip.',
        null, 'trip.plan', null, ref, 'cancel:' || new.id || ':buyer');
    end if;

    -- P-6: an invoice voided, to Accounts and the salesperson (unless they asked; the asker hears invoice.ask.decided).
    if coalesce(new.voided, false) and not coalesce(old.voided, false) and coalesce(old.invoiced, false) then
      select a.asked_by into asker from invoice_asks a
       where a.shop_id = new.shop_id and a.quote_id = new.id and a.kind = 'void' and a.status in ('sent', 'accepted') order by a.created_at desc limit 1;
      amt := coalesce(ow_num(p -> 'voidMoney' ->> 'amount'), 0);
      b := client || ' · ' || ow_money(round(ow_order_total(new.shop_id, p, false))) || ' — '
        || coalesce(nullif(split_part(btrim(coalesce(p -> 'voidedBy' ->> 'byName', '')), ' ', 1), ''), who)
        || coalesce(': ' || lower(nullif(btrim(coalesce(p -> 'voidedBy' ->> 'why', p ->> 'voidWhy', '')), '')), '') || '.'
        || case when amt > 0 and p -> 'voidMoney' ->> 'choice' = 'refund' then ' · refund ' || ow_money(amt) || ' due'
                when amt > 0 and p -> 'voidMoney' ->> 'choice' = 'deposit' then ' · ' || ow_money(amt) || ' kept as a deposit' else '' end;
      perform ow_push(new.shop_id, 'invoice.voided', 'Voided · ' || lbl, b, null, 'invoice.send', null, ref, 'voided:' || new.id || ':accounts');
      if taker is not null and taker is distinct from asker then
        perform ow_push(new.shop_id, 'invoice.voided', 'Voided · ' || lbl, b, taker, null, null, ref, 'voided:' || new.id || ':sales');
      end if;
    end if;

    -- P-7: a credit note raised.
    n := case when jsonb_typeof(p -> 'creditNotes') = 'array' then jsonb_array_length(p -> 'creditNotes') else 0 end;
    if n > coalesce(jsonb_array_length(case when jsonb_typeof(o -> 'creditNotes') = 'array' then o -> 'creditNotes' end), 0) then
      cn := p -> 'creditNotes' -> (n - 1);
      l := case when jsonb_typeof(cn -> 'lines') = 'array' then cn -> 'lines' -> 0 end;
      nm := coalesce(l ->> 'name', case when l ->> 'idx' ~ '^\d+$' then ow_items(p) -> (l ->> 'idx')::int ->> 'productName' end, 'goods');
      amt := coalesce(ow_num(cn ->> 'amount'), (select sum(coalesce(ow_num(e ->> 'qty'), 0) * coalesce(ow_num(e ->> 'price'), 0))
                                                  from jsonb_array_elements(case when jsonb_typeof(cn -> 'lines') = 'array' then cn -> 'lines' else '[]'::jsonb end) e), 0);
      select a.asked_by into asker from invoice_asks a
       where a.shop_id = new.shop_id and a.quote_id = new.id and a.kind = 'credit' and a.status in ('sent', 'accepted') order by a.created_at desc limit 1;
      -- 0196: "Lubowa · 5 Timber back · 56,250 off what they owe"; what goes past the bill is a refund or a deposit.
      b := trim_scale(coalesce(ow_num(l ->> 'qty'), 0))::text || ' ' || nm
        || case when jsonb_array_length(coalesce(cn -> 'lines', '[]'::jsonb)) > 1 then ' +' || (jsonb_array_length(cn -> 'lines') - 1) || ' more' else '' end
        || ' back · ' || concat_ws(' · ',
          case when coalesce(ow_num(cn ->> 'off'), amt) > 0 then ow_money(coalesce(ow_num(cn ->> 'off'), amt)) || ' off what they owe' end,
          case when jsonb_typeof(cn -> 'refund') = 'object' then ow_money(ow_num(cn -> 'refund' ->> 'amount')) || ' to refund' end,
          case when ow_num(cn ->> 'deposit') > 0 then ow_money(ow_num(cn ->> 'deposit')) || ' kept as a deposit' end);
      perform ow_push(new.shop_id, 'credit_note.raised', coalesce(ow_first_word(client), client), b, null, 'invoice.send', null,
        ref || jsonb_build_object('creditNote', cn -> 'no'), 'cn:' || new.id || ':' || n || ':accounts');
      if taker is not null and taker is distinct from asker then
        perform ow_push(new.shop_id, 'credit_note.raised', coalesce(ow_first_word(client), client), b, taker, null, null,
          ref || jsonb_build_object('creditNote', cn -> 'no'), 'cn:' || new.id || ':' || n || ':sales');
      end if;
    end if;

    -- P-8: an agent's change or cancel answered, to the Buyer when something is bought for it.
    if (o -> 'agentChange' ->> 'state') = 'asked' and (p -> 'agentChange' ->> 'state') in ('agreed', 'declined') then
      dec := p -> 'agentChange' ->> 'state';
    elsif jsonb_typeof(p -> 'agentCancel') = 'object' and coalesce(p -> 'agentCancel' ->> 'agreed', '') = 'true' and coalesce(o -> 'agentCancel' ->> 'agreed', '') <> 'true' then
      dec := 'cancelled';
    elsif jsonb_typeof(p -> 'agentCancel') = 'object' and coalesce(p -> 'agentCancel' ->> 'declined', '') = 'true' and coalesce(o -> 'agentCancel' ->> 'declined', '') <> 'true' then
      dec := 'kept';
    end if;
    if dec is not null and bought then
      select count(*) into n from jsonb_array_elements(case when jsonb_typeof(p -> 'agentChange' -> 'lines') = 'array' then p -> 'agentChange' -> 'lines' else '[]'::jsonb end) e
       where e ->> 'decision' = 'agreed';
      perform ow_push(new.shop_id, 'agent.change.decided',
        who || ' answered ' || coalesce(nullif(split_part(btrim(coalesce(p ->> 'originAgentName', '')), ' ', 1), ''), 'the agent'),
        lbl || ' · ' || client || ' — ' || case
          when dec = 'agreed' and n > 0 then n || case when n = 1 then ' line' else ' lines' end || ' changed. Buy only what is left.'
          when dec = 'cancelled' then 'cancelled. Buy none of it.'
          else 'kept as it is.' end,
        null, 'trip.plan', null, ref,
        'agentdone:' || new.id || ':' || dec || ':' || coalesce(p -> 'agentChange' ->> 'decidedAt', p -> 'agentCancel' ->> 'decidedAt', ''));
    end if;
  exception when others then
    raise notice 'push (manager answer, order %): % (%)', new.id, sqlerrm, sqlstate;
  end;
  return null;
end $$;
-- trip.cash, delivery.checked, trip.difference.decided (0183).
create or replace function collection_trips_ow_push() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  sup text;
  stops integer := 1;
  rnd text := ow_trip_round(new.id);
  ref jsonb := jsonb_build_object('table', 'collection_trips', 'id', new.id, 'round', ow_trip_round(new.id));
  lead text;
  runner uuid;
  was uuid;
  who text;
  trip_w text;
  nlines int;
  lines jsonb := case when jsonb_typeof(new.lines) = 'array' then new.lines else '[]'::jsonb end;
  diff jsonb;
  supplied boolean := new.assigned_worker_id = '__supplier__';
  given numeric;
  paid numeric;
  short jsonb;
  first_line jsonb;
begin
  begin
    -- 0150: the runner a trip waits on is told, once per round; the runner it
    -- is taken from is told too, and so is the runner of a trip cancelled.
    if new.assigned_worker_id is not null and new.assigned_worker_id <> '__supplier__' then
      select s.user_id, s.name into runner, who from staff s where s.shop_id = new.shop_id and s.id = new.assigned_worker_id;
    end if;
    if tg_op = 'UPDATE' and old.assigned_worker_id is not null and old.assigned_worker_id <> '__supplier__' then
      select s.user_id into was from staff s where s.shop_id = new.shop_id and s.id = old.assigned_worker_id;
    end if;
    select s.name into sup from suppliers s where s.shop_id = new.shop_id and s.id = new.supplier_id;
    sup := coalesce(sup, 'the supplier');
    -- "Denis's trip", or "the trip" when nobody named rode it.
    trip_w := coalesce(nullif(split_part(btrim(coalesce(who, '')), ' ', 1), '') || '''s trip', 'the trip');
    if tg_op = 'UPDATE' and coalesce(new.voided, false) and not coalesce(old.voided, false)
       and coalesce(new.note, '') ilike 'cancelled%' and was is not null then
      perform ow_push(new.shop_id, 'trip.cancelled', 'A trip is cancelled', 'The trip to ' || sup || ' is off: its lines are back on To plan.',
        was, null, null, ref, 'tripcancel:' || new.id);
    end if;
  exception when others then
    raise notice 'push (trip %): % (%)', new.id, sqlerrm, sqlstate;
  end;
  if coalesce(new.voided, false) then return null; end if;
  begin
    if runner is not null and new.status = 'assigned'
       and (tg_op = 'INSERT' or old.assigned_worker_id is distinct from new.assigned_worker_id) then
      perform ow_push(new.shop_id, 'trip.sent', case when tg_op = 'INSERT' then 'A trip for you' else 'A trip is yours now' end,
        case when rnd <> new.id then 'A round, starting at ' || sup || ': open it to set off.' else 'To ' || sup || ': open it to set off.' end,
        runner, null, null, ref, 'tripsent:' || rnd || ':' || new.assigned_worker_id);
    end if;
    if tg_op = 'UPDATE' and was is not null and old.assigned_worker_id is distinct from new.assigned_worker_id then
      perform ow_push(new.shop_id, 'trip.taken', 'A trip went to someone else', 'The trip to ' || sup || ' is ' || coalesce(who, 'someone else') || '''s now.',
        was, null, null, ref, 'triptaken:' || new.id || ':' || old.assigned_worker_id);
    end if;
    -- Back at the yard (IM-25, IM-26): "Denis's trip is back at the yard · 3 lines".
    if new.status = 'collected' and (tg_op = 'INSERT' or old.status is distinct from 'collected') then
      if rnd <> new.id then
        select count(*), coalesce(sum(case when jsonb_typeof(c.lines) = 'array' then jsonb_array_length(c.lines) else 0 end), 0)::int
          into stops, nlines from collection_trips c
         where c.shop_id = new.shop_id and not coalesce(c.voided, false) and ow_trip_round(c.id) = rnd;
      else
        nlines := jsonb_array_length(lines);
      end if;
      lead := 'From ' || sup || case when stops > 1 then ' +' || (stops - 1) || ' · one round of ' || stops || ' stops' else '' end;
      perform ow_push(new.shop_id, 'trip.back', case when trip_w = 'the trip' then 'A trip' else trip_w end || ' is back at the yard · '
          || nlines || case when nlines = 1 then ' line' else ' lines' end,
        lead || ': check it in.',
        null, 'stock.receive', null, ref, 'tripback:' || rnd || ':store');
      -- 0196: the round's shop cash, once every stop that carried some is back; none for a trip with none.
      select sum(coalesce(c.cash_given, 0)), sum(ow_trip_paid(c)) into given, paid from collection_trips c
       where c.shop_id = new.shop_id and ow_trip_round(c.id) = rnd and ow_trip_is_cash(c);
      if coalesce(given, 0) + coalesce(paid, 0) > 0 and not exists (
           select 1 from collection_trips c where c.shop_id = new.shop_id and ow_trip_round(c.id) = rnd
              and not coalesce(c.voided, false) and coalesce(c.cash_given, 0) > 0 and c.status not in ('collected', 'confirmed')) then
        perform ow_tell(new.shop_id, 'trip.cash', coalesce(ow_first_word(who), 'The Buyer') || case
            when paid = 0 then ' · ' || ow_money(given) || ' cash back · not used'
            when given >= paid then ' is back · ' || ow_money(given - paid) || ' cash back'
            else ' is back · paid ' || ow_money(paid - given) || ' over what we gave' end,
          null, null, 'trip.cash', null, ref, 'tripback:' || rnd || ':cash');
      end if;
    end if;
    -- The yard's count unlike the Buyer's: "Musa's check-in of Denis's trip · 2 pc differ".
    select coalesce(jsonb_agg(jsonb_build_object('qty', abs(ow_num(l ->> 'yardQty') - coalesce(ow_num(l ->> 'gotQty'), 0)), 'unit', l -> 'unit')), '[]'::jsonb)
      into diff from jsonb_array_elements(lines) l
     where l ? 'yardQty' and ow_num(l ->> 'yardQty') is distinct from ow_num(l ->> 'gotQty');
    if new.yard_checked_at is not null and (tg_op = 'INSERT' or old.yard_checked_at is null) and jsonb_array_length(diff) > 0 then
      perform ow_push(new.shop_id, 'trip.difference',
        coalesce(ow_who(new.shop_id, new.yard_checked_by), 'The yard') || '''s check-in of ' || trip_w || ' · ' || ow_qty_words(diff, 'qty') || ' differ',
        'From ' || sup || ': decide what the shelf takes.',
        null, 'trip.difference', null, ref, 'tripdiff:' || new.id);
    end if;
    -- The Manager's answer, to whoever checked it in: "Ruth decided the 2 pc".
    if tg_op = 'UPDATE' and new.difference_accepted_at is not null and old.difference_accepted_at is null and new.yard_checked_by is not null then
      perform ow_push(new.shop_id, 'trip.difference.decided',
        coalesce(ow_who(new.shop_id, new.difference_accepted_by), 'The Manager') || ' decided the ' || ow_qty_words(diff, 'qty'),
        'From ' || sup || '.', new.yard_checked_by, null, null, ref, 'tripdiffdone:' || new.id);
    end if;
    -- 0196: paid for and never came: Accounts takes it off what we owe them ("Owino owes us 28,000 · PVC pipe, 1 short").
    if tg_op = 'UPDATE' and new.difference_accepted_at is not null and old.difference_accepted_at is null then
      select sum(round((ow_num(l ->> 'gotQty') - ow_num(l ->> 'yardQty')) * coalesce(ow_num(l ->> 'gotPrice'), ow_num(l ->> 'expectedPrice'), 0))),
             (jsonb_agg(l order by k))
        into given, short from jsonb_array_elements(lines) with ordinality as x(l, k)
       where l ? 'yardQty' and ow_num(l ->> 'yardQty') < coalesce(ow_num(l ->> 'gotQty'), 0);
      if coalesce(given, 0) > 0 then
        perform ow_tell(new.shop_id, 'trip.difference.decided', coalesce(ow_first_word(sup), sup) || ' owes us ' || ow_money(given) || ' · '
            || coalesce(short -> 0 ->> 'productName', 'goods') || ', ' || trim_scale(ow_num(short -> 0 ->> 'gotQty') - ow_num(short -> 0 ->> 'yardQty')) || ' short'
            || case when jsonb_array_length(short) > 1 then ' +' || (jsonb_array_length(short) - 1) || ' more' else '' end,
          null, null, 'bill.record', null, ref, 'tripdiffdone:' || new.id || ':accounts');
      end if;
    end if;
    -- Checked in: the Buyer ("Checked in · Denis's trip · 3 lines"); a supplier's own
    -- delivery: Sourcing, and Accounts for the delivery note ("Hima Cement · 100 bag came in").
    if new.status = 'confirmed' and (tg_op = 'INSERT' or old.status is distinct from 'confirmed') then
      if supplied then
        perform ow_push(new.shop_id, 'delivery.checked', sup || ' · ' || ow_qty_words(lines, 'yardQty') || ' came in', 'Checked in at the yard.',
          null, 'supplier.edit', null, ref, 'delivered:' || new.id || ':sourcing');
        -- 0196: "Bill to record · Nakawa · Cement 20 bags".
        first_line := lines -> 0;
        perform ow_tell(new.shop_id, 'delivery.checked', 'Bill to record · ' || coalesce(ow_first_word(sup), sup) || ' · ' || coalesce(first_line ->> 'productName', 'Goods') || ' '
            || ow_count_word(coalesce(ow_num(first_line ->> 'yardQty'), ow_num(first_line ->> 'qty')), first_line ->> 'unit')
            || case when jsonb_array_length(lines) > 1 then ' +' || (jsonb_array_length(lines) - 1) || ' more' else '' end,
          null, null, 'bill.record', null, ref, 'delivered:' || new.id || ':accounts');
      else
        perform ow_push(new.shop_id, 'trip.checked', 'Checked in · ' || trip_w || ' · ' || jsonb_array_length(lines)
            || case when jsonb_array_length(lines) = 1 then ' line' else ' lines' end,
          'From ' || sup || ' · ' || coalesce(ow_who(new.shop_id, new.yard_received_by), 'the yard') || ' checked it in.',
          null, 'trip.plan', null, ref, 'tripchecked:' || new.id);
      end if;
    end if;
  exception when others then
    raise notice 'push (trip %): % (%)', new.id, sqlerrm, sqlstate;
  end;
  return null;
end $$;
-- store.ask.decided to Accounts (0183).
create or replace function store_asks_ow_push() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p jsonb := coalesce(new.payload, '{}'::jsonb);
  who text := coalesce(nullif(split_part(btrim(coalesce(new.asked_by_name, '')), ' ', 1), ''), 'The Store');
  nm text := coalesce(nullif(btrim(coalesce(p ->> 'name', '')), ''), 'goods');
  what text := btrim(coalesce(p ->> 'qty', '') || ' ' || coalesce(p ->> 'unit', '') || ' ' || coalesce(p ->> 'name', 'goods'));
  ref jsonb := jsonb_build_object('table', 'store_asks', 'id', new.id);
  by_name text;
  t text;
begin
  begin
    if tg_op = 'INSERT' then
      if new.kind = 'restock' then
        perform ow_push(new.shop_id, 'store.restock',
          'We need more · ' || nm || coalesce(' · about ' || nullif(btrim(coalesce(p ->> 'qty', '') || ' ' || coalesce(p ->> 'unit', '')), ''), ''),
          who || ' asks'
            || case when jsonb_typeof(p -> 'shortFor') = 'array' and jsonb_array_length(p -> 'shortFor') > 0
                    then ' · ' || jsonb_array_length(p -> 'shortFor') || ' order' || case when jsonb_array_length(p -> 'shortFor') = 1 then '' else 's' end || ' short' else '' end
            || case when coalesce(p ->> 'when', '') = 'today' then ' · needed today' else '' end || '.',
          null, 'buy.restock', null, ref, 'storeask:' || new.id);
      elsif new.kind = 'extra' then
        perform ow_push(new.shop_id, 'store.extra', 'Not on the list · ' || nm || ' · keep it?',
          who || ' found ' || what || ' on the truck. Keep it, or send it back?',
          null, 'trip.difference', null, ref, 'storeask:' || new.id);
        if coalesce((p ->> 'newItem')::boolean, false) then
          perform ow_push(new.shop_id, 'store.new_item', 'A new item at the yard',
            who || ' checked in ' || what || ' · not on file yet. Add it to what we sell?',
            null, 'product.edit', null, ref, 'storeasknew:' || new.id);
        end if;
      elsif new.kind = 'handover' then
        perform ow_push(new.shop_id, 'store.handover', who || ' passed you the yard',
          case coalesce(jsonb_array_length(case when jsonb_typeof(p -> 'orders') = 'array' then p -> 'orders' end), 0)
            when 0 then 'Nothing half done.' when 1 then '1 half-done job moves to you.'
            else jsonb_array_length(p -> 'orders') || ' half-done jobs move to you.' end || ' Tap "I''ve got it".',
          ow_uuid(p ->> 'toUserId'), null, null, ref, 'storeask:' || new.id);
      elsif new.kind = 'close' then
        perform ow_push(new.shop_id, 'store.closed', 'The yard is closed',
          who || ' closed the yard · ' || coalesce(p ->> 'out', '0') || ' out · ' || coalesce(p ->> 'carries', '0') || ' carried over.',
          null, null, 'manager', ref, 'storeask:' || new.id);
      end if;
    elsif new.status is distinct from old.status and new.status in ('accepted', 'declined') and new.asked_by is not null then
      by_name := coalesce(ow_who(new.shop_id, new.decided_by),
                          case new.kind when 'restock' then 'The Buyer' when 'extra' then 'The Manager' else 'Your colleague' end);
      t := case new.kind when 'handover' then case when new.status = 'accepted' then by_name || ' has it' else by_name || ' can''t take the yard' end
                         when 'restock' then case when new.status = 'accepted' then 'On the restock list · next trip' else 'Not buying more yet' end
                         else by_name || case when new.status = 'accepted' then ': keep it' else ': send it back' end end;
      perform ow_push(new.shop_id, 'store.ask.decided', t,
        case when new.kind = 'handover' then by_name || case new.status when 'accepted' then ' tapped "I''ve got it".' else ' said no.' end
             else what end || coalesce(' · ' || new.note, ''),
        new.asked_by, null, null, ref, 'storeaskdone:' || new.id || ':' || new.status);
      -- Goods not on the list: the Buyer hears what happens to them, and Accounts pays for what is kept.
      if new.kind = 'extra' then
        perform ow_push(new.shop_id, 'store.ask.decided', t, what || ' · on the truck from your trip' || coalesce(' · ' || new.note, ''),
          null, 'trip.plan', null, ref, 'storeaskdone:' || new.id || ':' || new.status || ':buyer');
        if new.status = 'accepted' then
          -- 0196: "Bill to record · Kiseka · 2 Y12 rebar kept".
          perform ow_tell(new.shop_id, 'store.ask.decided', 'Bill to record · '
              || coalesce(ow_first_word((select s.name from suppliers s where s.shop_id = new.shop_id and s.id = coalesce(p ->> 'supplierId',
                   (select c.supplier_id from collection_trips c where c.shop_id = new.shop_id and c.id = coalesce(p ->> 'tripId', new.ref))))), 'a supplier')
              || ' · ' || btrim(coalesce(p ->> 'qty', '') || ' ' || nm) || ' kept',
            null, null, 'bill.record', null, ref, 'storeaskdone:' || new.id || ':accounts');
        end if;
      end if;
    end if;
  exception when others then
    raise notice 'push (store ask): % (%)', sqlerrm, sqlstate;
  end;
  return null;
end $$;
-- What is late or due by a day. A wage or rent nobody has written on yet counts from its month: this
-- one, and the last one for the first ten days after it.
create or replace function ow_pay_due(p_shop uuid, p_day date) returns table (kind text, id text, name text, amount numeric, due date)
language sql stable security definer set search_path = public as $$
  select 'supplier', pi.id::text, coalesce(nullif(pi.payload ->> 'supplierName', ''), 'A supplier'), ow_bill_total(pi.payload) - round(coalesce(ow_num(pi.payload ->> 'amountPaid'), 0)), left(pi.payload ->> 'dueDate', 10)::date
    from purchase_invoices pi
   where pi.shop_id = p_shop and coalesce(pi.payload ->> 'voided', '') <> 'true' and coalesce(pi.payload ->> 'dueDate', '') ~ '^\d{4}-\d{2}-\d{2}'
     and left(pi.payload ->> 'dueDate', 10) <= p_day::text and ow_bill_total(pi.payload) - round(coalesce(ow_num(pi.payload ->> 'amountPaid'), 0)) > 0
  union all
  select 'bonus', c.id::text, coalesce(a.name, 'An agent'), round(c.bonus_amount), (c.requested_at at time zone ow_shop_tz())::date
    from agent_commission_claims c left join agents a on a.shop_id = c.shop_id and a.id = c.agent_id
   where c.shop_id = p_shop and c.status = 'requested' and c.bonus_amount > 0
  union all
  select case d.kind when 'rent' then 'rent' else 'wages' end, d.id::text,
         coalesce(case d.kind when 'rent' then (select r.premises from rent_agreements r where r.shop_id = p_shop and r.id::text = d.ref_id) else (select s.name from staff s where s.shop_id = p_shop and s.id = d.ref_id) end, 'Removed'),
         round(d.amount) - round(d.paid), d.due_date
    from dues d where d.shop_id = p_shop and d.due_date <= p_day and round(coalesce(d.amount, 0)) > round(d.paid)
  union all
  select 'wages', s.id || ':' || m.period, coalesce(s.name, s.id), ow_wage_amount(s.pay_basis, s.pay_rate, null, null), m.ends
    from staff s, (select to_char(x, 'YYYY-MM') as period, (x + interval '1 month - 1 day')::date as ends
                     from unnest(array[date_trunc('month', p_day), date_trunc('month', p_day) - interval '1 month']) x) m
   where s.shop_id = p_shop and s.pay_rate > 0 and m.ends <= p_day and m.ends > p_day - 10
     and not exists (select 1 from dues d where d.shop_id = p_shop and d.kind = 'wage' and d.ref_id = s.id and d.period = m.period)
  union all
  select 'rent', r.id || ':' || m.period, coalesce(nullif(r.premises, ''), 'Rent'), round(r.amount), m.falls
    from rent_agreements r, lateral (select to_char(x, 'YYYY-MM') as period, (to_char(x, 'YYYY-MM-') || lpad(least(28, greatest(1, r.due_day))::text, 2, '0'))::date as falls
                     from unnest(array[date_trunc('month', p_day), date_trunc('month', p_day) - interval '1 month']) x) m
   where r.shop_id = p_shop and r.amount > 0 and m.falls <= p_day and (m.period = to_char(p_day, 'YYYY-MM') or m.falls > p_day - 10)
     and m.period >= left(r.start_month, 7) and (coalesce(r.end_month, '') = '' or m.period <= left(r.end_month, 7))
     and not exists (select 1 from dues d where d.shop_id = p_shop and d.kind = 'rent' and d.ref_id = r.id::text and d.period = m.period)
  union all
  select 'loan', l.id::text, l.lender, x.amount, x.due from loans l, lateral ow_loan_due(l, p_day) x where l.shop_id = p_shop $$;

-- 07:00: "3 to pay today · 2,344,000", one push, in place of one per bill the day before (0131).
create or replace function ow_push_pay_due() returns integer
language plpgsql security definer set search_path = public as $$
declare
  s record;
  d date := ow_today();
  k int;
  total numeric;
  n int := 0;
begin
  for s in select id from shops loop
    begin
      select count(*), sum(amount) into k, total from ow_pay_due(s.id, d);
      continue when k = 0;
      perform ow_tell(s.id, 'pay.due', k || ' to pay today · ' || ow_money(total), null, null, 'bill.pay', null, jsonb_build_object('table', 'pay_due', 'date', d), 'paydue:' || d);
      n := n + 1;
    exception when others then raise notice 'push (pay due, shop %): % (%)', s.id, sqlerrm, sqlstate;
    end;
  end loop;
  return n;
end $$;

-- 08:00: "Fri 16 Oct is not closed", for the first day with money on it since the last close, or an older one opened again.
create or replace function ow_push_day_open() returns integer
language plpgsql security definer set search_path = public as $$
declare
  s record;
  d date;
  shut date;
  n int := 0;
begin
  for s in select id from shops loop
    select max(date) into shut from cash_days where shop_id = s.id and closed_at is not null;
    -- A shop that never closed a day is asked for yesterday's kind of day, not for its whole past.
    select case when shut is null then max(t.date) else min(t.date) end into d from cash_txns t
     where t.shop_id = s.id and t.date < ow_today() and t.date > coalesce(shut, ow_today() - 8);
    d := least(d, (select min(c.date) from cash_days c where c.shop_id = s.id and c.reopened_at is not null and c.closed_at is null and c.date < ow_today()));
    continue when d is null;
    perform ow_tell(s.id, 'day.open', ow_day_word(d) || ' is not closed', 'Count the money and close it.', null, 'day.close', null,
      jsonb_build_object('table', 'cash_days', 'id', d, 'date', d), 'dayopen:' || d || ':' || ow_today());
    n := n + 1;
  end loop;
  return n;
end $$;

do $cron$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron is not switched on here, so the morning pushes are not scheduled. Switch it on (Database -> Extensions -> pg_cron) and run this file again. (%)', sqlerrm;
    return;
  end;
  begin
    perform cron.unschedule(j.jobid) from cron.job j where j.jobname in ('ow-bills-due', 'ow-pay-due', 'ow-day-open');
    perform cron.schedule('ow-pay-due', '0 4 * * *', 'select public.ow_push_pay_due()');
    perform cron.schedule('ow-day-open', '0 5 * * *', 'select public.ow_push_day_open()');
  exception when others then
    raise notice 'The morning pushes could not be scheduled: %', sqlerrm;
  end;
end $cron$;
drop function if exists ow_push_bills_due();

-- ---------------------------------------------------------------------
-- 17. Who may call what
-- ---------------------------------------------------------------------
do $rights$
declare
  f regprocedure;
begin
  -- Written by the apps: a signed-in login, judged inside.
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('receive_payment', 'counter_sale', 'ow_correct_payment', 'ow_settle_over', 'trip_cash_count', 'settle_agent',
              'keep_payment_ask', 'mark_sent', 'pay_refund', 'give_trip_cash', 'record_bill', 'pay_bills', 'book_money', 'mark_day_off', 'close_day', 'open_day_again',
              'set_opening_money', 'agent_cash_coming', 'void_with_money', 'cancel_order', 'raise_credit_note') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  -- The database's own: nobody calls these.
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('ow_key_seen', 'ow_key_keep', 'ow_need', 'ow_money_log', 'ow_tell', 'ow_taker', 'ow_customer_word', 'ow_day_stop', 'ow_book_lock',
              'ow_ref_free', 'ow_ref_put', 'ow_tell_paid', 'ow_ask_open', 'ow_ask_close', 'ow_corrected_words', 'ow_tell_corrected', 'ow_correct_loose', 'ow_refund_due', 'ow_refund_drop',
              'ow_settle_void_money', 'ow_trip_link', 'ow_due_row', 'ow_loan_due', 'ow_pay_one_bill', 'ow_with_buyer', 'ow_cash_position', 'ow_pay_due', 'ow_push_pay_due', 'ow_push_day_open') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $rights$;
revoke all on function apply_momo_payment(bigint) from public, anon, authenticated;
grant execute on function apply_momo_payment(bigint) to service_role;
