-- 0198 — the Supplier app: the day it draws, what a supplier can say, and the
-- pushes both ways.
--
-- Kevin approved the Supplier canvas on 28 Dec 2026 (docs/canvas/supplier-agent/).
-- The contract is docs/spec/04-screens-supplier-data.md; the hand-offs, their
-- words and the disagreements they close (D1-D28) are docs/audit/supplier/
-- handover.md.
--
-- WHY. A supplier hears nothing today: an ask, a rider on the road, a payment
-- all reach them by phone or WhatsApp, and half of what they answer is lost
-- ("40 of 60" reaches the Buyer as Not found on every line). From here:
--
--   1. TABLES   supplier_push_subscriptions (their phones), push_outbox.to_supplier,
--               supplier_asks (what the Buyer asked, and when), supplier_questions
--               (Not right), collection_trips.ready, the one-time link on
--               supplier_accounts.
--   2. WORDS    small helpers: an item, a person of the shop, who hears.
--   3. ASKS     what is asked of one supplier now, over every order at once.
--   4. THE DAY  supplier_day: one read for the three tabs.
--   5. SAY      supplier_say: everything a supplier can say, once per key.
--   6. PUSHES   every hand-off of handover.md section 1, by trigger, so any app
--               that writes the shop's records tells the supplier.
--   7. SHOP     answer_supplier_question, decide_supplier_price, invite_supplier,
--               new_supplier_pin, suppliers_in_app.
--   8. SIGN-IN  supplier_open_who, supplier_open: the link opens the app.
--
-- WHAT A SUPPLIER NEVER GETS (S2): a customer, an order number, an agent, a
-- selling price, the shop's stock, another supplier, anything a person of the
-- shop typed as a note. Every reply below is built from named fields.
-- test/supplier-day-db.test.js seeds each of those and looks for them.
--
-- The supplier's functions are for the server's key alone: supplier-portal
-- checks the session, then calls them. A trigger here never stops the write it
-- follows.
--
-- REPLACES 0133's ow_push_supplier_answer (new words; no order number), 0194's
-- supplier_proposals_ow_push (kind supplier.proposal is now supplier.priced) and
-- 0184's push_outbox_ow_actions (a supplier's row brings its own button).
--
-- Needs 0120, 0132, 0133, 0174, 0184, 0194, 0197. Applied by hand. Safe to run
-- twice. Deploy push-send and supplier-portal after it: the push-send of before
-- marks a supplier's row sent to nobody, and nothing breaks.
--
-- CHECK AFTERWARDS:
--   select has_function_privilege('authenticated', 'supplier_day(uuid, text)', 'execute');   -- f
--   select tgname from pg_trigger where tgname ~ 'ow_supplier' order by 1;                   -- 7
--   select kind, title, body, to_supplier from push_outbox where to_supplier is not null order by id desc limit 10;
--
-- ROLLBACK:
--   drop trigger if exists saved_quotes_ow_supplier on saved_quotes;
--   drop trigger if exists collection_trips_ow_supplier on collection_trips;
--   drop trigger if exists prices_ow_supplier on prices;
--   drop trigger if exists sourcing_leads_ow_supplier on sourcing_leads;
--   drop trigger if exists purchase_invoices_ow_supplier on purchase_invoices;
--   drop trigger if exists store_asks_ow_supplier on store_asks;
--   drop trigger if exists supplier_accounts_ow_supplier on supplier_accounts;
--   drop trigger if exists supplier_sessions_joined on supplier_sessions;
--   drop trigger if exists supplier_sessions_ended on supplier_sessions;
--   drop trigger if exists supplier_proposals_decided on supplier_proposals;
--   drop trigger if exists supplier_proposals_ow_push on supplier_proposals;
--   then run 0133, 0194's supplier_proposals_ow_push and 0184's push_outbox_ow_actions again;
--   drop function if exists supplier_day(uuid, text), supplier_say(uuid, text, jsonb), supplier_open(text, text), supplier_open_who(text),
--     answer_supplier_question(bigint, boolean, numeric), decide_supplier_price(bigint, boolean), invite_supplier(uuid, text),
--     new_supplier_pin(uuid, text), suppliers_in_app(uuid), supplier_phones(uuid, text);
--   delete from push_outbox where to_supplier is not null;
--   (the new tables and columns can stay: nothing else reads them)
-- ---------------------------------------------------------------------

-- =====================================================================
-- 1. TABLES
-- =====================================================================

-- A supplier's phones: 0103 and 0110's agent_push_subscriptions, for suppliers.
-- supplier-portal writes the rows: a supplier has no login of ours.
create table if not exists supplier_push_subscriptions (
  id bigint generated always as identity primary key,
  shop_id uuid not null references shops(id) on delete cascade,
  supplier_id text not null,
  platform text not null default 'web' check (platform in ('web', 'android')),
  endpoint text unique,
  p256dh text,
  auth_key text,
  push_token text unique,
  app_build int,                                 -- as push_subscriptions.app_build (0184): 3 draws the answer button
  session_id bigint references supplier_sessions(id) on delete cascade,   -- signing out takes its pushes away
  created_at timestamptz not null default now(),
  foreign key (shop_id, supplier_id) references supplier_accounts(shop_id, supplier_id) on delete cascade deferrable initially deferred,
  constraint supplier_push_one_way check (
    (platform = 'web' and endpoint is not null and p256dh is not null and auth_key is not null)
    or (platform <> 'web' and push_token is not null))
);
create index if not exists supplier_push_subscriptions_idx on supplier_push_subscriptions(shop_id, supplier_id);
alter table supplier_push_subscriptions enable row level security;
revoke all on supplier_push_subscriptions from public, anon, authenticated;

-- merge_suppliers (0145) moves these one table at a time, so folding into a
-- supplier with no account broke 0132's keys half-way. They are checked at the
-- end of the write now.
alter table supplier_sessions alter constraint supplier_sessions_shop_id_supplier_id_fkey deferrable initially deferred;
alter table supplier_answers alter constraint supplier_answers_shop_id_supplier_id_fkey deferrable initially deferred;
alter table supplier_proposals alter constraint supplier_proposals_shop_id_supplier_id_fkey deferrable initially deferred;

-- One outbox for every push (0120): a row can now be for one supplier.
alter table push_outbox add column if not exists to_supplier text;
alter table push_outbox drop constraint if exists push_outbox_names_someone;
alter table push_outbox add constraint push_outbox_names_someone
  check (to_user is not null or to_task is not null or to_role is not null or to_supplier is not null);
create index if not exists push_outbox_supplier_idx on push_outbox(shop_id, to_supplier, created_at desc) where to_supplier is not null;

-- What the Buyer asked one supplier for on one order, as it was asked: only
-- these lines are shown to them (S5), and taking one back says Not needed.
-- asked_at is payload.supplierConfirms[..].askedAt, the same on every order of
-- one Ask; at is this database's clock. off_at: the Buyer has set off for it.
create table if not exists supplier_asks (
  id bigint generated always as identity primary key,
  shop_id uuid not null references shops(id) on delete cascade,
  supplier_id text not null,
  order_id bigint not null,
  asked_at bigint not null,
  at timestamptz not null default now(),
  asked_by uuid,
  again boolean not null default false,
  terms text not null default '',
  items jsonb not null default '[]'::jsonb,      -- [{id, qty}]
  off_at timestamptz
);
alter table supplier_asks add column if not exists off_trip text;   -- the trip that took it
create index if not exists supplier_asks_idx on supplier_asks(shop_id, supplier_id, order_id, id desc);
alter table supplier_asks enable row level security;
revoke all on supplier_asks from public, anon, authenticated;

-- "Not right": what, which one, why, and the answer. One open per thing (the
-- write holds the supplier's lock; no unique index, so merge_suppliers can
-- still fold two suppliers into one).
create table if not exists supplier_questions (
  id bigint generated always as identity primary key,
  shop_id uuid not null references shops(id) on delete cascade,
  supplier_id text not null,
  about text not null check (about in ('pickup', 'bill', 'payment', 'left')),
  ref text not null,
  why text not null check (why in ('how_many', 'how_much', 'price', 'pay_day', 'item', 'not_in_bank', 'taken_off', 'sold')),
  words text not null,                          -- "Bill 2207 · how many", as the shop reads it
  label text not null,                          -- "Bill 2207", as the answer names it
  task text not null check (task in ('supplier.confirm', 'bill.record')),
  was numeric,
  now numeric,
  at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'corrected', 'kept')),
  answered_at timestamptz,
  answered_by uuid
);
create index if not exists supplier_questions_idx on supplier_questions(shop_id, supplier_id, about, ref, id desc);
alter table supplier_questions enable row level security;
revoke all on supplier_questions from public, anon, authenticated;
grant select on supplier_questions to authenticated;
drop policy if exists "members see supplier questions" on supplier_questions;
create policy "members see supplier questions" on supplier_questions for select using (is_shop_member(shop_id));

-- What the supplier has ready for the Buyer: {at, lines: [{itemId, qty}]}.
alter table collection_trips add column if not exists ready jsonb;

-- The one-time link: only the code's hash is kept. It is used once, in 7 days.
alter table supplier_accounts add column if not exists open_hash text;
alter table supplier_accounts add column if not exists open_expires_at timestamptz;
alter table supplier_accounts add column if not exists open_used_at timestamptz;
alter table supplier_accounts add column if not exists invited_by uuid;
alter table supplier_accounts add column if not exists joined_at timestamptz;
create unique index if not exists supplier_accounts_open_uniq on supplier_accounts(open_hash) where open_hash is not null;
-- Whoever has signed in before has joined already.
update supplier_accounts a set joined_at = s.first
  from (select shop_id, supplier_id, min(started_at) as first from supplier_sessions group by 1, 2) s
 where s.shop_id = a.shop_id and s.supplier_id = a.supplier_id and a.joined_at is null;

-- =====================================================================
-- 2. WORDS
-- =====================================================================

create or replace function ow_sup_arr(p jsonb) returns jsonb
language sql immutable as $$ select case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end $$;

