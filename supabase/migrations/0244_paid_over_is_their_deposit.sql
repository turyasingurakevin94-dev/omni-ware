-- 0244: what a customer paid over goes to their deposit by itself when the bill is made (LINEUP E-1-9, 2 Jan 2027).
-- #0782: paid 34,980, packed 1 of 2, billed 17,490. The bill owed 0 and the other 17,490 was in no deposit and on no
-- screen: the customer lost it unless someone asked Accounts to settle it. Now the moment an order is billed, what its
-- payments hold above the bill is the customer's deposit. Not when Sales has asked Accounts about the money (that ask
-- decides), not what waits as a refund, and not a walk-in's (nobody to keep it for: Sales' order says "to give back").
-- One function splits a payment (ow_split_over), for this and for Accounts' slide (ow_settle_over), which also takes it
-- from two payments when one is too small. In hand never changes: each receipt is split on its own day, in its account.
-- Safe to run twice. CHECK AFTERWARDS: select tgname from pg_trigger where tgname = 'saved_quotes_zz_over_kept'; → one row.
-- ROLLBACK: drop the trigger saved_quotes_zz_over_kept on saved_quotes; run ow_settle_over and cash_txns_accounts_guard again from 0197.

create or replace function ow_paid_over(p_shop_id uuid, q saved_quotes) returns numeric
language sql stable security definer set search_path = public as $$
  select greatest(0, round(coalesce(q.amount_paid, 0)) - round(ow_order_total(p_shop_id, q.payload, false))
    - (select coalesce(sum(r.amount), 0) from refunds_due r where r.shop_id = p_shop_id and r.order_id = q.id and r.paid_at is null));
$$;
revoke all on function ow_paid_over(uuid, saved_quotes) from public, anon, authenticated;

-- Takes p_amount off the order's payments, the newest first, and keeps it as a deposit or gives it back. Returns what it took:
-- less than asked means the payments did not hold it, and the caller decides.
create or replace function ow_split_over(p_shop_id uuid, p_order_id bigint, p_amount numeric, p_how text, p_by uuid) returns numeric
language plpgsql security definer set search_path = public as $$
declare
  q saved_quotes%rowtype;
  e jsonb;
  c cash_txns%rowtype;
  cid text;
  cname text;
  label text;
  rest numeric := p_amount;
  take numeric;
  takes jsonb := '{}'::jsonb;
begin
  select * into q from saved_quotes where shop_id = p_shop_id and id = p_order_id for update;
  cid := nullif(q.payload ->> 'customerId', '');
  label := '#' || lpad(q.id::text, 4, '0');
  select name into cname from customers where shop_id = p_shop_id and id = cid;
  perform set_config('ow.money_fix', 'on', true);
  for e in select x from jsonb_array_elements(case when jsonb_typeof(q.payload -> 'payments') = 'array' then q.payload -> 'payments' else '[]'::jsonb end) x
            where coalesce(x ->> 'cashTxnId', '') <> '' and ow_num(x ->> 'amount') > 0
            order by ow_num(x ->> 'id') desc nulls last loop
    exit when rest <= 0;
    select * into c from cash_txns where shop_id = p_shop_id and id = ow_num(e ->> 'cashTxnId')::bigint;
    continue when not found;
    take := least(rest, ow_num(e ->> 'amount'));
    perform set_config('ow.over_split', 'on', true);
    update cash_txns set amount = amount - take where shop_id = p_shop_id and id = c.id;
    takes := takes || jsonb_build_object(c.id::text, take);
    rest := rest - take;
    if p_how = 'deposit' then
      perform ow_deposit_in(p_shop_id, cid, take, c.account, 'Deposit — ' || coalesce(cname, cid) || ' · paid over on ' || label, c.date, c.time, p_by);
    else
      insert into cash_txns (id, shop_id, date, account, type, category, amount, description, time, quote_id, entered_by)
           values (ow_next_row_id(p_shop_id, 'row:cash_txn', 0), p_shop_id, c.date, c.account, 'receipt', 'Customer Payment', take, 'Paid over on ' || label || ' · given back', c.time, null, p_by);
      perform set_config('ow.over_split', '', true);
      insert into cash_txns (id, shop_id, date, account, type, category, amount, description, time, quote_id, entered_by)
           values (ow_next_row_id(p_shop_id, 'row:cash_txn', 0), p_shop_id, ow_today(), c.account, 'payment', 'Change given back', take,
                   'Change given back · paid over on ' || label, to_char(now() at time zone ow_shop_tz(), 'HH24:MI'), null, p_by);
    end if;
    perform set_config('ow.over_split', '', true);
  end loop;
  if p_amount > rest then
    update saved_quotes set amount_paid = coalesce(amount_paid, 0) - (p_amount - rest),
           payload = payload || jsonb_build_object('payments', (
             select jsonb_agg(case when takes ? coalesce(x ->> 'cashTxnId', '') then x || jsonb_build_object('amount', ow_num(x ->> 'amount') - (takes ->> (x ->> 'cashTxnId'))::numeric) else x end order by n)
               from jsonb_array_elements(q.payload -> 'payments') with ordinality as y(x, n)))
     where shop_id = p_shop_id and id = q.id;
  end if;
  perform set_config('ow.money_fix', '', true);
  return p_amount - rest;
