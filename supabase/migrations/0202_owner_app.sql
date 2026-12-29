-- 0202 · The Owner redesign: the log as acts, stepping in on more kinds, one
-- push to whoever made the decision the owner changed, the evening summary's
-- words, hiring, the shop's goal, and deleting for good
-- (docs/spec/04-screens-owner-data.md §1-§4, the names and shapes;
-- docs/audit/owner/handover.md §1, §2, §4; docs/audit/owner/evidence/log.md,
-- the N and T numbers below; Kevin approved the canvas on 29 Dec 2026).
--
-- THE LOG. Two triggers on decision_log do the work, so no money function is
-- touched: one before the line is kept (which act it belongs to, who, and what
-- the line was missing), one after it (a short or over per account; an owner's
-- number told to the people who use it).
--   · act_id: every line one act writes carries the same one. A phone that logs
--     in a second request joins the act it finishes (2 minutes, same person).
--   · New lines, from triggers on the tables they are about: N1 and N2 (an
--     owner's or admin's limit, void, cancel), N3 (variance.book, an account),
--     N4 (a yard extra), N5 (a count taken, or asked for again), N6 (a promise),
--     N10 (a trip given to someone), N11 (an order the 24-hour run skipped).
--     A phone that still logs one of these itself is not written twice.
--   · Filled in: T1-T4, T6, T8-T10, T13-T15. Words: Billed, Took the check-in,
--     bonus paid.
--   Nothing already in the log is rewritten. A line that can't be filled in is
--   kept as it came; a line or a push that fails never stops the act.
--
-- REPLACES (each from its last definition)
--   owner_step_in, owner_set_task, owner_set_preset   0127   a key; more kinds; pushes
--   ow_owner_digest                                   0127   counts acts, new words, same job
--   decide_payment_ask                                0130   writes its line (N7); nothing else changes
-- NEW: owner_log_days, owner_set_goal, owner_save_person, delete_check, delete_for_good, ow_set_limit
--   (inside), and what they read: ow_acts, ow_act_*, ow_delete_*.
-- AN ORDER that names, newly, a customer, supplier or item deleted for good is refused (22023, OWGONE), so a delete and an
--   order written at the same moment can't miss each other. Nothing else about writing an order changes.
-- PUSH: owner.changed, never to an owner. While the owner steps in, the role function's own
--   push of the same change (goal.set, restock.held, restock.released, customer.changed) is not sent too.
-- RIGHTS: none changes hands; no role_tasks row. A person may read the line that answers their own.
--
-- Needs 0197 and everything before it (its keys). Safe to run twice.
--
-- DO NOT RUN 0127 AGAIN AFTER THIS. It would put its old owner_step_in, owner_set_task and owner_set_preset back
--   beside these, two of each, and the app's calls would fail as ambiguous; and the old evening summary with them.
--   If it has been run, run this file once more: it drops the old three and puts its own back.
--
-- CHECK AFTERWARDS (read-only):
--   select count(*) from pg_proc where proname in ('owner_step_in', 'owner_set_task', 'owner_set_preset',
--     'ow_owner_digest', 'owner_log_days', 'owner_set_goal', 'owner_save_person', 'delete_check', 'delete_for_good');  -- 9
--   select count(*) from pg_trigger where tgname like '%\_ow\_owner\_%';                                              -- 12
--   select jobname, schedule from cron.job where jobname = 'ow-owner-digest';                                         -- 0 * * * *
--
-- ROLLBACK: drop every trigger named like '%_ow_owner_%' and the policy "the answer to your own line"; drop
--   owner_step_in, owner_set_task and owner_set_preset by their new arguments and run them again from 0127,
--   with ow_owner_digest; decide_payment_ask from 0130; drop the new functions. act_id can stay.
-- ---------------------------------------------------------------------

alter table decision_log add column if not exists act_id uuid;
create index if not exists decision_log_act_idx on decision_log (shop_id, act_id) where act_id is not null;
-- What happened since to the same thing (a customer, an item, a number of the shop's).
create index if not exists decision_log_ref_idx on decision_log (shop_id, (ref ->> 'table'), (ref ->> 'id'), at desc);
-- What was deleted for good: a handful of rows, asked when an order names something new.
create index if not exists decision_log_gone_idx on decision_log (shop_id, (ref ->> 'table'), (ref ->> 'id')) where task = 'delete.good';
-- A customer's orders, newest first: whose customer they are (ow_taker, twice for every limit in the log) read every order.
create index if not exists saved_quotes_customer_idx on saved_quotes (shop_id, (payload ->> 'customerId'), id desc);

-- =====================================================================
-- 1. WORDS: one place for each, used by the screen, the push and the summary
-- =====================================================================

create or replace function ow_owner_arr(j jsonb) returns jsonb
language sql immutable as $$ select case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end $$;

-- "Cash only again" reads "cash only again" in a push.
create or replace function ow_lc(p text) returns text
language sql immutable as $$ select lower(left(p, 1)) || substr(p, 2) $$;

-- A count as people read it: "1,200", "2.5".
create or replace function ow_count(n numeric) returns text
language sql immutable as $$ select case when n < 0 then '-' else '' end || to_char(trunc(abs(n)), 'FM999,999,999,999,990') || coalesce(substring(trim_scale(n)::text from '\.\d+$'), '') $$;

create or replace function ow_mins_word(m numeric) returns text
language sql immutable as $$
  select case when coalesce(m, 0) <= 0 then 'No limit'
    when mod(m, 1440) = 0 then trim_scale(m / 1440) || case when m = 1440 then ' day' else ' days' end
    when mod(m, 60) = 0 then trim_scale(m / 60) || ' h'
    when m > 60 then floor(m / 60) || ' h ' || lpad(round(mod(m, 60))::text, 2, '0') else round(m) || ' min' end $$;

-- A markup, of a product or of the shop: "25%", "2,000", or the shop's. Of several, the one that differs from j2.
create or replace function ow_markup_word(j jsonb, j2 jsonb default null) returns text
language plpgsql immutable as $$
declare k text; pick text; v numeric;
begin
  foreach k in array array['wholesaleMarkup', 'retailMarkup', 'stockWholesaleMarkup', 'stockRetailMarkup', 'wholesale', 'retail'] loop
    continue when not (j ? (k || 'Value') or j ? (k || 'Type'));
    pick := coalesce(pick, k);
    exit when j2 is null;
    if j -> (k || 'Value') is distinct from j2 -> (k || 'Value') or j -> (k || 'Type') is distinct from j2 -> (k || 'Type') then pick := k; exit; end if;
  end loop;
  v := ow_num(j ->> (pick || 'Value'));
  if v is null then return 'Shop''s markup'; end if;
  return case when coalesce(j ->> (pick || 'Type'), j2 ->> (pick || 'Type'), 'percent') = 'fixed' then ow_money(v) else trim_scale(v) || '%' end;
end $$;

-- The stage whose limit changed.
create or replace function ow_stage_changed(j jsonb, j2 jsonb) returns text
language sql immutable as $$
  select k from unnest(array['draft', 'awaiting_goods', 'preparing', 'pending_delivery']) with ordinality u(k, n)
   order by (coalesce(ow_num(j ->> k), 0) <> coalesce(ow_num(j2 ->> k), 0)) desc, n limit 1 $$;

-- A number the shop runs on, by its key in app_settings.presets.
create or replace function ow_preset_word(p_key text, j jsonb, j2 jsonb) returns text
language sql immutable as $$
  select case when j is null or jsonb_typeof(j) <> 'object' then null
    when p_key = 'defaultMarkup' then ow_markup_word(j, j2)
    when p_key = 'creditHold' then case when j ->> 'on' = 'false' then 'Off' else trim_scale(ow_num(j ->> 'days')) || ' days' end
    when p_key = 'orderStageLimits' then ow_mins_word(ow_num(j ->> ow_stage_changed(j, j2)))
    when p_key = 'priceReview' then ow_count(ow_num(j ->> 'perDay')) end $$;

-- A limit: "Cash only", "3,000,000", "3,000,000 · 30 d" when the days changed too.
create or replace function ow_limit_word(p_limit numeric, p_terms numeric, p_days boolean) returns text
language plpgsql immutable as $$
begin
  if p_limit is null then return case when p_terms is null then 'Cash only' else trim_scale(p_terms) || ' d' end; end if;
  return ow_money(p_limit) || case when p_days and p_terms is not null then ' · ' || trim_scale(p_terms) || ' d' else '' end;
end $$;

-- A short or over, an account at a time: "5,000 short · 3,000 over".
create or replace function ow_gap_words(p_gaps jsonb) returns text
language sql immutable as $$
  select string_agg(ow_money(abs(ow_num(g ->> 'amount'))) || case when ow_num(g ->> 'amount') < 0 then ' short' else ' over' end, ' · ' order by n)
    from jsonb_array_elements(ow_owner_arr(p_gaps)) with ordinality x(g, n) where coalesce(ow_num(g ->> 'amount'), 0) <> 0 $$;

create or replace function ow_role_word(p text) returns text
language sql immutable as $$ select case p when 'staff' then 'The yard' when 'worker' then 'Yard worker' when 'delivery' then 'Driver' else initcap(coalesce(p, 'someone')) end $$;

-- The jobs a role holds, in the words on the owner's switches (docs/canvas/owner-agent/tools/team_parts.py; owner.html TASK_WORDS).
create or replace function ow_task_word(p text) returns text
language sql immutable as $$
  select coalesce('{"price.approve": "Set a price", "credit.release": "On credit", "markup.set": "Markups", "credit.set": "Limits", "invoice.void": "Void", "order.cancel": "Cancel", "credit_note.raise": "Credit notes",
    "pick.settle": "Packed short", "agent.change": "Agents'' asks", "stock.writeoff": "Write-offs", "trip.difference": "Check-ins", "restock.hold": "Restock", "stock.correct": "Stock takes", "invoice.make": "Bill an order",
    "goal.set": "Goals", "team.limits": "Stage limits", "order.move": "Move orders on", "order.assign": "Give a job", "team.nudge": "Nudge", "customer.edit": "Edit customers", "customer.merge": "Merge customers",
    "debt.open": "Opening balances", "margin.see": "See costs", "chat.move": "Move chats", "chat.take": "Take a chat", "promise.record": "Promises", "payment.receive": "Take money", "statement.send": "Send statements",
    "agent.pay": "Pay agents", "asset.edit": "Assets", "bill.pay": "Pay bills", "bill.record": "Record bills", "cash.expense": "Money out", "cash.income": "Money in", "cash.transfer": "Move money", "consign.settle": "Goods left with us",
    "day.close": "Close the day", "day.count": "Count the money", "day.open": "Open a day again", "finance.see": "See the money", "invoice.send": "Send bills", "loan.edit": "Loans", "payment.edit": "Correct money",
    "payroll.run": "Wages and rent", "trip.cash": "Trip cash", "variance.book": "Short and over", "buy.restock": "Buy for the shelf", "line.drop": "Drop a line", "line.reprice": "Take a new cost", "line.switch": "Switch supplier",
    "price.confirm": "Confirm prices", "supplier.confirm": "Ask suppliers", "trip.collect": "Ride a trip", "trip.plan": "Plan trips", "price.list": "The price list", "product.edit": "Items", "sourcing.lead": "Find items", "supplier.edit": "Suppliers",
    "cancel.ask": "Ask to cancel", "counter.sell": "Sell at the counter", "msg.reply": "Reply in chats", "quote.make": "Take orders", "sourcing.ask": "Ask for an item", "order.deliver": "Deliver", "order.load": "Load", "order.pick": "Pack",
    "route.lock": "Lock a route", "stock.count": "Count the shelf", "stock.receive": "Put on the shelf", "stock.report": "Report damage", "trip.checkin": "Check trips in"}'::jsonb ->> p, p) $$;

create or replace function ow_owner_word(p_shop uuid) returns text
language sql stable security definer set search_path = public as $$ select coalesce(ow_who(p_shop, auth.uid()), 'The owner') $$;

-- The one who holds a role, by first name; "The Manager" when nobody or several do.
create or replace function ow_role_who(p_shop uuid, p_role text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select min(ow_who(m.shop_id, m.user_id)) from shop_members m where m.shop_id = p_shop and m.role = p_role having count(*) = 1), 'The ' || initcap(p_role)) $$;

-- =====================================================================
-- 2. ONE ACT, ONE ENTRY
-- =====================================================================

-- The order a line is about, however it names it (a stock line names it only in its words).
create or replace function ow_act_order(p_shop uuid, p_ref jsonb, p_what text) returns bigint
language plpgsql stable security definer set search_path = public as $$
declare tb text := p_ref ->> 'table'; o numeric; rid uuid;
begin
  o := coalesce(ow_num(p_ref ->> 'order'), ow_num(p_ref ->> 'quote_id'), case when tb = 'saved_quotes' then ow_num(p_ref ->> 'id') end);
  if o is null and tb = 'stock_log' then o := substring(p_what from 'INV-0*(\d+)\s*$')::numeric; end if;
  if o is null and tb in ('cancel_asks', 'payment_asks', 'invoice_asks', 'refunds_due') then
    rid := ow_uuid(p_ref ->> 'id');
    if tb = 'cancel_asks' then select a.quote_id into o from cancel_asks a where a.shop_id = p_shop and a.id = rid;
    elsif tb = 'payment_asks' then select a.quote_id into o from payment_asks a where a.shop_id = p_shop and a.id = rid;
    elsif tb = 'invoice_asks' then select a.quote_id into o from invoice_asks a where a.shop_id = p_shop and a.id = rid;
    else select a.order_id into o from refunds_due a where a.shop_id = p_shop and a.id = rid; end if;
  end if;
  return case when o between 0 and 9e15 then o::bigint end;
end $$;

-- What makes two lines written together one act: the same order, trip, day or thing. Null: nothing to share.
create or replace function ow_act_key(p_shop uuid, p_task text, p_ref jsonb, p_what text) returns text
language plpgsql stable security definer set search_path = public as $$
declare o bigint := ow_act_order(p_shop, p_ref, p_what); trip text := substring(p_what from '^Price paid on trip (\S+)');
begin
  if o is not null then return 'o:' || o || case when p_task = 'price.approve' then ':' || coalesce(p_ref ->> 'line', '') else '' end; end if;
  if trip is not null then return 't:' || ow_trip_round(trip); end if;
  if p_ref ->> 'table' is null or coalesce(p_ref ->> 'id', p_ref ->> 'ids', p_ref ->> 'key') is null then return null; end if;
  if p_ref ->> 'table' = 'cash_days' then return 'd:' || (p_ref ->> 'id'); end if;
  return (p_ref ->> 'table') || ':' || coalesce(p_ref ->> 'id', p_ref ->> 'ids', '') || ':' || coalesce(p_ref ->> 'key', '') || case when p_ref ->> 'table' = 'customers' then '' else ':' || p_task end;
end $$;

-- A line from before 0202: the same shop, person, moment and thing.
create or replace function ow_act_of(l decision_log) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(l.act_id, md5(l.shop_id || '|' || coalesce(l."by"::text, l.role, '') || '|' || l.at || '|' || coalesce(ow_act_key(l.shop_id, l.task, l.ref, l.what), l.id::text))::uuid) $$;