-- "Iron sheet G28": the item's name and which one of it.
create or replace function ow_sup_name(p_shop uuid, p_product text, p_variant text, p_said text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((
    select btrim(coalesce(p.name, '')) || coalesce(' ' || nullif((
        select string_agg(c.value, ' / ' order by c.ordinality)
          from jsonb_each_text(case when p_variant ~ '^\d{1,6}$' and jsonb_typeof(p.variants -> p_variant::int -> 'combo') = 'object'
                                    then p.variants -> p_variant::int -> 'combo' else '{}'::jsonb end) with ordinality c), ''), '')
      from products p where p.shop_id = p_shop and p.id = p_product and btrim(coalesce(p.name, '')) <> ''),
    nullif(btrim(coalesce(p_said, '')), ''), 'An item')
$$;
create or replace function ow_sup_id(p_product text, p_variant text, p_name text) returns text
language sql immutable as $$
  select case when coalesce(p_product, '') = '' then 'x' || left(md5(coalesce(p_name, '')), 10)
              when coalesce(p_variant, '') = '' then p_product else p_product || '::' || p_variant end $$;
create or replace function ow_sup_item(p_shop uuid, p_product text, p_variant text, p_said text, p_unit text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', ow_sup_id(p_product, p_variant, p_said), 'name', ow_sup_name(p_shop, p_product, p_variant, p_said), 'unit', coalesce(p_unit, '')) $$;

-- A person of the shop is a first name and their job (S12). Nobody named: who holds that job.
create or replace function ow_sup_who(p_shop uuid, p_user uuid, p_job text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('job', p_job, 'name', coalesce(ow_who(p_shop, p_user),
    (select ow_who(p_shop, m.user_id) from shop_members m
      where m.shop_id = p_shop and m.role = lower(p_job) and ow_who(p_shop, m.user_id) is not null order by m.created_at, m.user_id limit 1), 'The shop')) $$;
-- Who rides a trip.
create or replace function ow_sup_rider(t collection_trips) returns uuid
language sql stable security definer set search_path = public as $$
  select s.user_id from staff s where s.shop_id = t.shop_id and s.id = t.assigned_worker_id $$;
create or replace function ow_sup_rider_who(t collection_trips) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('name', ow_first_word(s.name), 'job', 'Buyer') from staff s
                    where s.shop_id = t.shop_id and s.id = t.assigned_worker_id and ow_first_word(s.name) is not null), ow_sup_who(t.shop_id, null, 'Buyer')) $$;

-- "Iron sheet G28 60 +1 more": the first of a list, and how many more.
create or replace function ow_sup_first(p text[]) returns text
language sql immutable as $$ select p[1] || case when array_length(p, 1) > 1 then ' +' || (array_length(p, 1) - 1) || ' more' else '' end $$;
create or replace function ow_sup_n(p numeric) returns text
language sql immutable as $$ select trim_scale(p)::text $$;
-- What a supplier types, and what old records hold: a figure we can use, or
-- null. Never NaN, never endless, never past what one item or one yard could be.
create or replace function ow_sup_price(v text) returns numeric
language sql immutable as $$ select case when ow_num(v) >= 0.5 and ow_num(v) <= 1000000000 then round(ow_num(v)) end $$;
create or replace function ow_sup_count(v text) returns numeric
language sql immutable as $$ select case when ow_num(v) >= 0 and ow_num(v) <= 10000000 then ow_num(v) end $$;
create or replace function ow_sup_big(v text) returns bigint
language sql immutable as $$ select case when abs(ow_num(v)) < 9000000000000000000 then ow_num(v)::bigint end $$;
create or replace function ow_sup_date(v text) returns date
language plpgsql stable as $$
begin
  if v !~ '^\d{4}-\d{2}-\d{2}' then return null; end if;
  return left(v, 10)::date;
exception when others then return null;
end $$;
create or replace function ow_sup_iso(p timestamptz) returns text
language sql immutable as $$ select to_char(p at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') $$;
create or replace function ow_sup_on(p timestamptz) returns date
language sql stable as $$ select (p at time zone ow_shop_tz())::date $$;

-- The price a proposal says: the one for many when that is what they changed.
create or replace function ow_sup_said(x supplier_proposals) returns numeric
language sql immutable as $$ select round(coalesce(ow_num(x.payload -> 'said' ->> 'price'), ow_num(x.payload ->> 'unitPrice'), ow_num(ow_sup_arr(x.payload -> 'lines') -> 0 ->> 'price'))) $$;

-- One push to one supplier, if they are in the app. The words are split at
-- their first " · ", as ow_tell does. p_ref: what the app opens (src/apps/supplier/
-- shell/pushes.ts: {ref} the ask as it stands or an item asked for, {id} a pickup, bill or payment, {about}
-- what a question was on), and {notice}, which stays here. Never an order.
create or replace function ow_push_supplier(p_shop uuid, p_supplier text, p_kind text, p_words text, p_ref jsonb, p_dedupe text, p_actions jsonb default null) returns void
language plpgsql security definer set search_path = public as $$
declare at int := position(' · ' in p_words);
begin
  if p_words is null or not exists (select 1 from supplier_accounts a where a.shop_id = p_shop and a.supplier_id = p_supplier and a.status = 'active') then return; end if;
  insert into push_outbox (shop_id, kind, title, body, to_supplier, from_user, ref, dedupe, actions)
       values (p_shop, p_kind, left(case when at > 0 then left(p_words, at - 1) else p_words end, 120), left(case when at > 0 then substr(p_words, at + 3) else '' end, 400),
               p_supplier, auth.uid(), p_ref, p_dedupe, p_actions)
  on conflict (shop_id, dedupe) where dedupe is not null do nothing;
exception when others then
  raise notice 'push_outbox (supplier): % (%)', sqlerrm, sqlstate;
end $$;

-- 0184's, but a supplier's row keeps the button it came with.
create or replace function push_outbox_ow_actions() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.to_supplier is not null then return new; end if;
  begin
    new.actions := ow_push_actions(new.shop_id, new.kind, new.to_task, new.ref);
  exception when others then
    raise notice 'push actions (%): % (%)', new.kind, sqlerrm, sqlstate;
    new.actions := null;
  end;
  return new;
end $$;

-- What a supplier said, to the shop: "Namanve Sheets · Yes · all 2".
create or replace function ow_sup_tell(p_shop uuid, p_supplier text, p_kind text, p_words text, p_user uuid, p_task text, p_ref jsonb, p_dedupe text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform ow_tell(p_shop, p_kind, coalesce((select nullif(btrim(s.name), '') from suppliers s where s.shop_id = p_shop and s.id = p_supplier), 'A supplier') || ' · ' || p_words,
    null, p_user, case when p_user is null then p_task end, null, p_ref || jsonb_build_object('supplier', p_supplier, 'supplierId', p_supplier), p_dedupe);
end $$;

-- =====================================================================
-- 3. ASKS: what the Buyer has asked one supplier for
-- =====================================================================

-- One supplier's lines on an order: what it is, how many, what the shop pays.
create or replace function ow_sup_lines(p_shop uuid, p_payload jsonb, p_supplier text)
returns table (ord bigint, line_id text, id text, name text, unit text, qty numeric, price numeric)
language sql stable security definer set search_path = public as $$
  select o, e ->> 'lineId', ow_sup_id(e ->> 'productId', e ->> 'variantIdx', e ->> 'productName'), ow_sup_name(p_shop, e ->> 'productId', e ->> 'variantIdx', e ->> 'productName'),
         coalesce(e ->> 'unit', ''), trim_scale(coalesce(ow_num(e ->> 'qty'), 0)), round(coalesce(ow_num(e ->> 'price'), 0))
    from jsonb_array_elements(ow_sup_arr(p_payload -> 'items')) with ordinality x(e, o)
   where jsonb_typeof(e) = 'object' and e ->> 'supplierId' = p_supplier $$;

-- Is this order still being bought? Never one cancelled, voided or a test.
create or replace function ow_sup_live(q saved_quotes) returns boolean
language sql immutable as $$
  select not coalesce(q.voided, false) and not coalesce(q.qa, false) and q.status in ('draft', 'awaiting_goods') and nullif(q.payload ->> 'cancelledAt', '') is null $$;

-- Every order asked about and not set off for: the lines asked (never more than
-- was asked), and the last answer to them. shut: the Buyer wrote "Not found"
-- himself, so nothing is asked any more.
create or replace function ow_sup_asked(p_shop uuid, p_supplier text)
returns table (order_id bigint, asked_at bigint, at timestamptz, asker uuid, again boolean, terms text, lines jsonb, ans_at timestamptz, ans jsonb, shut boolean)
language plpgsql stable security definer set search_path = public as $$
declare
  r record;
  a supplier_answers%rowtype;
  rec jsonb;
  cur text;
begin
  for r in select distinct on (k.order_id) k.*, q.payload from supplier_asks k join saved_quotes q on q.shop_id = k.shop_id and q.id = k.order_id
            where k.shop_id = p_shop and k.supplier_id = p_supplier and ow_sup_live(q) order by k.order_id, k.id desc loop
    continue when r.off_at is not null;
    select coalesce(jsonb_agg(jsonb_build_object('lineId', x.line_id, 'id', x.id, 'name', x.name, 'unit', x.unit, 'qty', x.n, 'price', x.price) order by x.ord), '[]'::jsonb) into lines
      from (select l.*, least(l.qty, ow_num(i ->> 'qty') - (sum(l.qty) over (partition by l.id order by l.ord) - l.qty)) as n
              from ow_sup_lines(p_shop, r.payload, p_supplier) l join jsonb_array_elements(r.items) i on i ->> 'id' = l.id) x where x.n > 0;
    continue when jsonb_array_length(lines) = 0;
    cur := ow_supplier_terms(r.payload -> 'items', p_supplier);
    -- The answer counts for the order as it stands only when it stands as asked.
    terms := case when not exists (
        select 1 from (select l.id, sum(l.qty) as n from ow_sup_lines(p_shop, r.payload, p_supplier) l group by 1) c
          full join jsonb_array_elements(r.items) i on i ->> 'id' = c.id where c.n is distinct from ow_num(i ->> 'qty')) then cur else r.terms end;
    rec := coalesce(r.payload -> 'supplierConfirms' -> p_supplier, '{}'::jsonb);
    order_id := r.order_id; asked_at := r.asked_at; at := r.at; asker := r.asked_by; again := r.again; shut := false; ans := null; ans_at := null;
    select * into a from supplier_answers s where s.shop_id = p_shop and s.supplier_id = p_supplier and s.order_id = r.order_id and s.at >= r.at order by s.id desc limit 1;
    if a.id is not null then
      ans_at := a.at;
      select jsonb_agg(l || jsonb_build_object('have', case a.state when 'confirmed' then ow_num(l ->> 'qty') when 'none' then 0
                 else coalesce(ow_num(c ->> 'have'), ow_num(l ->> 'qty')) end, 'said', coalesce(ow_num(c ->> 'price'), ow_num(l ->> 'price')))) into ans
        from jsonb_array_elements(lines) l left join jsonb_array_elements(ow_sup_arr(a.changes)) c on c ->> 'lineId' = l ->> 'lineId';
    elsif rec ->> 'state' = 'confirmed' and rec ->> 'terms' = cur then
      ans_at := coalesce(ow_ts(rec ->> 'at'), r.at);
      select jsonb_agg(l || jsonb_build_object('have', l -> 'qty', 'said', l -> 'price')) into ans from jsonb_array_elements(lines) l;
    elsif rec ->> 'state' = 'problem' then shut := true;
    end if;
    return next;
  end loop;
end $$;

-- The orders of the ask they see: every one not answered yet, else those of the
-- last Ask, answered, until the Buyer sets off (S7).
create or replace function ow_sup_ask_orders(p_shop uuid, p_supplier text)
returns table (order_id bigint, asked_at bigint, at timestamptz, asker uuid, again boolean, terms text, lines jsonb, ans_at timestamptz, ans jsonb)
language sql stable security definer set search_path = public as $$
  with a as (select * from ow_sup_asked(p_shop, p_supplier) x where not x.shut), open as (select * from a where a.ans is null)
  select a.order_id, a.asked_at, a.at, a.asker, a.again, a.terms, a.lines, a.ans_at, a.ans from a
   where case when exists (select 1 from open) then a.ans is null
              else a.asked_at = (select max(z.asked_at) from a z) and a.at > now() - interval '14 days' end $$;

-- What was shown, as one word: an answer to anything else is refused as changed (S10).
create or replace function ow_sup_ref(p_at bigint, p_lines text[]) returns text
language sql immutable as $$ select md5(p_at || '|' || (select string_agg(x, '|' order by x collate "C") from unnest(p_lines) x)) $$;

create or replace function ow_sup_ask(p_shop uuid, p_supplier text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o record; lines jsonb; said jsonb; shown text[];
begin
  select count(*) as n, max(x.asked_at) as asked_at, max(x.at) as at, bool_and(x.again) as again, max(x.ans_at) as ans_at, bool_and(x.ans is not null) as answered,
         (array_agg(x.asker order by x.at desc) filter (where x.asker is not null))[1] as asker into o from ow_sup_ask_orders(p_shop, p_supplier) x;
  if o.n = 0 then return null; end if;
  -- One item once, with its quantities added, in the order first asked. Two
  -- orders at two prices are two lines, so the total they say yes to is the one
  -- recorded: the first keeps the item's id, the next is id@price.
  select jsonb_agg(jsonb_build_object('item', jsonb_build_object('id', y.key, 'name', y.name, 'unit', y.unit), 'qty', y.qty, 'price', y.price) order by y.k),
         jsonb_agg(jsonb_build_object('itemId', y.key, 'have', y.have, 'price', y.said) order by y.k), array_agg(y.id || ':' || ow_sup_n(y.qty) || ':' || y.price) into lines, said, shown
    from (select g.*, case when row_number() over (partition by g.id order by g.k) = 1 then g.id else g.id || '@' || g.price end as key
            from (select l ->> 'id' as id, ow_num(l ->> 'price') as price, min(l ->> 'name') as name, min(l ->> 'unit') as unit, sum(ow_num(l ->> 'qty')) as qty,
                         sum(ow_num(l ->> 'have')) as have, coalesce(max(ow_num(l ->> 'said')) filter (where ow_num(l ->> 'have') > 0), ow_num(l ->> 'price')) as said, min(x.order_id * 1000 + n) as k
                    from ow_sup_ask_orders(p_shop, p_supplier) x, jsonb_array_elements(coalesce(x.ans, x.lines)) with ordinality e(l, n) group by l ->> 'id', ow_num(l ->> 'price'), l ->> 'price') g) y;
  return jsonb_build_object('ref', ow_sup_ref(o.asked_at, shown), 'by', ow_sup_who(p_shop, o.asker, 'Buyer'), 'at', ow_sup_iso(o.at), 'again', o.again, 'lines', lines)
      -- Before the trip only their terms can say it: days to pay is later, none is cash. Not on file: not said.
      || coalesce((select jsonb_build_object('pays', case when s.terms_days > 0 then 'later' else 'cash' end) from suppliers s where s.shop_id = p_shop and s.id = p_supplier and s.terms_days is not null), '{}'::jsonb)
      || case when o.answered then jsonb_build_object('answered', jsonb_build_object('at', ow_sup_iso(o.ans_at), 'canChange', true, 'lines', said)) else '{}'::jsonb end;
end $$;

-- Sourcing's prices to check: the rows asked about (prices.last_asked_at) and not answered.
create or replace function ow_sup_price_ask(p_shop uuid, p_supplier text) returns jsonb
language sql stable security definer set search_path = public as $$
  with r as (select p.id, p.last_asked_at, round(ow_price_row_cost(p.tiers, p.retail, p.wholesale)) as price, ow_sup_item(p_shop, p.product_id, p.variant_idx, null, p.unit) as item, greatest(0, ow_today() - coalesce(p.date, ow_today())) as age
               from prices p where p.shop_id = p_shop and p.supplier_id = p_supplier and p.last_asked_at is not null)
  select case when count(*) = 0 then null else jsonb_build_object(
      'ref', md5(string_agg(r.id || ':' || r.price || ':' || r.last_asked_at, '|' order by r.id)), 'by', ow_sup_who(p_shop, null, 'Sourcing'), 'at', ow_sup_iso(max(r.last_asked_at)),
      'overDays', coalesce(nullif(ow_num((select a.presets -> 'priceReview' ->> 'staleDays' from app_settings a where a.shop_id = p_shop)), 0), 30),
      'lines', jsonb_agg(jsonb_build_object('priceId', r.id, 'item', r.item, 'price', r.price, 'age', r.age) order by r.id)) end
    from r where r.price > 0 $$;

-- One supplier's place on Sourcing's searches (sourcing_leads.candidates[]).
create or replace function ow_sup_leads(p_shop uuid, p_supplier text)
returns table (id text, name text, unit text, qty numeric, asked timestamptz, price numeric, no boolean, own boolean, quoted timestamptz, status text, shut boolean)
language sql stable security definer set search_path = public as $$
  select l.id, coalesce(nullif(btrim(l.name), ''), 'An item'),
         coalesce(nullif(c ->> 'unit', ''), (select nullif(r ->> 'unit', '') from jsonb_array_elements(ow_sup_arr(l.requests)) r where nullif(r ->> 'unit', '') is not null limit 1), ''),
         coalesce((select sum(ow_num(r ->> 'qty')) from jsonb_array_elements(ow_sup_arr(l.requests)) r where coalesce(r ->> 'withdrawn', 'false') = 'false'), 0),
         ow_ts(c ->> 'askedAt'), round(ow_num(ow_sup_arr(c -> 'tiers') -> 0 ->> 'price')), coalesce(c ->> 'noStock', '') = 'true', c ->> 'via' = 'supplier', ow_ts(c ->> 'quotedAt'),
         l.status, coalesce(l.voided, false) or l.status = 'listed'
    from sourcing_leads l, jsonb_array_elements(ow_sup_arr(l.candidates)) c
   where l.shop_id = p_shop and c ->> 'supplierId' = p_supplier and coalesce(c ->> 'kind', '') = '' $$;

-- =====================================================================
-- 4. THE DAY
-- =====================================================================

create or replace function ow_sup_question(p_shop uuid, p_supplier text, p_about text, p_ref text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('question', jsonb_strip_nulls(jsonb_build_object('id', x.id, 'with', ow_sup_who(p_shop, x.answered_by, case x.task when 'bill.record' then 'Accounts' else 'Buyer' end),
           'why', x.why, 'at', ow_sup_iso(x.at), 'answer', nullif(x.status, 'open'), 'was', x.was, 'now', x.now)))
    from (select * from supplier_questions z where z.shop_id = p_shop and z.supplier_id = p_supplier and z.about = p_about and z.ref = p_ref order by z.id desc limit 1) x
   where x.status = 'open' or x.answered_at > now() - interval '14 days' $$;

-- A trip's lines by item: asked, what they say is ready, what the Buyer took, what the yard counted.
-- An item asked at two prices is two lines here too, with the ask's own ids.
drop function if exists ow_sup_trip_lines(collection_trips);
create or replace function ow_sup_trip_lines(t collection_trips)
returns table (k bigint, item jsonb, name text, asked numeric, ready numeric, got numeric, yard numeric, price numeric, worth numeric)
language sql stable security definer set search_path = public as $$
  select y.k, y.i || jsonb_build_object('id', y.key), y.i ->> 'name', y.asked, (select ow_num(r ->> 'qty') from jsonb_array_elements(ow_sup_arr(t.ready -> 'lines')) r where r ->> 'itemId' = y.key limit 1),
         y.got, y.yard, y.price, y.worth
    from (select g.*, case when row_number() over (partition by g.id order by g.k) = 1 then g.id else g.id || '@' || g.ep end as key
            from (select i ->> 'id' as id, e.ep, min(n) as k, min(i::text)::jsonb as i, sum(coalesce(ow_num(l ->> 'qty'), 0)) as asked, sum(ow_num(l ->> 'gotQty')) as got, sum(ow_num(l ->> 'yardQty')) as yard,
                         round(max(e.p)) as price, round(sum(coalesce(ow_num(l ->> 'gotQty'), 0) * e.p)) as worth
                    from jsonb_array_elements(ow_sup_arr(t.lines)) with ordinality x(l, n), lateral ow_sup_item(t.shop_id, l ->> 'productId', l ->> 'variantIdx', l ->> 'productName', l ->> 'unit') i,
                         lateral (select round(coalesce(ow_num(l ->> 'expectedPrice'), 0)) as ep, coalesce(nullif(ow_num(l ->> 'gotPrice'), 0), ow_num(l ->> 'expectedPrice'), 0) as p) e
                   group by i ->> 'id', e.ep) g) y $$;
-- Taken: handed in, or paid for at the stall (pay.amount written as the Buyer leaves it).
create or replace function ow_sup_taken(t collection_trips) returns timestamptz
language sql stable as $$
  select case when t.status in ('collected', 'confirmed') or ow_num(t.pay ->> 'amount') is not null then coalesce(ow_ts(t.pay ->> 'at'), t.collected_at, t.confirmed_at, now()) end $$;

create or replace function ow_sup_pickup(p_shop uuid, p_supplier text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  t collection_trips%rowtype;
  taken timestamptz;
  yes timestamptz;
  paid numeric;
begin
  select * into t from collection_trips c
   where c.shop_id = p_shop and c.supplier_id = p_supplier and not coalesce(c.voided, false) and coalesce(c.assigned_worker_id, '') <> '__supplier__'
     and (c.status = 'collecting' or (c.status in ('collected', 'confirmed') and ow_sup_on(greatest(ow_sup_taken(c), c.yard_checked_at)) = ow_today()))
   order by c.status = 'collecting' desc, coalesce(c.yard_checked_at, c.collected_at, c.created_at) desc limit 1;
  if t.id is null then return null; end if;
  taken := ow_sup_taken(t);
  paid := case when taken is not null then ow_trip_paid(t) end;
  select max(a.at) into yes from supplier_answers a where a.shop_id = p_shop and a.supplier_id = p_supplier
     and a.order_id in (select ow_num(l ->> 'orderId') from jsonb_array_elements(ow_sup_arr(t.lines)) l);
  return jsonb_build_object('id', t.id, 'by', ow_sup_rider_who(t),
      'steps', jsonb_strip_nulls(jsonb_build_object('yes', ow_sup_iso(coalesce(yes, t.created_at)), 'coming', ow_sup_iso(coalesce(t.accepted_at, t.assigned_at, t.created_at)),
        'ready', ow_sup_iso(ow_ts(t.ready ->> 'at')), 'collected', ow_sup_iso(taken), 'checkedIn', case when t.status = 'confirmed' then ow_sup_iso(coalesce(t.yard_checked_at, t.confirmed_at)) end)),
      'pays', case when coalesce(t.cash_given, 0) > 0 or paid > 0 then 'cash' else 'later' end,
      'lines', (select coalesce(jsonb_agg(jsonb_build_object('item', l.item, 'asked', l.asked, 'price', l.price) || jsonb_strip_nulls(jsonb_build_object('ready', l.ready,
                  'collected', case when taken is not null then coalesce(l.got, 0) end, 'checkedIn', case when t.status = 'confirmed' then l.yard end)) order by l.k), '[]'::jsonb) from ow_sup_trip_lines(t) l))
    || case when t.status = 'confirmed' then jsonb_build_object('checkedBy', ow_sup_who(p_shop, t.yard_checked_by, 'Store')) else '{}'::jsonb end
    || case when paid > 0 then jsonb_build_object('paid', jsonb_build_object('amount', paid, 'how', 'Cash', 'at', ow_sup_iso(taken))) else '{}'::jsonb end
    || coalesce(ow_sup_question(p_shop, p_supplier, 'pickup', t.id), '{}'::jsonb);
end $$;

-- Our own number for a bill has no "PINV-" for them; the number on their paper comes first (D21).
create or replace function ow_sup_bill_no(b purchase_invoices) returns text
language sql immutable as $$ select coalesce(nullif(btrim(b.payload ->> 'supplierRef'), ''), lpad(b.id::text, greatest(4, length(b.id::text)), '0')) $$;
create or replace function ow_sup_due(b purchase_invoices) returns date
language sql stable security definer set search_path = public as $$
  select coalesce(ow_sup_date(b.payload ->> 'dueDate'),
                  b.date + (select s.terms_days from suppliers s where s.shop_id = b.shop_id and s.id = b.payload ->> 'supplierId')) $$;
create or replace function ow_sup_goods(p_shop uuid, p_items jsonb)
returns table (k bigint, item jsonb, qty numeric, price numeric)
language sql stable security definer set search_path = public as $$
  select n, ow_sup_item(p_shop, i ->> 'productId', i ->> 'variantIdx', i ->> 'productName', i ->> 'unit'), trim_scale(coalesce(ow_num(i ->> 'qty'), 0)), round(coalesce(ow_num(i ->> 'price'), 0))
    from jsonb_array_elements(ow_sup_arr(p_items)) with ordinality x(i, n) $$;
-- "1 PVC pipe never came", from the lines the shop took off; nothing anybody typed.
create or replace function ow_sup_never_came(b purchase_invoices) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(ow_sup_first((select array_agg(ow_sup_n(g.qty) || ' ' || (g.item ->> 'name') order by g.k) from ow_sup_goods(b.shop_id, b.payload -> 'owedLines') g where g.qty > 0)), 'Goods') || ' never came' $$;

-- Every payment to them: on a bill, on goods left with the shop, and cash at the stall.
create or replace function ow_sup_payments(p_shop uuid, p_supplier text)
returns table (id text, bill_id bigint, bill_no text, amount numeric, day date, at timestamptz, how text, txn text, by jsonb, what text)
language sql stable security definer set search_path = public as $$
  select b.id || ':' || coalesce('c' || nullif(e ->> 'cashTxnId', ''), n::text), case when g.left_goods then null else b.id end, case when g.left_goods then null else ow_sup_bill_no(b) end,
         round(ow_num(e ->> 'amount')), coalesce(c.date, ow_sup_date(e ->> 'date'), b.date),
         case when c.time ~ '^([01]\d|2[0-3]):[0-5]\d' then (c.date + left(c.time, 5)::time) at time zone ow_shop_tz() end,
         initcap(ow_account_word(coalesce(c.account, e ->> 'account'))),
         case when ow_account_word(coalesce(c.account, e ->> 'account')) <> 'cash' then coalesce(nullif(btrim(e ->> 'ref'), ''), nullif(btrim(c.ref), '')) end,
         ow_sup_who(p_shop, ow_uuid(c.entered_by), 'Accounts'),
         coalesce((select ow_sup_first(array_agg((x.item ->> 'name') || ' · ' || ow_sup_n(x.qty) || case when g.left_goods then ' sold' else '' end order by x.k))
                     from ow_sup_goods(p_shop, b.payload -> 'items') x where x.qty > 0 and x.price > 0 and x.item ->> 'id' not like 'x%'), 'Bill ' || ow_sup_bill_no(b))
    from purchase_invoices b cross join lateral (select b.payload ->> 'consignSettlement' = 'true' as left_goods) g0
         cross join lateral (select coalesce(g0.left_goods, false) as left_goods) g,
         jsonb_array_elements(ow_sup_arr(b.payload -> 'payments')) with ordinality p(e, n) left join cash_txns c on c.shop_id = p_shop and c.id = ow_num(e ->> 'cashTxnId')
   where b.shop_id = p_shop and b.payload ->> 'supplierId' = p_supplier and coalesce(b.payload ->> 'voided', '') <> 'true'
     and coalesce(e ->> 'tripId', '') = '' and coalesce(e ->> 'via', '') <> 'trip' and ow_num(e ->> 'amount') > 0
  union all
  select 'trip:' || t.id, null, null, ow_trip_paid(t), ow_sup_on(ow_sup_taken(t)), ow_sup_taken(t), 'Cash', null, ow_sup_rider_who(t),
         (select ow_sup_first(array_agg(l.name || ' · ' || ow_sup_n(l.got) order by l.k)) from ow_sup_trip_lines(t) l where l.got > 0)
    from collection_trips t
   where t.shop_id = p_shop and t.supplier_id = p_supplier and not coalesce(t.voided, false) and coalesce(t.assigned_worker_id, '') <> '__supplier__'
     and ow_sup_taken(t) is not null and ow_trip_paid(t) > 0 $$;

-- Goods of theirs left with the shop: what came, what sold since they were last
-- settled, and what that comes to (pay_bills' rule, 0197).
create or replace function ow_sup_left(p_shop uuid, p_supplier text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare items jsonb; due numeric;
begin
  with sold as (
      select it ->> 'productId' as pid, coalesce(it ->> 'variantIdx', '') as v, min(it ->> 'productName') as nm, min(it ->> 'unit') as unit, coalesce(ow_num(lot ->> 'cost'), 0) as cost, sum(coalesce(ow_num(lot ->> 'qty'), 0)) as qty
        from saved_quotes q, jsonb_array_elements(ow_sup_arr(q.payload -> 'items')) it, jsonb_array_elements(ow_sup_arr(it -> '_stockLots')) lot
       where q.shop_id = p_shop and q.invoiced and not coalesce(q.voided, false) and lot ->> 'consign' = p_supplier group by 1, 2, 5),
    settled as (select b.*, row_number() over (order by b.id desc) as nth from purchase_invoices b
                 where b.shop_id = p_shop and b.payload ->> 'supplierId' = p_supplier and b.payload ->> 'consignSettlement' = 'true' and coalesce(b.payload ->> 'voided', '') <> 'true'),
    -- The last settlement lists everything sold until then.
    before as (select i ->> 'productId' as pid, coalesce(i ->> 'variantIdx', '') as v, coalesce(ow_num(i ->> 'price'), 0) as cost, sum(ow_num(i ->> 'qty')) as qty
                 from settled s, jsonb_array_elements(ow_sup_arr(s.payload -> 'items')) i where s.nth = 1 and i ->> 'productId' is not null group by 1, 2, 3),
    shelf as (select split_part(l.key, '::', 1) as pid, split_part(l.key, '::', 2) as v, coalesce(l.cost, 0) as cost, sum(l.qty) as qty
                from stock_lots l where l.shop_id = p_shop and l.consign = p_supplier and l.qty > 0 group by 1, 2, 3),
    rows as (select coalesce(h.pid, s.pid) as pid, coalesce(h.v, s.v) as v, coalesce(h.cost, s.cost) as cost, s.nm, s.unit, coalesce(h.qty, 0) as here, greatest(0, coalesce(s.qty, 0) - coalesce(b.qty, 0)) as gone
               from shelf h full join sold s on s.pid = h.pid and s.v = h.v and s.cost = h.cost
                    left join before b on b.pid = coalesce(h.pid, s.pid) and b.v = coalesce(h.v, s.v) and b.cost = coalesce(h.cost, s.cost))
  select jsonb_agg(jsonb_build_object('item', ow_sup_item(p_shop, r.pid, r.v, r.nm, coalesce(nullif(r.unit, ''), (select p.unit from prices p where p.shop_id = p_shop and p.supplier_id = p_supplier and p.product_id = r.pid limit 1), '')),
           'came', trim_scale(r.here + r.gone), 'sold', trim_scale(r.gone), 'price', round(r.cost),
           'since', to_char(coalesce((select min(g.date) from stock_log g where g.shop_id = p_shop and g.key = ow_sup_id(r.pid, r.v, '') and g.type = 'restock' and g.supplier_id = p_supplier),
                                     (select max(g.date) from stock_log g where g.shop_id = p_shop and g.key = ow_sup_id(r.pid, r.v, '') and g.type = 'restock'), ow_today()), 'YYYY-MM-DD'),
           'countedOn', (select to_char(max(g.date), 'YYYY-MM-DD') from stock_log g where g.shop_id = p_shop and g.key = ow_sup_id(r.pid, r.v, '') and g.type = 'count'))
             || coalesce((select jsonb_build_object('countedBy', ow_sup_who(p_shop, c.counted_by, 'Store')) from stock_counts c where c.shop_id = p_shop and c.status = 'accepted'
                 and exists (select 1 from jsonb_array_elements(ow_sup_arr(c.lines)) l where l ->> 'productId' = r.pid and coalesce(l ->> 'variantIdx', '') = r.v) order by c.created_at desc limit 1), '{}'::jsonb) order by r.nm, r.pid, r.cost),
         greatest(0, round(coalesce((select sum(s.qty * s.cost) from sold s), 0)) - coalesce((select sum(ow_bill_total(s.payload)) from settled s), 0))
           + coalesce((select sum(greatest(0, ow_bill_total(s.payload) - round(coalesce(ow_num(s.payload ->> 'amountPaid'), 0)))) from settled s), 0)
    into items, due from rows r where r.here + r.gone > 0;
  if items is null and coalesce(due, 0) = 0 then return null; end if;
  -- No day is agreed for these in the books, so none is said.
  return jsonb_build_object('items', coalesce(items, '[]'::jsonb), 'due', coalesce(due, 0), 'day', null)
      -- How they were last paid for them.
      || coalesce((select jsonb_build_object('how', x.how) from ow_sup_payments(p_shop, p_supplier) x where x.bill_id is null and x.id not like 'trip:%' order by x.day desc, x.at desc nulls last limit 1), '{}'::jsonb)
      || coalesce(ow_sup_question(p_shop, p_supplier, 'left', 'left'), '{}'::jsonb);
end $$;

create or replace function ow_sup_bills(p_shop uuid, p_supplier text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'no', ow_sup_bill_no(x.b), 'day', x.day, 'due', x.due, 'total', x.total, 'balance', x.balance,
             'lateDays', case when x.balance > 0 then greatest(0, ow_today() - coalesce(x.due, ow_today())) else 0 end,
             'lines', (select coalesce(jsonb_agg(jsonb_build_object('item', g.item, 'qty', g.qty, 'price', g.price) order by g.k), '[]'::jsonb) from ow_sup_goods(p_shop, (x.b).payload -> 'items') g))
           || coalesce((select jsonb_build_object('came', jsonb_build_object('qty', sum(l.yard), 'by', ow_sup_who(p_shop, t.yard_checked_by, 'Store')))
                          from collection_trips t, ow_sup_trip_lines(t) l where t.shop_id = p_shop and t.supplier_id = p_supplier and t.status = 'confirmed' and t.id in ((x.b).payload ->> 'deliveryId', (x.b).payload ->> 'tripId')
                         group by t.id, t.yard_checked_by having sum(l.yard) is not null limit 1), '{}'::jsonb)
           || coalesce((select jsonb_build_object('takenOff', jsonb_build_object('amount', sum(ow_num(c ->> 'amount')), 'why',
                               coalesce((array_agg(ow_sup_never_came(o)) filter (where o.id is not null))[1], 'Taken off')))
                          from jsonb_array_elements(ow_sup_arr((x.b).payload -> 'credits')) c left join purchase_invoices o on o.shop_id = p_shop and o.id = ow_num(c ->> 'owedFrom') and o.payload ->> 'supplierId' = p_supplier
                         where coalesce(c ->> 'voided', '') <> 'true' having sum(ow_num(c ->> 'amount')) > 0), '{}'::jsonb)
           || coalesce(ow_sup_question(p_shop, p_supplier, 'bill', x.id::text), '{}'::jsonb)
         order by x.balance > 0 desc, x.due nulls last, x.day desc, x.id desc), '[]'::jsonb)
    from (select b, b.id, b.date as day, ow_sup_due(b) as due, ow_bill_total(b.payload) as total, greatest(0, ow_bill_total(b.payload) - round(coalesce(ow_num(b.payload ->> 'amountPaid'), 0))) as balance
            from purchase_invoices b where b.shop_id = p_shop and b.payload ->> 'supplierId' = p_supplier and coalesce(b.payload ->> 'voided', '') <> 'true'
             and coalesce(b.payload ->> 'owesUs', '') <> 'true' and coalesce(b.payload ->> 'consignSettlement', '') <> 'true') x
   -- A bill our books raised for goods paid at the stall is the pickup they saw, not a second bill.
   where x.balance > 0 or (x.day > ow_today() - 92 and not ((x.b).quote_id is not null and not exists (
           select 1 from jsonb_array_elements(ow_sup_arr((x.b).payload -> 'payments')) e where coalesce(e ->> 'tripId', '') = ''))) $$;

create or replace function supplier_day(p_shop uuid, p_supplier text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me text;
  ask jsonb := ow_sup_ask(p_shop, p_supplier);
  bills jsonb := ow_sup_bills(p_shop, p_supplier);
  lefts jsonb := ow_sup_left(p_shop, p_supplier);
  presets jsonb := (select a.presets from app_settings a where a.shop_id = p_shop);
  dues jsonb;
begin
  select coalesce(nullif(btrim(s.name), ''), 'You') into me from suppliers s where s.shop_id = p_shop and s.id = p_supplier;
  if me is null then return null; end if;
  select jsonb_agg(jsonb_build_object('day', x.due, 'amount', x.n) order by x.due) into dues from (
    select b ->> 'due' as due, sum((b ->> 'balance')::numeric) as n from jsonb_array_elements(bills) b where (b ->> 'balance')::numeric > 0 and b ->> 'due' is not null group by 1) x;
  return jsonb_build_object(
    'now', ow_sup_iso(now()), 'today', ow_today(), 'me', jsonb_build_object('name', me),
    'shop', jsonb_build_object('name', (select s.name from shops s where s.id = p_shop), 'phone', coalesce(nullif(btrim(presets ->> 'shopPhone'), ''), nullif(btrim(presets ->> 'waPhone'), ''), '')),
    'team', jsonb_build_object('Buyer', ow_sup_who(p_shop, null, 'Buyer'), 'Sourcing', ow_sup_who(p_shop, null, 'Sourcing'), 'Accounts', ow_sup_who(p_shop, null, 'Accounts')),
    'owed', jsonb_build_object('total', coalesce((select sum((b ->> 'balance')::numeric) from jsonb_array_elements(bills) b), 0) + coalesce((lefts ->> 'due')::numeric, 0),
      'late', coalesce((select sum((b ->> 'balance')::numeric) from jsonb_array_elements(bills) b where (b ->> 'lateDays')::int > 0), 0), 'next', dues -> 0),
    'ask', ask,
    'priceAsk', ow_sup_price_ask(p_shop, p_supplier),
    'itemAsks', (select coalesce(jsonb_agg(jsonb_build_object('ref', l.id, 'by', ow_sup_who(p_shop, null, 'Sourcing'), 'at', ow_sup_iso(l.asked), 'item', jsonb_build_object('id', l.id, 'name', l.name, 'unit', l.unit), 'qty', l.qty) order by l.asked), '[]'::jsonb)
                   from ow_sup_leads(p_shop, p_supplier) l where not l.shut and l.asked is not null and not l.no and l.price is null),
    'pickup', ow_sup_pickup(p_shop, p_supplier),
    'waiting', (select coalesce(jsonb_agg(w order by w ->> 'at' desc), '[]'::jsonb) from (
        -- a new price said on an ask, until the Buyer takes it
        select jsonb_build_object('kind', 'price', 'with', ask -> 'by', 'item', l -> 'item', 'was', l -> 'price', 'price', a -> 'price', 'at', ask -> 'answered' -> 'at') as w
          from jsonb_array_elements(ask -> 'lines') l join jsonb_array_elements(ask -> 'answered' -> 'lines') a on a ->> 'itemId' = l -> 'item' ->> 'id' where a -> 'price' <> l -> 'price' and (a ->> 'have')::numeric > 0
        union all
        select jsonb_strip_nulls(jsonb_build_object('kind', case when x.kind = 'price' then 'price' else 'offer' end, 'with', ow_sup_who(p_shop, null, 'Sourcing'),
                 'item', case when x.kind = 'new' then jsonb_build_object('id', 'offer:' || x.id, 'name', x.payload ->> 'name', 'unit', '') else ow_sup_item(p_shop, x.product_id, p.variant_idx, null, p.unit) end,
                 'was', case when x.kind = 'price' then round(ow_price_row_cost(p.tiers, p.retail, p.wholesale)) end, 'price', ow_sup_said(x),
                 'from', case when x.kind = 'price' and ow_num(x.payload -> 'said' ->> 'from') > 1 then ow_num(x.payload -> 'said' ->> 'from') end, 'at', ow_sup_iso(x.created_at)))
          from supplier_proposals x left join prices p on p.shop_id = p_shop and p.id = x.price_id where x.shop_id = p_shop and x.supplier_id = p_supplier and x.status = 'pending' and x.kind <> 'still'
        union all
        select jsonb_build_object('kind', 'item', 'with', ow_sup_who(p_shop, null, 'Sourcing'), 'item', jsonb_build_object('id', l.id, 'name', l.name, 'unit', l.unit), 'price', l.price, 'at', ow_sup_iso(l.quoted))
          from ow_sup_leads(p_shop, p_supplier) l where not l.shut and l.own and l.price > 0 and l.quoted > now() - interval '30 days'
        union all
        select jsonb_build_object('kind', 'question', 'with', ow_sup_who(p_shop, null, case q.task when 'bill.record' then 'Accounts' else 'Buyer' end), 'at', ow_sup_iso(q.at))
          from supplier_questions q where q.shop_id = p_shop and q.supplier_id = p_supplier and q.status = 'open') z),
    'done', (select coalesce(jsonb_agg(jsonb_build_object('pickupId', t.id, 'item', l.item, 'qty', coalesce(l.yard, 0), 'of', l.asked,
                 'amount', case when t.assigned_worker_id = '__supplier__' then coalesce(l.yard, 0) * l.price when n.lines = 1 then ow_trip_paid(t) else l.worth end,
                 'how', case when t.assigned_worker_id = '__supplier__' or ow_trip_paid(t) = 0 then 'Later' else 'Cash' end) order by t.yard_checked_at, l.k), '[]'::jsonb)
               from collection_trips t, lateral (select jsonb_array_length(ow_sup_arr(t.lines)) as lines) n, ow_sup_trip_lines(t) l
              where t.shop_id = p_shop and t.supplier_id = p_supplier and not coalesce(t.voided, false) and t.status = 'confirmed' and ow_sup_on(coalesce(t.yard_checked_at, t.confirmed_at)) = ow_today()),
    -- What they were told in the last 2 days and nobody waits for.
    'notices', (select coalesce(jsonb_agg((o.ref -> 'notice') || jsonb_build_object('at', ow_sup_iso(o.created_at)) order by o.id desc), '[]'::jsonb) from push_outbox o
                 where o.shop_id = p_shop and o.to_supplier = p_supplier and jsonb_typeof(o.ref -> 'notice') = 'object' and o.created_at > now() - interval '2 days'),
    'prices', (select coalesce(jsonb_agg(jsonb_build_object('priceId', p.id, 'item', ow_sup_item(p_shop, p.product_id, p.variant_idx, null, p.unit), 'price', c.price, 'day', coalesce(p.date, ow_today()), 'out', p.out_of_stock)
                   || jsonb_strip_nulls(jsonb_build_object(
                        'from', (select jsonb_build_object('qty', ow_num(e ->> 'minQty'), 'price', round(ow_num(e ->> 'price'))) from jsonb_array_elements(ow_sup_arr(p.tiers)) with ordinality z(e, n) where n > 1 and ow_num(e ->> 'price') < c.price order by n limit 1),
                        'saved', (select jsonb_build_object('was', ow_num(x.payload ->> 'was'), 'at', ow_sup_iso(x.decided_at)) from supplier_proposals x where x.shop_id = p_shop and x.supplier_id = p_supplier and x.price_id = p.id and x.kind = 'price'
                                    and x.status = 'accepted' and ow_num(x.payload ->> 'was') is not null and ow_sup_on(x.decided_at) = ow_today() order by x.id desc limit 1),
                        'waiting', (select jsonb_build_object('price', ow_sup_said(x)) from supplier_proposals x where x.shop_id = p_shop and x.supplier_id = p_supplier and x.price_id = p.id and x.kind = 'price' and x.status = 'pending' order by x.id desc limit 1)))
                 order by p.date, p.id), '[]'::jsonb)
                 from prices p, lateral (select round(ow_price_row_cost(p.tiers, p.retail, p.wholesale)) as price) c where p.shop_id = p_shop and p.supplier_id = p_supplier and c.price > 0),
    'money', jsonb_build_object('bills', bills, 'left', lefts,
      'paid', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'billId', x.bill_id, 'billNo', x.bill_no, 'amount', x.amount, 'day', x.day, 'how', x.how, 'by', x.by, 'what', coalesce(x.what, ''))
                   || jsonb_strip_nulls(jsonb_build_object('at', ow_sup_iso(x.at), 'txn', x.txn)) || coalesce(ow_sup_question(p_shop, p_supplier, 'payment', x.id), '{}'::jsonb) order by x.day desc, x.at desc nulls last, x.id desc), '[]'::jsonb)
                 from (select * from ow_sup_payments(p_shop, p_supplier) y where y.day >= date_trunc('month', ow_today()) - interval '5 months' order by y.day desc, y.at desc nulls last, y.id desc limit 300) x),
      'months', (select coalesce(jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'), 'amount', coalesce(z.n, 0)) order by m), '[]'::jsonb)
                   from generate_series(date_trunc('month', ow_today()) - interval '5 months', date_trunc('month', ow_today()), interval '1 month') m
                        left join (select to_char(y.day, 'YYYY-MM') as mo, sum(y.amount) as n from ow_sup_payments(p_shop, p_supplier) y group by 1) z on z.mo = to_char(m, 'YYYY-MM')
                  where exists (select 1 from ow_sup_payments(p_shop, p_supplier))),
      'commission', (select coalesce(jsonb_agg(jsonb_build_object('month', c.period, 'amount', round(c.amount)) order by c.period desc), '[]'::jsonb)
                       from (select * from supplier_commissions s where s.shop_id = p_shop and s.supplier_id = p_supplier and s.amount > 0 order by s.period desc limit 3) c)));
end $$;

-- =====================================================================
-- 5. SAY: everything a supplier can say, once per key
-- =====================================================================

create or replace function ow_sup_no(p_code text, p_words text) returns jsonb
language sql immutable as $$ select jsonb_strip_nulls(jsonb_build_object('error', p_words, 'code', p_code)) $$;

-- "Short · 40 of 60 Iron sheet G28", from [{word, text}]: a new price first,
-- then Short, then Out, each word once.
create or replace function ow_sup_words(p jsonb) returns text
language sql immutable as $$
  select string_agg(x.word || ' · ' || x.t, ' · ' order by x.o)
    from (select w ->> 'word' as word, string_agg(w ->> 'text', ', ' order by n) as t, min(case w ->> 'word' when 'New price' then 1 when 'Short' then 2 else 3 end) as o
            from jsonb_array_elements(p) with ordinality e(w, n) group by 1) x $$;

-- A price they confirm themselves: dated today, and counted in the day's share
-- like one Sourcing confirms (Q2, D8). No figure changes.
create or replace function ow_sup_confirm(p_shop uuid, p_supplier text, p_ids bigint[]) returns void
language sql security definer set search_path = public as $$
  update prices set date = ow_today(), price_source = 'confirmed', last_asked_at = null, confirmed_by = null, confirmed_via = 'supplier'
   where shop_id = p_shop and supplier_id = p_supplier and id = any(p_ids) $$;

-- A new price waits for Sourcing. One wait per price: said again, the last one
-- stands (S7). p_from: only from that many on; the rest of their steps stay.
create or replace function ow_sup_propose(p_shop uuid, p_supplier text, r prices, p_price numeric, p_from numeric) returns void
language plpgsql security definer set search_path = public as $$
declare
  now_price numeric := round(ow_price_row_cost(r.tiers, r.retail, r.wholesale));
  steps jsonb;
  pay jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('label', '', 'qty', z.q, 'price', z.p) order by z.q), '[]'::jsonb) into steps from (
    select ow_num(e ->> 'minQty') as q, round(ow_num(e ->> 'price')) as p from jsonb_array_elements(ow_sup_arr(r.tiers)) with ordinality x(e, n) where n > 1 and ow_num(e ->> 'minQty') is distinct from p_from
    union all select p_from, p_price where p_from is not null) z where z.q > 1 and z.p > 0;
  pay := jsonb_build_object('unitPrice', case when p_from is null then p_price else now_price end, 'lines', steps, 'packing', '[]'::jsonb, 'was', now_price,
                            'said', jsonb_strip_nulls(jsonb_build_object('price', p_price, 'from', p_from)));
  update supplier_proposals set payload = pay, created_at = now() where shop_id = p_shop and supplier_id = p_supplier and price_id = r.id and kind = 'price' and status = 'pending';
  if not found then
    insert into supplier_proposals (shop_id, supplier_id, kind, price_id, product_id, payload) values (p_shop, p_supplier, 'price', r.id, r.product_id, pay);
  end if;
  update prices set last_asked_at = null where id = r.id and shop_id = p_shop and last_asked_at is not null;
end $$;

-- An answer to the Buyer's ask: one supplier_answers row per order, the oldest
-- filled first (S6). Nothing is written on an order: the Buyer folds it in.
create or replace function ow_sup_answer(p_shop uuid, p_supplier text, p_say jsonb, p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  ask jsonb := ow_sup_ask(p_shop, p_supplier);
  pick jsonb;
  l jsonb;
  s jsonb;
  o record;
  given jsonb := '{}'::jsonb;      -- item -> {left, price}
  diff jsonb := '[]'::jsonb;
  ch jsonb;
  take numeric;
  have numeric;
  price numeric;
  price_said numeric;
  it text;
  words text;
  fresh jsonb;
  same bigint[] := '{}';
  ref jsonb;
begin
  if ask is null then
    pick := ow_sup_pickup(p_shop, p_supplier);
    if pick is not null then return ow_sup_no('moved', (pick -> 'by' ->> 'name') || ' has set off'); end if;
    return ow_sup_no('gone', (ow_sup_who(p_shop, null, 'Buyer') ->> 'name') || ' does not need it now');
  end if;
  if ask ->> 'ref' is distinct from p_say ->> 'ref' then return ow_sup_no('changed', (ask -> 'by' ->> 'name') || ' changed it. Look again'); end if;
  for l in select e from jsonb_array_elements(ask -> 'lines') e loop
    select e into s from jsonb_array_elements(ow_sup_arr(p_say -> 'lines')) e where e ->> 'itemId' = l -> 'item' ->> 'id' limit 1;
    -- Every line is answered, in a figure we can read: nothing left out is a yes.
    have := ow_sup_count(s ->> 'have');
    if have is null then return ow_sup_no(null, 'How many do you have?'); end if;
    have := least(ow_num(l ->> 'qty'), have);
    price := case when s ->> 'price' is null then ow_num(l ->> 'price') else ow_sup_price(s ->> 'price') end;
    if have > 0 and not coalesce(price > 0, false) then return ow_sup_no(null, 'Type the price'); end if;
    price_said := price;
    it := regexp_replace(l -> 'item' ->> 'id', '@\d+$', '');
    if have = 0 then
      price := ow_num(l ->> 'price');
      diff := diff || jsonb_build_object('word', 'Out', 'text', l -> 'item' ->> 'name');
    else
      if price <> ow_num(l ->> 'price') then
        diff := diff || jsonb_build_object('word', 'New price', 'text', (l -> 'item' ->> 'name') || ' ' || ow_money(price) || case when ow_num(l ->> 'price') > 0 then ' (' || ow_money(ow_num(l ->> 'price')) || ')' else '' end, 'id', it, 'price', price);
      else
        -- Yes at the price on our list is that price confirmed; a new one is Sourcing's to know.
        same := same || array(select p.id from prices p where p.shop_id = p_shop and p.supplier_id = p_supplier and ow_sup_id(p.product_id, p.variant_idx, '') = it
                                 and round(ow_price_row_cost(p.tiers, p.retail, p.wholesale)) = price_said order by p.id limit 1);
      end if;
      if have < ow_num(l ->> 'qty') then
        diff := diff || jsonb_build_object('word', 'Short', 'text', ow_sup_n(have) || ' of ' || ow_sup_n(ow_num(l ->> 'qty')) || ' ' || (l -> 'item' ->> 'name'));
      end if;
    end if;
    -- By item and the price shown, which is that order line's own.
    given := given || jsonb_build_object(it || '@' || (l ->> 'price'), jsonb_build_object('left', have, 'price', price));
  end loop;
  words := coalesce(ow_sup_words(diff), case when jsonb_array_length(ask -> 'lines') > 1 then 'Yes · all ' || jsonb_array_length(ask -> 'lines')
                                            else 'Yes · ' || ow_sup_n(ow_num(ask -> 'lines' -> 0 ->> 'qty')) || ' ' || (ask -> 'lines' -> 0 -> 'item' ->> 'name') end);
  for o in select * from ow_sup_ask_orders(p_shop, p_supplier) x order by x.order_id loop
    ch := '[]'::jsonb;
    for l in select e from jsonb_array_elements(o.lines) e loop
      it := (l ->> 'id') || '@' || (l ->> 'price');
      s := given -> it;
      take := least(ow_num(l ->> 'qty'), ow_num(s ->> 'left'));
      given := jsonb_set(given, array[it, 'left'], to_jsonb(ow_num(s ->> 'left') - take));
      ch := ch || jsonb_build_object('lineId', case when l ->> 'lineId' ~ '^\d{1,18}$' then to_jsonb((l ->> 'lineId')::bigint) else l -> 'lineId' end, 'have', take, 'price', ow_num(s ->> 'price'), 'q', l -> 'qty', 'p', l -> 'price');
    end loop;
    insert into supplier_answers (shop_id, order_id, supplier_id, state, terms, changes, note)
         select p_shop, o.order_id, p_supplier, z.st, o.terms, case when z.st = 'short' then (select jsonb_agg(c - 'q' - 'p') from jsonb_array_elements(ch) c) else '[]'::jsonb end, case when z.st = 'confirmed' then '' else left(coalesce(ow_sup_words(diff), ''), 300) end
           from (select case when bool_and((c ->> 'have')::numeric = 0) then 'none' when bool_and(c -> 'have' = c -> 'q' and c -> 'price' = c -> 'p') then 'confirmed' else 'short' end as st from jsonb_array_elements(ch) c) z;
  end loop;
  ref := jsonb_build_object('table', 'suppliers', 'id', p_supplier);
  perform ow_sup_tell(p_shop, p_supplier, 'supplier.answered', words, null, 'supplier.confirm', ref, 'supsaid:' || p_supplier || ':' || p_key);
  perform ow_sup_confirm(p_shop, p_supplier, same);
  select jsonb_agg(d) into fresh from jsonb_array_elements(diff) d where d ->> 'word' = 'New price';
  if fresh is not null then
    ref := jsonb_build_object('table', 'prices', 'price', fresh -> 0 -> 'price', 'id', (select p.id from prices p where p.shop_id = p_shop and p.supplier_id = p_supplier and ow_sup_id(p.product_id, p.variant_idx, '') = fresh -> 0 ->> 'id' limit 1));
    perform ow_sup_tell(p_shop, p_supplier, 'supplier.answered', ow_sup_words(fresh), null, 'price.list', ref, 'supsaid:' || p_supplier || ':' || p_key || ':price');
  end if;
  return null;
end $$;

-- "Not right": which thing, what about it, and who holds it (S11). Asked once.
create or replace function ow_sup_ask_shop(p_shop uuid, p_supplier text, p_say jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  abt text := p_say ->> 'about';
  it text := btrim(coalesce(p_say ->> 'id', ''));
  why text := p_say ->> 'why';
  says text := case p_say ->> 'why' when 'how_many' then 'how many' when 'how_much' then 'how much' when 'price' then 'price' when 'pay_day' then 'pay day' when 'item' then 'item' when 'not_in_bank' then 'not in the bank' end;
  t collection_trips%rowtype;
  b purchase_invoices%rowtype;
  p record;
  owed jsonb;
  n numeric;
  lbl text; wds text; was numeric; tsk text := 'bill.record'; rider uuid; qid bigint;
begin
  if abt not in ('pickup', 'bill', 'payment', 'left') or why not in ('how_many', 'how_much', 'price', 'pay_day', 'item', 'not_in_bank', 'taken_off', 'sold') or why is null or abt is null then
    return ow_sup_no(null, 'What is not right?');
  end if;
  if abt = 'left' then it := 'left'; end if;
  if abt = 'pickup' or (abt = 'payment' and it like 'trip:%') then
    select * into t from collection_trips c where c.shop_id = p_shop and c.supplier_id = p_supplier and c.id = regexp_replace(it, '^trip:', '') and not coalesce(c.voided, false);
    if t.id is null or ow_sup_taken(t) is null then return ow_sup_no('gone', 'That pickup is not here now'); end if;
    tsk := 'supplier.confirm'; rider := ow_sup_rider(t); lbl := 'Pickup'; was := ow_trip_paid(t);
    if why = 'how_many' then
      select sum(coalesce(l.yard, l.got)) into n from ow_sup_trip_lines(t) l;
      wds := 'how many · ' || ow_sup_n(coalesce(n, 0)) || case when t.status = 'confirmed' then ' checked in' else ' collected' end; was := n;
    else wds := coalesce(says, 'how much') || case when why = 'how_much' then ' · paid ' || ow_money(was) else '' end; end if;
  elsif abt = 'bill' then
    select * into b from purchase_invoices x where x.shop_id = p_shop and x.payload ->> 'supplierId' = p_supplier and x.id = ow_num(it) and coalesce(x.payload ->> 'voided', '') <> 'true';
    if b.id is null then return ow_sup_no('gone', 'That bill is not here now'); end if;
    was := ow_bill_total(b.payload); lbl := 'Bill ' || ow_sup_bill_no(b);
    if why = 'taken_off' then
      select sum(ow_num(c ->> 'amount')) into n from jsonb_array_elements(ow_sup_arr(b.payload -> 'credits')) c where coalesce(c ->> 'voided', '') <> 'true';
      was := coalesce(n, 0); lbl := 'Taken off'; wds := 'taken off ' || ow_money(was);
    else wds := lbl || ' · ' || coalesce(says, 'how much'); end if;
  elsif abt = 'payment' then
    select * into p from ow_sup_payments(p_shop, p_supplier) x where x.id = it;
    if p.id is null then return ow_sup_no('gone', 'That payment is not here now'); end if;
    was := p.amount; lbl := 'Paid'; wds := coalesce(says, 'how much') || case when why = 'how_much' then ' · paid ' || ow_money(was) else '' end;
  else
    owed := ow_sup_left(p_shop, p_supplier);
    if owed is null then return ow_sup_no('gone', 'None of your goods are left here now'); end if;
    select sum((i ->> 'sold')::numeric) into n from jsonb_array_elements(owed -> 'items') i;
    was := (owed ->> 'due')::numeric; lbl := 'Goods left with us'; wds := case when why in ('sold', 'how_many') then 'sold ' || ow_sup_n(coalesce(n, 0)) else 'goods left with us · ' || says end;
  end if;
  if exists (select 1 from supplier_questions q where q.shop_id = p_shop and q.supplier_id = p_supplier and q.about = abt and q.ref = it and q.status = 'open') then return null; end if;
  insert into supplier_questions (shop_id, supplier_id, about, ref, why, words, label, task, was) values (p_shop, p_supplier, abt, it, why, wds, lbl, tsk, was) returning supplier_questions.id into qid;
  perform ow_sup_tell(p_shop, p_supplier, 'supplier.question', 'Not right · ' || wds, rider, tsk, jsonb_build_object('table', 'supplier_questions', 'id', qid), 'supq:' || qid);
  return null;
end $$;

create or replace function supplier_say(p_shop uuid, p_supplier text, p_say jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  kind text := p_say ->> 'kind';
  key text := left(btrim(coalesce(p_say ->> 'key', '')), 80);
  fn text := 'supplier_say:' || p_supplier;
  no jsonb;
  ask jsonb;
  l jsonb;
  said jsonb := '[]'::jsonb;
  ids bigint[] := '{}';
  r prices%rowtype;
  p numeric := ow_sup_price(p_say ->> 'price');
  from_n numeric := floor(ow_sup_count(p_say ->> 'from'));
  t collection_trips%rowtype;
  lead sourcing_leads%rowtype;
  nm text; words text; n numeric; m numeric; pid bigint;
  ref jsonb := jsonb_build_object('table', 'suppliers', 'id', p_supplier);
begin
  if length(key) < 8 then return ow_sup_no(null, 'It did not go. Try again'); end if;
  if not exists (select 1 from supplier_accounts a where a.shop_id = p_shop and a.supplier_id = p_supplier and a.status = 'active') then return ow_sup_no(null, 'Sign in again'); end if;
  -- One at a time per supplier, and once per key (S9).
  perform pg_advisory_xact_lock(hashtext('ow:sup:' || p_shop), hashtext(p_supplier));
  if ow_key_seen(p_shop, fn, p_supplier || ':' || key) is not null then return jsonb_build_object('ok', true, 'day', supplier_day(p_shop, p_supplier)); end if;
  -- The triggers of section 6 stay quiet: this says it once, for the lot.
  perform set_config('ow.supplier_says', 'on', true);

  if kind = 'answer' then no := ow_sup_answer(p_shop, p_supplier, p_say, key);

  elsif kind = 'prices' then
    ask := ow_sup_price_ask(p_shop, p_supplier);
    if ask is null then no := ow_sup_no('gone', (ow_sup_who(p_shop, null, 'Sourcing') ->> 'name') || ' has these now');
    elsif ask ->> 'ref' is distinct from p_say ->> 'ref' then no := ow_sup_no('changed', (ask -> 'by' ->> 'name') || ' changed it. Look again');
    elsif exists (select 1 from jsonb_array_elements(ask -> 'lines') a left join jsonb_array_elements(ow_sup_arr(p_say -> 'lines')) s on s ->> 'priceId' = a ->> 'priceId'
                   where coalesce(s ->> 'out', '') <> 'true' and ow_sup_price(s ->> 'price') is null) then no := ow_sup_no(null, 'Type the price');
    else
      for l in select a || jsonb_build_object('said', ow_sup_price(s ->> 'price'), 'out', coalesce(s ->> 'out', '') = 'true')
                 from jsonb_array_elements(ask -> 'lines') a join jsonb_array_elements(ow_sup_arr(p_say -> 'lines')) s on s ->> 'priceId' = a ->> 'priceId' loop
        select * into r from prices where shop_id = p_shop and supplier_id = p_supplier and id = (l ->> 'priceId')::bigint;
        nm := l -> 'item' ->> 'name';
        if l ->> 'out' = 'true' then
          update prices set out_of_stock = true, out_of_stock_since = coalesce(out_of_stock_since, ow_today()), last_asked_at = null where id = r.id and shop_id = p_shop;
          said := said || jsonb_build_object('word', 'Out', 'text', nm);
        elsif l -> 'said' = l -> 'price' then ids := ids || r.id;
        else
          perform ow_sup_propose(p_shop, p_supplier, r, (l ->> 'said')::numeric, null);
          said := said || jsonb_build_object('word', 'New price', 'text', nm || ' ' || ow_money((l ->> 'said')::numeric) || ' (' || ow_money((l ->> 'price')::numeric) || ')');
        end if;
      end loop;
      perform ow_sup_confirm(p_shop, p_supplier, ids);
      words := coalesce(ow_sup_words(said), 'All same · ' || array_length(ids, 1));
    end if;

  elsif kind in ('price', 'stock') then
    select * into r from prices x where x.shop_id = p_shop and x.supplier_id = p_supplier and x.id = ow_num(p_say ->> 'priceId');
    if r.id is null then no := ow_sup_no('gone', 'That item is not on your list now');
    else
      nm := ow_sup_name(p_shop, r.product_id, r.variant_idx, null);
      n := round(ow_price_row_cost(r.tiers, r.retail, r.wholesale));
      if kind = 'stock' then
        update prices set out_of_stock = coalesce(p_say ->> 'out', '') = 'true', out_of_stock_since = case when p_say ->> 'out' = 'true' then ow_today() end where id = r.id and shop_id = p_shop;
        words := case when p_say ->> 'out' = 'true' then 'Out · ' else 'Have it · ' end || nm;
      elsif not coalesce(p > 0, false) then no := ow_sup_no(null, 'Type the price');
      elsif p_say ->> 'from' is not null and not coalesce(from_n > 1, false) then no := ow_sup_no(null, 'From how many?');
      elsif from_n is null and p = n then
        -- Back to the listed price: nothing waits any more, and it is confirmed.
        delete from supplier_proposals x where x.shop_id = p_shop and x.supplier_id = p_supplier and x.price_id = r.id and x.kind = 'price' and x.status = 'pending';
        perform ow_sup_confirm(p_shop, p_supplier, array[r.id]);
        words := 'Same · ' || nm;
      else
        perform ow_sup_propose(p_shop, p_supplier, r, p, from_n);
        words := 'New price · ' || nm || ' ' || ow_money(p) || case when from_n is not null then ' from ' || ow_sup_n(from_n) when n > 0 then ' (' || ow_money(n) || ')' else '' end;
      end if;
      ref := jsonb_build_object('table', 'prices', 'id', r.id);
    end if;

  elsif kind = 'item' then
    select * into lead from sourcing_leads x where x.shop_id = p_shop and x.id = p_say ->> 'ref' and exists (
      select 1 from jsonb_array_elements(ow_sup_arr(x.candidates)) c where c ->> 'supplierId' = p_supplier and coalesce(c ->> 'kind', '') = '' and c ->> 'askedAt' is not null) for update;
    if lead.id is null or coalesce(lead.voided, false) then no := ow_sup_no('gone', (ow_sup_who(p_shop, null, 'Sourcing') ->> 'name') || ' does not need it now');
    elsif lead.status = 'listed' then no := ow_sup_no('decided', (ow_sup_who(p_shop, null, 'Sourcing') ->> 'name') || ' has decided');
    elsif coalesce(p_say ->> 'out', '') <> 'true' and not coalesce(p > 0, false) then no := ow_sup_no(null, 'Type the price');
    else
      select jsonb_agg(case when c ->> 'supplierId' <> p_supplier or coalesce(c ->> 'kind', '') <> '' then c
                 when p_say ->> 'out' = 'true' then (c - 'cantAt') || jsonb_build_object('noStock', true, 'tiers', '[]'::jsonb, 'via', 'supplier')
                 else (c - 'noStock' - 'cantAt') || jsonb_build_object('tiers', jsonb_build_array(jsonb_build_object('minQty', 1, 'price', p)), 'packUnit', '', 'packQty', 0, 'quotedAt', ow_sup_iso(now()),
                        'validDays', coalesce(nullif(ow_num(c ->> 'validDays'), 0), 7), 'via', 'supplier', 'unit', coalesce(nullif(c ->> 'unit', ''), (select x.unit from ow_sup_leads(p_shop, p_supplier) x where x.id = lead.id limit 1), '')) end order by k) into ask
        from jsonb_array_elements(ow_sup_arr(lead.candidates)) with ordinality z(c, k);
      -- The stage, by Sourcing's own rule (src/core/sourcing/rules.ts stageOf): a price in, and nobody still to answer, is priced.
      select case when count(*) filter (where c ->> 'pr' is not null) = 0 then 'looking' when count(*) filter (where c ->> 'pr' is null and coalesce(c ->> 'noStock', '') <> 'true') > 0 then 'sourced' else 'priced' end into nm
        from (select x || jsonb_build_object('pr', x -> 'tiers' -> 0 ->> 'price') as c from jsonb_array_elements(ask) x where coalesce(x ->> 'kind', '') = '' and x ->> 'askedAt' is not null) z;
      if nm <> 'looking' and exists (select 1 from jsonb_array_elements(ow_sup_arr(lead.requests)) q where q ->> 'source' = 'dropped' and q ->> 'note' ~* 'client waits') then nm := 'sourced'; end if;
      update sourcing_leads set candidates = ask, status = nm, stage_entered_at = case when status is distinct from nm then (extract(epoch from now()) * 1000)::bigint else stage_entered_at end where shop_id = p_shop and id = lead.id;
      words := case when p_say ->> 'out' = 'true' then 'Out · ' || lead.name else 'New price · ' || lead.name || ' ' || ow_money(p) end;
      ref := jsonb_build_object('table', 'sourcing_leads', 'id', lead.id);
    end if;

  elsif kind = 'offer' then
    nm := left(btrim(regexp_replace(coalesce(p_say ->> 'name', ''), '\s+', ' ', 'g')), 120);
    if nm = '' or not coalesce(p > 0, false) then no := ow_sup_no(null, 'Item and price');
    else
      update supplier_proposals x set created_at = now(), payload = x.payload || jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('label', '', 'qty', 1, 'price', p)))
       where x.shop_id = p_shop and x.supplier_id = p_supplier and x.kind = 'new' and x.status = 'pending' and lower(x.payload ->> 'name') = lower(nm) returning x.id into pid;
      if pid is null then
        insert into supplier_proposals (shop_id, supplier_id, kind, payload) values (p_shop, p_supplier, 'new',
          jsonb_build_object('name', nm, 'category', '', 'packing', '[]'::jsonb, 'lines', jsonb_build_array(jsonb_build_object('label', '', 'qty', 1, 'price', p)))) returning id into pid;
      end if;
      words := 'Offers ' || nm || ' · ' || ow_money(p);
      ref := jsonb_build_object('table', 'supplier_proposals', 'id', pid);
    end if;

  elsif kind = 'ready' then
    select * into t from collection_trips x where x.shop_id = p_shop and x.supplier_id = p_supplier and x.id = p_say ->> 'pickupId' for update;
    if t.id is null or coalesce(t.voided, false) or t.status <> 'collecting' or ow_sup_taken(t) is not null then no := ow_sup_no('gone', 'That pickup is not on now');
    elsif exists (select 1 from ow_sup_trip_lines(t) x left join jsonb_array_elements(ow_sup_arr(p_say -> 'lines')) s on s ->> 'itemId' = x.item ->> 'id' where ow_sup_count(s ->> 'qty') is null) then no := ow_sup_no(null, 'How many are ready?');
    else
      select jsonb_agg(jsonb_build_object('itemId', x.item ->> 'id', 'qty', least(x.asked, ow_num(s ->> 'qty'))) order by x.k), sum(least(x.asked, ow_num(s ->> 'qty'))), sum(x.asked) into l, n, m
        from ow_sup_trip_lines(t) x join jsonb_array_elements(p_say -> 'lines') s on s ->> 'itemId' = x.item ->> 'id';
      update collection_trips set ready = jsonb_build_object('at', ow_sup_iso(now()), 'lines', l) where shop_id = p_shop and id = t.id;
      perform ow_sup_tell(p_shop, p_supplier, 'supplier.ready', case when n = 0 then 'Out' when n < m then 'Ready · ' || ow_sup_n(n) || ' of ' || ow_sup_n(m) else 'Ready · ' || ow_sup_n(n) end,
        ow_sup_rider(t), 'supplier.confirm', jsonb_build_object('table', 'collection_trips', 'id', t.id), 'supsaid:' || p_supplier || ':' || key);
    end if;

  elsif kind = 'question' then no := ow_sup_ask_shop(p_shop, p_supplier, p_say);
  else no := ow_sup_no(null, 'It did not go. Try again'); end if;

  perform set_config('ow.supplier_says', '', true);
  if no is not null then return no; end if;
  if words is not null then perform ow_sup_tell(p_shop, p_supplier, 'supplier.priced', words, null, 'price.list', ref, 'supsaid:' || p_supplier || ':' || key); end if;
  perform ow_key_keep(p_shop, fn, p_supplier || ':' || key, jsonb_build_object('ok', true));
  return jsonb_build_object('ok', true, 'day', supplier_day(p_shop, p_supplier));
end $$;

-- =====================================================================
-- 6. PUSHES: the shop's writes tell the supplier
-- =====================================================================

-- The order: asked, asked again, not needed.
create or replace function saved_quotes_ow_supplier() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  sid text;
  ms bigint;
  k supplier_asks%rowtype;
  s record;
  had jsonb;
  gone text[];
  first_gone jsonb;
  left_items jsonb;
begin
  -- Not needed: less of an item than they were asked for, or said they have, before the Buyer sets off.
  if tg_op = 'UPDATE' and (new.payload is distinct from old.payload or new.voided is distinct from old.voided or new.status is distinct from old.status) then
    for k in select distinct on (a.supplier_id) a.* from supplier_asks a where a.shop_id = new.shop_id and a.order_id = new.id order by a.supplier_id, a.id desc loop
      begin
        continue when k.off_at is not null or new.status not in ('draft', 'awaiting_goods', 'cancelled') and not coalesce(new.voided, false);
        -- What they answered for this order, before this write.
        select jsonb_object_agg(z.id, z.n) into had from (
          select l.id, sum(case a.state when 'confirmed' then l.qty when 'none' then 0 else coalesce((select ow_num(c ->> 'have') from jsonb_array_elements(ow_sup_arr(a.changes)) c where c ->> 'lineId' = l.line_id limit 1), l.qty) end) as n
            from (select * from supplier_answers x where x.shop_id = k.shop_id and x.supplier_id = k.supplier_id and x.order_id = k.order_id and x.at >= k.at order by x.id desc limit 1) a,
                 ow_sup_lines(old.shop_id, old.payload, k.supplier_id) l group by l.id) z;
        -- Said over all they were asked for: what other orders of theirs still want is not "not needed".
        select array_agg(case when z.left_n + z.rest = 0 then z.name else ow_sup_n(z.want - z.left_n) || ' of ' || ow_sup_n(z.want + z.rest) || ' ' || z.name end order by z.o) filter (where z.left_n < z.want and z.name is not null),
               (jsonb_agg(jsonb_build_object('item', jsonb_build_object('id', z.id, 'name', z.name, 'unit', z.unit), 'qty', z.want - z.left_n) order by z.o) filter (where z.left_n < z.want and z.name is not null)) -> 0,
               coalesce(jsonb_agg(jsonb_build_object('id', z.id, 'qty', least(z.asked, z.left_n)) order by z.o) filter (where z.left_n > 0), '[]'::jsonb)
          into gone, first_gone, left_items
          from (select i ->> 'id' as id, o, ow_num(i ->> 'qty') as asked, least(ow_num(i ->> 'qty'), coalesce(ow_num(had ->> (i ->> 'id')), ow_num(i ->> 'qty'))) as want,
                       case when ow_sup_live(new) then coalesce((select sum(l.qty) from ow_sup_lines(new.shop_id, new.payload, k.supplier_id) l where l.id = i ->> 'id'), 0) else 0 end as left_n,
                       coalesce((select sum(ow_num(l ->> 'have')) from ow_sup_asked(k.shop_id, k.supplier_id) y, jsonb_array_elements(coalesce(y.ans, (select jsonb_agg(f || jsonb_build_object('have', f -> 'qty')) from jsonb_array_elements(y.lines) f))) l
                                  where y.order_id <> new.id and not y.shut and l ->> 'id' = i ->> 'id'), 0) as rest,
                       (select min(l.name) from ow_sup_lines(old.shop_id, old.payload, k.supplier_id) l where l.id = i ->> 'id') as name,   -- null: just moved here from a supplier folded in (0145)
                       (select min(l.unit) from ow_sup_lines(old.shop_id, old.payload, k.supplier_id) l where l.id = i ->> 'id') as unit
                  from jsonb_array_elements(k.items) with ordinality x(i, o)) z;
        if left_items is distinct from k.items then update supplier_asks set items = left_items where id = k.id; end if;
        if gone is not null then
          perform ow_push_supplier(new.shop_id, k.supplier_id, 'supplier.ask.changed', 'Not needed · ' || ow_sup_first(gone),
            jsonb_build_object('notice', jsonb_build_object('kind', 'not_needed') || first_gone), 'supoff:' || k.id || ':' || md5(left_items::text));
        end if;
      exception when others then
        raise notice 'push (not needed): % (%)', sqlerrm, sqlstate;
      end;
    end loop;
  end if;
  if jsonb_typeof(new.payload -> 'supplierConfirms') is distinct from 'object' or not ow_sup_live(new) then return null; end if;
  for sid, ms in select e.key, ow_sup_big(e.value ->> 'askedAt') from jsonb_each(new.payload -> 'supplierConfirms') e where ow_sup_big(e.value ->> 'askedAt') > 0 loop
    begin
      if tg_op = 'UPDATE' and ow_num(old.payload -> 'supplierConfirms' -> sid ->> 'askedAt') is not distinct from ms then continue; end if;
      continue when not exists (select 1 from ow_sup_lines(new.shop_id, new.payload, sid));
      select * into k from supplier_asks a where a.shop_id = new.shop_id and a.supplier_id = sid and a.order_id = new.id order by a.id desc limit 1;
      continue when exists (select 1 from supplier_asks a where a.shop_id = new.shop_id and a.supplier_id = sid and a.order_id = new.id and a.asked_at = ms);
      insert into supplier_asks (shop_id, supplier_id, order_id, asked_at, asked_by, terms, items, again)
           select new.shop_id, sid, new.id, ms, auth.uid(), ow_supplier_terms(new.payload -> 'items', sid), jsonb_agg(jsonb_build_object('id', z.id, 'qty', z.n) order by z.o),
                  -- Again: asked before, and not a yes since.
                  k.id is not null and coalesce((select a.state <> 'confirmed' from supplier_answers a where a.shop_id = new.shop_id and a.supplier_id = sid and a.order_id = new.id and a.at >= k.at order by a.id desc limit 1), true)
             from (select l.id, sum(l.qty) as n, min(l.ord) as o from ow_sup_lines(new.shop_id, new.payload, sid) l group by l.id) z;
      -- The Buyer's Ask is one tap for every order of theirs still open, written one order at a time with one askedAt
      -- (src/core/buyer/supabase/write.ts ask). So the first of them says the whole ask, and the rest say nothing.
      select count(distinct (l.id, l.price)) as n, sum(l.qty * l.price) as total, jsonb_agg(jsonb_build_object('id', l.id, 'qty', l.qty, 'price', l.price)) as lines, bool_and(coalesce(a.again or (q.id <> new.id and a.asked_at <> ms), false)) as again into s
        from saved_quotes q cross join lateral ow_sup_lines(q.shop_id, q.payload, sid) l
             left join lateral (select x.again, x.asked_at, x.off_at from supplier_asks x where x.shop_id = q.shop_id and x.supplier_id = sid and x.order_id = q.id order by x.id desc limit 1) a on true
       where q.shop_id = new.shop_id and q.status = 'draft' and ow_sup_live(q) and a.off_at is null
         and not (coalesce(q.payload -> 'supplierConfirms' -> sid ->> 'state', '') = 'confirmed' and q.payload -> 'supplierConfirms' -> sid ->> 'terms' = ow_supplier_terms(q.payload -> 'items', sid))
         and not exists (select 1 from cancel_asks c where c.shop_id = q.shop_id and c.quote_id = q.id and c.status = 'sent');
      continue when coalesce(s.n, 0) = 0;
      perform ow_push_supplier(new.shop_id, sid, 'supplier.ask',
        (ow_sup_who(new.shop_id, auth.uid(), 'Buyer') ->> 'name') || case when s.again then ' asks again · ' else ' asks · ' end || s.n || case when s.n = 1 then ' item' else ' items' end
          || case when not s.again and s.total > 0 then ' · ' || ow_money(s.total) else '' end,
        jsonb_build_object('ref', ow_sup_ref(ms, (select array_agg(z.id || ':' || ow_sup_n(z.n) || ':' || z.p) from (select l ->> 'id' as id, sum(ow_num(l ->> 'qty')) as n, ow_num(l ->> 'price') as p from jsonb_array_elements(s.lines) l group by 1, 3) z))), 'supask:' || sid || ':' || ms,
        jsonb_build_array(jsonb_build_object('id', 'yes', 'label', case when s.n = 1 then 'Yes' else 'Yes · all ' || s.n end)));
    exception when others then
      raise notice 'push (supplier ask): % (%)', sqlerrm, sqlstate;
    end;
  end loop;
  return null;
exception when others then
  raise notice 'supplier asks: % (%)', sqlerrm, sqlstate;
  return null;
end $$;
drop trigger if exists saved_quotes_ow_supplier on saved_quotes;
create trigger saved_quotes_ow_supplier after insert or update on saved_quotes for each row execute function saved_quotes_ow_supplier();

-- What is asked already, for orders still in Checking.
insert into supplier_asks (shop_id, supplier_id, order_id, asked_at, at, terms, items)
select q.shop_id, e.key, q.id, ow_sup_big(e.value ->> 'askedAt'), least(now(), coalesce(ow_ts(e.value ->> 'askedAt'), now())), ow_supplier_terms(q.payload -> 'items', e.key),
       (select jsonb_agg(jsonb_build_object('id', z.id, 'qty', z.n) order by z.o) from (select l.id, sum(l.qty) as n, min(l.ord) as o from ow_sup_lines(q.shop_id, q.payload, e.key) l group by l.id) z)
  from saved_quotes q, jsonb_each(case when jsonb_typeof(q.payload -> 'supplierConfirms') = 'object' then q.payload -> 'supplierConfirms' else '{}'::jsonb end) e
 where q.status = 'draft' and ow_sup_live(q) and ow_sup_big(e.value ->> 'askedAt') > 0 and exists (select 1 from ow_sup_lines(q.shop_id, q.payload, e.key))
   and not exists (select 1 from supplier_asks a where a.shop_id = q.shop_id and a.supplier_id = e.key and a.order_id = q.id);

-- The supplier's turn (supplier_say holds the same one), for a write of the shop's
-- own. The shop never waits long for it, and never fails: a wait past 0.9 s is
-- given up before the database would call it a deadlock (1 s).
create or replace function ow_sup_turn(p_shop uuid, p_supplier text) returns void
language plpgsql security definer set search_path = public set lock_timeout = '900ms' as $$
begin
  perform pg_advisory_xact_lock(hashtext('ow:sup:' || p_shop), hashtext(p_supplier));
exception when lock_not_available or deadlock_detected then null;
end $$;

-- The trip: coming, not today, collected and paid, checked in.
create or replace function collection_trips_ow_supplier() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  own boolean := coalesce(new.assigned_worker_id, '') = '__supplier__';
  on_way boolean := not coalesce(new.voided, false) and new.status in ('collecting', 'collected', 'confirmed');
  was_on boolean := false;
  goods text; one jsonb; n numeric; yard numeric; agree boolean; paid numeric;
  oids bigint[];
begin
  if tg_op = 'UPDATE' then was_on := not coalesce(old.voided, false) and old.status in ('collecting', 'collected', 'confirmed'); end if;
  select ow_sup_first(array_agg(l.name || ' ' || ow_sup_n(l.asked) order by l.k)), (jsonb_agg(jsonb_build_object('item', l.item, 'qty', l.asked) order by l.k)) -> 0, sum(l.asked) into goods, one, n from ow_sup_trip_lines(new) l;
  if on_way is distinct from was_on then
    select array_agg(distinct ow_sup_big(l ->> 'orderId')) into oids from jsonb_array_elements(ow_sup_arr(new.lines)) l where ow_sup_big(l ->> 'orderId') is not null;
    -- After an answer being written now, or before it: never at the same moment.
    perform ow_sup_turn(new.shop_id, new.supplier_id);
    -- From here an answer is too late (S7); a pickup put off opens it again,
    -- unless another trip has it.
    if on_way then
      update supplier_asks set off_at = now(), off_trip = new.id where shop_id = new.shop_id and supplier_id = new.supplier_id and order_id = any(oids) and off_at is null;
    else
      update supplier_asks a set off_trip = o.id, off_at = case when o.id is not null then a.off_at end
        from supplier_asks b left join lateral (select c.id from collection_trips c where c.shop_id = b.shop_id and c.supplier_id = b.supplier_id and c.id <> new.id and not coalesce(c.voided, false)
               and c.status in ('collecting', 'collected', 'confirmed') and c.created_at >= b.at and exists (select 1 from jsonb_array_elements(ow_sup_arr(c.lines)) l where ow_sup_big(l ->> 'orderId') = b.order_id) limit 1) o on true
       where b.id = a.id and a.shop_id = new.shop_id and a.supplier_id = new.supplier_id and a.off_trip = new.id;
    end if;
  end if;
  if not own and goods is not null then
    if on_way and not was_on and new.status = 'collecting' then
      perform ow_push_supplier(new.shop_id, new.supplier_id, 'supplier.pickup', (ow_sup_rider_who(new) ->> 'name') || ' is coming · ' || goods, jsonb_build_object('id', new.id), 'supcome:' || new.id,
        jsonb_build_array(jsonb_build_object('id', 'ready', 'label', 'Ready · ' || ow_sup_n(n))));
    elsif was_on and not on_way and old.status = 'collecting' then
      perform ow_push_supplier(new.shop_id, new.supplier_id, 'supplier.pickup', 'Not today · ' || goods, jsonb_build_object('notice', jsonb_build_object('kind', 'not_today') || one), 'supnot:' || new.id);
    end if;
    if on_way and ow_sup_taken(new) is not null then
      select sum(coalesce(l.got, 0)) into n from ow_sup_trip_lines(new) l;
      paid := ow_trip_paid(new);
      if n > 0 or paid > 0 then
        perform ow_push_supplier(new.shop_id, new.supplier_id, 'supplier.collected', 'Collected ' || ow_sup_n(n) || case when paid > 0 then ' · Paid ' || ow_money(paid) || ' · Cash' else '' end, jsonb_build_object('id', new.id), 'supgot:' || new.id);
      end if;
    end if;
  end if;
  if on_way and new.status = 'confirmed' and (tg_op = 'INSERT' or old.status is distinct from 'confirmed') then
    select sum(l.yard), sum(coalesce(l.got, l.asked)), bool_and(l.yard is not distinct from coalesce(l.got, l.asked)) into yard, n, agree from ow_sup_trip_lines(new) l;
    if yard is not null then
      perform ow_push_supplier(new.shop_id, new.supplier_id, 'supplier.checked_in', 'Checked in · ' || ow_sup_n(yard) || case when agree then ' · agrees' else ' of ' || ow_sup_n(n) end, jsonb_build_object('id', new.id), 'supin:' || new.id);
    end if;
  end if;
  return null;
exception when others then
  raise notice 'push (supplier trip): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
drop trigger if exists collection_trips_ow_supplier on collection_trips;
create trigger collection_trips_ow_supplier after insert or update on collection_trips for each row execute function collection_trips_ow_supplier();

-- An extra on the truck that the Manager does not keep (handover 11).
create or replace function store_asks_ow_supplier() returns trigger
language plpgsql security definer set search_path = public as $$
declare p jsonb := coalesce(new.payload, '{}'::jsonb); sid text; nm text; q numeric;
begin
  if new.kind <> 'extra' or new.status <> 'declined' or (tg_op = 'UPDATE' and old.status = 'declined') then return null; end if;
  sid := coalesce(nullif(p ->> 'supplierId', ''), (select c.supplier_id from collection_trips c where c.shop_id = new.shop_id and c.id = coalesce(p ->> 'tripId', new.ref)));
  nm := ow_sup_name(new.shop_id, p ->> 'productId', p ->> 'variantIdx', p ->> 'name'); q := coalesce(ow_num(p ->> 'qty'), 1);
  perform ow_push_supplier(new.shop_id, sid, 'supplier.goes_back', 'Goes back to you · ' || btrim(ow_sup_n(q) || ' ' || coalesce(p ->> 'unit', '')) || ' ' || nm || ' · next trip',
    jsonb_build_object('notice', jsonb_build_object('kind', 'goes_back', 'qty', q, 'item', ow_sup_item(new.shop_id, p ->> 'productId', p ->> 'variantIdx', p ->> 'name', p ->> 'unit'))), 'supback:' || new.id);
  return null;
exception when others then
  raise notice 'push (goes back): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
drop trigger if exists store_asks_ow_supplier on store_asks;
create trigger store_asks_ow_supplier after insert or update on store_asks for each row execute function store_asks_ow_supplier();

-- Prices to check: every row marked asked (prices.last_asked_at) in one write is one push.
create or replace function prices_ow_supplier() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select n.shop_id, n.supplier_id, max(n.last_asked_at) as at from new_rows n join old_rows o on o.shop_id = n.shop_id and o.id = n.id
            where n.last_asked_at is not null and n.last_asked_at is distinct from o.last_asked_at group by 1, 2 loop
    perform ow_push_supplier(r.shop_id, r.supplier_id, 'supplier.prices.ask', (ow_sup_who(r.shop_id, auth.uid(), 'Sourcing') ->> 'name') || ' asks · ' || x.n || case when x.n = 1 then ' price' else ' prices' end,
        jsonb_build_object('ref', ow_sup_price_ask(r.shop_id, r.supplier_id) ->> 'ref'), 'supprices:' || r.supplier_id || ':' || extract(epoch from r.at), jsonb_build_array(jsonb_build_object('id', 'same', 'label', 'All same')))
       from (select count(*) as n from prices p where p.shop_id = r.shop_id and p.supplier_id = r.supplier_id and p.last_asked_at is not null and ow_price_row_cost(p.tiers, p.retail, p.wholesale) > 0) x where x.n > 0;
  end loop;
  return null;
exception when others then
  raise notice 'push (prices asked): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
drop trigger if exists prices_ow_supplier on prices;
create trigger prices_ow_supplier after update on prices referencing old table as old_rows new table as new_rows for each statement execute function prices_ow_supplier();

-- Sourcing's searches: an item asked for, and what became of the price they gave.
create or replace function sourcing_leads_ow_supplier() returns trigger
language plpgsql security definer set search_path = public as $$
declare c jsonb; was jsonb; sid text; p numeric; nm text := coalesce(nullif(btrim(new.name), ''), 'An item'); l record; it jsonb;
begin
  for c in select e from jsonb_array_elements(ow_sup_arr(new.candidates)) e where coalesce(e ->> 'kind', '') = '' and coalesce(e ->> 'supplierId', '') <> '' loop
    sid := c ->> 'supplierId'; p := round(ow_num(ow_sup_arr(c -> 'tiers') -> 0 ->> 'price')); was := null;
    if tg_op = 'UPDATE' then select e into was from jsonb_array_elements(ow_sup_arr(old.candidates)) e where e ->> 'supplierId' = sid and coalesce(e ->> 'kind', '') = '' limit 1; end if;
    if c ->> 'askedAt' is not null and c ->> 'askedAt' is distinct from was ->> 'askedAt' and p is null and coalesce(c ->> 'noStock', '') <> 'true' and not coalesce(new.voided, false) and new.status <> 'listed' then
      select * into l from ow_sup_leads(new.shop_id, sid) x where x.id = new.id limit 1;
      perform ow_push_supplier(new.shop_id, sid, 'supplier.item.ask', (ow_sup_who(new.shop_id, auth.uid(), 'Sourcing') ->> 'name') || ' asks · ' || nm || case when l.qty > 0 then ' · ' || btrim(ow_sup_n(l.qty) || ' ' || l.unit) else '' end,
        jsonb_build_object('ref', new.id), 'supitem:' || new.id || ':' || sid || ':' || (c ->> 'askedAt'));
    end if;
    if tg_op = 'UPDATE' and p > 0 then
      it := jsonb_build_object('id', coalesce(new.product_id, new.id), 'name', nm, 'unit', coalesce(c ->> 'unit', ''));
      if new.status = 'listed' and old.status is distinct from 'listed' then
        perform ow_push_supplier(new.shop_id, sid, 'supplier.price.decided', 'Listed · ' || nm || ' ' || ow_money(p), jsonb_build_object('notice', jsonb_build_object('kind', 'listed', 'item', it, 'price', p)), 'suplisted:' || new.id || ':' || sid);
      elsif coalesce(new.voided, false) and not coalesce(old.voided, false) and new.status <> 'listed' and coalesce(new.dropped_reason, '') not like 'Joined %' then   -- joined into another search: a merge (0194)
        perform ow_push_supplier(new.shop_id, sid, 'supplier.price.decided', 'Not listed · ' || nm, jsonb_build_object('notice', jsonb_build_object('kind', 'not_listed', 'item', it, 'price', p)), 'suplisted:' || new.id || ':' || sid);
      end if;
    end if;
  end loop;
  return null;
exception when others then
  raise notice 'push (supplier item): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
drop trigger if exists sourcing_leads_ow_supplier on sourcing_leads;
create trigger sourcing_leads_ow_supplier after insert or update on sourcing_leads for each row execute function sourcing_leads_ow_supplier();

-- A bill's payments, each by its own name: its money row, else its amount and day
-- (and which of them, when two are the same). One taken out and one put in its
-- place are two payments, however many there are.
create or replace function ow_sup_paid_keys(p jsonb) returns table (e jsonb, n int, key text)
language sql immutable as $$
  select x, z::int, coalesce('c' || nullif(x ->> 'cashTxnId', ''), y || ':' || row_number() over (partition by y, nullif(x ->> 'cashTxnId', '') is null order by z))
    from jsonb_array_elements(ow_sup_arr(p -> 'payments')) with ordinality w(x, z), lateral (select coalesce(x ->> 'amount', '') || '|' || coalesce(x ->> 'date', '') as y) v $$;

-- The bill, what is taken off, and every payment.
create or replace function purchase_invoices_ow_supplier() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  sid text := new.payload ->> 'supplierId';
  had text[] := '{}';
  e jsonb; k int; id text;
  due date;
  what text;
begin
  if coalesce(sid, '') = '' or coalesce(new.payload ->> 'voided', '') = 'true' then return null; end if;
  if tg_op = 'INSERT' then
    if new.payload ->> 'owesUs' = 'true' then
      perform ow_push_supplier(new.shop_id, sid, 'supplier.bill', ow_money(ow_num(new.payload ->> 'owed')) || ' taken off your next bill · ' || ow_sup_never_came(new), '{}'::jsonb, 'supbill:' || new.id);
    -- Only a bill Accounts recorded from their paper: the ones our own invoicing raises are ours.
    elsif coalesce(new.payload ->> 'recordedBy', '') <> '' and ow_bill_total(new.payload) > 0 then
      due := ow_sup_due(new);
      perform ow_push_supplier(new.shop_id, sid, 'supplier.bill', 'Bill ' || ow_sup_bill_no(new) || ' · ' || ow_money(ow_bill_total(new.payload)) || coalesce(' · due ' || ow_day_word(due), ''), jsonb_build_object('id', new.id), 'supbill:' || new.id);
    end if;
  else had := array(select z.key from ow_sup_paid_keys(old.payload) z); end if;
  for e, k, id in select z.e, z.n, z.key from ow_sup_paid_keys(new.payload) z where z.key <> all(had) loop
    -- Cash at the stall was told as Collected · Paid.
    continue when coalesce(e ->> 'tripId', '') <> '' or e ->> 'via' = 'trip' or not coalesce(ow_num(e ->> 'amount') > 0, false);
    what := 'Bill ' || ow_sup_bill_no(new);
    if new.payload ->> 'consignSettlement' = 'true' then
      -- After an earlier settlement the lines count what was paid for before too: then only the items are named.
      select ow_sup_first(array_agg(case when exists (select 1 from ow_sup_goods(new.shop_id, new.payload -> 'items') y where y.price < 0) then '' else ow_sup_n(g.qty) || ' ' end || (g.item ->> 'name') order by g.k)) || ' sold'
        into what from ow_sup_goods(new.shop_id, new.payload -> 'items') g where g.price > 0;
    end if;
    perform ow_push_supplier(new.shop_id, sid, 'supplier.paid', 'Paid ' || ow_money(ow_num(e ->> 'amount')) || ' · ' || initcap(ow_account_word(e ->> 'account')) || coalesce(' · ' || what, ''),
      jsonb_build_object('id', new.id || ':' || coalesce('c' || nullif(e ->> 'cashTxnId', ''), k::text)), 'suppaid:' || new.id || ':' || id);
  end loop;
  return null;
exception when others then
  raise notice 'push (supplier bill): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
drop trigger if exists purchase_invoices_ow_supplier on purchase_invoices;
create trigger purchase_invoices_ow_supplier after insert or update on purchase_invoices for each row execute function purchase_invoices_ow_supplier();

-- 0133's push, in the new words and with no order number, for the old page's
-- answer to one order. An answer from supplier_say is told there, once.
create or replace function ow_push_supplier_answer() returns trigger
language plpgsql security definer set search_path = public as $$
declare lines jsonb; words text;
begin
  if coalesce(current_setting('ow.supplier_says', true), '') = 'on' then return null; end if;
  select jsonb_agg(jsonb_build_object('name', l.name, 'qty', l.qty, 'have', case new.state when 'confirmed' then l.qty when 'none' then 0
           else coalesce((select ow_num(c ->> 'have') from jsonb_array_elements(ow_sup_arr(new.changes)) c where c ->> 'lineId' = l.line_id limit 1), l.qty) end) order by l.ord) into lines
    from saved_quotes q, ow_sup_lines(q.shop_id, q.payload, new.supplier_id) l where q.shop_id = new.shop_id and q.id = new.order_id;
  select ow_sup_words(jsonb_agg(case when (l ->> 'have')::numeric = 0 then jsonb_build_object('word', 'Out', 'text', l ->> 'name')
           else jsonb_build_object('word', 'Short', 'text', (l ->> 'have') || ' of ' || (l ->> 'qty') || ' ' || (l ->> 'name')) end)) into words
    from jsonb_array_elements(lines) l where (l ->> 'have')::numeric < (l ->> 'qty')::numeric;
  perform ow_sup_tell(new.shop_id, new.supplier_id, 'supplier.answered', coalesce(words, case new.state when 'confirmed' then 'Yes · ' || case when jsonb_array_length(lines) > 1 then 'all ' || jsonb_array_length(lines) else coalesce((lines -> 0 ->> 'qty') || ' ' || (lines -> 0 ->> 'name'), 'all of it') end
                       when 'short' then 'Short' else 'Out' end),
    null, 'supplier.confirm', jsonb_build_object('table', 'saved_quotes', 'id', new.order_id), 'supanswer:' || new.id);
  return null;
exception when others then
  raise notice 'push (supplier answer %): % (%)', new.id, sqlerrm, sqlstate;
  return null;
end $$;

-- 0194's push for the old page's prices, now supplier.priced and for every kind
-- (D8, D13): one push for everything sent in one go.
drop trigger if exists supplier_proposals_ow_push on supplier_proposals;
create or replace function supplier_proposals_ow_push() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if coalesce(current_setting('ow.supplier_says', true), '') = 'on' then return null; end if;
  for r in select n.shop_id, n.supplier_id, n.kind, count(*) as n, min(n.id) as id,
                  array_agg(coalesce(nullif(btrim(n.payload ->> 'name'), ''), ow_sup_name(n.shop_id, coalesce(n.product_id, p.product_id), p.variant_idx, null))
                            || case when ow_sup_said(n) > 0 then case when n.kind = 'price' then ' ' else ' · ' end || ow_money(ow_sup_said(n)) else '' end
                            || case when n.kind = 'price' and ow_price_row_cost(p.tiers, p.retail, p.wholesale) > 0 then ' (' || ow_money(ow_price_row_cost(p.tiers, p.retail, p.wholesale)) || ')' else '' end order by n.id) as t
             from new_rows n left join prices p on p.shop_id = n.shop_id and p.id = n.price_id where n.kind <> 'price' or ow_sup_said(n) > 0 group by 1, 2, 3 loop
    perform ow_sup_tell(r.shop_id, r.supplier_id, 'supplier.priced', case r.kind when 'still' then 'All same · ' || r.n when 'price' then 'New price · ' || ow_sup_first(r.t) else 'Offers ' || ow_sup_first(r.t) end,
      null, 'price.list', jsonb_build_object('table', 'supplier_proposals', 'id', r.id), 'proposal:' || r.id);
  end loop;
  return null;
exception when others then
  raise notice 'push (supplier proposal): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
create trigger supplier_proposals_ow_push after insert on supplier_proposals referencing new table as new_rows for each statement execute function supplier_proposals_ow_push();

-- A price or an offer decided, in the Sourcing app or the old console.
create or replace function supplier_proposals_decided() returns trigger
language plpgsql security definer set search_path = public as $$
declare p prices%rowtype; it jsonb; n numeric; yes boolean := new.status = 'accepted'; words text; kind text;
begin
  if old.status <> 'pending' or new.status = 'pending' or new.kind = 'still' then return null; end if;
  select * into p from prices x where x.shop_id = new.shop_id and x.id = new.price_id;
  n := ow_sup_said(new);
  if new.kind = 'price' then
    if not yes then n := round(ow_price_row_cost(p.tiers, p.retail, p.wholesale)); end if;
    it := ow_sup_item(new.shop_id, coalesce(new.product_id, p.product_id), p.variant_idx, null, p.unit);
    words := case when yes then 'Price saved · ' else 'Old price kept · ' end || (it ->> 'name') || coalesce(' ' || ow_money(n), ''); kind := case when yes then 'saved' else 'kept' end;
  else
    it := case when new.kind = 'new' then jsonb_build_object('id', 'offer:' || new.id, 'name', coalesce(new.payload ->> 'name', 'An item'), 'unit', '') else ow_sup_item(new.shop_id, new.product_id, null, null, null) end;
    words := case when yes then 'Listed · ' || (it ->> 'name') || coalesce(' ' || ow_money(n), '') else 'Not listed · ' || (it ->> 'name') end; kind := case when yes then 'listed' else 'not_listed' end;
  end if;
  perform ow_push_supplier(new.shop_id, new.supplier_id, 'supplier.price.decided', words, jsonb_build_object('notice', jsonb_strip_nulls(jsonb_build_object('kind', kind, 'item', it, 'price', n))), 'supdecided:' || new.id);
  return null;
exception when others then
  raise notice 'push (price decided): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
drop trigger if exists supplier_proposals_decided on supplier_proposals;
create trigger supplier_proposals_decided after update on supplier_proposals for each row execute function supplier_proposals_decided();

-- Signed in the first time: Sourcing hears "In the app". A new PIN asked for: Sourcing hears that too (D26), at most once an hour.
create or replace function supplier_sessions_joined() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update supplier_accounts set joined_at = now() where shop_id = new.shop_id and supplier_id = new.supplier_id and joined_at is null;
  if found then perform ow_sup_tell(new.shop_id, new.supplier_id, 'supplier.joined', 'In the app', null, 'supplier.edit', jsonb_build_object('table', 'suppliers', 'id', new.supplier_id), 'supjoined:' || new.supplier_id); end if;
  return null;
exception when others then
  raise notice 'push (supplier joined): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
drop trigger if exists supplier_sessions_joined on supplier_sessions;
create trigger supplier_sessions_joined after insert on supplier_sessions for each row execute function supplier_sessions_joined();

-- A session ended, by them or by the shop: that phone hears nothing more.
create or replace function supplier_sessions_ended() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from supplier_push_subscriptions where session_id = new.id;
  return null;
end $$;
drop trigger if exists supplier_sessions_ended on supplier_sessions;
create trigger supplier_sessions_ended after update of revoked_at on supplier_sessions for each row when (new.revoked_at is not null) execute function supplier_sessions_ended();

create or replace function supplier_accounts_ow_supplier() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.pin_requested_at is not null and new.pin_requested_at is distinct from old.pin_requested_at then
    perform ow_sup_tell(new.shop_id, new.supplier_id, 'supplier.pin.asked', 'New PIN asked', null, 'supplier.edit', jsonb_build_object('table', 'suppliers', 'id', new.supplier_id),
      'suppin:' || new.supplier_id || ':' || to_char(new.pin_requested_at at time zone 'UTC', 'YYYYMMDDHH24'));
  end if;
  return null;
exception when others then
  raise notice 'push (supplier pin): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
drop trigger if exists supplier_accounts_ow_supplier on supplier_accounts;
create trigger supplier_accounts_ow_supplier after update on supplier_accounts for each row execute function supplier_accounts_ow_supplier();

-- =====================================================================
-- 7. THE SHOP'S SIDE
-- =====================================================================

-- Who holds the question answers it: corrected (to what), or kept as it was.
-- It says so to the supplier; the bill or the count is put right where it lives.
create or replace function answer_supplier_question(p_id bigint, p_corrected boolean, p_now numeric default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare q supplier_questions%rowtype; n numeric; count_q boolean;
begin
  select * into q from supplier_questions where id = p_id for update;
  if q.id is null or not is_shop_member(q.shop_id) then raise exception 'That question is gone.' using errcode = 'P0002'; end if;
  perform ow_need(q.shop_id, q.task, 'Answering this');
  if q.status <> 'open' then return jsonb_build_object('ok', true, 'already', true, 'status', q.status); end if;
  if p_corrected is null then raise exception 'Corrected, or kept as it was?' using errcode = '22023'; end if;
  if p_corrected and (p_now < 0 or p_now > 1000000000000) then raise exception 'A figure is never below 0.' using errcode = '22023'; end if;
  n := case when p_corrected then coalesce(p_now, q.was) else q.was end;
  count_q := q.about = 'pickup' and q.why = 'how_many';
  update supplier_questions set status = case when p_corrected then 'corrected' else 'kept' end, now = case when p_corrected then n end, answered_at = now(), answered_by = auth.uid() where id = q.id;
  perform ow_push_supplier(q.shop_id, q.supplier_id, 'supplier.question.decided',
    case when p_corrected then 'Corrected · ' else 'Kept as it was · ' end || q.label || coalesce(' · ' || case when count_q then ow_sup_n(n) else ow_money(n) end, ''),
    jsonb_build_object('about', q.about, 'id', q.ref, 'notice',
      jsonb_strip_nulls(jsonb_build_object('kind', case when p_corrected then 'corrected' else 'kept_as_was' end, 'price', case when not count_q then n end, 'qty', case when count_q then n end))), 'supqdone:' || q.id);
  perform ow_sourcing_log(q.shop_id, q.task, 'Supplier question: ' || q.words || ' · ' || case when p_corrected then 'corrected' else 'kept as it was' end,
    jsonb_build_object('table', 'supplier_questions', 'id', q.id), jsonb_build_object('was', q.was), jsonb_build_object('now', n));
  return jsonb_build_object('ok', true, 'status', case when p_corrected then 'corrected' else 'kept' end);
end $$;

-- Sourcing's answer to a price or an offer. Yes writes the price as the old
-- console's Accept does (index.html prxApplyProposal), on the side of the list
-- the row keeps its price (src/core/sourcing/supabase/write.ts figures), dated
-- today and confirmed, so it counts in the day's share (D10). An offer of an
-- item we don't have is only answered: listing it is Sourcing's List.
create or replace function decide_supplier_price(p_id bigint, p_yes boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  x supplier_proposals%rowtype;
  r prices%rowtype;
  pk numeric; base numeric; steps jsonb; ret numeric; whole numeric; was numeric; pid bigint;
begin
  select * into x from supplier_proposals where id = p_id for update;
  if x.id is null or not is_shop_member(x.shop_id) then raise exception 'That price is gone.' using errcode = 'P0002'; end if;
  perform ow_need(x.shop_id, 'price.list', 'Answering a supplier''s price');
  if x.status <> 'pending' then return jsonb_build_object('ok', true, 'already', true, 'status', x.status); end if;
  if p_yes is null then raise exception 'Save it, or keep the old price?' using errcode = '22023'; end if;
  if p_yes and x.kind in ('still', 'price', 'add') then
    select * into r from prices p where p.shop_id = x.shop_id and p.supplier_id = x.supplier_id
       and case when x.kind = 'add' then p.product_id = x.product_id and p.variant_idx is null else p.id = x.price_id end order by p.id limit 1 for update;
    if x.kind <> 'add' and r.id is null then raise exception 'That price is no longer on the list.' using errcode = 'P0002'; end if;
    if x.kind = 'add' and (select p.type = 'variable' and jsonb_array_length(ow_sup_arr(p.variants)) > 0 from products p where p.shop_id = x.shop_id and p.id = x.product_id) is distinct from false then
      raise exception 'It comes in sizes: add its price on the list, then answer.' using errcode = '22023';
    end if;
    was := round(ow_price_row_cost(r.tiers, r.retail, r.wholesale));
    if x.kind <> 'still' then
      base := case when x.kind = 'price' then coalesce((select min(ow_num(e ->> 'minQty')) from jsonb_array_elements(ow_sup_arr(r.tiers)) e where ow_num(e ->> 'minQty') > 0), 1) else 1 end;
      select jsonb_agg(jsonb_build_object('minQty', z.q, 'price', z.p) order by z.q) into steps from (
        select distinct on (y.q) y.q, y.p from (
          select base as q, round(ow_num(x.payload ->> 'unitPrice')) as p, 0 as o where x.kind = 'price'
          union all select greatest(1, floor(ow_num(e ->> 'qty'))), round(ow_num(e ->> 'price')), 1 from jsonb_array_elements(ow_sup_arr(x.payload -> 'lines')) e where x.kind = 'add' or ow_num(e ->> 'qty') > base) y
         where y.p > 0 order by y.q, y.o) z;
      if steps is null then raise exception 'There is no price in it.' using errcode = '22023'; end if;
      pk := coalesce(r.pack_qty, 0);
      select (array_agg(ow_num(e ->> 'price') order by n) filter (where pk = 0 or ow_num(e ->> 'minQty') < pk))[1], (array_agg(ow_num(e ->> 'price') order by n) filter (where pk > 0 and ow_num(e ->> 'minQty') >= pk))[1] into ret, whole
        from jsonb_array_elements(steps) with ordinality z(e, n);
      if r.wholesale is not null and r.retail is null and whole is null then
        whole := ow_num(steps -> 0 ->> 'price'); ret := null;
        if jsonb_array_length(ow_sup_arr(r.tiers)) = 0 and jsonb_array_length(steps) = 1 then steps := '[]'::jsonb; end if;
      end if;
    end if;
    if r.id is null then
      pid := ow_next_row_id(x.shop_id, 'row:price', 0);
      insert into prices (id, shop_id, product_id, supplier_id, wholesale, retail, date, unit, pack_unit, pack_qty, tiers, price_source, out_of_stock, confirmed_by, confirmed_via)
           values (pid, x.shop_id, x.product_id, x.supplier_id, whole, ret, ow_today(), '', '', 0, steps, 'confirmed', false, auth.uid(), 'supplier');
    else
      pid := r.id;
      update prices p set tiers = coalesce(steps, p.tiers), wholesale = case when x.kind = 'still' then p.wholesale else whole end, retail = case when x.kind = 'still' then p.retail else ret end,
             date = ow_today(), price_source = 'confirmed', last_asked_at = null, confirmed_by = auth.uid(), confirmed_via = 'supplier' where p.shop_id = x.shop_id and p.id = r.id;
    end if;
  end if;
  update supplier_proposals set status = case when p_yes then 'accepted' else 'declined' end, decided_at = now(), payload = case when was is not null then payload || jsonb_build_object('was', was) else payload end where id = x.id;
  perform ow_sourcing_log(x.shop_id, 'price.list', case when p_yes then 'Took ' else 'Kept the old price, not ' end || coalesce((select s.name from suppliers s where s.shop_id = x.shop_id and s.id = x.supplier_id), 'a supplier') || '''s price: '
      || coalesce(x.payload ->> 'name', ow_sup_name(x.shop_id, x.product_id, r.variant_idx, null)) || coalesce(' ' || ow_money(was) || ' →', '') || coalesce(' ' || ow_money(ow_sup_said(x)), ''),
    jsonb_build_object('table', 'supplier_proposals', 'id', x.id, 'priceId', pid), jsonb_build_object('price', was), jsonb_build_object('price', ow_sup_said(x), 'yes', p_yes));
  return jsonb_build_object('ok', true, 'status', case when p_yes then 'accepted' else 'declined' end, 'priceId', pid);
end $$;

-- The one-time link (Q1: supplier.edit). The code is made here, told once in
-- this answer, and kept only as its hash. gen_random_uuid is the database's
-- strong random (122 bits), so nobody guesses one in 7 days.
create or replace function ow_sup_code(p_code text) returns text
language sql immutable as $$ select encode(sha256(convert_to(coalesce(p_code, ''), 'UTF8')), 'hex') $$;
create or replace function ow_sup_link(p_shop uuid, p_supplier text, p_what text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  code text := replace(gen_random_uuid()::text, '-', '');
  until timestamptz := now() + interval '7 days';
begin
  update supplier_accounts set open_hash = ow_sup_code(code), open_expires_at = until, open_used_at = null, invited_by = auth.uid(), pin_requested_at = null where shop_id = p_shop and supplier_id = p_supplier;
  perform ow_sourcing_log(p_shop, 'supplier.edit', p_what || ' · ' || coalesce((select s.name from suppliers s where s.shop_id = p_shop and s.id = p_supplier), p_supplier), jsonb_build_object('table', 'suppliers', 'id', p_supplier));
  return jsonb_build_object('code', code, 'expiresAt', ow_sup_iso(until), 'name', (select s.name from suppliers s where s.shop_id = p_shop and s.id = p_supplier),
    'phone', (select '256' || a.phone from supplier_accounts a where a.shop_id = p_shop and a.supplier_id = p_supplier), 'shop', (select s.name from shops s where s.id = p_shop));
end $$;

create or replace function invite_supplier(p_shop_id uuid, p_supplier text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s suppliers%rowtype; a supplier_accounts%rowtype; ph text; other text;
begin
  perform ow_need(p_shop_id, 'supplier.edit', 'Inviting a supplier');
  select * into s from suppliers where shop_id = p_shop_id and id = p_supplier;
  if s.id is null then raise exception 'That supplier is not on file.' using errcode = 'P0002'; end if;
  select * into a from supplier_accounts where shop_id = p_shop_id and supplier_id = p_supplier for update;
  if a.status = 'suspended' then raise exception '% is stopped from the app. An admin lets them back in first.', s.name using errcode = '22023'; end if;
  if a.supplier_id is null then
    -- The last nine digits of their number, as supplier-accounts keeps it.
    select right(d, 9) into ph from (select regexp_replace(coalesce(z, ''), '\D', '', 'g') as d, n from unnest(array[s.phone, s.phone2]) with ordinality u(z, n)) y where length(d) >= 9 order by n limit 1;
    if ph is null then raise exception '% has no phone number on file. Add it first.', s.name using errcode = '22023'; end if;
    select coalesce(o.name, 'another supplier') into other from supplier_accounts x left join suppliers o on o.shop_id = x.shop_id and o.id = x.supplier_id where x.shop_id = p_shop_id and x.phone = ph;
    if found then raise exception 'That phone number is %''s in the app already.', other using errcode = '23505'; end if;
    insert into supplier_accounts (shop_id, supplier_id, phone) values (p_shop_id, p_supplier, ph);
  end if;
  return ow_sup_link(p_shop_id, p_supplier, 'Invited to the app');
end $$;

-- A new way in for one who lost theirs: a fresh link, not four figures. A PIN is
-- hashed in the functions (PBKDF2) and typed by hand; a link opens in one tap.
create or replace function new_supplier_pin(p_shop_id uuid, p_supplier text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a supplier_accounts%rowtype;
begin
  perform ow_need(p_shop_id, 'supplier.edit', 'Sending a supplier a new way in');
  select * into a from supplier_accounts where shop_id = p_shop_id and supplier_id = p_supplier for update;
  if a.supplier_id is null then raise exception 'They are not in the app yet. Invite them.' using errcode = 'P0002'; end if;
  if a.status = 'suspended' then raise exception 'They are stopped from the app. An admin lets them back in first.' using errcode = '22023'; end if;
  return ow_sup_link(p_shop_id, p_supplier, 'New way in sent');
end $$;

-- The phones a push can go to: signed in, on a session that still stands.
create or replace function supplier_phones(p_shop uuid, p_supplier text)
returns table (id bigint, platform text, endpoint text, p256dh text, auth_key text, push_token text, app_build int)
language sql stable security definer set search_path = public as $$
  select x.id, x.platform, x.endpoint, x.p256dh, x.auth_key, x.push_token, x.app_build
    from supplier_push_subscriptions x join supplier_sessions s on s.id = x.session_id join supplier_accounts a on a.shop_id = x.shop_id and a.supplier_id = x.supplier_id
   where x.shop_id = p_shop and x.supplier_id = p_supplier and a.status = 'active' and s.revoked_at is null and s.expires_at > now() $$;

-- Who is in the app, for the shop's one Ask button: a push when their phone
-- takes them, else WhatsApp. No PIN, no code, no number.
create or replace function suppliers_in_app(p_shop_id uuid)
returns table (supplier_id text, status text, pushes boolean, joined_at timestamptz, invited_until timestamptz, pin_requested_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.supplier_id, a.status, exists (select 1 from supplier_phones(a.shop_id, a.supplier_id)),
         a.joined_at, case when a.open_used_at is null then a.open_expires_at end, a.pin_requested_at
    from supplier_accounts a where a.shop_id = p_shop_id and is_shop_member(p_shop_id) $$;

-- =====================================================================
-- 8. SIGN-IN: the link opens the app
-- =====================================================================

-- Whose link it is, before it is opened. It spends nothing. An unknown code is null.
create or replace function supplier_open_who(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', s.name, 'phoneMasked', '+256 ' || left(a.phone, 1) || '•• ••• •' || right(a.phone, 2), 'shop', h.name, 'by', ow_sup_who(a.shop_id, a.invited_by, 'Sourcing'))
         -- Who will ask them, when one person holds supplier.confirm by role; nobody, or two, is not said.
         || coalesce((select jsonb_build_object('buyer', jsonb_build_object('name', min(ow_who(m.shop_id, m.user_id)), 'job', 'Buyer')) from shop_members m join role_tasks r on r.role = m.role and r.task = 'supplier.confirm'
                       where m.shop_id = a.shop_id and m.role not in ('owner', 'admin') having count(*) = 1 and min(ow_who(m.shop_id, m.user_id)) is not null), '{}'::jsonb)
         || case when a.open_used_at is not null or a.open_expires_at <= now() then jsonb_build_object('old', true) else '{}'::jsonb end
    from supplier_accounts a join suppliers s on s.shop_id = a.shop_id and s.id = a.supplier_id join shops h on h.id = a.shop_id
   where a.open_hash = ow_sup_code(p_code) and a.status = 'active' and length(coalesce(p_code, '')) >= 16 $$;

-- Opens it, once: the session supplier-portal checks (0132), for 30 days.
create or replace function supplier_open(p_code text, p_device text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a supplier_accounts%rowtype; token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  select * into a from supplier_accounts x where x.open_hash = ow_sup_code(p_code) and x.status = 'active' and length(coalesce(p_code, '')) >= 16 for update;
  if a.supplier_id is null or a.open_used_at is not null or a.open_expires_at <= now() then return ow_sup_no('gone', 'This link is old. Ask for a new one'); end if;
  update supplier_accounts set open_used_at = now(), last_seen_at = now(), pin_requested_at = null where shop_id = a.shop_id and supplier_id = a.supplier_id;
  insert into supplier_sessions (shop_id, supplier_id, token_hash, device_id, expires_at) values (a.shop_id, a.supplier_id, ow_sup_code(token), left(coalesce(nullif(p_device, ''), 'phone'), 80), now() + interval '30 days');
  return jsonb_build_object('ok', true, 'token', token, 'shopId', a.shop_id, 'phone', '0' || a.phone, 'name', (select s.name from suppliers s where s.shop_id = a.shop_id and s.id = a.supplier_id));
end $$;

-- ---------------------------------------------------------------------
-- Who may call what. The supplier's own are the server's alone; the shop's are
-- a signed-in member's, and each asks for its task.
-- ---------------------------------------------------------------------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
             and (p.proname ~ '^ow_sup_' or p.proname in ('ow_push_supplier', 'ow_push_supplier_answer', 'supplier_day', 'supplier_say', 'supplier_open', 'supplier_open_who', 'supplier_phones', 'supplier_sessions_ended', 'push_outbox_ow_actions',
                  'saved_quotes_ow_supplier', 'collection_trips_ow_supplier', 'store_asks_ow_supplier', 'prices_ow_supplier', 'sourcing_leads_ow_supplier', 'purchase_invoices_ow_supplier',
                  'supplier_proposals_ow_push', 'supplier_proposals_decided', 'supplier_sessions_joined', 'supplier_accounts_ow_supplier',
                  'answer_supplier_question', 'decide_supplier_price', 'invite_supplier', 'new_supplier_pin', 'suppliers_in_app')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('supplier_day', 'supplier_say', 'supplier_open', 'supplier_open_who', 'supplier_phones') then execute format('grant execute on function %s to service_role', f.sig); end if;
    if f.proname in ('answer_supplier_question', 'decide_supplier_price', 'invite_supplier', 'new_supplier_pin', 'suppliers_in_app') then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