end $$;
revoke all on function ow_split_over(uuid, bigint, numeric, text, uuid) from public, anon, authenticated;

create or replace function ow_settle_over(p_shop_id uuid, p_order_id bigint, p_how text, p_ask uuid default null, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  q saved_quotes%rowtype;
  over_amt numeric;
  cid text;
  label text;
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
  -- 0197: the same slide again gets its first answer; the ask must be open.
  res := ow_key_seen(p_shop_id, 'ow_settle_over', p_key);
  if res is not null then return res; end if;
  perform ow_ask_open(p_shop_id, p_ask);
  select * into q from saved_quotes where shop_id = p_shop_id and id = p_order_id for update;
  if not found then raise exception 'This order is no longer in the books.' using errcode = 'P0002'; end if;
  label := '#' || lpad(q.id::text, 4, '0');
  cid := nullif(q.payload ->> 'customerId', '');
  if p_how = 'deposit' and cid is null then raise exception 'Name the customer to keep a deposit.' using errcode = 'OWDEP'; end if;
  over_amt := ow_paid_over(p_shop_id, q);
  if not (over_amt > 0) then
    select coalesce(sum(r.amount), 0) into owed_back from refunds_due r where r.shop_id = p_shop_id and r.order_id = q.id and r.paid_at is null;
    if owed_back > 0 and owed_back >= round(coalesce(q.amount_paid, 0)) - round(ow_order_total(p_shop_id, q.payload, false)) and round(coalesce(q.amount_paid, 0)) > round(ow_order_total(p_shop_id, q.payload, false)) then
      raise exception 'The % is a refund due already: give it from there.', ow_money(owed_back) using errcode = '22023';
    end if;
    raise exception 'Nothing is paid over on this order.' using errcode = '22023';
  end if;
  if ow_split_over(p_shop_id, p_order_id, over_amt, p_how, uid) < over_amt then
    raise exception 'The payments on this order do not hold the %: correct the payments first.', over_amt using errcode = '22023';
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
revoke all on function ow_settle_over(uuid, bigint, text, uuid, text) from public, anon;
grant execute on function ow_settle_over(uuid, bigint, text, uuid, text) to authenticated;

-- 0197's guard on the cash book, with that one way past a closed day.
create or replace function cash_txns_accounts_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare accounts boolean;
begin
  -- 0244: a receipt split in two on its own day, in its own account (ow_split_over): a closed day's totals stand.
  if tg_op <> 'DELETE' and coalesce(current_setting('ow.over_split', true), '') = 'on' then return new; end if;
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
revoke all on function cash_txns_accounts_guard() from public, anon, authenticated;

-- The bill is made: what was paid over it is theirs. The books do it, not a person: a closed day's own total does not move.
create or replace function saved_quotes_over_kept() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  saved jsonb;
  over_amt numeric;
  uid uuid := auth.uid();
begin
  if nullif(new.payload ->> 'customerId', '') is null or coalesce(new.voided, false) then return null; end if;
  if not exists (select 1 from customers where shop_id = new.shop_id and id = new.payload ->> 'customerId') then return null; end if;
  if exists (select 1 from payment_asks a where a.shop_id = new.shop_id and a.quote_id = new.id and a.status = 'sent') then return null; end if;
  over_amt := ow_paid_over(new.shop_id, new);
  if not (over_amt > 0) then return null; end if;
  saved := ow_system_begin();
  over_amt := ow_split_over(new.shop_id, new.id, over_amt, 'deposit', uid);
  perform ow_system_end(saved);
  if over_amt > 0 then
    perform ow_log(new.shop_id, uid, new.payload -> 'invoicedBy' ->> 'byName', null, 'payment.edit',
      'Kept ' || ow_money(over_amt) || ' paid over on #' || lpad(new.id::text, 4, '0') || ' as a deposit', over_amt,
      jsonb_build_object('table', 'saved_quotes', 'id', new.id), jsonb_build_object('amountPaid', new.amount_paid), jsonb_build_object('how', 'deposit'));
  end if;
  return null;
end $$;
revoke all on function saved_quotes_over_kept() from public, anon, authenticated;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'saved_quotes_zz_over_kept' and tgrelid = 'public.saved_quotes'::regclass) then
    create trigger saved_quotes_zz_over_kept after update of invoiced on saved_quotes for each row
      when (new.invoiced and not coalesce(old.invoiced, false)) execute function saved_quotes_over_kept();
  end if;
end $$;