-- A line the database writes for an act no function logs. It never stops the act.
create or replace function ow_own_log(p_shop uuid, p_task text, p_what text, p_amount numeric, p_ref jsonb, p_before jsonb, p_after jsonb, p_role text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('ow.own_log', '1', true);
  insert into decision_log (shop_id, by, by_name, role, task, what, amount, ref, before, after)
       values (p_shop, case when p_role = 'auto' then null else auth.uid() end, case when p_role = 'auto' then 'The 24-hour run' end, p_role, p_task, left(p_what, 300), round(p_amount), p_ref, p_before, p_after);
  perform set_config('ow.own_log', '', true);
exception when others then
  raise notice 'decision_log: % (%)', sqlerrm, sqlstate;
end $$;

create or replace function decision_log_ow_owner_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  own boolean := coalesce(current_setting('ow.own_log', true), '') = '1';
  step uuid := ow_uuid(current_setting('ow.step_in', true));
  tb text := new.ref ->> 'table';
  o bigint;
  k text;
  acts jsonb;
  r text;
  nm text;
  q saved_quotes%rowtype;
  p record;
  dact uuid;
  dbefore jsonb;
  near timestamptz := now() - interval '2 minutes';
begin
  -- Which act a line is part of is worked out here, never taken from a phone: it could put a line behind another's.
  new.act_id := null;
  begin
    -- Who (T9, T10): the login's own name and role, whatever the function wrote.
    if new."by" is not null then
      select m.role, m.display_name into r, nm from shop_members m where m.shop_id = new.shop_id and m.user_id = new."by";
      new.role := coalesce(r, new.role);
      if nullif(btrim(coalesce(new.by_name, '')), '') is null then
        new.by_name := coalesce((select nullif(btrim(s.name), '') from staff s where s.shop_id = new.shop_id and s.user_id = new."by" limit 1), case when nm !~ '@' then nullif(btrim(nm), '') end);
      end if;
    end if;
    -- Only the owner's own step answers a line.
    if step is not null then new.steps_in := step; elsif new.steps_in is not null and not is_shop_admin(new.shop_id) then new.steps_in := null; end if;

    -- The owner setting a number to what it already is: nothing was decided (set_shop_preset takes no key).
    if new.steps_in is null and new.role in ('owner', 'admin') and tb = 'app_settings' and new.after ? (new.ref ->> 'key')
       and new.before -> (new.ref ->> 'key') = new.after -> (new.ref ->> 'key') then return null; end if;

    -- A phone (or a push's button) logging what the database just logged for the same act: once is enough.
    if not own and new."by" is not null and (tb in ('stock_counts', 'store_asks') or new.task = 'promise.record') and exists (
         select 1 from decision_log x where x.shop_id = new.shop_id and x.by = new."by" and x.at >= near and x.task = new.task and x.ref ->> 'table' = tb
            and x.ref ->> 'id' = new.ref ->> 'id' and (tb <> 'customers' or x.ref ? 'promise')) then return null; end if;

    o := ow_act_order(new.shop_id, new.ref, new.what);
    -- The words the apps use.
    new.what := regexp_replace(regexp_replace(regexp_replace(new.what, '^Invoiced INV-', 'Billed INV-'), '^Accepted the yard''s count on trip ', 'Took the check-in of trip '), 'commission paid$', 'bonus paid');

    -- T1: what a void or a cancel is worth, and why.
    if tb = 'saved_quotes' and new.what ~ '^(Voided|Cancelled|Closed an agent''s cancelled) order #' then
      select * into q from saved_quotes x where x.shop_id = new.shop_id and x.id = o;
      new.amount := coalesce(new.amount, nullif(round(ow_order_total(new.shop_id, q.payload, false)), 0));
      acts := nullif(current_setting('ow.void_why', true), '')::jsonb;
      nm := coalesce(case when acts ->> 'order' = o::text then acts ->> 'why' end, q.payload ->> 'cancelWhy', q.payload -> 'voidedBy' ->> 'why', q.payload ->> 'voidWhy');
      if nullif(btrim(nm), '') is not null and not coalesce(new.after, '{}'::jsonb) ? 'why' then new.after := coalesce(new.after, '{}'::jsonb) || jsonb_build_object('why', nm); end if;
    -- T2: from and to, in the words.
    elsif new.task = 'markup.set' and tb = 'products' and new.what !~ '→' then
      new.what := new.what || ': ' || ow_markup_word(new.before, new.after) || ' → ' || ow_markup_word(new.after, new.before);
    elsif tb = 'app_settings' and new.ref ->> 'key' in ('defaultMarkup', 'creditHold', 'orderStageLimits') and new.what !~ '→' then
      k := new.ref ->> 'key';
      new.what := new.what || case when k = 'creditHold' then ', was ' || coalesce(ow_preset_word(k, new.before -> k, new.after -> k), 'not set') else
        ': ' || case when k = 'orderStageLimits' then ow_stage_word(ow_stage_changed(new.before -> k, new.after -> k)) || ' ' else '' end
        || coalesce(ow_preset_word(k, new.before -> k, new.after -> k), 'not set') || ' → ' || coalesce(ow_preset_word(k, new.after -> k, new.before -> k), 'not set') end;
    -- T4: yes or no.
    elsif new.task = 'agent.change' and new.what ~ '^Answered ' and new.what !~ ': (agreed|not yet)$' then
      new.what := new.what || case when new.after -> 'cancel' ->> 'agreed' = 'true' or (coalesce(new.after -> 'cancel' ->> 'declined', '') <> 'true' and new.after -> 'change' ->> 'state' = 'agreed') then ': agreed' else ': not yet' end;
    -- T8: the item, and who sells it.
    elsif new.task = 'price.confirm' and tb = 'prices' then
      select x.product_id, x.supplier_id, coalesce(pr.name, x.product_id) as item, coalesce(s.name, x.supplier_id) as sup into p
        from prices x left join products pr on pr.shop_id = x.shop_id and pr.id = x.product_id left join suppliers s on s.shop_id = x.shop_id and s.id = x.supplier_id
       where x.shop_id = new.shop_id and x.id = ow_num(new.ref ->> 'id')::bigint;
      if p.product_id is not null then
        new.ref := new.ref || jsonb_build_object('product', p.product_id, 'supplier', p.supplier_id);
        if new.what ~ '^Price (paid|confirmed)' then new.what := new.what || ' · ' || p.item || ' at ' || p.sup; end if;
      end if;
    -- T13: what the book said before the count.
    elsif new.task = 'day.close' and new.before is null and new.after ? 'book' then new.before := jsonb_build_object('book', new.after -> 'book');
    -- T14: who had the chat.
    elsif new.task in ('chat.move', 'chat.take') and new.before is null and tb = 'wa_conversations' then
      select e.from_user, e.to_user, e.to_name into p from wa_conv_events e where e.shop_id = new.shop_id and e.conversation_id = ow_num(new.ref ->> 'id')::bigint order by e.id desc limit 1;
      if found then
        new.before := jsonb_build_object('owner', p.from_user, 'name', ow_who(new.shop_id, p.from_user));
        new.after := coalesce(new.after, '{}'::jsonb) || jsonb_build_object('owner', p.to_user, 'name', coalesce(ow_who(new.shop_id, p.to_user), p.to_name));
      end if;
    -- T15: the order the goods came back from.
    elsif tb = 'stock_log' and o is not null then new.ref := new.ref || jsonb_build_object('order', o);
    -- A limit raised while a bill is past the hold: the days, as they are now (the bill may be paid when this is read).
    elsif new.task = 'credit.set' and tb = 'customers' and coalesce(ow_num(new.after ->> 'credit_limit'), 0) > coalesce(ow_num(new.before ->> 'credit_limit'), 0) then
      select ow_oldest_debt_days(new.shop_id, new.ref ->> 'id') as late, a.presets -> 'creditHold' as hold into p from shops s left join app_settings a on a.shop_id = s.id where s.id = new.shop_id;
      if coalesce(p.hold ->> 'on', 'true') <> 'false' and p.late > coalesce(ow_num(p.hold ->> 'days'), 21) then new.ref := new.ref || jsonb_build_object('lateDays', p.late); end if;
    end if;

    -- Which act it is part of: one written in this same transaction,
    k := ow_act_key(new.shop_id, new.task, new.ref, new.what);
    acts := coalesce(nullif(current_setting('ow.acts', true), ''), '{}')::jsonb;
    if new.steps_in is not null then k := 'step:' || new.steps_in; end if;
    if new.act_id is null and k is not null then new.act_id := ow_uuid(acts ->> (new.shop_id || k || coalesce(new."by"::text, ''))); end if;
    -- or one this person finished a moment ago in another request.
    if new.act_id is null and new.steps_in is null and new."by" is not null and new.task in ('credit.release', 'invoice.void', 'credit_note.raise', 'order.cancel', 'payment.edit') then
      if new.task = 'credit.release' and o is not null then
        select x.act_id, x.before into dact, dbefore from decision_log x join saved_quotes sq on sq.shop_id = x.shop_id and sq.id = o and sq.payload ->> 'customerId' = x.ref ->> 'id'
         where x.shop_id = new.shop_id and x.by = new."by" and x.at >= near and x.task = 'credit.set' and x.ref ->> 'table' = 'customers' and x.act_id is not null and x.steps_in is null
           and not exists (select 1 from decision_log y where y.shop_id = x.shop_id and y.act_id = x.act_id and y.task = 'credit.release')
         order by x.at desc limit 1;
      elsif new.task <> 'payment.edit' or tb = 'payment_asks' then
        -- An ask said no to is a decision of its own; a second credit note is another act, whatever it put back on the shelf.
        select x.act_id, x.before into dact, dbefore from decision_log x
         where x.shop_id = new.shop_id and x.by = new."by" and x.at >= near and x.task = new.task and x.act_id is not null and x.steps_in is null
           and coalesce(new.after ->> 'status', '') <> 'declined' and coalesce(x.after ->> 'status', '') <> 'declined'
           and (new.task <> 'credit_note.raise' or tb in ('invoice_asks', 'saved_quotes') and x.ref ->> 'table' in ('invoice_asks', 'saved_quotes'))
           and not exists (select 1 from decision_log y where y.shop_id = x.shop_id and y.act_id = x.act_id and y.ref ->> 'table' = tb and tb <> 'stock_log')
           and (ow_act_order(x.shop_id, x.ref, x.what) = o or (tb = 'payment_asks' and x.ref ->> 'table' = 'cash_txns'
                and x.ref ->> 'id' = (select a.cash_txn_id::text from payment_asks a where a.id = ow_uuid(new.ref ->> 'id'))))
         order by x.at desc limit 1;
      end if;
      new.act_id := dact;
    end if;
    -- T3: what they could owe before.
    if new.task = 'credit.release' and new.before is null and o is not null then
      if dact is not null then new.before := jsonb_build_object('limit', dbefore -> 'credit_limit', 'terms', dbefore -> 'terms_days');
      else select jsonb_build_object('limit', c.credit_limit, 'terms', c.terms_days) into new.before
             from saved_quotes sq join customers c on c.shop_id = sq.shop_id and c.id = sq.payload ->> 'customerId' where sq.shop_id = new.shop_id and sq.id = o; end if;
    end if;
    new.act_id := coalesce(new.act_id, gen_random_uuid());
    if k is not null then perform set_config('ow.acts', (acts || jsonb_build_object(new.shop_id || k || coalesce(new."by"::text, ''), new.act_id))::text, true); end if;
  exception when others then
    raise notice 'decision_log (filling in): % (%)', sqlerrm, sqlstate;
  end;
  return new;
end $$;
drop trigger if exists decision_log_ow_owner_fill on decision_log;
create trigger decision_log_ow_owner_fill before insert on decision_log for each row execute function decision_log_ow_owner_fill();

create or replace function decision_log_ow_owner_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare g jsonb; k text := new.ref ->> 'key'; w text;
begin
  -- N3: each account's short or over, under its own task.
  if new.task = 'day.close' then
    for g in select e from jsonb_array_elements(ow_owner_arr(new.after -> 'gaps')) e where coalesce(ow_num(e ->> 'amount'), 0) <> 0 loop
      perform ow_own_log(new.shop_id, 'variance.book', ow_gap_words(jsonb_build_array(g)) || ', ' || ow_account_word(g ->> 'account') || ' · ' || (new.ref ->> 'id'),
        ow_num(g ->> 'amount'), new.ref || jsonb_build_object('account', g -> 'account'), null, g);
    end loop;
  end if;
  -- A number the owner set: told to those whose job uses it. A step in tells them itself.
  if new.steps_in is null and new.role in ('owner', 'admin') and new.ref ->> 'table' = 'app_settings' and k in ('defaultMarkup', 'creditHold', 'orderStageLimits', 'priceReview')
     and new.before -> k is distinct from new.after -> k then
    w := ow_preset_word(k, new.after -> k, new.before -> k);
    if w is distinct from ow_preset_word(k, new.before -> k, new.after -> k)
       -- Prices a day is Sourcing's number: the Buyer holds price.confirm too, and is not told.
       and (k <> 'priceReview' or exists (select 1 from role_tasks t where t.role = 'sourcing' and t.task = 'price.confirm'
            and not exists (select 1 from shop_task_off o where o.shop_id = new.shop_id and o.role = t.role and o.task = t.task))) then
      perform ow_push(new.shop_id, 'owner.changed', ow_owner_word(new.shop_id) || ' changed it',
        case k when 'defaultMarkup' then 'Shop''s markup · ' when 'creditHold' then 'Hold credit after · ' when 'priceReview' then 'Prices a day · '
               else 'Stage limits · ' || ow_stage_word(ow_stage_changed(new.before -> k, new.after -> k)) || ' · ' end || w,
        null, case k when 'defaultMarkup' then 'markup.set' when 'creditHold' then 'credit.set' when 'orderStageLimits' then 'team.limits' end, case when k = 'priceReview' then 'sourcing' end,
        jsonb_build_object('table', 'app_settings', 'id', new.shop_id, 'key', k, 'log', new.id), null);
    end if;
  end if;
  return null;
exception when others then
  raise notice 'decision_log (after): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
drop trigger if exists decision_log_ow_owner_after on decision_log;
create trigger decision_log_ow_owner_after after insert on decision_log for each row execute function decision_log_ow_owner_after();

-- =====================================================================
-- 3. THE LINES NOBODY WROTE
-- =====================================================================

-- N1: an owner's or admin's limit, in the words the Manager's own has (0122 customers_sales_guard).
create or replace function customers_ow_owner_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare l0 numeric; t0 numeric;
begin
  if auth.uid() is null or not is_shop_admin(new.shop_id) then return null; end if;
  if tg_op = 'UPDATE' then l0 := old.credit_limit; t0 := old.terms_days; end if;
  if new.credit_limit is not distinct from l0 and new.terms_days is not distinct from t0 then return null; end if;
  perform ow_own_log(new.shop_id, 'credit.set', 'Credit for ' || coalesce(nullif(new.name, ''), new.id) || ': limit ' || coalesce(new.credit_limit::text, 'none') || ', terms ' || coalesce(new.terms_days::text || ' days', 'none'),
    new.credit_limit, jsonb_build_object('table', 'customers', 'id', new.id), jsonb_build_object('credit_limit', l0, 'terms_days', t0), jsonb_build_object('credit_limit', new.credit_limit, 'terms_days', new.terms_days));
  return null;
exception when others then
  raise notice 'log (limit): % (%)', sqlerrm, sqlstate; return null;
end $$;
drop trigger if exists customers_ow_owner_limit on customers;
create trigger customers_ow_owner_limit after insert or update of credit_limit, terms_days on customers for each row execute function customers_ow_owner_limit();

-- Why an order is called off, for the line the void guard writes before the order is saved (T1).
create or replace function saved_quotes_ow_owner_why() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.voided, false) and not coalesce(old.voided, false) then
    perform set_config('ow.void_why', jsonb_build_object('order', new.id, 'why', coalesce(new.payload ->> 'cancelWhy', new.payload -> 'voidedBy' ->> 'why', new.payload ->> 'voidWhy'))::text, true);
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists a_saved_quotes_ow_owner_why on saved_quotes;
create trigger a_saved_quotes_ow_owner_why before update of voided on saved_quotes for each row execute function saved_quotes_ow_owner_why();

-- N2: an owner's or admin's void or cancel (0122's guard logs only the desk's).
create or replace function saved_quotes_ow_owner_void() returns trigger
language plpgsql security definer set search_path = public as $$
declare cancelled boolean := new.status = 'cancelled' and not coalesce(old.invoiced, false);
begin
  if auth.uid() is null or coalesce(old.voided, false) or not coalesce(new.voided, false) or not is_shop_admin(new.shop_id) then return null; end if;
  perform ow_own_log(new.shop_id, case when cancelled then 'order.cancel' else 'invoice.void' end, case when cancelled then 'Cancelled order #' else 'Voided order #' end || new.id || coalesce(' for ' || nullif(new.client_name, ''), ''),
    null, jsonb_build_object('table', 'saved_quotes', 'id', new.id), jsonb_build_object('voided', false, 'invoiced', old.invoiced), jsonb_build_object('voided', true, 'invoiced', new.invoiced));
  return null;
exception when others then
  raise notice 'log (void): % (%)', sqlerrm, sqlstate; return null;
end $$;
drop trigger if exists saved_quotes_ow_owner_void on saved_quotes;
create trigger saved_quotes_ow_owner_void after update of voided on saved_quotes for each row execute function saved_quotes_ow_owner_void();

-- N4: a yard extra kept or not, wherever it was answered.
create or replace function store_asks_ow_owner_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind <> 'extra' or old.status <> 'sent' or new.status not in ('accepted', 'declined') or auth.uid() is null then return null; end if;
  perform ow_own_log(new.shop_id, 'trip.difference', case when new.status = 'accepted' then 'Kept: ' else 'Not kept: ' end || coalesce(trim_scale(ow_num(new.payload ->> 'qty')) || ' ', '') || coalesce(nullif(new.payload ->> 'name', ''), 'an extra') || ' not on the list',
    ow_num(new.payload -> 'shelved' ->> 'qty') * ow_num(new.payload -> 'shelved' ->> 'cost'), jsonb_strip_nulls(jsonb_build_object('table', 'store_asks', 'id', new.id, 'product', new.payload ->> 'productId')),
    jsonb_build_object('decision', 'sent'), jsonb_build_object('decision', new.status, 'name', new.payload -> 'name', 'qty', new.payload -> 'qty'));
  return null;
exception when others then
  raise notice 'log (extra): % (%)', sqlerrm, sqlstate; return null;
end $$;
drop trigger if exists store_asks_ow_owner_log on store_asks;
create trigger store_asks_ow_owner_log after update of status on store_asks for each row execute function store_asks_ow_owner_log();

-- N5 and T6: a count taken, with what it moved and its worth; or asked for again.
create or replace function stock_counts_ow_owner_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare moved text; worth numeric; b jsonb; a jsonb;
begin
  if old.status <> 'sent' or new.status not in ('accepted', 'recount') or auth.uid() is null then return null; end if;
  if new.status = 'recount' then
    perform ow_own_log(new.shop_id, 'stock.correct', 'Asked for the count again', null, jsonb_build_object('table', 'stock_counts', 'id', new.id), jsonb_build_object('status', 'sent'), jsonb_build_object('status', 'recount'));
    return null;
  end if;
  select string_agg(coalesce(l ->> 'name', 'an item') || ' ' || trim_scale(s) || ' → ' || trim_scale(c), ', ' order by n) filter (where c <> s),
         nullif(sum(abs(c - s) * coalesce(ow_last_known_cost(new.shop_id, l ->> 'key', l ->> 'productId', l ->> 'variantIdx'), 0)), 0),
         jsonb_agg(jsonb_build_object('name', l -> 'name', 'n', s) order by n), jsonb_agg(jsonb_build_object('name', l -> 'name', 'n', c) order by n)
    into moved, worth, b, a
    from (select l, n, coalesce(ow_num(l ->> 'counted'), 0) as c, coalesce(ow_num(l ->> 'system'), 0) as s from jsonb_array_elements(ow_owner_arr(new.lines)) with ordinality x(l, n)) y;
  perform ow_own_log(new.shop_id, 'stock.correct', 'Count taken: ' || coalesce(nullif(new.aisle, ''), 'the shelf') || coalesce(' · ' || moved, ''), worth, jsonb_build_object('table', 'stock_counts', 'id', new.id), b, a);
  return null;
exception when others then
  raise notice 'log (count): % (%)', sqlerrm, sqlstate; return null;
end $$;
drop trigger if exists stock_counts_ow_owner_log on stock_counts;
create trigger stock_counts_ow_owner_log after update of status on stock_counts for each row execute function stock_counts_ow_owner_log();

-- N6: a promise, from whichever app.
create or replace function payment_promises_ow_owner_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return null; end if;
  perform ow_own_log(new.shop_id, 'promise.record', 'Promise to pay ' || coalesce(ow_money(new.amount) || ' ', '') || 'on ' || new.promised_on, new.amount,
    jsonb_build_object('table', 'customers', 'id', new.customer_id, 'promise', new.id), null, jsonb_build_object('on', new.promised_on, 'amount', new.amount, 'why', new.note));
  return null;
exception when others then
  raise notice 'log (promise): % (%)', sqlerrm, sqlstate; return null;
end $$;
drop trigger if exists payment_promises_ow_owner_log on payment_promises;
create trigger payment_promises_ow_owner_log after insert on payment_promises for each row execute function payment_promises_ow_owner_log();

-- N10: a trip given to someone else, once a round.
create or replace function collection_trips_ow_owner_job() returns trigger
language plpgsql security definer set search_path = public as $$
declare who staff%rowtype; rnd text := ow_trip_round(new.id);
begin
  if new.assigned_worker_id is null or new.assigned_worker_id = '__supplier__' or new.assigned_worker_id is not distinct from old.assigned_worker_id
     or auth.uid() is null or not has_task(new.shop_id, 'order.assign') then return null; end if;
  select * into who from staff s where s.shop_id = new.shop_id and s.id = new.assigned_worker_id;
  if who.user_id = auth.uid() or exists (select 1 from decision_log x where x.shop_id = new.shop_id and x.by = auth.uid() and x.at >= now() - interval '2 minutes' and x.task = 'order.assign'
       and x.ref ->> 'round' = rnd and x.after ->> 'staff' = new.assigned_worker_id) then return null; end if;
  perform ow_own_log(new.shop_id, 'order.assign', 'Gave ' || coalesce(ow_first_word(who.name), 'someone') || ' the trip to ' || coalesce((select s.name from suppliers s where s.shop_id = new.shop_id and s.id = new.supplier_id), 'the supplier'), null,
    jsonb_build_object('table', 'collection_trips', 'id', new.id, 'round', rnd), jsonb_build_object('staff', old.assigned_worker_id, 'name', (select s.name from staff s where s.shop_id = new.shop_id and s.id = old.assigned_worker_id)),
    jsonb_build_object('staff', new.assigned_worker_id, 'name', who.name));
  return null;
exception when others then
  raise notice 'log (job): % (%)', sqlerrm, sqlstate; return null;
end $$;
drop trigger if exists collection_trips_ow_owner_job on collection_trips;
create trigger collection_trips_ow_owner_job after update of assigned_worker_id on collection_trips for each row execute function collection_trips_ow_owner_job();

-- N11: an order the 24-hour run could not bill, when its push is written (once a day a reason).
create or replace function push_outbox_ow_owner_held() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform ow_own_log(new.shop_id, 'invoice.make', 'Not billed ' || ow_order_label(ow_num(new.ref ->> 'id')::bigint) || ': ' || new.body, null, new.ref, null, jsonb_build_object('invoiced', false, 'why', split_part(new.body, ' — ', 2)), 'auto');
  return null;
exception when others then
  raise notice 'log (not billed): % (%)', sqlerrm, sqlstate; return null;
end $$;
drop trigger if exists push_outbox_ow_owner_held on push_outbox;
create trigger push_outbox_ow_owner_held after insert on push_outbox for each row when (new.kind = 'invoice.held') execute function push_outbox_ow_owner_held();

-- While the owner steps in, the role function's own push of the same change waits: owner.changed says it once.
create or replace function push_outbox_ow_owner_once() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('ow.step_in', true), '') <> '' then return null; end if;
  return new;
end $$;
drop trigger if exists push_outbox_ow_owner_once on push_outbox;
create trigger push_outbox_ow_owner_once before insert on push_outbox for each row
  when (new.kind in ('goal.set', 'restock.held', 'restock.released', 'customer.changed')) execute function push_outbox_ow_owner_once();

-- N7: the older answer to a payment ask (0130) says so in the log. Nothing else in it changes.
create or replace function decide_payment_ask(p_id uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  a record;
  v_name text;
begin
  if p_status not in ('done', 'declined') then
    raise exception 'An ask is done or declined.' using errcode = '22023';
  end if;
  select * into a from payment_asks where id = p_id for update;
  if not found then raise exception 'That ask is gone.'; end if;
  if not has_task(a.shop_id, 'payment.edit') then
    raise exception 'Correcting a payment is Accounts'' (payment.edit).' using errcode = '42501';
  end if;
  if a.status <> 'sent' then
    raise exception 'That ask is % already.', a.status;
  end if;
  select s.name into v_name from staff s where s.shop_id = a.shop_id and s.user_id = auth.uid() limit 1;
  update payment_asks set status = p_status, decided_by = auth.uid(), decided_by_name = v_name, decided_at = now() where id = p_id;
  perform ow_own_log(a.shop_id, 'payment.edit', case when p_status = 'done' then 'Corrected · ' else 'Kept as it was · ' end || ow_customer_word(a.shop_id, a.customer_id, a.quote_id) || ' ' || ow_money(a.amount),
    a.amount, jsonb_build_object('table', 'payment_asks', 'id', a.id), jsonb_build_object('status', a.status), jsonb_build_object('status', p_status));
  return jsonb_build_object('ok', true, 'id', p_id, 'status', p_status);
end $$;

-- The one a line answers may read the answer.
create or replace function ow_log_is_mine(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$ select exists (select 1 from decision_log d where d.id = p_id and d.by = auth.uid()) $$;
drop policy if exists "the answer to your own line" on decision_log;
create policy "the answer to your own line" on decision_log for select to authenticated
  using (steps_in is not null and is_shop_member(shop_id) and ow_log_is_mine(steps_in));

-- =====================================================================
-- 4. THE LOG AS THE OWNER READS IT (spec §1)
-- =====================================================================

-- The kind of a decision: its row in handover.md §1. Null: not an act (the owner's governance; a target that ended by itself). 0: a line the map does not know.
create or replace function ow_act_kind(p_task text, p_ref jsonb, p_what text, p_role text, p_after jsonb) returns int
language sql immutable as $$
  select case
    when p_task in ('role.tasks', 'policy.set', 'setup.set', 'staff.hire', 'staff.edit', 'goal.shop', 'delete.good') then null
    when p_role in ('owner', 'admin') and p_ref ->> 'table' = 'app_settings' then null
    when p_what like 'Target ended %' then null
    when p_task = 'price.approve' then 1
    when p_task = 'markup.set' then case when p_ref ->> 'table' = 'app_settings' then 3 else 2 end
    when p_task in ('credit.set', 'team.limits') then case when p_ref ->> 'table' = 'app_settings' then 5 else 4 end
    when p_task = 'credit.release' then 6
    when p_task = 'debt.open' then 7
    when p_task in ('customer.edit', 'customer.merge') then 8
    when p_task = 'invoice.void' then 9
    when p_task in ('order.cancel', 'cancel.ask') then 10
    when p_task = 'credit_note.raise' then 11
    when p_task = 'pick.settle' then 12
    when p_task = 'invoice.make' then 13
    when p_task = 'agent.change' then 14
    when p_task = 'stock.writeoff' then 15
    when p_task = 'stock.correct' then 16
    when p_task = 'trip.difference' then 17
    when p_task = 'restock.hold' then 18
    when p_task = 'goal.set' then 19
    when p_task in ('order.move', 'order.assign', 'team.nudge') then 20
    when p_task in ('chat.move', 'chat.take') then 21
    when p_task in ('day.close', 'variance.book') then 22
    when p_task = 'day.open' then 23
    when p_task = 'payment.edit' then case when p_what like 'Refund given%' then 25 else 24 end
    when p_task in ('bill.record', 'bill.pay', 'consign.settle') then 26
    when p_task in ('cash.expense', 'cash.income', 'cash.transfer') then 27
    when p_task in ('payroll.run', 'agent.pay') then 28
    when p_task in ('loan.edit', 'asset.edit') then 29
    when p_task = 'trip.cash' then 30
    when p_task = 'price.confirm' and p_ref ->> 'table' = 'app_settings' then 32
    when p_task = 'price.confirm' then case when p_after ->> 'how' in ('trip', 'phone') or p_what ~ '^Price (paid|confirmed)' then 35 else 31 end
    when p_task = 'price.list' then 31
    when p_task in ('product.edit', 'sourcing.lead') then 33
    when p_task = 'supplier.edit' then 34
    when p_task = 'counter.sell' then 36
    when p_task = 'promise.record' then 37
    else 0 end $$;

-- A price in a line's before or after: a side's figure, one price, or its first tier.
create or replace function ow_act_price(j jsonb) returns numeric
language sql immutable as $$ select coalesce(ow_num(j ->> 'wholesale'), ow_num(j ->> 'retail'), ow_num(j ->> 'price'), ow_num(j -> 'tiers' -> 0 ->> 'price')) $$;

-- Which line of an act leads it, lowest first: the credit before its limit, the void before its money, bills, goods and ask.
create or replace function ow_act_rank(k int, p_ref jsonb, p_what text, p_task text) returns int
language sql immutable as $$
  select case when p_task = 'variance.book' then 8
    when k = 4 then 1
    when k in (9, 10, 11, 14) then case when p_ref ->> 'table' = 'saved_quotes' then case when p_what ~ ' with [\d,]+ paid: ' then 1 else 0 end when p_ref ->> 'table' in ('invoice_asks', 'cancel_asks') then 3 else 4 end
    when p_ref ->> 'table' = 'payment_asks' then 3
    else 0 end $$;

-- The size of a line against others of its kind (the "largest" rule): how far a limit went up, else its money.
create or replace function ow_act_size(k int, p_what text, p_before jsonb, p_after jsonb, p_amount numeric, p_task text) returns numeric
language sql immutable as $$
  select case
    when k = 4 then greatest(0, coalesce(ow_num(p_after ->> 'credit_limit'), 0) - coalesce(ow_num(p_before ->> 'credit_limit'), 0))
    when k = 6 then case when p_after ->> 'decision' = 'release' then greatest(0, coalesce(ow_num(p_after -> 'limit' ->> 'limit'), 0) - coalesce(ow_num(p_before ->> 'limit'), 0)) end
    when k = 9 and p_what ~ '^Declined ' or k = 11 and p_what ~ '^Declined ' or k = 15 and p_what ~ '^Dismissed ' then 0
    when k in (9, 11, 15, 16) or p_task = 'cash.expense' then abs(p_amount) end $$;

-- What stands out, and in which words (spec §1). Worked out when read, never kept; the evening summary asks here too.
-- `a`: {kind, word, before, after (the step's own line), amount, money {amount, choice, given}, price, cost, size, most, others, gaps, was, now, shut, late}
create or replace function ow_act_why(p_shop uuid, a jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  k int := (a ->> 'kind')::int;
  w text := a ->> 'word';
  n0 numeric := ow_num(a ->> 'was'); n1 numeric := ow_num(a ->> 'now');
  pre jsonb;
  dm numeric;
begin
  if k = 1 then
    if w = 'Given away' or n1 < ow_num(a ->> 'cost') then return '{"code": "under_cost", "words": "Under cost", "score": 45}'; end if;
    select s.presets -> 'defaultMarkup' into pre from app_settings s where s.shop_id = p_shop;
    dm := case when coalesce(pre ->> 'wholesaleType', 'percent') = 'percent' then ow_num(pre ->> 'wholesaleValue') end;
    if dm > 0 and ow_num(a ->> 'cost') > 0 and (n1 / ow_num(a ->> 'cost') - 1) * 100 < dm / 2 then return '{"code": "half_markup", "words": "Under half the markup", "score": 55}'; end if;
  elsif k = 2 then
    return jsonb_build_object('code', 'policy', 'words', 'New orders use ' || ow_lc(a ->> 'nowWord'), 'score', 100);
  elsif k = 3 then return '{"code": "policy", "words": "Every price moves", "score": 95}';
  elsif k = 5 then
    return jsonb_build_object('code', 'policy', 'score', 95, 'words', case when w = 'Stage limits' then (a ->> 'title') || ': ' || ow_lc(a ->> 'nowWord') when a ->> 'nowWord' = 'Off' then 'Nothing held' else 'Hold after ' || (a ->> 'nowWord') end);
  elsif k = 32 then return jsonb_build_object('code', 'policy', 'words', (a ->> 'nowWord') || ' prices a day', 'score', 95);
  elsif k in (4, 6) and ow_num(a ->> 'size') > 0 then
    if (a ->> 'late')::boolean then return '{"code": "late_limit", "words": "Already late", "score": 85}'; end if;
    if ow_num(a ->> 'others') >= 2 and ow_num(a ->> 'size') > ow_num(a ->> 'most') then return '{"code": "largest", "words": "Largest this month", "score": 70}'; end if;
    if (a ->> 'first')::boolean then return '{"code": "first_credit", "words": "First credit", "score": 80}'; end if;
  elsif k in (9, 10, 14) and ow_num(a -> 'money' ->> 'amount') > 0 then
    return jsonb_build_object('code', 'money_back', 'score', 90, 'words', ow_money(ow_num(a -> 'money' ->> 'amount'))
      || case when a -> 'money' ->> 'choice' = 'deposit' then ' kept as a deposit' when (a -> 'money' ->> 'given')::boolean then ' refunded' else ' to refund' end);
  elsif k = 8 and w = 'Merged' or k = 34 and w = 'Merged' then return '{"code": "rare", "words": "Merged", "score": 40}';
  elsif k = 29 then return jsonb_build_object('code', 'rare', 'words', case when w = 'Loan' then 'Loan' else 'Asset' end, 'score', 40);
  elsif k = 22 and a ->> 'gaps' is not null then
    return jsonb_build_object('code', 'count', 'words', a ->> 'gaps', 'score', case when a ->> 'gaps' like '%short%' then 50 else 30 end);
  elsif k = 23 and w = 'Opened again' then return '{"code": "reopened", "words": "Opened again", "score": 75}';
  elsif k = 24 and (a ->> 'shut')::boolean then return '{"code": "after_close", "words": "After the close", "score": 60}';
  elsif k in (31, 35) and n0 > 0 and n1 >= n0 * 1.2 and w = 'New price' then
    return jsonb_build_object('code', 'cost_up', 'words', 'Cost up ' || round((n1 / n0 - 1) * 100) || '%', 'score', 65);
  end if;
  if k in (9, 11, 15, 16, 27) and ow_num(a ->> 'others') >= 2 and ow_num(a ->> 'size') > ow_num(a ->> 'most') then return '{"code": "largest", "words": "Largest this month", "score": 70}'; end if;
  return null;
end $$;

-- Can this be put back now, and what stands there now: {can, now, why, back}. One answer for the screen and for owner_step_in.
-- `l` is the line that holds the figure (for a credit, its limit's line).
create or replace function ow_act_step(l decision_log, k int) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  key text := l.ref ->> 'key';
  cur jsonb; want jsonb; back jsonb; word text; still boolean;
  who text; whom uuid; aft jsonb;
  c customers%rowtype; n manager_notes%rowtype; st text;
begin
  if k = 2 then
    select jsonb_build_object('wholesaleMarkupType', p.wholesale_markup_type, 'wholesaleMarkupValue', p.wholesale_markup_value, 'retailMarkupType', p.retail_markup_type, 'retailMarkupValue', p.retail_markup_value,
             'stockWholesaleMarkupType', p.stock_wholesale_markup_type, 'stockWholesaleMarkupValue', p.stock_wholesale_markup_value, 'stockRetailMarkupType', p.stock_retail_markup_type, 'stockRetailMarkupValue', p.stock_retail_markup_value)
      into cur from products p where p.shop_id = l.shop_id and p.id = l.ref ->> 'id';
    if not found then return '{"can": false, "why": "It is off the list", "gone": true}'; end if;
    select jsonb_object_agg(e.key, cur -> e.key) into cur from jsonb_each(coalesce(l.after, '{}'::jsonb)) e;
    want := l.after; word := ow_markup_word(cur, l.before);
    back := case when jsonb_typeof(l.before) = 'object' and l.before <> '{}'::jsonb then l.before end;
  elsif k in (3, 5, 32) then
    select s.presets -> key into cur from app_settings s where s.shop_id = l.shop_id;
    want := l.after -> key; word := ow_preset_word(key, cur, l.before -> key);
    back := case when jsonb_typeof(l.before -> key) = 'object' then l.before -> key end;
    if k = 32 then cur := cur -> 'perDay'; want := want -> 'perDay'; back := back -> 'perDay'; end if;
  elsif k = 4 and l.ref ->> 'table' = 'customers' then
    select * into c from customers x where x.shop_id = l.shop_id and x.id = l.ref ->> 'id';
    if not found then return '{"can": false, "why": "They are off the list", "gone": true}'; end if;
    cur := jsonb_build_object('limit', c.credit_limit, 'terms', c.terms_days);
    want := jsonb_build_object('limit', l.after -> 'credit_limit', 'terms', l.after -> 'terms_days');
    back := jsonb_build_object('limit', l.before -> 'credit_limit', 'terms', l.before -> 'terms_days');
    word := ow_limit_word(c.credit_limit, c.terms_days, true);
  elsif k = 18 then
    select r.status into st from restock_buys r where r.shop_id = l.shop_id and r.id = ow_uuid(l.ref ->> 'id');
    if st is null or st not in ('planned', 'held') or l.after ->> 'status' = 'cancelled' then
      return jsonb_build_object('can', false, 'gone', true, 'why', case when st in ('on_trip', 'collected') then 'Bought already' else 'Called off' end); end if;
    cur := to_jsonb(st); want := l.after -> 'status'; back := l.before -> 'status'; word := case st when 'held' then 'Not yet' else 'Go ahead' end;
  elsif k = 19 then
    select * into n from manager_notes x where x.shop_id = l.shop_id and x.kind = 'target' and x.status = 'open' and x.body ->> 'metric' = 'sales' and x.body ->> 'who' = l.after -> 'goal' ->> 'who'
       and x.body ->> 'from' <= l.after -> 'goal' ->> 'to' and x.body ->> 'to' >= l.after -> 'goal' ->> 'from' order by x.id desc limit 1;
    if (l.after -> 'goal' ->> 'to') < ow_today()::text then return '{"can": false, "why": "That month is over", "gone": true}'; end if;
    cur := n.body -> 'aim'; want := l.after -> 'goal' -> 'aim'; back := l.before -> 'goals' -> -1 -> 'aim'; word := coalesce(ow_money(ow_num(n.body ->> 'aim')), 'none');
  else return null; end if;

  still := cur is not distinct from want;
  if not still then
    -- Whose figure stands there now: the last line of the same decision (not of anything else about the same customer),
    -- and only if that line's figure is the one that stands. The owner's own is no reason to stop.
    if k = 19 then whom := ow_uuid(n.body ->> 'setBy');
    else
      select x.by, x.after into whom, aft from decision_log x where x.shop_id = l.shop_id and x.ref ->> 'table' = l.ref ->> 'table' and x.ref ->> 'id' = l.ref ->> 'id' and x.at >= l.at and x.id <> l.id
         and (case when key is null then x.task = l.task else x.ref ->> 'key' = key end)
         and (k <> 2 or exists (select 1 from jsonb_object_keys(case when jsonb_typeof(x.after) = 'object' then x.after else '{}' end) e where l.after ? e))
       order by x.at desc, x.id desc limit 1;
      if cur is distinct from (case k when 2 then (select jsonb_object_agg(e.key, coalesce(aft -> e.key, e.value)) from jsonb_each(l.after) e) when 3 then aft -> key when 5 then aft -> key when 32 then aft -> key -> 'perDay'
           when 4 then jsonb_build_object('limit', aft -> 'credit_limit', 'terms', aft -> 'terms_days') else aft -> 'status' end) then whom := null; end if;
    end if;
    if whom is null or whom is distinct from auth.uid() then
      who := coalesce(ow_who(l.shop_id, whom), 'Somebody');
      return jsonb_build_object('can', false, 'since', true, 'now', word, 'by', who, 'back', back, 'why', 'Changed since: now ' || ow_lc(word));
    end if;
  end if;
  return jsonb_build_object('can', back is not null, 'now', word, 'back', back, 'why', case when back is null then case k when 19 then 'It is their first goal' else 'Nothing from before' end end);
end $$;

-- Everybody's name and role in this shop, read once for a whole log: {"<user id>": {"name", "role"}}, with the one Manager and the one of Sourcing.
create or replace function ow_act_people(p_shop uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('people', coalesce((select jsonb_object_agg(m.user_id, jsonb_build_object('name', ow_who(p_shop, m.user_id), 'role', m.role)) from shop_members m where m.shop_id = p_shop), '{}'::jsonb),
    'manager', ow_role_who(p_shop, 'manager'), 'sourcing', ow_role_who(p_shop, 'sourcing'),
    'buyers', (select coalesce(jsonb_agg(b.user_id), '[]'::jsonb) from shop_members b join role_tasks t on t.role = b.role and t.task = 'buy.restock' where b.shop_id = p_shop
                 and not exists (select 1 from shop_task_off o where o.shop_id = b.shop_id and o.role = b.role and o.task = 'buy.restock'))) $$;

-- Who hears it if the owner steps in: whoever decided it; the salesperson of a limit or a goal; the Buyer of a restock. Never an owner.
create or replace function ow_act_heard(l decision_log, k int, p_taker uuid, p_ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare ids uuid[] := array[l."by"]; u uuid; one jsonb; done jsonb := '[]'; me uuid := auth.uid();
begin
  if k in (4, 6) then ids := ids || p_taker;
  elsif k = 19 then ids := ids || ow_uuid(l.after -> 'goal' ->> 'who');
  elsif k = 18 then ids := ids || array(select ow_uuid(e) from jsonb_array_elements_text(p_ctx -> 'buyers') e); end if;
  foreach u in array ids loop
    one := p_ctx -> 'people' -> u::text;
    continue when one is null or one ->> 'role' in ('owner', 'admin') or u is not distinct from me or done @> jsonb_build_array(jsonb_build_object('id', u));
    done := done || jsonb_build_object('id', u, 'name', coalesce(one ->> 'name', initcap(one ->> 'role')));
  end loop;
  return done;
end $$;

-- One act, as the owner reads it. `l` leads; `ls` is every line of it, leading line first; `sz` how it compares with its kind.
create or replace function ow_act_show(l decision_log, k int, ls jsonb, p_act uuid, sz jsonb, ctx jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  tb text := l.ref ->> 'table';
  o bigint := ow_act_order(l.shop_id, l.ref, l.what);
  q saved_quotes%rowtype; it jsonb; x record;
  cust text; prod text; sup text; dy text;
  word text; title text; was text; now_w text; amount numeric := abs(l.amount); note text; instead text;
  n0 numeric; n1 numeric; cost numeric; money jsonb; shut boolean := false; first_credit boolean := false; late boolean := false; gaps text;
  s decision_log%rowtype; step jsonb; ans record; answered jsonb; heard jsonb; why jsonb;
  dec text := case when l.role = 'auto' or l."by" is null then null else coalesce(ctx -> 'people' -> l."by"::text ->> 'name', ow_who(l.shop_id, l."by"), ow_first_word(l.by_name)) end;
  him text;
  mgr text := ctx ->> 'manager';
  bk jsonb := coalesce(l.before, '{}'::jsonb); af jsonb := coalesce(l.after, '{}'::jsonb);
begin
  if jsonb_typeof(bk) <> 'object' then bk := '{}'; end if;
  if jsonb_typeof(af) <> 'object' then af := '{}'; end if;
  him := coalesce(dec, mgr);
  if o is not null then select * into q from saved_quotes a where a.shop_id = l.shop_id and a.id = o; end if;
  cust := coalesce(case when tb = 'customers' then l.ref ->> 'id' end, l.ref ->> 'customer', q.payload ->> 'customerId');
  prod := coalesce(l.ref ->> 'product', case when tb = 'products' then l.ref ->> 'id' end);
  sup := coalesce(l.ref ->> 'supplier', case when tb = 'suppliers' then l.ref ->> 'id' end);
  if tb = 'prices' and prod is null then select p.product_id, p.supplier_id into prod, sup from prices p where p.shop_id = l.shop_id and p.id = ow_num(l.ref ->> 'id')::bigint; end if;
  if tb = 'collection_trips' then select t.supplier_id into sup from collection_trips t where t.shop_id = l.shop_id and t.id = l.ref ->> 'id'; end if;
  if tb = 'purchase_invoices' and l.ref ? 'id' then select p.payload ->> 'supplierId' into sup from purchase_invoices p where p.shop_id = l.shop_id and p.id = ow_num(l.ref ->> 'id')::bigint; end if;
  if tb = 'payment_asks' then select a.customer_id into cust from payment_asks a where a.id = ow_uuid(l.ref ->> 'id'); end if;
  if tb = 'cash_txns' and cust is null then select c.customer_id into cust from customer_debt_log c where c.shop_id = l.shop_id and c.cash_txn_id = ow_num(l.ref ->> 'id')::bigint order by c.id limit 1; end if;
  if tb = 'cash_days' then dy := l.ref ->> 'id'; end if;
  -- The customer, by name: most kinds are about one.
  title := coalesce((select nullif(btrim(c.name), '') from customers c where c.shop_id = l.shop_id and c.id = cust), nullif(btrim(q.client_name), ''), nullif(btrim(q.payload -> 'client' ->> 'name'), ''));
  s := l;

  if k = 1 then
    it := ow_owner_arr(q.payload -> 'items') -> coalesce(ow_num(l.ref ->> 'line')::int, -9999);
    n0 := ow_num(bk ->> 'price'); n1 := ow_num(af ->> 'price'); cost := coalesce(ow_num(af ->> 'cost'), nullif(ow_num(it ->> 'price'), 0));
    if af ? 'givenAway' then
      word := 'Given away'; title := coalesce(nullif(af -> 'givenAway' -> 0 ->> 'name', ''), title) || coalesce(' · ' || ow_count(ow_num(af -> 'givenAway' -> 0 ->> 'qty')), ''); now_w := '0'; note := af -> 'givenAway' -> 0 ->> 'why';
      instead := case when coalesce(q.invoiced, false) then 'It is billed' else him || ' can still change it' end;
    else
      word := case when l.what like 'Approved %' then 'Price approved' else 'Price set' end;
      title := coalesce(it ->> 'productName', substring(l.what from '^(?:Approved|Set) (.*) at [\d,]+ for '), substring(l.what from '^(.*): cost '), title);
      prod := coalesce(prod, it ->> 'productId'); was := case when n0 is distinct from n1 and n0 > 0 then ow_money(n0) end; now_w := ow_money(n1);
      instead := case when q.id is null then 'It is off the list' when coalesce(q.voided, false) then 'It is called off' when coalesce(q.payload ->> 'counterSale', q.payload ->> 'counter') = 'true' or q.invoiced or q.status = 'completed' then 'It is sold'
        when q.status = 'draft' then him || ' can set it again' when q.status = 'pending_delivery' then 'It is on the road' else 'It is out of Checking' end;
    end if;
  elsif k in (2, 3, 5, 32) then
    word := case k when 2 then 'Markup' when 3 then 'Shop''s markup' when 32 then 'Prices a day' else case when l.ref ->> 'key' = 'orderStageLimits' then 'Stage limits' else 'Hold credit after' end end;
    title := case when k = 2 then coalesce((select p.name from products p where p.shop_id = l.shop_id and p.id = prod), substring(l.what from '^Markup changed on (.*?)(?:: |$)'))
                  when word = 'Stage limits' then ow_stage_word(ow_stage_changed(bk -> 'orderStageLimits', af -> 'orderStageLimits')) else 'The shop' end;
    was := case when k = 2 then case when bk <> '{}'::jsonb then ow_markup_word(bk, af) end else ow_preset_word(l.ref ->> 'key', bk -> (l.ref ->> 'key'), af -> (l.ref ->> 'key')) end;
    now_w := case when k = 2 then ow_markup_word(af, bk) else ow_preset_word(l.ref ->> 'key', af -> (l.ref ->> 'key'), bk -> (l.ref ->> 'key')) end;
    amount := null;
  elsif k = 4 and tb = 'customer_asks' then
    word := 'Kept on cash'; select a.customer_id, c.name into cust, title from customer_asks a left join customers c on c.shop_id = a.shop_id and c.id = a.customer_id where a.id = ow_uuid(l.ref ->> 'id');
    note := af ->> 'note'; instead := him || ' can still set a limit';
  elsif k in (4, 6) then
    -- A credit's limit is on its own line of the same act.
    if k = 6 then
      select e.* into s from jsonb_array_elements(ls) with ordinality z(j, n), jsonb_populate_record(null::decision_log, z.j) e where e.task = 'credit.set' and e.ref ->> 'table' = 'customers' order by n desc limit 1;
      word := case when af ->> 'decision' = 'cash' or l.what like 'Cash first%' then 'Cash first' else 'On credit' end;
    else word := 'Limit'; end if;
    if s.id is not null then
      n0 := ow_num(s.before ->> 'credit_limit'); n1 := ow_num(s.after ->> 'credit_limit');
      was := ow_limit_word(n0, ow_num(s.before ->> 'terms_days'), s.before -> 'terms_days' is distinct from s.after -> 'terms_days');
      now_w := ow_limit_word(n1, ow_num(s.after ->> 'terms_days'), s.before -> 'terms_days' is distinct from s.after -> 'terms_days');
      first_credit := n0 is null and s.before ->> 'terms_days' is null and coalesce(n1, 0) > 0;
      late := s.ref ? 'lateDays';
      if k = 4 then amount := nullif(abs(coalesce(n1, 0) - coalesce(n0, 0)), 0); end if;
    else instead := case when word = 'Cash first' then him || ' can still give credit' else 'This order stays on credit' end; end if;
  elsif k = 7 then word := 'Opening balance'; now_w := ow_money(ow_num(af ->> 'debt')); instead := him || ' can set it again';
  elsif k = 8 then
    word := case when l.task = 'customer.merge' then 'Merged' when tb = 'customers' and l.ref ? 'apart' or l.what like 'Not the same%' then 'Not the same' else 'Edited' end;
    if l.task <> 'customer.merge' then note := nullif(substring(l.what from ': (.*)$'), ''); end if;
    instead := case word when 'Merged' then 'A merge can''t be split' else him || ' can change it back' end;
  elsif k in (9, 10, 11) then
    word := case when k = 9 then case when l.what like 'Declined%' then 'Kept as billed' else 'Voided' end when k = 10 then case when l.what like 'Kept order%' then 'Kept' else 'Cancelled' end
                 else case when l.what like 'Declined%' then 'Kept as sold' else 'Credit note' end end;
    if amount is null and word in ('Voided', 'Cancelled') and q.id is not null then amount := nullif(round(ow_order_total(l.shop_id, q.payload, false)), 0); end if;
    note := coalesce(af ->> 'why', af ->> 'answer', af ->> 'note', case when k = 11 then (select c ->> 'reason' from jsonb_array_elements(ow_owner_arr(q.payload -> 'creditNotes')) c where c ->> 'no' = l.ref ->> 'creditNote' limit 1) end);
    select e -> 'after' -> 'voidMoney' into money from jsonb_array_elements(ls) e where ow_num(e -> 'after' -> 'voidMoney' ->> 'amount') > 0 limit 1;
    if money is not null then money := jsonb_build_object('amount', money -> 'amount', 'choice', money -> 'choice', 'given', exists (select 1 from refunds_due r where r.shop_id = l.shop_id and r.order_id = o and r.why in ('voided', 'cancelled') and r.paid_at is not null)); end if;
    instead := case word when 'Voided' then 'A new order' when 'Cancelled' then 'A new order' when 'Credit note' then 'A new bill for the goods' when 'Kept' then him || ' can still cancel it' else him || ' can still do it' end;
  elsif k = 12 then
    word := 'Packed short'; note := case when af ->> 'pick' = 'full' then 'Billed in full' else 'Billed what went' end; now_w := ow_money(l.amount);
    instead := case when coalesce(q.invoiced, false) then 'It is billed' else him || ' can still change it' end;
  elsif k = 13 then
    word := case when l.what like 'Not billed%' then 'Not billed' else 'Billed' end; note := af ->> 'why';
    instead := case word when 'Billed' then mgr || ' can void it' else mgr || ' can bill it' end;
  elsif k = 14 then
    it := ow_owner_arr(af -> 'change' -> 'lines') -> 0;
    word := case when l.what like 'Closed an agent%' then 'Cancelled' when l.what ~ ': agreed$' or af -> 'change' ->> 'state' = 'agreed' or af -> 'cancel' ->> 'agreed' = 'true' then 'Agreed' else 'Not yet' end;
    if it is not null then title := coalesce(nullif(it ->> 'name', ''), title); prod := it ->> 'productId'; was := ow_count(ow_num(it ->> 'from')); now_w := ow_count(ow_num(it ->> 'to')); end if;
    instead := coalesce(ow_first_word(nullif(q.payload ->> 'originAgentName', '')), ow_first_word(nullif(substring(l.what from '^Answered (.*) on '), 'an agent')), 'The agent') || ' was told';
  elsif k = 15 then
    word := case when l.what like 'Dismissed%' then 'Kept on the shelf' else 'Written off' end;
    title := coalesce(regexp_replace(substring(l.what from '× (.*)$'), '(,| · | damaged| missing| from ).*$', '') || ' · ' || ow_count(ow_num(substring(l.what from '([\d.]+) ×'))), 'Goods');
    if jsonb_typeof(l.before) = 'array' and jsonb_array_length(l.before) = 1 then was := ow_count(ow_num(l.before -> 0 ->> 'qty')); now_w := ow_count(ow_num(l.after -> 0 ->> 'qty')); prod := split_part(l.before -> 0 ->> 'key', '::', 1); end if;
    note := nullif(substring(l.what from ' · (.*)$'), ''); instead := 'Ask for a fresh count';
  elsif k = 16 then
    word := case when l.what like 'Asked %' then 'Count it again' else 'Count taken' end;
    title := coalesce(nullif((select c.aisle from stock_counts c where c.id = ow_uuid(l.ref ->> 'id')), ''), nullif(substring(l.what from '^Count taken: (.*?)(?: · |$)'), ''), 'The shelf');
    if (select count(*) from jsonb_array_elements(ow_owner_arr(l.before)) with ordinality b(e, n) where e -> 'n' is distinct from l.after -> (n::int - 1) -> 'n') = 1 then
      select e ->> 'name', ow_count(ow_num(e ->> 'n')), ow_count(ow_num(l.after -> (n::int - 1) ->> 'n')) into title, was, now_w from jsonb_array_elements(l.before) with ordinality b(e, n) where e -> 'n' is distinct from l.after -> (n::int - 1) -> 'n'; end if;
    instead := 'Ask for a fresh count';
  elsif k = 17 then
    if tb = 'store_asks' then word := case when l.what like 'Not kept%' then 'Not kept' else 'Kept' end; title := coalesce(af ->> 'name', substring(l.what from 'ept: (?:[\d.]+ )?(.*) not on the list'), 'An extra'); now_w := ow_count(ow_num(af ->> 'qty'));
    else
      word := 'Took the check-in'; title := coalesce(l.after -> 0 ->> 'name', (select v.name from suppliers v where v.shop_id = l.shop_id and v.id = sup), 'A trip');
      if jsonb_array_length(ow_owner_arr(l.after)) = 1 then was := ow_count(ow_num(l.before -> 0 ->> 'gotQty')); now_w := ow_count(ow_num(l.after -> 0 ->> 'yardQty')); end if;
    end if;
    instead := 'Answered once only';
  elsif k = 18 then
    select r.product_id, r.supplier_id, p.name into x from restock_buys r left join products p on p.shop_id = r.shop_id and p.id = r.product_id where r.shop_id = l.shop_id and r.id = ow_uuid(l.ref ->> 'id');
    if found then prod := x.product_id; sup := x.supplier_id; title := x.name; end if;
    title := coalesce(title, substring(l.what from ' × (.*)$'), 'An item');
    word := case af ->> 'status' when 'held' then 'Not yet' when 'planned' then 'Go ahead' else 'Order only' end;
    was := case bk ->> 'status' when 'held' then 'Not yet' when 'planned' then 'Go ahead' end; now_w := word;
  elsif k = 19 then
    word := 'Goal'; title := coalesce((select nullif(btrim(st.name), '') from staff st where st.shop_id = l.shop_id and st.user_id::text = af -> 'goal' ->> 'who' limit 1), ow_who(l.shop_id, ow_uuid(af -> 'goal' ->> 'who')), substring(l.what from '^Goal for (.*?):'));
    was := ow_money(ow_num(bk -> 'goals' -> -1 ->> 'aim')); if bk -> 'goals' -> -1 is null then was := null; end if; now_w := ow_money(ow_num(af -> 'goal' ->> 'aim'));
  elsif k = 20 then
    word := case l.task when 'order.move' then 'Moved on' when 'order.assign' then 'Job given' else 'Nudged' end;
    if l.task = 'order.move' then was := ow_stage_word(bk ->> 'status'); now_w := ow_stage_word(af ->> 'status'); instead := him || ' can move it';
    elsif l.task = 'order.assign' then title := coalesce(af ->> 'name', 'A trip'); was := bk ->> 'name'; now_w := af ->> 'name'; instead := him || ' can give it to another';
    else title := coalesce(substring(l.what from '^Nudged (.*?) about '), title); note := nullif(substring(l.what from ': (.*)$'), ''); instead := 'It is sent'; end if;
  elsif k = 21 then
    word := case when l.task = 'chat.move' then 'Chat moved' else 'Chat taken' end; title := coalesce(substring(l.what from ' (?:moved|gave|took) (.*?)(?: to .*)?$'), 'A chat'); was := bk ->> 'name'; now_w := af ->> 'name'; instead := him || ' can move it back';
  elsif k = 22 then
    gaps := case when af ? 'gaps' then ow_gap_words(af -> 'gaps') when coalesce(l.amount, 0) <> 0 then ow_money(abs(l.amount)) || case when l.amount < 0 then ' short' else ' over' end end;
    word := 'Closed'; now_w := coalesce(gaps, 'Agrees'); instead := him || ' can open it again';
    amount := coalesce((select sum(abs(ow_num(g ->> 'amount'))) from jsonb_array_elements(ow_owner_arr(af -> 'gaps')) g), amount); if gaps is null then amount := null; end if;
  elsif k = 23 then
    if l.what like 'Opening money%' then word := 'Opening money'; instead := him || ' can correct it'; else word := 'Opened again'; instead := him || ' closes it'; end if;
  elsif k = 24 then
    word := case when l.what like 'Kept as it was%' then 'Kept as it was' when l.what like 'Still owed%' then 'Still owed' else 'Corrected' end;
    if title is null then title := coalesce(nullif(substring(l.what from ' · (.*?) [\d,]+'), ''), 'A payment'); end if;
    if af ->> 'removed' = 'true' then now_w := 'Taken off'; elsif af ->> 'moveTo' is not null then now_w := ow_order_label(ow_num(af ->> 'moveTo')::bigint);
    elsif af ->> 'deposit' = 'true' then now_w := 'A deposit';
    elsif ow_num(bk ->> 'amount') is distinct from ow_num(af ->> 'amount') and bk ? 'amount' then was := ow_money(ow_num(bk ->> 'amount')); now_w := ow_money(ow_num(af ->> 'amount'));
    elsif left(bk ->> 'date', 10) <> left(af ->> 'date', 10) then was := ow_day_word(left(bk ->> 'date', 10)::date); now_w := ow_day_word(left(af ->> 'date', 10)::date);
    elsif bk ->> 'account' <> af ->> 'account' then was := initcap(ow_account_word(bk ->> 'account')); now_w := initcap(ow_account_word(af ->> 'account')); end if;
    if bk ->> 'date' ~ '^\d{4}-\d{2}-\d{2}' then dy := left(bk ->> 'date', 10); 
      -- A closed day's money moves only after the day is opened again (0197), so that counts too.
      shut := (af ->> 'removed' = 'true' or ow_num(bk ->> 'amount') is distinct from coalesce(ow_num(af ->> 'amount'), ow_num(bk ->> 'amount')) or left(bk ->> 'date', 10) <> left(af ->> 'date', 10) or bk ->> 'account' <> af ->> 'account')
        and exists (select 1 from cash_days d where d.shop_id = l.shop_id and d.date = dy::date and (d.closed_at < l.at or d.reopened_at < l.at)); shut := coalesce(shut, false); end if;
    instead := him || ' can correct it again';
  elsif k = 25 then word := 'Refund given'; instead := 'The money is gone'; title := coalesce(title, 'A customer');
  elsif k = 26 then
    word := case l.task when 'bill.record' then 'Bill recorded' when 'bill.pay' then 'Bill paid' else 'Goods left with us, paid' end;
    title := coalesce((select v.name from suppliers v where v.shop_id = l.shop_id and v.id = sup), 'A supplier'); instead := case when l.task = 'bill.record' then him || ' can correct it' else 'The money is gone' end;
  elsif k = 27 then
    word := case l.task when 'cash.expense' then 'Money out' when 'cash.income' then 'Money in' else 'Moved' end;
    title := case when l.task = 'cash.transfer' then coalesce(replace(substring(l.what from '^Moved [\d,]+: (.*?)(?: — .*)?$'), ' → ', ' to '), 'Money') else coalesce(substring(l.what from '^(.*?) [\d,]+ (?:cash|mobile|bank)'), l.what) end;
    note := nullif(substring(l.what from case when l.task = 'cash.transfer' then ' — (.*)$' else ' · (.*)$' end), '');
    instead := case when l.task = 'cash.transfer' then him || ' can move it back' else him || ' can correct it' end;
  elsif k = 28 then
    word := case when l.what like 'Paid rent%' then 'Rent paid' when l.what like 'Bonus paid%' then 'Bonus paid' when l.task = 'agent.pay' then 'Settled' when l.what like '% off on %' then 'Day off' else 'Wages paid' end;
    title := coalesce(substring(l.what from '^Paid (?:wages|rent): (.*?),'), substring(l.what from '^Bonus paid · (.*?) [\d,]+ '), substring(l.what from '^Settled with (.*?):'), substring(l.what from '^(.*?) off on '), 'Someone');
    instead := case when word = 'Day off' then him || ' can change it' else 'The money is gone' end;
  elsif k = 29 then
    word := case when l.task = 'loan.edit' then 'Loan' when l.what like 'Bought %' then 'Asset bought' else 'Asset sold' end;
    title := coalesce(substring(l.what from '^Repaid (.*?) [\d,]+ '), substring(l.what from '^Loan received from (.*?):'), substring(l.what from '^Bought (.*?) \('), substring(l.what from '^(.*?): '), 'An asset');
    note := case when l.what like 'Repaid%' then 'Paid back' end; instead := him || ' can correct it';
  elsif k = 30 then
    word := case when l.what like 'Gave %' then 'Gave' when l.what like 'Paid %' then 'Paid back' else 'Counted' end;
    title := coalesce(substring(l.what from '^Gave (.*?) [\d,]+ for a trip') || ', for a trip', substring(l.what from '^Paid (.*?) back '), substring(l.what from '^Counted a trip''s cash · (.*?) · ') || '''s trip', substring(l.what from '^Cash handed to (.*?) that '), 'A trip');
    if word = 'Counted' then
      now_w := case when ow_num(af ->> 'diff') < 0 then ow_money(abs(ow_num(af ->> 'diff'))) || ' short' when ow_num(af ->> 'diff') > 0 then ow_money(ow_num(af ->> 'diff')) || ' over' else 'Agrees' end; amount := coalesce(ow_num(af ->> 'counted'), amount); end if;
    instead := case word when 'Gave' then 'It is counted back' when 'Counted' then 'The day is counted on it' else 'The money is gone' end;
  elsif k in (31, 35) then
    n0 := ow_act_price(bk); n1 := ow_act_price(af);
    word := case when l.what like 'Kept the old price%' then 'Kept the price' else 'New price' end;
    title := coalesce((select p.name from products p where p.shop_id = l.shop_id and p.id = prod), (select v.payload ->> 'name' from supplier_proposals v where v.id::text = l.ref ->> 'id' and tb = 'supplier_proposals'), substring(l.what from '^(.*?) at '), 'An item');
    was := case when n0 is not null then ow_money(n0) end; now_w := case when n1 is not null then ow_money(n1) end; amount := null;
    instead := (ctx ->> 'sourcing') || ' can change it';
  elsif k = 33 then
    word := case when l.what like 'Listed%' then 'Listed' when l.what like 'Dropped%' then 'Dropped' when l.what like 'Set aside%' then 'Set aside' when l.what like '% are one item' then 'Same item' else 'Edited' end;
    title := coalesce(substring(l.what from '“(.*?)”'), (select p.name from products p where p.shop_id = l.shop_id and p.id = prod), l.what); note := nullif(substring(l.what from case when word = 'Dropped' then ' — (.*)$' else '^\Zx' end), '');
    instead := him || ' can change it'; amount := null;
  elsif k = 34 then
    word := case when l.what like 'Merged%' then 'Merged' when l.what like 'Kept apart%' then 'Kept apart' when l.what like 'Invited%' or l.what like 'New way in%' then 'Invited' else 'Edited' end;
    title := coalesce((select v.name from suppliers v where v.shop_id = l.shop_id and v.id = sup), substring(l.what from '“(.*?)”'), 'A supplier'); instead := case word when 'Merged' then 'A merge can''t be split' else him || ' can change it' end;
  elsif k = 36 then word := 'Sold at the counter'; title := coalesce(title, 'A walk-in'); instead := mgr || ' can void it';
  elsif k = 37 then
    word := 'Promise recorded'; now_w := case when coalesce(af ->> 'on', substring(l.what from ' on (\d{4}-\d{2}-\d{2})')) is not null then ow_day_word(coalesce(af ->> 'on', substring(l.what from ' on (\d{4}-\d{2}-\d{2})'))::date) end; note := af ->> 'why'; instead := 'It is their word';
  else word := case when l.what like 'Bill sent%' then 'Bill sent' when l.what like 'Statement sent%' then 'Statement sent' else 'Decided' end; instead := 'It is done'; end if;
  title := coalesce(nullif(btrim(title), ''), case when tb = 'cash_days' and dy ~ '^\d{4}-\d{2}-\d{2}$' then ow_day_word(dy::date) end, case when o is not null then ow_order_label(o) end, l.what);
  if k in (22, 23) and dy ~ '^\d{4}-\d{2}-\d{2}$' then title := ow_day_word(dy::date); end if;

  -- The owner's answer to any line of it; else what stands there now.
  if (sz ->> 'stepped')::boolean then select d.id, d.at, d.by, d.by_name, d.after, d.before, d.ref, d.task into ans from decision_log d
   where d.shop_id = l.shop_id and d.steps_in in (select ow_uuid(e ->> 'id') from jsonb_array_elements(ls) e) order by d.at desc, d.id limit 1; end if;
  if (sz ->> 'stepped')::boolean and found then
    answered := jsonb_build_object('id', ans.id, 'at', ans.at, 'by', coalesce(ow_who(l.shop_id, ans."by"), ow_first_word(ans.by_name), 'The owner'), 'now', case
      when k = 2 then ow_markup_word(ans.after, ans.before) when k in (3, 5, 32) then ow_preset_word(ans.ref ->> 'key', ans.after -> (ans.ref ->> 'key'), ans.before -> (ans.ref ->> 'key'))
      when k in (4, 6) then ow_limit_word(ow_num(ans.after ->> 'credit_limit'), ow_num(ans.after ->> 'terms_days'), ans.before -> 'terms_days' is distinct from ans.after -> 'terms_days')
      when k = 18 then case ans.after ->> 'status' when 'held' then 'Not yet' else 'Go ahead' end when k = 19 then ow_money(ow_num(ans.after -> 'goal' ->> 'aim')) end);
    instead := 'Answered already';
  elsif s.id is not null and k in (2, 3, 4, 5, 6, 18, 19, 32) and instead is null then
    step := ow_act_step(s, case when k = 6 then 4 else k end);
    if not coalesce((step ->> 'can')::boolean, false) then instead := coalesce(step ->> 'why', him || ' can change it'); end if;
  end if;
  heard := case when k in (2, 3, 4, 5, 6, 18, 19, 32) then ow_act_heard(l, k, case when k in (4, 6) then coalesce(ow_uuid(q.payload ->> 'takenBy'), ow_taker(l.shop_id, o, cust)) end, ctx) else '[]'::jsonb end;

  if answered is null then
    why := ow_act_why(l.shop_id, sz || jsonb_build_object('kind', k, 'word', word, 'title', title, 'nowWord', now_w, 'was', n0, 'now', n1, 'cost', cost, 'money', money, 'gaps', gaps, 'shut', shut, 'late', late, 'first', first_credit));
  end if;
  return jsonb_build_object(
    'id', l.id, 'at', l.at, 'day', (l.at at time zone ow_shop_tz())::date,
    'who', jsonb_build_object('id', l."by", 'name', coalesce(dec, case when l."by" is null then 'By itself' else 'Someone' end), 'role', coalesce(l.role, (select m.role from shop_members m where m.shop_id = l.shop_id and m.user_id = l."by"), 'auto')),
    'task', l.task, 'kind', k, 'word', word, 'title', title,
    'ref', jsonb_strip_nulls(jsonb_build_object('table', tb, 'id', l.ref -> 'id', 'order', o, 'orderNo', case when o is not null then ow_order_label(o) end, 'customer', cust, 'product', prod, 'supplier', sup, 'day', dy)),
    'before', l.before, 'after', l.after, 'was', was, 'now', now_w, 'amount', nullif(round(amount), 0), 'note', note,
    'why', why - 'score', 'score', coalesce((why ->> 'score')::int, 0),
    'step', case when instead is null then 'set' else 'call' end, 'instead', instead, 'heard', heard, 'answered', answered, 'answers', null,
    'lines', case when jsonb_array_length(ls) < 2 then '[]'::jsonb else (select coalesce(jsonb_agg(jsonb_build_object('id', e -> 'id', 'what', e -> 'what', 'amount', e -> 'amount') order by n), '[]'::jsonb) from jsonb_array_elements(ls) with ordinality z(e, n) where e ->> 'id' <> l.id::text) end);
end $$;

-- Every act of these days, newest first. Inside only: no check of who asks. `p_one`: each act on its own, so one that can't be
-- read is shown as it is and hides nothing else; a third slower, so ow_acts does it only when a plain read fails.
create or replace function ow_acts_read(p_shop uuid, p_from date, p_to date, p_one boolean) returns setof jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  t0 timestamptz := p_from::timestamp at time zone ow_shop_tz();
  t1 timestamptz := (p_to + 1)::timestamp at time zone ow_shop_tz();
  ctx jsonb := ow_act_people(p_shop);
  stepped uuid[] := array(select distinct x.steps_in from decision_log x where x.shop_id = p_shop and x.steps_in is not null);
  r record; a jsonb;
begin
  for r in
    with l as materialized (
      select d as line, d.id, d.at, x.k, case when d.act_id is null then ow_act_of(d) else d.act_id end as act, ow_act_rank(x.k, d.ref, d.what, d.task) as rk, ow_act_size(x.k, d.what, d.before, d.after, d.amount, d.task) as size,
             case when x.k in (31, 35) then coalesce(ow_act_price(d.after) / nullif(ow_act_price(d.before), 0), 0) else coalesce(abs(d.amount), 0) end as big
        from decision_log d cross join lateral (select ow_act_kind(d.task, d.ref, d.what, d.role, d.after) as k offset 0) x
       where d.shop_id = p_shop and d.at >= t0 - interval '30 days' and d.at < t1 and d.steps_in is null and x.k is not null
         -- A price confirmed the same is not a decision.
         and not (x.k in (31, 35) and d.task = 'price.confirm' and ow_act_price(d.before) is not distinct from ow_act_price(d.after))),
    -- An act: its lines, the leading one first.
    g as materialized (select l.act, array_agg(l.line order by l.rk, l.big desc, l.id) as ls, (array_agg(l.k order by l.rk, l.big desc, l.id))[1] as k, max(l.size)::float8 as sz, bool_or(l.id = any (stepped)) as stepped from l group by l.act),
    -- Beside the others of its kind in the 30 days before it: one pass, not a look back for each.
    h as (select g.*, (g.ls[1]).at as at, count(*) over w as others, max(g.sz) over w as most from g
          window w as (partition by case when g.sz > 0 then (case when g.k in (4, 6) then 4 else g.k end)::text else g.act::text end order by (g.ls[1]).at range between interval '30 days' preceding and interval '1 microsecond' preceding))
    select h.ls[1] as line, h.k, h.act, h.sz, h.at, to_jsonb(h.ls) as ls, jsonb_build_object('others', case when h.sz > 0 then h.others else 0 end, 'most', case when h.sz > 0 then coalesce(h.most, 0) else 0 end, 'stepped', h.stepped) as cmp
      from h where h.at >= t0 and h.at < t1 order by h.at desc, (h.ls[1]).id
  loop
    if not p_one then return next ow_act_show(r.line, r.k, r.ls, r.act, r.cmp || jsonb_build_object('size', r.sz), ctx); continue; end if;
    begin
      a := ow_act_show(r.line, r.k, r.ls, r.act, r.cmp || jsonb_build_object('size', r.sz), ctx);
    exception when others then
      -- One line it can't read never hides the rest.
      raise notice 'act %: % (%)', r.act, sqlerrm, sqlstate;
      a := jsonb_build_object('id', (r.line).id, 'at', (r.line).at, 'day', ((r.line).at at time zone ow_shop_tz())::date, 'who', jsonb_build_object('id', (r.line).by, 'name', coalesce((r.line).by_name, 'Someone'), 'role', (r.line).role), 'task', (r.line).task, 'kind', r.k,
        'word', 'Decided', 'title', (r.line).what, 'ref', '{}'::jsonb, 'before', (r.line).before, 'after', (r.line).after, 'was', null, 'now', null, 'amount', abs((r.line).amount), 'note', null, 'why', null, 'score', 0, 'step', 'call', 'instead', 'It is done',
        'heard', '[]'::jsonb, 'answered', null, 'answers', null, 'lines', '[]'::jsonb);
    end;
    return next a;
  end loop;
end $$;

create or replace function ow_acts(p_shop uuid, p_from date, p_to date) returns setof jsonb
language plpgsql stable security definer set search_path = public as $$
declare every jsonb[];
begin
  begin
    every := array(select ow_acts_read(p_shop, p_from, p_to, false));
  exception when others then
    raise notice 'the log, one at a time: % (%)', sqlerrm, sqlstate;
    every := array(select ow_acts_read(p_shop, p_from, p_to, true));
  end;
  return query select e from unnest(every) with ordinality x(e, n) order by n;
end $$;

create or replace function owner_log_days(p_shop_id uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare res jsonb;
begin
  if not is_shop_admin(p_shop_id) then raise exception 'Only the owner reads the whole log.' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from then raise exception 'Name a first and a last day, in that order.' using errcode = '22023'; end if;
  if p_to - p_from > 30 then raise exception 'The log is read 31 days at a time.' using errcode = '22023'; end if;
  with a as materialized (select x.a, x.n, x.a ->> 'day' as day, (x.a ->> 'kind')::int not in (0, 36, 37) as counted, jsonb_typeof(x.a -> 'why') = 'object' as stands from ow_acts(p_shop_id, p_from, p_to) with ordinality x(a, n)),
    t as (select a.day, count(*) filter (where a.counted) as decided, count(*) filter (where a.stands) as stands from a group by a.day)
  select jsonb_build_object('acts', (select coalesce(jsonb_agg(a.a order by a.n), '[]'::jsonb) from a), 'days', (
    select jsonb_agg(jsonb_build_object('day', d::date, 'decided', coalesce(t.decided, 0), 'standsOut', coalesce(t.stands, 0)) order by d desc)
      from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d left join t on t.day = d::date::text)) into res;
  return res;
end $$;

-- =====================================================================
-- 5. STEPPING IN (owner_step_in, 0127, with more kinds)
-- =====================================================================

-- A customer's limit and days: the write, its line (customers_sales_guard or customers_ow_owner_limit), and the salesperson told.
create or replace function ow_set_limit(p_shop uuid, p_customer text, p_value jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare lim numeric := ow_num(p_value ->> 'limit'); days numeric := ow_num(coalesce(p_value ->> 'terms', p_value ->> 'days')); c customers%rowtype; s uuid;
begin
  if jsonb_typeof(p_value) is distinct from 'object' or not (p_value ? 'limit' or p_value ? 'terms') then raise exception 'Say the limit and the days.' using errcode = '22023'; end if;
  if (lim is null and coalesce(p_value ->> 'limit', '') <> '') or lim < 0 or lim > 1e12 then raise exception 'A limit is a sum of money, or none.' using errcode = '22023'; end if;
  if days < 0 or days > 365 or days <> round(days) then raise exception 'The days to pay are 0 to 365.' using errcode = '22023'; end if;
  update customers set credit_limit = round(lim), terms_days = days::int where shop_id = p_shop and id = p_customer returning * into c;
  if c.id is null then raise exception 'That customer is gone.' using errcode = 'P0002'; end if;
  begin
    s := ow_taker(p_shop, null, p_customer);
    if s is not null and s is distinct from auth.uid() then
      perform tell_customer_change(p_shop, p_customer, s, case when c.credit_limit is null and c.terms_days is null then 'Cash only' else 'Limit ' || coalesce(ow_money(c.credit_limit), 'none') || coalesce(', ' || c.terms_days || ' days', '') end);
    end if;
  exception when others then raise notice 'telling the salesperson: % (%)', sqlerrm, sqlstate;
  end;
  return jsonb_build_object('ok', true, 'id', c.id, 'limit', c.credit_limit, 'terms', c.terms_days);
end $$;

drop function if exists owner_step_in(uuid, jsonb);
create or replace function owner_step_in(p_log_id uuid, p_value jsonb default null, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l decision_log%rowtype; s decision_log%rowtype;
  act uuid; k int; seen jsonb; st jsonb; v jsonb; res jsonb; n numeric; o bigint; cust text; back boolean; x record;
  key text; head text; word text; heard jsonb; h jsonb; me text; new_id uuid;
begin
  select * into l from decision_log where id = p_log_id;
  if not found then raise exception 'That decision is not in the log.' using errcode = '22023'; end if;
  if not is_shop_admin(l.shop_id) then raise exception 'Only the owner steps in.' using errcode = '42501'; end if;
  seen := ow_key_seen(l.shop_id, 'owner_step_in', p_key);
  if seen is not null then return seen; end if;
  act := ow_act_of(l); k := ow_act_kind(l.task, l.ref, l.what, l.role, l.after);
  -- One step at a time on one act.
  perform pg_advisory_xact_lock(hashtext('ow:step:' || l.shop_id), hashtext(act::text));
  select ow_who(d.shop_id, d.by) as who, d.at into x from decision_log d join decision_log a on a.id = d.steps_in where d.shop_id = l.shop_id and a.shop_id = l.shop_id and a.at between l.at - interval '1 hour' and l.at + interval '1 hour' and ow_act_of(a) = act limit 1;
  if found then raise exception '% stepped in on it already.', coalesce(x.who, 'The owner') using errcode = '22023', hint = 'OWDONE'; end if;

  -- A credit's limit is on its own line of the same act.
  s := l;
  if k = 6 or (k = 4 and l.ref ->> 'table' <> 'customers') then
    select d.* into s from decision_log d where d.shop_id = l.shop_id and d.act_id = l.act_id and d.task = 'credit.set' and d.ref ->> 'table' = 'customers' and d.steps_in is null order by d.at desc limit 1;
    if s.id is null and l.act_id is null then
      select d.* into s from decision_log d where d.shop_id = l.shop_id and d.at = l.at and d.by = l."by" and d.task = 'credit.set' and d.ref ->> 'table' = 'customers' limit 1; end if;
    k := 4;
  end if;
  if s.id is null or k is null or k not in (2, 3, 4, 5, 18, 19, 32) then
    raise exception 'This can''t be put back from here. Call %.', coalesce(ow_who(l.shop_id, l."by"), 'the person who decided it') using errcode = '0A000';
  end if;
  -- What it changes is held first: someone changing it this moment finishes, and is then seen.
  if k = 2 then perform 1 from products p where p.shop_id = l.shop_id and p.id = s.ref ->> 'id' for update;
  elsif k = 4 then perform 1 from customers c where c.shop_id = l.shop_id and c.id = s.ref ->> 'id' for update;
  elsif k = 18 then perform 1 from restock_buys b where b.shop_id = l.shop_id and b.id = ow_uuid(s.ref ->> 'id') for update;
  elsif k = 19 then perform 1 from manager_notes g where g.shop_id = l.shop_id and g.kind = 'target' and g.status = 'open' and g.body ->> 'metric' = 'sales' and g.body ->> 'who' = s.after -> 'goal' ->> 'who' for update;
  else perform 1 from app_settings a where a.shop_id = l.shop_id for update; end if;
  st := ow_act_step(s, k);
  if (st ->> 'since')::boolean then raise exception '% has changed it since: now %.', st ->> 'by', ow_lc(st ->> 'now') using errcode = '22023', hint = 'OWSTALE'; end if;
  if (st ->> 'gone')::boolean then raise exception '%.', st ->> 'why' using errcode = '22023'; end if;
  back := p_value is null or jsonb_typeof(p_value) = 'null';
  if back and st -> 'back' is null or back and jsonb_typeof(st -> 'back') = 'null' then raise exception 'The log has nothing from before to put back.' using errcode = '22023'; end if;
  v := case when back then st -> 'back' else p_value end;
  key := s.ref ->> 'key';

  -- A bare number is read as the figure on the screen.
  n := case when back then null when jsonb_typeof(v) = 'number' then ow_num(v #>> '{}')
            when jsonb_typeof(v) = 'object' and v ? 'value' then ow_num(v ->> 'value') end;
  -- Everything written from here is the owner's answer to that line.
  perform set_config('ow.step_in', s.id::text, true);
  if k = 2 then
    if n is not null then
      select jsonb_object_agg(e.key, case when e.key like '%Value' then to_jsonb(n) when e.value = 'null'::jsonb then '"percent"'::jsonb else e.value end) into v from jsonb_each(s.after) e;
      select v || coalesce(jsonb_object_agg(regexp_replace(e.key, 'Value$', 'Type'), 'percent'), '{}'::jsonb) into v from jsonb_each(s.after) e where e.key like '%Value' and not s.after ? regexp_replace(e.key, 'Value$', 'Type') and st ->> 'now' = 'Shop''s markup';
    end if;
    res := set_product_markup(l.shop_id, s.ref ->> 'id', v);
    head := 'Markup · ' || coalesce((select p.name from products p where p.shop_id = l.shop_id and p.id = s.ref ->> 'id'), 'an item'); word := ow_markup_word(v, s.after);
  elsif k in (3, 5) then
    if n is not null and key = 'creditHold' then v := jsonb_build_object('days', n, 'on', true);
    elsif n is not null and key = 'defaultMarkup' then
      select jsonb_object_agg(e.key, case when e.key like '%Value' and (e.value is distinct from s.before -> key -> e.key) then to_jsonb(n) else e.value end) into v from jsonb_each(s.after -> key) e; end if;
    res := set_shop_preset(l.shop_id, key, v);
    head := case key when 'defaultMarkup' then 'Shop''s markup' when 'creditHold' then 'Hold credit after' else 'Stage limits · ' || ow_stage_word(ow_stage_changed(v, s.after -> key)) end; word := ow_preset_word(key, v, s.after -> key);
  elsif k = 4 then
    if n is not null then v := jsonb_build_object('limit', n, 'terms', s.after -> 'terms_days'); end if;
    if not back and not (v ? 'terms' or v ? 'days') then v := v || jsonb_build_object('terms', case when ow_num(v ->> 'limit') is null then 'null'::jsonb else s.after -> 'terms_days' end); end if;
    res := ow_set_limit(l.shop_id, s.ref ->> 'id', v);
    head := 'Limit · ' || coalesce((select c.name from customers c where c.shop_id = l.shop_id and c.id = s.ref ->> 'id'), 'a customer');
    word := ow_limit_word(ow_num(res ->> 'limit'), ow_num(res ->> 'terms'), ow_num(res ->> 'terms') is distinct from ow_num(s.after ->> 'terms_days'));
  elsif k = 18 then
    if not back and not coalesce(v #>> '{}', v ->> 'status') in ('held', 'planned') then raise exception 'It is held, or it goes ahead.' using errcode = '22023'; end if;
    word := case when coalesce(case when jsonb_typeof(v) = 'string' then v #>> '{}' end, v ->> 'status') = 'held' then 'Not yet' else 'Go ahead' end;
    res := hold_restock_buy((s.ref ->> 'id')::uuid, word = 'Not yet');
    head := 'Restock · ' || coalesce((select p.name from restock_buys r join products p on p.shop_id = r.shop_id and p.id = r.product_id where r.id = (s.ref ->> 'id')::uuid), 'an item');
  elsif k = 19 then
    n := coalesce(n, ow_num(case when back then v #>> '{}' else v ->> 'aim' end));
    res := set_person_goal(l.shop_id, s.after -> 'goal' ->> 'who', n, (s.after -> 'goal' ->> 'from')::date, (s.after -> 'goal' ->> 'to')::date);
    head := 'Goal · ' || coalesce(ow_who(l.shop_id, ow_uuid(s.after -> 'goal' ->> 'who')), 'a salesperson'); word := ow_money(n);
  else
    n := coalesce(n, ow_num(case when back then v #>> '{}' else v ->> 'perDay' end));
    if n is null or n <> round(n) or n not between 1 and 200 then raise exception 'Prices a day is a whole number, 1 to 200.' using errcode = '22023'; end if;
    res := set_prices_per_day(l.shop_id, n::int);
    head := 'Prices a day'; word := ow_count(n);
  end if;
  perform set_config('ow.step_in', '', true);

  select d.id into new_id from decision_log d where d.shop_id = l.shop_id and d.steps_in = s.id order by d.at desc limit 1;
  o := ow_act_order(l.shop_id, l.ref, l.what);
  cust := coalesce(case when s.ref ->> 'table' = 'customers' then s.ref ->> 'id' end, (select q.payload ->> 'customerId' from saved_quotes q where q.shop_id = l.shop_id and q.id = o));
  heard := ow_act_heard(s, k, case when k = 4 then ow_taker(l.shop_id, o, cust) end, ow_act_people(l.shop_id));
  me := ow_owner_word(l.shop_id) || case when back then ' put it back' else ' changed it' end;
  for h in select e from jsonb_array_elements(heard) e loop
    perform ow_push(l.shop_id, 'owner.changed', me, head || ' · ' || case when back and k <> 18 then ow_lc(word) || ' again' when k = 18 then word else ow_lc(word) end,
      (h ->> 'id')::uuid, null, null, s.ref || jsonb_build_object('log', l.id, 'answer', new_id), 'step:' || new_id || ':' || (h ->> 'id'));
  end loop;
  return ow_key_keep(l.shop_id, 'owner_step_in', p_key, jsonb_build_object('ok', true, 'id', new_id, 'answers', l.id, 'now', word, 'heard', heard, 'result', res));
end $$;

-- =====================================================================
-- 6. TEAM AND RULES
-- =====================================================================

drop function if exists owner_set_task(uuid, text, text, boolean);
create or replace function owner_set_task(p_shop_id uuid, p_role text, p_task text, p_on boolean, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_was boolean;
  seen jsonb;
begin
  if not is_shop_admin(p_shop_id) then
    raise exception 'Only the owner switches a role''s tasks.' using errcode = '42501';
  end if;
  seen := ow_key_seen(p_shop_id, 'owner_set_task', p_key);
  if seen is not null then return seen; end if;
  if p_on is null then raise exception 'A task is on or off.' using errcode = '22023'; end if;
  if not exists (select 1 from role_tasks where role = p_role and task = p_task) then
    raise exception 'The % role has no "%" to switch.', p_role, p_task using errcode = '22023';
  end if;
  v_was := not exists (select 1 from shop_task_off where shop_id = p_shop_id and role = p_role and task = p_task);
  if p_on then
    delete from shop_task_off where shop_id = p_shop_id and role = p_role and task = p_task;
  else
    insert into shop_task_off (shop_id, role, task) values (p_shop_id, p_role, p_task)
    on conflict (shop_id, role, task) do nothing;
  end if;
  if v_was is distinct from p_on then
    perform owner_log(p_shop_id, 'role.tasks',
      initcap(p_role) || ': ' || p_task || case when p_on then ' switched on' else ' switched off' end,
      jsonb_build_object('table', 'shop_task_off', 'role', p_role, 'task', p_task),
      jsonb_build_object('on', v_was), jsonb_build_object('on', p_on));
    perform ow_push(p_shop_id, 'owner.changed', ow_owner_word(p_shop_id) || ' changed your jobs', ow_task_word(p_task) || case when p_on then ' · on for you' else ' · off for you' end,
      null, null, p_role, jsonb_build_object('table', 'shop_task_off', 'role', p_role, 'task', p_task, 'on', p_on), null);
  end if;
  return ow_key_keep(p_shop_id, 'owner_set_task', p_key, jsonb_build_object('ok', true, 'role', p_role, 'task', p_task, 'on', p_on));
end $$;

-- 0127's, with the phone's key last (p_key was taken: it names the setting). Prices a day is told by the log's trigger.
drop function if exists owner_set_preset(uuid, text, jsonb);
create or replace function owner_set_preset(p_shop_id uuid, p_key text, p_value jsonb, p_key_once text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_old jsonb;
  v_val jsonb := p_value;
  v_new jsonb;
  v_task text;
  e jsonb;
  seen jsonb;
begin
  if not is_shop_admin(p_shop_id) then
    raise exception 'Only the owner changes this.' using errcode = '42501';
  end if;
  seen := ow_key_seen(p_shop_id, 'owner_set_preset', p_key_once);
  if seen is not null then return seen; end if;
  select presets into v_old from app_settings where shop_id = p_shop_id for update;

  if p_key = 'priceReview' then
    v_task := 'policy.set';
    if jsonb_typeof(p_value -> 'perDay') <> 'number' or (p_value ->> 'perDay')::numeric < 1 or (p_value ->> 'perDay')::numeric > 200
       or (p_value ->> 'perDay')::numeric <> round((p_value ->> 'perDay')::numeric) then
      raise exception 'Prices a day is a whole number, 1 to 200.' using errcode = '22023';
    end if;
    -- targetPerPeriod is the console's month figure for the same thing
    -- (index.html priceReviewTarget); Sourcing reads perDay first and
    -- falls back to targetPerPeriod / 26, so the two are kept in step.
    v_val := coalesce(case when jsonb_typeof(v_old -> 'priceReview') = 'object' then v_old -> 'priceReview' end, '{}'::jsonb)
             || jsonb_build_object('perDay', (p_value ->> 'perDay')::int, 'targetPerPeriod', (p_value ->> 'perDay')::int * 26);
  elsif p_key = 'digestHour' then
    v_task := 'policy.set';
    if jsonb_typeof(p_value) <> 'number' or (p_value #>> '{}')::numeric not between 0 and 23
       or (p_value #>> '{}')::numeric <> round((p_value #>> '{}')::numeric) then
      raise exception 'The digest hour is 0 to 23.' using errcode = '22023';
    end if;
  elsif p_key in ('shopLegalName', 'shopAddress', 'shopPhone', 'shopTin', 'receiptFooter') then
    v_task := 'setup.set';
    if jsonb_typeof(p_value) <> 'string' or length(p_value #>> '{}') > 300 then
      raise exception 'That is a line of text, 300 letters at most.' using errcode = '22023';
    end if;
  elsif p_key = 'autoPrintReceipt' then
    v_task := 'setup.set';
    if jsonb_typeof(p_value) <> 'boolean' then
      raise exception 'Printing by itself is on or off.' using errcode = '22023';
    end if;
  elsif p_key = 'categories' then
    v_task := 'setup.set';
    if jsonb_typeof(p_value) <> 'array' then
      raise exception 'The categories are a list.' using errcode = '22023';
    end if;
    for e in select * from jsonb_array_elements(p_value) loop
      if jsonb_typeof(e) <> 'object' or jsonb_typeof(e -> 'name') <> 'string' or length(trim(e ->> 'name')) = 0 then
        raise exception 'Every category has a name.' using errcode = '22023';
      end if;
    end loop;
  elsif p_key in ('units', 'locations', 'incomeCategories', 'expenseCategories') then
    v_task := 'setup.set';
    if jsonb_typeof(p_value) <> 'array' then
      raise exception 'That list is a list of words.' using errcode = '22023';
    end if;
    for e in select * from jsonb_array_elements(p_value) loop
      if jsonb_typeof(e) <> 'string' or length(trim(e #>> '{}')) = 0 then
        raise exception 'Every entry in the list is a word.' using errcode = '22023';
      end if;
    end loop;
  else
    raise exception 'That setting is not one the owner sets here.' using errcode = '22023';
  end if;

  insert into app_settings (shop_id, presets) values (p_shop_id, jsonb_build_object(p_key, v_val))
  on conflict (shop_id) do update
     set presets = coalesce(app_settings.presets, '{}'::jsonb) || jsonb_build_object(p_key, v_val),
         updated_at = now()
  returning presets into v_new;

  if (coalesce(v_old, '{}'::jsonb) -> p_key) is distinct from v_val then
    perform owner_log(p_shop_id, v_task,
      case p_key when 'priceReview' then 'Prices Sourcing confirms a day set to ' || (v_val ->> 'perDay')
                 when 'digestHour' then 'The daily digest moved to ' || lpad(p_value #>> '{}', 2, '0') || ':00'
                 when 'categories' then 'The categories changed'
                 when 'units' then 'The units changed'
                 when 'locations' then 'The places changed'
                 when 'incomeCategories' then 'The money-in words changed'
                 when 'expenseCategories' then 'The money-out words changed'
                 when 'autoPrintReceipt' then 'Printing a receipt by itself switched ' || case when p_value = 'true'::jsonb then 'on' else 'off' end
                 else 'The receipt''s ' || case p_key when 'shopLegalName' then 'shop name' when 'shopAddress' then 'address'
                   when 'shopPhone' then 'phone' when 'shopTin' then 'TIN' else 'footer' end || ' changed' end,
      jsonb_build_object('table', 'app_settings', 'id', p_shop_id, 'key', p_key),
      jsonb_build_object(p_key, coalesce(v_old, '{}'::jsonb) -> p_key), jsonb_build_object(p_key, v_val));
  end if;
  return ow_key_keep(p_shop_id, 'owner_set_preset', p_key_once, jsonb_build_object('ok', true, 'presets', v_new));
end  $$;

-- The shop's own goal for a month: the manager_notes target with no `who`, as owner.html writes it.
create or replace function owner_set_goal(p_shop_id uuid, p_month date, p_amount numeric, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  d0 date := date_trunc('month', p_month)::date;
  d1 date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  aim numeric := round(p_amount); mon text := to_char(p_month, 'FMMonth');
  seen jsonb; was record; nid bigint;
begin
  if not is_shop_admin(p_shop_id) then raise exception 'Only the owner sets the shop''s goal.' using errcode = '42501'; end if;
  seen := ow_key_seen(p_shop_id, 'owner_set_goal', p_key);
  if seen is not null then return seen; end if;
  if p_month is null or d1 < ow_today() then raise exception 'That month is over.' using errcode = '22023'; end if;
  if aim is null or aim <= 0 or aim > 1e13 then raise exception 'A goal is a sum above zero.' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('ow:goal:' || p_shop_id), hashtext(d0::text));
  select n.id, ow_num(n.body ->> 'aim') as aim into was from manager_notes n
   where n.shop_id = p_shop_id and n.kind = 'target' and n.status = 'open' and not n.body ? 'who' and n.body ->> 'metric' = 'sales' and n.body ->> 'from' = d0::text order by n.id desc limit 1;
  if was.aim = aim then return ow_key_keep(p_shop_id, 'owner_set_goal', p_key, jsonb_build_object('ok', true, 'id', was.id, 'month', d0, 'aim', aim, 'same', true)); end if;
  update manager_notes n set status = 'closed' where n.shop_id = p_shop_id and n.kind = 'target' and n.status = 'open' and not n.body ? 'who' and n.body ->> 'metric' = 'sales' and n.body ->> 'from' = d0::text;
  insert into manager_notes (shop_id, kind, date, status, body)
       values (p_shop_id, 'target', ow_today(), 'open', jsonb_build_object('metric', 'sales', 'aim', aim, 'from', d0, 'to', d1, 'baseline', 0, 'unit', 'UGX', 'owner', 'you', 'source', 'owner', 'why', 'The shop''s goal for ' || mon, 'parts', '[]'::jsonb,
         'checkpoints', (select jsonb_agg(jsonb_build_object('on', x::date, 'value', round(aim * (x::date - d0 + 1) / (d1 - d0 + 1))) order by x) from generate_series(d0::timestamp, d1::timestamp, interval '1 day') x where x::date = d1 or extract(isodow from x) = 1)))
    returning id into nid;
  perform ow_own_log(p_shop_id, 'goal.shop', 'The shop''s goal for ' || mon || ' set to ' || ow_money(aim), aim, jsonb_build_object('table', 'manager_notes', 'id', nid), case when was.id is not null then jsonb_build_object('aim', was.aim) end, jsonb_build_object('aim', aim));
  perform ow_push(p_shop_id, 'owner.changed', ow_owner_word(p_shop_id) || ' changed it', 'Shop''s goal · ' || mon || ' · ' || ow_money(aim), null, 'goal.set', null, jsonb_build_object('table', 'manager_notes', 'id', nid, 'month', d0), null);
  return ow_key_keep(p_shop_id, 'owner_set_goal', p_key, jsonb_build_object('ok', true, 'id', nid, 'month', d0, 'aim', aim, 'was', was.aim));
end $$;

-- Hires (no id) or changes one person. `pay` is a sum, or {"rate", "basis"}: monthly, weekly or daily. A key left out is left as it is.
create or replace function owner_save_person(p_shop_id uuid, p_person jsonb, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  p jsonb := coalesce(p_person, '{}'::jsonb);
  desk constant text[] := array['sales', 'buyer', 'store', 'manager', 'accounts', 'sourcing'];
  w staff%rowtype; n staff%rowtype; seen jsonb; hired boolean; pid text; m_role text; me text := ow_owner_word(p_shop_id); ref jsonb; u uuid; moved boolean := false;
begin
  if not is_shop_admin(p_shop_id) then raise exception 'Only the owner hires, or changes someone.' using errcode = '42501'; end if;
  seen := ow_key_seen(p_shop_id, 'owner_save_person', p_key);
  if seen is not null then return seen; end if;
  if jsonb_typeof(p) <> 'object' then raise exception 'Say who it is.' using errcode = '22023'; end if;
  pid := nullif(btrim(coalesce(p ->> 'id', '')), ''); hired := pid is null;
  if not hired then
    select * into w from staff where shop_id = p_shop_id and id = pid for update;
    if not found then raise exception 'That person is no longer on the team.' using errcode = 'P0002'; end if;
  end if;
  n := w; n.shop_id := p_shop_id; n.unavailable := coalesce(w.unavailable, false);
  if hired or p ? 'name' then n.name := nullif(btrim(coalesce(p ->> 'name', '')), ''); if n.name is null or length(n.name) > 80 then raise exception 'Their name first.' using errcode = '22023'; end if; end if;
  if p ? 'phone' then
    n.phone := btrim(coalesce(p ->> 'phone', ''));
    if n.phone <> '' and length(regexp_replace(n.phone, '\D', '', 'g')) not between 9 and 15 then raise exception 'That phone number does not look right.' using errcode = '22023'; end if;
  end if;
  if hired or p ? 'role' then
    n.role := lower(btrim(coalesce(p ->> 'role', '')));
    if n.role is distinct from w.role and not n.role = any (desk || array['worker', 'delivery']) then raise exception 'Pick what they do.' using errcode = '22023'; end if;
  end if;
  if p ? 'off' then if jsonb_typeof(p -> 'off') <> 'boolean' then raise exception 'They are at work, or off.' using errcode = '22023'; end if; n.unavailable := (p ->> 'off')::boolean; end if;
  if p ? 'pay' then
    if jsonb_typeof(p -> 'pay') = 'object' then n.pay_rate := ow_num(coalesce(p -> 'pay' ->> 'rate', p -> 'pay' ->> 'amount')); n.pay_basis := coalesce(p -> 'pay' ->> 'basis', w.pay_basis, 'monthly');
    else n.pay_rate := ow_num(p ->> 'pay'); n.pay_basis := coalesce(w.pay_basis, 'monthly'); end if;
    if (n.pay_rate is null and jsonb_typeof(p -> 'pay') not in ('null', 'object')) or n.pay_rate < 0 or n.pay_rate > 1e9 then raise exception 'Pay is a sum of money.' using errcode = '22023'; end if;
    if n.pay_basis not in ('monthly', 'weekly', 'daily') then raise exception 'Pay is by the month, the week or the day.' using errcode = '22023'; end if;
    n.pay_rate := nullif(round(n.pay_rate), 0); if n.pay_rate is null then n.pay_basis := null; end if;
  end if;

  if hired then
    pid := next_entity_id(p_shop_id, 'staff', 'ST', 3, coalesce((select max(substring(s.id from '^ST(\d+)$')::bigint) from staff s where s.shop_id = p_shop_id), 0)); n.id := pid;
    insert into staff (shop_id, id, name, phone, role, unavailable, pay_basis, pay_rate) values (p_shop_id, pid, n.name, n.phone, n.role, n.unavailable, n.pay_basis, n.pay_rate);
    perform ow_own_log(p_shop_id, 'staff.hire', 'Hired ' || n.name || ' as ' || ow_role_word(n.role), n.pay_rate, jsonb_build_object('table', 'staff', 'id', pid), null, jsonb_build_object('role', n.role, 'pay_rate', n.pay_rate, 'pay_basis', n.pay_basis, 'unavailable', n.unavailable));
    return ow_key_keep(p_shop_id, 'owner_save_person', p_key, jsonb_build_object('ok', true, 'id', pid, 'hired', true, 'changed', '["hired"]'::jsonb));
  end if;

  select m.role into m_role from shop_members m where m.shop_id = p_shop_id and m.user_id = w.user_id;
  if n.role is distinct from w.role and m_role in ('owner', 'admin') then raise exception '% signs in as %: their role is not changed here.', w.name, case m_role when 'owner' then 'an owner' else 'an admin' end using errcode = '22023'; end if;
  update staff set name = n.name, phone = n.phone, role = n.role, unavailable = n.unavailable, pay_basis = n.pay_basis, pay_rate = n.pay_rate where shop_id = p_shop_id and id = pid;
  ref := jsonb_build_object('table', 'staff', 'id', pid);
  if n.name is distinct from w.name or n.phone is distinct from w.phone then
    perform ow_own_log(p_shop_id, 'staff.edit', n.name || ': name or phone changed', null, ref, jsonb_build_object('name', w.name), jsonb_build_object('name', n.name)); end if;
  if n.pay_rate is distinct from w.pay_rate or n.pay_basis is distinct from w.pay_basis then
    perform ow_own_log(p_shop_id, 'staff.edit', n.name || ': pay ' || coalesce(ow_money(w.pay_rate), 'none') || ' → ' || coalesce(ow_money(n.pay_rate), 'none'), n.pay_rate, ref, jsonb_build_object('pay_rate', w.pay_rate, 'pay_basis', w.pay_basis), jsonb_build_object('pay_rate', n.pay_rate, 'pay_basis', n.pay_basis));
    perform ow_push(p_shop_id, 'owner.changed', me || ' changed it', 'Pay · ' || coalesce(ow_first_word(n.name), n.name) || ' · ' || coalesce(ow_money(n.pay_rate) || case n.pay_basis when 'weekly' then ' a week' when 'daily' then ' a day' else ' a month' end, 'none'), null, 'payroll.run', null, ref, null);
  end if;
  if n.role is distinct from w.role then
    -- Their login follows them, between the floor and the desks only (as invite-worker moves it).
    if m_role is not null then
      update shop_members set role = case when n.role = any (desk) then n.role else 'staff' end where shop_id = p_shop_id and user_id = w.user_id and role = any (desk || array['staff']);
      moved := found; end if;
    perform ow_own_log(p_shop_id, 'staff.edit', n.name || ': ' || ow_role_word(w.role) || ' → ' || ow_role_word(n.role), null, ref, jsonb_build_object('role', w.role), jsonb_build_object('role', n.role));
  end if;
  if n.unavailable is distinct from w.unavailable then
    perform ow_own_log(p_shop_id, 'staff.edit', n.name || case when n.unavailable then ': off today' else ': at work' end, null, ref, jsonb_build_object('unavailable', w.unavailable), jsonb_build_object('unavailable', n.unavailable)); end if;
  -- That person and the Manager, once each, never an owner.
  for u in select distinct m.user_id from shop_members m where m.shop_id = p_shop_id and m.role not in ('owner', 'admin') and (m.user_id = w.user_id or m.role = 'manager') loop
    if n.role is distinct from w.role then
      perform ow_push(p_shop_id, 'owner.changed', me || ' changed it', 'Role · ' || coalesce(ow_first_word(n.name), n.name) || ' · ' || ow_role_word(n.role), u, null, null, ref, null); end if;
    if n.unavailable is distinct from w.unavailable then
      perform ow_push(p_shop_id, 'owner.changed', me || ' changed it', case when n.unavailable then 'Off today · ' else 'At work · ' end || coalesce(ow_first_word(n.name), n.name), u, null, null, ref, null); end if;
  end loop;
  return ow_key_keep(p_shop_id, 'owner_save_person', p_key, jsonb_build_object('ok', true, 'id', pid, 'hired', false, 'loginMoved', moved, 'changed', to_jsonb(array_remove(array[
    case when n.name is distinct from w.name then 'name' end, case when n.phone is distinct from w.phone then 'phone' end, case when n.pay_rate is distinct from w.pay_rate or n.pay_basis is distinct from w.pay_basis then 'pay' end,
    case when n.role is distinct from w.role then 'role' end, case when n.unavailable is distinct from w.unavailable then 'off' end], null))));
end $$;

-- =====================================================================
-- 7. FOR GOOD: one customer, supplier or item (the owner alone)
-- =====================================================================

-- What a supplier's goods left with us sold for, less what was settled: pay_bills' own sum (0197), which holds it inside the write.
create or replace function ow_consign_owed(p_shop uuid, p_supplier text) returns numeric
language sql stable security definer set search_path = public as $$
  select greatest(0, round(coalesce((select sum(coalesce(ow_num(lot ->> 'qty'), 0) * coalesce(ow_num(lot ->> 'cost'), 0)) from saved_quotes q, jsonb_array_elements(ow_owner_arr(q.payload -> 'items')) it, jsonb_array_elements(ow_owner_arr(it -> '_stockLots')) lot
             where q.shop_id = p_shop and q.invoiced and not coalesce(q.voided, false) and lot ->> 'consign' = p_supplier), 0))
    - coalesce((select sum(ow_bill_total(b.payload)) from purchase_invoices b where b.shop_id = p_shop and b.payload ->> 'supplierId' = p_supplier and b.payload ->> 'consignSettlement' = 'true' and coalesce(b.payload ->> 'voided', '') <> 'true'), 0)) $$;

-- What was looked at, one line each, in the canvas's words: {words, sub, ok}.
create or replace function ow_owner_check(p_ok boolean, p_words text, p_sub text) returns jsonb
language sql immutable as $$ select jsonb_build_object('words', p_words, 'sub', p_sub, 'ok', p_ok) $$;

-- Work still open on a customer, supplier or item: each stops the delete. Everything that names one by its id is in here or in ow_delete_rest.
create or replace function ow_delete_open(p_shop uuid, p_kind text, p_id text) returns table (words text, sub text)
language sql stable security definer set search_path = public as $$
  with o(n, one, many, sub) as (
    select count(*), 'ask waits', 'asks wait', 'For the Manager or Accounts' from (
        select 1 from customer_asks a where p_kind = 'customer' and a.shop_id = p_shop and a.customer_id = p_id and a.status = 'sent'
        union all select 1 from payment_asks a where p_kind = 'customer' and a.shop_id = p_shop and a.customer_id = p_id and a.status = 'sent'
        union all select 1 from cancel_asks a where p_kind = 'customer' and a.shop_id = p_shop and a.customer_id = p_id and a.status = 'sent'
        union all select 1 from invoice_asks a where p_kind = 'customer' and a.shop_id = p_shop and a.customer_id = p_id and a.status = 'sent') x
    union all select count(*), 'ask to them waits', 'asks to them wait', 'The Buyer asked' from supplier_asks a where p_kind = 'supplier' and a.shop_id = p_shop and a.supplier_id = p_id and a.off_at is null
        and exists (select 1 from saved_quotes q where q.shop_id = p_shop and q.id = a.order_id and not coalesce(q.voided, false) and not coalesce(q.invoiced, false) and coalesce(q.status, 'draft') <> 'cancelled')
    union all select count(*), 'word from them waits', 'words from them wait', 'In the supplier''s app' from (
        select 1 from supplier_proposals a where p_kind = 'supplier' and a.shop_id = p_shop and a.supplier_id = p_id and a.status = 'pending'
        union all select 1 from supplier_questions a where p_kind = 'supplier' and a.shop_id = p_shop and a.supplier_id = p_id and a.status = 'open'
        union all select 1 from supplier_answers a join saved_quotes q on q.shop_id = p_shop and q.id = a.order_id and not coalesce(q.voided, false) and not coalesce(q.invoiced, false) and coalesce(q.status, 'draft') <> 'cancelled'
                   where p_kind = 'supplier' and a.shop_id = p_shop and a.supplier_id = p_id and a.folded_at is null) x
    union all select count(*), 'supplier''s price waits', 'suppliers'' prices wait', 'For Sourcing' from supplier_proposals a where p_kind = 'product' and a.shop_id = p_shop and a.product_id = p_id and a.status = 'pending'
    union all select count(*), 'restock from them', 'restocks from them', 'Planned or on its way' from restock_buys b where p_kind = 'supplier' and b.shop_id = p_shop and b.supplier_id = p_id and b.status in ('planned', 'held', 'on_trip')
    union all select count(*), 'agents'' bonus runs', 'agents'' bonuses run', 'End it first' from agent_promotions a where a.shop_id = p_shop and case p_kind when 'supplier' then a.supplier_id = p_id when 'product' then a.product_id = p_id else false end
        and coalesce(a.active, true) and coalesce(a.ends_at, ow_today()) >= ow_today()
    union all select count(*), 'follow-up is open', 'follow-ups are open', 'In Sales' from follow_ups f where f.shop_id = p_shop and case p_kind when 'customer' then f.customer_id = p_id when 'product' then f.product_id = p_id else false end and f.closed_at is null
    union all select count(*), 'item Sourcing is finding', 'items Sourcing is finding', 'It names this one' from sourcing_leads d where p_kind <> 'customer' and d.shop_id = p_shop and not coalesce(d.voided, false) and d.dropped_at is null and d.graduated_at is null and coalesce(d.status, '') <> 'listed'
        and case p_kind when 'product' then d.product_id = p_id else exists (select 1 from jsonb_array_elements(ow_owner_arr(d.candidates)) c where c ->> 'supplierId' = p_id) end
    union all select count(*), 'handover waits', 'handovers wait', 'From the Buyer' from buyer_handoffs h where p_kind <> 'customer' and h.shop_id = p_shop and h.status = 'open' and h.payload ->> case p_kind when 'product' then 'productId' else 'supplierId' end = p_id
    union all select count(*), 'agent asks about it', 'agents ask about it', 'Not answered' from agent_requests a where p_kind = 'product' and a.shop_id = p_shop and a.product_id = p_id and a.status = 'open'
    union all select count(*), 'website question', 'website questions', 'Not answered' from catalogue_inquiries c where p_kind = 'product' and c.shop_id = p_shop and c.product_id = p_id and c.handled_at is null
    union all select count(*), 'report from the yard', 'reports from the yard', 'Damaged or missing, not decided' from stock_reports t where p_kind = 'product' and t.shop_id = p_shop and coalesce(t.product_id, split_part(t.key, '::', 1)) = p_id and t.status = 'sent'
    union all select count(*), 'shelf count waits', 'shelf counts wait', 'Not decided' from stock_counts t where p_kind = 'product' and t.shop_id = p_shop and t.status = 'sent' and exists (select 1 from jsonb_array_elements(ow_owner_arr(t.lines)) l where coalesce(l ->> 'productId', split_part(l ->> 'key', '::', 1)) = p_id)
    union all select count(*), 'ask from the yard', 'asks from the yard', 'Not answered' from store_asks t where p_kind = 'product' and t.shop_id = p_shop and t.status = 'sent' and t.payload ->> 'productId' = p_id)
  select ow_count(o.n) || ' ' || case when o.n = 1 then o.one else o.many end, o.sub from o where o.n > 0 $$;

-- What else names it. `goes`: deleted with it, some by the database itself, so each is said. Else it stays, as history.
create or replace function ow_delete_rest(p_shop uuid, p_kind text, p_id text) returns table (words text, goes boolean)
language sql stable security definer set search_path = public as $$
  with o(n, one, many, goes) as (
    select count(*), 'promise to pay', 'promises to pay', true from payment_promises x where p_kind = 'customer' and x.shop_id = p_shop and x.customer_id = p_id
    union all select count(*), 'old follow-up', 'old follow-ups', true from follow_ups x where x.shop_id = p_shop and case p_kind when 'customer' then x.customer_id = p_id when 'product' then x.product_id = p_id else false end
    union all select count(*), 'customer''s tie to them', 'customers'' ties to them', true from customers x where p_kind = 'supplier' and x.shop_id = p_shop and x.linked_supplier_id = p_id
    union all select count(*), 'empty commission line', 'empty commission lines', true from supplier_commissions x where p_kind = 'supplier' and x.shop_id = p_shop and x.supplier_id = p_id and coalesce(x.amount, 0) = 0
    union all select count(*), 'agents'' bonus that ended', 'agents'' bonuses that ended', true from agent_promotions x where x.shop_id = p_shop and case p_kind when 'supplier' then x.supplier_id = p_id when 'product' then x.product_id = p_id else false end
    union all select count(distinct x.agent_id), 'agent''s own list', 'agents'' own lists', true from agent_clusters x where p_kind = 'product' and x.shop_id = p_shop and x.product_id = p_id
    union all select count(*), 'pin at the top for agents', 'pins at the top for agents', true from agent_feed_pins x where p_kind = 'product' and x.shop_id = p_shop and x.product_id = p_id
    union all select count(*), 'other name for it', 'other names for it', true from item_names x where p_kind = 'product' and x.shop_id = p_shop and x.product_id = p_id
    union all select count(*), 'price at another shop', 'prices at other shops', true from rival_prices x where p_kind = 'product' and x.shop_id = p_shop and x.product_id = p_id
    union all select count(*), 'link to another item', 'links to other items', true from product_links x where p_kind = 'product' and x.shop_id = p_shop and p_id in (x.from_id, x.to_id)
    union all select count(*), 'statement sent', 'statements sent', false from statements_sent x where p_kind = 'customer' and x.shop_id = p_shop and x.customer_id = p_id
    union all select count(*), 'answered ask', 'answered asks', false from (select 1 from customer_asks a where p_kind = 'customer' and a.shop_id = p_shop and a.customer_id = p_id
        union all select 1 from supplier_asks a where p_kind = 'supplier' and a.shop_id = p_shop and a.supplier_id = p_id) x
    union all select count(*), 'agent''s quote list with it', 'agents'' quote lists with it', false from solution_templates x where p_kind = 'product' and x.shop_id = p_shop
        and exists (select 1 from jsonb_array_elements(ow_owner_arr(x.line_items)) l where coalesce(l ->> 'productId', l ->> 'product_id') = p_id))
  select ow_count(o.n) || ' ' || case when o.n = 1 then o.one else o.many end, o.goes from o where o.n > 0 $$;

create or replace function delete_check(p_shop_id uuid, p_kind text, p_id text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  nm text; why text; owes numeric := 0; theirs numeric := 0; back numeric := 0; shelf numeric := 0; coming boolean := false;
  goes text[] := '{}'; stays text[] := '{}'; checks jsonb := '[]'::jsonb; unpaid boolean := false; n int; opened int; past int; oid bigint; nos text; rest record;
begin
  if not is_shop_admin(p_shop_id) then raise exception 'Only the owner deletes for good.' using errcode = '42501'; end if;
  if p_kind = 'customer' then select coalesce(nullif(btrim(c.name), ''), c.id), coalesce(c.debt, 0) into nm, theirs from customers c where c.shop_id = p_shop_id and c.id = p_id;
  elsif p_kind = 'supplier' then select coalesce(nullif(btrim(s.name), ''), s.id) into nm from suppliers s where s.shop_id = p_shop_id and s.id = p_id;
  elsif p_kind = 'product' then select coalesce(nullif(btrim(p.name), ''), p.id) into nm from products p where p.shop_id = p_shop_id and p.id = p_id;
  else raise exception 'A customer, a supplier or an item is deleted here.' using errcode = '22023'; end if;
  if nm is null then raise exception 'It is not on the list any more.' using errcode = 'P0002'; end if;

  -- Orders it is on: open ones stop it, past ones keep the name they were written with.
  select count(*) filter (where o.open), count(*) filter (where not o.open), min(o.id) filter (where o.open), string_agg(ow_order_label(o.id), ', ' order by o.id) filter (where o.open and o.k <= 3) into opened, past, oid, nos from (
    select x.id, x.open, row_number() over (partition by x.open order by x.id) as k from (
      select q.id, not coalesce(q.voided, false) and not coalesce(q.invoiced, false) and coalesce(q.status, 'draft') <> 'cancelled' as open from saved_quotes q
       where q.shop_id = p_shop_id and case p_kind when 'customer' then q.payload ->> 'customerId' = p_id
         else exists (select 1 from jsonb_array_elements(ow_owner_arr(q.payload -> 'items')) e where e ->> case p_kind when 'supplier' then 'supplierId' else 'productId' end = p_id) end) x) o;
  if past > 0 then stays := stays || (ow_count(past) || case when past = 1 then ' past order' else ' past orders' end); end if;

  if p_kind = 'customer' then
    owes := coalesce(nullif(ow_customer_balance(p_shop_id, p_id), 0), theirs);
    select coalesce(sum(r.amount), 0) into back from refunds_due r where r.shop_id = p_shop_id and r.paid_at is null and (r.customer_id = p_id or exists (select 1 from saved_quotes q where q.shop_id = p_shop_id and q.id = r.order_id and q.payload ->> 'customerId' = p_id));
    unpaid := owes = 0 and exists (select 1 from saved_quotes q where q.shop_id = p_shop_id and q.payload ->> 'customerId' = p_id and q.invoiced and not coalesce(q.voided, false) and round(ow_order_total(p_shop_id, q.payload, false)) > round(coalesce(q.amount_paid, 0)));
    if owes > 0 then why := nm || ' owes ' || ow_money(owes); checks := checks || ow_owner_check(false, 'Still owes', ow_money(owes));
    elsif owes < 0 then why := 'We hold ' || ow_money(-owes) || ' of theirs'; checks := checks || ow_owner_check(false, 'We hold their money', ow_money(-owes));
    elsif back > 0 then owes := back; why := 'We owe them ' || ow_money(back) || ' back'; checks := checks || ow_owner_check(false, 'We owe them back', ow_money(back));
    elsif unpaid then why := nm || ' has a bill that is not paid'; checks := checks || ow_owner_check(false, 'A bill is not paid', null);
    else checks := checks || ow_owner_check(true, 'Owes nothing', 'We owe them nothing'); end if;
    goes := goes || 'Name, phone and limit'::text;
    select count(*) into n from customer_debt_log d where d.shop_id = p_shop_id and d.customer_id = p_id;
    if n > 0 then goes := goes || (ow_count(n) || case when n = 1 then ' line of what they owed' else ' lines of what they owed' end); end if;
    if exists (select 1 from client_accounts x where x.shop_id = p_shop_id and x.customer_id = p_id) then goes := goes || 'Their sign-in to the website'::text; end if;
  elsif p_kind = 'supplier' then
    select coalesce(sum(case when b.payload ->> 'owesUs' = 'true' then 0 else greatest(0, ow_bill_total(b.payload) - round(coalesce(ow_num(b.payload ->> 'amountPaid'), 0))) end), 0),
           coalesce(sum(case when b.payload ->> 'owesUs' = 'true' then greatest(0, coalesce(ow_num(b.payload ->> 'owedLeft'), 0)) else 0 end), 0) into owes, theirs
      from purchase_invoices b where b.shop_id = p_shop_id and b.payload ->> 'supplierId' = p_id and coalesce(b.payload ->> 'voided', '') <> 'true' and coalesce(b.payload ->> 'consignSettlement', '') <> 'true';
    owes := owes + ow_consign_owed(p_shop_id, p_id);
    if owes > 0 then why := 'We owe ' || nm || ' ' || ow_money(owes); checks := checks || ow_owner_check(false, 'We still owe them', ow_money(owes));
    elsif theirs > 0 then owes := theirs; why := nm || ' owes us ' || ow_money(theirs); checks := checks || ow_owner_check(false, 'They owe us', ow_money(theirs));
    else checks := checks || ow_owner_check(true, 'We owe them nothing', 'They owe us nothing'); end if;
    -- Commission has no "paid" of its own: a sum in the books keeps the supplier.
    select coalesce(sum(abs(x.amount)), 0) into back from supplier_commissions x where x.shop_id = p_shop_id and x.supplier_id = p_id;
    if back > 0 then why := coalesce(why, 'Commission of ' || ow_money(back) || ' is in the books'); checks := checks || ow_owner_check(false, 'Commission in the books', ow_money(back)); end if;
    select coalesce(sum(x.qty), 0) into shelf from stock_lots x where x.shop_id = p_shop_id and x.consign = p_id and coalesce(x.qty, 0) > 0;
    coming := exists (select 1 from collection_trips t where t.shop_id = p_shop_id and t.supplier_id = p_id and not coalesce(t.voided, false) and t.status <> 'confirmed');
    if shelf > 0 then why := coalesce(why, 'Goods they left with us are on the shelf'); elsif coming then why := coalesce(why, 'A trip to them is still open'); end if;
    checks := checks || ow_owner_check(shelf = 0 and not coming, case when shelf > 0 then ow_count(shelf) || ' of theirs on the shelf' else 'None of theirs on the shelf' end, case when coming then 'A trip is open' else 'No trip is open' end);
    goes := goes || 'Name, phone and days to pay'::text;
    select count(*) into n from prices x where x.shop_id = p_shop_id and x.supplier_id = p_id;
    if n > 0 then goes := goes || (ow_count(n) || ' of their prices'); end if;
    if exists (select 1 from supplier_accounts x where x.shop_id = p_shop_id and x.supplier_id = p_id) then goes := goes || 'Their sign-in to the app'::text; end if;
    select count(*) into n from purchase_invoices b where b.shop_id = p_shop_id and b.payload ->> 'supplierId' = p_id;
    if n > 0 then stays := stays || (ow_count(n) || case when n = 1 then ' bill' else ' bills' end); end if;
  else
    owes := null;
    select coalesce(sum(greatest(x.qty, 0)), 0) into shelf from stock x where x.shop_id = p_shop_id and (x.product_id = p_id or split_part(x.key, '::', 1) = p_id);
    -- The lots as well: goods with a cost and no count are still goods.
    shelf := greatest(shelf, (select coalesce(sum(x.qty) filter (where x.qty > 0), 0) from stock_lots x where x.shop_id = p_shop_id and split_part(x.key, '::', 1) = p_id));
    coming := exists (select 1 from collection_trips t, jsonb_array_elements(ow_owner_arr(t.lines)) l where t.shop_id = p_shop_id and not coalesce(t.voided, false) and t.status <> 'confirmed' and l ->> 'productId' = p_id)
      or exists (select 1 from restock_buys r where r.shop_id = p_shop_id and r.product_id = p_id and r.status in ('planned', 'held', 'on_trip'));
    if shelf > 0 then why := ow_count(shelf) || ' on the shelf'; elsif coming then why := 'Some is on its way'; end if;
    checks := checks || ow_owner_check(shelf = 0 and not coming, case when shelf > 0 then ow_count(shelf) || ' on the shelf' else 'None on the shelf' end, case when coming then 'Some on its way' else 'None on its way' end);
    goes := goes || 'Name, photo and markup'::text;
    select count(*) into n from prices x where x.shop_id = p_shop_id and x.product_id = p_id;
    if n > 0 then goes := goes || (ow_count(n) || case when n = 1 then ' supplier''s price' else ' suppliers'' prices' end); end if;
    select count(*) into n from stock_log x where x.shop_id = p_shop_id and (x.product_id = p_id or split_part(x.key, '::', 1) = p_id);
    if n > 0 then stays := stays || (ow_count(n) || case when n = 1 then ' line of the stock book' else ' lines of the stock book' end); end if;
  end if;
  if opened > 0 then why := coalesce(why, ow_order_label(oid) || ' is still open'); end if;
  checks := checks || ow_owner_check(opened = 0, case opened when 0 then 'No open orders' when 1 then '1 open order' else opened || ' open orders' end, nos || case when opened > 3 then ' …' else '' end);
  for rest in select * from ow_delete_open(p_shop_id, p_kind, p_id) loop why := coalesce(why, rest.words); checks := checks || ow_owner_check(false, rest.words, rest.sub); end loop;
  for rest in select * from ow_delete_rest(p_shop_id, p_kind, p_id) loop if rest.goes then goes := goes || rest.words; else stays := stays || rest.words; end if; end loop;
  return jsonb_build_object('name', nm, 'ok', why is null, 'why', why, 'owes', abs(owes), 'goes', to_jsonb(goes), 'stays', to_jsonb(stays), 'checks', checks,
    -- Whose lists it is on (the canvas: an item is on Sales' and Sourcing's).
    'sees', (select coalesce(jsonb_agg(jsonb_build_object('id', m.user_id, 'name', coalesce(ow_who(p_shop_id, m.user_id), initcap(m.role))) order by array_position(w.roles, m.role), ow_who(p_shop_id, m.user_id)), '[]'::jsonb)
      from (select case p_kind when 'customer' then array['sales', 'accounts', 'manager'] when 'supplier' then array['buyer', 'sourcing', 'accounts'] else array['sales', 'sourcing'] end as roles) w
      join shop_members m on m.shop_id = p_shop_id and m.role = any (w.roles)));
end $$;

create or replace function delete_for_good(p_shop_id uuid, p_kind text, p_id text, p_name text, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare seen jsonb; c jsonb; wait_was text;
begin
  if not is_shop_owner(p_shop_id) then raise exception 'Only the owner deletes for good.' using errcode = '42501'; end if;
  seen := ow_key_seen(p_shop_id, 'delete_for_good', p_key);
  if seen is not null then return seen; end if;
  -- No order that names something new is being written now, nor will be until this is done (saved_quotes_ow_owner_gone).
  -- It waits a moment for one that is, and gives up before it could ever cost that order anything.
  wait_was := current_setting('lock_timeout');
  perform set_config('lock_timeout', '800ms', true);
  begin
  perform pg_advisory_xact_lock(hashtext('ow:gone'), hashtext(p_shop_id::text));
  -- The row is held: nothing is billed or paid between the check and the delete.
  if p_kind = 'customer' then perform 1 from customers where shop_id = p_shop_id and id = p_id for update;
  elsif p_kind = 'supplier' then perform 1 from suppliers where shop_id = p_shop_id and id = p_id for update;
  elsif p_kind = 'product' then perform 1 from products where shop_id = p_shop_id and id = p_id for update; end if;
  exception when lock_not_available then raise exception 'Someone is using it this moment. Try again.' using errcode = '55P03';
  end;
  perform set_config('lock_timeout', wait_was, true);
  c := delete_check(p_shop_id, p_kind, p_id);
  if not (c ->> 'ok')::boolean then raise exception '%.', c ->> 'why' using errcode = '22023'; end if;
  if btrim(coalesce(p_name, '')) <> c ->> 'name' then raise exception 'Type the full name: %.', c ->> 'name' using errcode = '22023'; end if;
  -- What only names it by its id would stay behind, pointing at nothing.
  if p_kind <> 'supplier' then delete from follow_ups x where x.shop_id = p_shop_id and case p_kind when 'customer' then x.customer_id = p_id else x.product_id = p_id end; end if;
  if p_kind = 'customer' then
    delete from payment_promises where shop_id = p_shop_id and customer_id = p_id;
    delete from customers where shop_id = p_shop_id and id = p_id;
  elsif p_kind = 'supplier' then
    -- An ended bonus with no supplier would be one for every item, if it were switched on again.
    delete from agent_promotions where shop_id = p_shop_id and supplier_id = p_id;
    update customers set linked_supplier_id = null where shop_id = p_shop_id and linked_supplier_id = p_id;
    delete from suppliers where shop_id = p_shop_id and id = p_id;
  else
    delete from item_names where shop_id = p_shop_id and product_id = p_id;
    delete from rival_prices where shop_id = p_shop_id and product_id = p_id;
    delete from product_links where shop_id = p_shop_id and p_id in (from_id, to_id);
    delete from agent_price_snapshots where shop_id = p_shop_id and product_id = p_id;
    delete from stock where shop_id = p_shop_id and split_part(key, '::', 1) = p_id;
    delete from stock_lots where shop_id = p_shop_id and split_part(key, '::', 1) = p_id;
    delete from products where shop_id = p_shop_id and id = p_id;
  end if;
  perform ow_own_log(p_shop_id, 'delete.good', 'Deleted for good: ' || (c ->> 'name') || ', ' || case p_kind when 'customer' then 'a customer' when 'supplier' then 'a supplier' else 'an item' end, null,
    jsonb_build_object('table', p_kind || 's', 'id', p_id), jsonb_build_object('name', c -> 'name'), null);
  return ow_key_keep(p_shop_id, 'delete_for_good', p_key, jsonb_build_object('ok', true, 'kind', p_kind, 'id', p_id, 'name', c -> 'name'));
end $$;

-- An order can't name a customer, supplier or item that was deleted for good, and the two never cross: there is no foreign
-- key from an order, so an order written while the delete runs would point at nothing. Only what the order names NEW is
-- looked at; an order that stays as it is, or a past one, is not. The lock is shared: orders never wait for each other.
create or replace function ow_order_names(p jsonb) returns text[]
language sql immutable as $$
  select coalesce(array_agg(distinct x.t), '{}') from (
    select 'customers:' || (p ->> 'customerId') as t where coalesce(p ->> 'customerId', '') <> ''
    union all select v.t from jsonb_array_elements(case when jsonb_typeof(p -> 'items') = 'array' then p -> 'items' else '[]'::jsonb end) e
      cross join lateral (values ('products:' || nullif(e ->> 'productId', '')), ('suppliers:' || nullif(e ->> 'supplierId', ''))) v(t) where v.t is not null) x $$;

create or replace function saved_quotes_ow_owner_gone() returns trigger
language plpgsql security definer set search_path = public as $$
declare names text[]; g text;
begin
  if tg_op = 'UPDATE' then
    if new.payload -> 'customerId' is not distinct from old.payload -> 'customerId' and new.payload -> 'items' is not distinct from old.payload -> 'items' then return new; end if;
    select array(select unnest(ow_order_names(new.payload)) except select unnest(ow_order_names(old.payload))) into names;
  -- A save over an order that is there comes round again as an update.
  elsif exists (select 1 from saved_quotes q where q.id = new.id) then return new;
  else names := ow_order_names(new.payload); end if;
  if cardinality(names) = 0 then return new; end if;
  perform pg_advisory_xact_lock_shared(hashtext('ow:gone'), hashtext(new.shop_id::text));
  select d.before ->> 'name' into g from unnest(names) t join decision_log d on d.shop_id = new.shop_id and d.task = 'delete.good' and d.ref ->> 'table' = split_part(t, ':', 1) and d.ref ->> 'id' = substr(t, strpos(t, ':') + 1)
   where case split_part(t, ':', 1) when 'customers' then not exists (select 1 from customers c where c.shop_id = new.shop_id and c.id = d.ref ->> 'id')
              when 'suppliers' then not exists (select 1 from suppliers c where c.shop_id = new.shop_id and c.id = d.ref ->> 'id')
              else not exists (select 1 from products c where c.shop_id = new.shop_id and c.id = d.ref ->> 'id') end limit 1;
  if found then raise exception '% was deleted for good. Pick another.', coalesce(g, 'That one') using errcode = '22023', hint = 'OWGONE'; end if;
  return new;
end $$;
drop trigger if exists saved_quotes_ow_owner_gone on saved_quotes;
create trigger saved_quotes_ow_owner_gone before insert or update of payload on saved_quotes for each row execute function saved_quotes_ow_owner_gone();

-- =====================================================================
-- 8. THE EVENING SUMMARY (ow_owner_digest, 0127: the same hourly job)
-- =====================================================================

-- Orders past their stage's limit: src/core/stuck.ts, on the server for the summary.
create or replace function ow_orders_stuck(p_shop uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from saved_quotes q
    cross join (select case when exists (select 1 from jsonb_each_text(l.j) e where ow_num(e.value) > 0) then l.j else '{"draft": 120, "awaiting_goods": 1440, "preparing": 120, "pending_delivery": 240}'::jsonb end as j
                  from (select case when jsonb_typeof(a.presets -> 'orderStageLimits') = 'object' then a.presets -> 'orderStageLimits' else '{}'::jsonb end as j from shops s left join app_settings a on a.shop_id = s.id where s.id = p_shop) l) lim
   where q.shop_id = p_shop and not coalesce(q.voided, false) and not coalesce(q.invoiced, false) and q.status in ('draft', 'awaiting_goods', 'preparing', 'pending_delivery')
     and ow_num(lim.j ->> q.status) > 0 and ow_num(q.payload ->> 'stageEnteredAt') > 0
     and extract(epoch from now()) * 1000 - ow_num(q.payload ->> 'stageEnteredAt') > ow_num(lim.j ->> q.status) * 60000 $$;

create or replace function ow_owner_digest() returns integer
language plpgsql security definer set search_path = public as $$
declare
  r record; n int := 0; d date := ow_today();
  h int := extract(hour from (now() at time zone ow_shop_tz()))::int;
  acts jsonb; decided int; stand int; top jsonb; stuck int; day cash_days%rowtype; gaps text; money text; title text; body text;
begin
  for r in
    select s.id as shop_id from shops s left join app_settings a on a.shop_id = s.id
     where h = coalesce(case when jsonb_typeof(a.presets -> 'digestHour') = 'number' then (a.presets ->> 'digestHour')::int end, 19)
  loop
    begin
      select coalesce(jsonb_agg(a), '[]'::jsonb) into acts from ow_acts(r.shop_id, d, d) a where (a ->> 'kind')::int not in (0, 36, 37);
      decided := jsonb_array_length(acts);
      -- Nothing decided and nothing sold: a quiet day says nothing.
      continue when decided = 0 and not exists (select 1 from saved_quotes q where q.shop_id = r.shop_id and q.invoiced and q.invoiced_at = d and not coalesce(q.voided, false));
      select count(*) into stand from jsonb_array_elements(acts) a where jsonb_typeof(a -> 'why') = 'object';
      select a into top from jsonb_array_elements(acts) with ordinality x(a, i) where jsonb_typeof(a -> 'why') = 'object' order by (a ->> 'score')::int desc, i limit 1;
      stuck := ow_orders_stuck(r.shop_id);
      select * into day from cash_days c where c.shop_id = r.shop_id and c.date = d;
      select ow_gap_words(a -> 'after' -> 'gaps') into gaps from jsonb_array_elements(acts) a where a ->> 'task' = 'day.close' and a -> 'ref' ->> 'day' = d::text limit 1;
      money := case when day.closed_at is not null then 'Closed' || coalesce(' · ' || gaps, '') else 'Not closed' end;
      title := money || ' · ' || case when stuck = 0 then 'Orders moving' when stuck = 1 then '1 order stuck' else stuck || ' orders stuck' end;
      body := decided || ' decided';
      if stand > 0 then
        body := stand || case when stand = 1 then ' stands out' else ' stand out' end || E'\n' || (top ->> 'word') || case when top ->> 'title' in ('The shop', '') then '' else ' · ' || (top ->> 'title') end || ' · '
          || case when top ->> 'was' is not null and top ->> 'now' is not null then (top ->> 'was') || ' → ' || (top ->> 'now') else top -> 'why' ->> 'words' end;
      elsif money = 'Closed' and stuck = 0 then title := 'All as usual'; end if;
      perform ow_push(r.shop_id, 'owner.digest', title, body, null, null, 'owner', jsonb_build_object('table', 'decision_log', 'date', d), 'digest:' || d);
      n := n + 1;
    exception when others then
      raise notice 'digest (%): % (%)', r.shop_id, sqlerrm, sqlstate;
    end;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------------
-- 9. Who may call what: the owner's from the app, the rest from inside.
-- ---------------------------------------------------------------------
do $$
declare
  f record;
  own constant text[] := array['owner_log_days', 'owner_step_in', 'owner_set_task', 'owner_set_preset', 'owner_set_goal', 'owner_save_person', 'delete_check', 'delete_for_good', 'decide_payment_ask', 'ow_log_is_mine'];
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
             and (p.proname = any (own) or p.proname ~ '_ow_owner_' or p.proname ~ '^ow_act_' or p.proname in ('ow_count', 'ow_delete_open', 'ow_delete_rest', 'ow_order_names', 'ow_owner_check', 'ow_owner_arr', 'ow_lc', 'ow_mins_word', 'ow_markup_word', 'ow_stage_changed', 'ow_preset_word', 'ow_limit_word',
                  'ow_gap_words', 'ow_role_word', 'ow_task_word', 'ow_owner_word', 'ow_role_who', 'ow_own_log', 'ow_acts', 'ow_acts_read', 'ow_set_limit', 'ow_consign_owed', 'ow_orders_stuck', 'ow_owner_digest')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname = any (own) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
