-- 0194 · Sourcing redesign: the pushes the hand-off map finds missing, and the
-- words of the ones that change (docs/audit/sourcing/GOAL.md;
-- docs/audit/sourcing/handover.md "### 0194 · the final list" and the tables
-- under it, "Added by the design round" D1 and D3; the Main board of
-- docs/canvas/sourcing-agent/Main.dc.html). Kevin approved the canvas on
-- 28 Dec 2026. Every hand-off that waits on someone pushes that person, in
-- the agreed words (title · body, split at the first " · "):
--
--   NEW
--   request.found (quiet)  a request goes to Found (sourced)     each asker: the salesperson who
--                          "Found" · "{item} · {supplier}"      asked (by), whoever took the order
--                                                               it came from (takenBy), the chat's
--                                                               salesperson, the agent who asked
--   request.dropped        a request dropped with a reason       each asker (none if nobody asked)
--                          "Not found" · "{item} · {reason}"    (never "Joined …": that is a merge)
--   request.listed         a request Listed, now to agents too   agents: "Listed" · "{item} · {client}"
--   markup.new             a request Listed as a new item with   task markup.set (Ruth)
--                          no markup of its own
--                          "New item to price" · "{item} · cost {cost} · a rival shop {rival}"
--                          (+ " · {Moses} suggests {30}%" when the ask carries his markup idea;
--                          the rival is the ask's own, else the latest on file)
--                          (replaces 0184's markup.wanted at the product's insert, which
--                          knew neither: one push per item, the same key)
--   client.wants (D1)      send_to_sales(): Sourcing finds we    the client's own salesperson (who
--                          already sell it                       took their last order), else Sales
--                          "{client} wants {item}" · "{n} on the shelf"      (task quote.make)
--   cost.up (quiet, D3)    a supplier's cost goes up (the price  task markup.set (Ruth)
--                          the row is used at: ladder, else retail, else wholesale)
--                          "Cost up" · "{item} · {old} → {new}"
--   supplier.proposal      a supplier sends a new price (0132)   task price.list (Moses)
--                          "{supplier} sent a price" · "{item} {new} (was {old})"
--                          and Sourcing (price.list) may now answer it: never the owner's queue
--   name.ask               an agent's "teach a word" (0112)      task product.edit (Sourcing)
--                          "Teach a word?" · "{agent} says “{words}” is {item}"
--                          and Sourcing (product.edit) may read and close it
--   sourcing.request       an ask from a console chat, quote     task sourcing.lead
--                          or the assistant
--                          "A new ask" · "from a chat · {customer} asks for {item}"
--
--   CHANGED
--   sourcing.waits         a line the client waits for (0139)    task sourcing.lead
--                          was "A line was dropped at Checking"
--                          "{Denis}: the client waits" · "{item} · find a supplier"
--                          and the order's salesperson (handover row 2, Buyer M5):
--                          "{Moses} is finding it" · "{item} for {customer} · the client waits"
--   sourcing.dropped       a line removed at Checking (0126)     task sourcing.lead
--                          "Removed at Checking" · "{item} · {customer}"
--   sourcing.found         MOVED from Found (0144) to the first  the Buyer who marked it (droppedBy),
--                          saved price of a client-waits ask;    else task supplier.confirm
--                          never for a line removed at Checking
--                          "Found" · "{item} · {supplier} · {price} a {unit}"
--   request.listed         "We sell it now · … is on the list. Tell them." becomes
--                          "Listed" · "{item}"; also the chat's salesperson and agents
--   price.changed          "… is now {our cost}. Tell them." becomes "Our cost went up"
--                          (or "We buy cheaper now") · "{client} · {item} · check your price"
--   prices.confirm         08:00: "{n} prices to confirm today" becomes
--                          "Confirm today’s prices" · "{n} to confirm"
--
--   KEPT: Sales' and an agent's new ask (sourcing.request "A new request"), a
--   supplier's details to fix (sourcing.fix), a new item at the yard
--   (store.new_item; routing it is the Sourcing app's).
--
--   NOT HERE: prices.help ("Ask {supplier}'s prices", optional and still an
--   open question): left out. Quiet (feed and badge, no sound): neither ow_push
--   nor push-send knows quiet (0184 says the same), so request.found and
--   cost.up carry ref.quiet = true for the apps and push-send to honour later,
--   and go as plain pushes until then.
--   AGENTS: an agent is not a shop member, so 0120's push-send (which reaches
--   push_subscriptions through ow_push_recipients) cannot reach one. Their
--   rows are written to the outbox addressed to the agent's login, with
--   ref.agentId, so agent-nudge (agent_push_subscriptions) can send them; until
--   agent-nudge reads them they reach nobody (the Agent change in handover).
--
-- Through 0120's outbox (ow_push): to the task that decides it (role_tasks,
-- so it follows docs/decision-rights.md and never queues the owner) or to the
-- one person who asked; whoever made the write is never pushed about it; one
-- push per thing (dedupe). Every trigger runs after its write and never stops
-- it. No role or task changes; two read/answer policies (agent name asks for
-- product.edit, supplier proposals for price.list) follow the tasks that
-- already decide them.
--
-- Applied by hand, after 0184 (and 0112, 0120, 0126, 0131, 0132, 0139, 0144,
-- 0146, 0183). A table this database does not have yet is skipped and named;
-- run the file again once it is in. Safe to run twice.
--
-- CHECK AFTERWARDS:
--   select tgname from pg_trigger where tgname in ('sourcing_leads_ow_push', 'sourcing_leads_ow_push2',
--     'sourcing_leads_ow_push4', 'agent_requests_ow_push', 'prices_ow_cost_up', 'supplier_proposals_ow_push');
--   -- 6 rows
--   select tgname from pg_trigger where tgname = 'products_ow_markup_push';   -- 0 rows (markup.new replaces it)
--   select to_regprocedure('send_to_sales(uuid, text, numeric, text, text)') is not null
--      and position('Confirm today’s prices' in pg_get_functiondef('ow_push_prices_to_confirm()'::regprocedure)) > 0;   -- true
--
-- ROLLBACK:
--   drop trigger if exists prices_ow_cost_up on prices; drop function if exists prices_ow_cost_up();
--   drop trigger if exists supplier_proposals_ow_push on supplier_proposals; drop function if exists supplier_proposals_ow_push();
--   drop policy if exists "sourcing answers supplier proposals" on supplier_proposals;
--   drop policy if exists "sourcing reads name asks" on agent_requests;
--   drop policy if exists "sourcing takes name asks" on agent_requests;
--   drop function if exists send_to_sales(uuid, text, numeric, text, text);
--   (the replaced functions: sourcing_leads_ow_push from 0120, sourcing_leads_ow_push2
--   and ow_push_prices_to_confirm from 0131, sourcing_leads_ow_push4 from 0144,
--   prices_ow_push from 0138, agent_requests_ow_push from 0146; products_ow_markup_push and its trigger from
--   0184 §10; then drop function if exists ow_lead_askers(uuid, jsonb),
--   ow_lead_supplier(uuid, jsonb), ow_lead_price(jsonb), ow_price_row_cost(jsonb, numeric, numeric),
--   ow_req_waits(jsonb), ow_first_word(text).)
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- 0. Small words, one place each.

-- The first word of a name as the pushes say it ("Kato", "Peter"); null when there is none.
create or replace function ow_first_word(p text) returns text
language sql immutable as $$ select nullif(split_part(btrim(coalesce(p, '')), ' ', 1), '') $$;

-- A request is the client waiting (0139 writes it), not a line removed at Checking (0126).
create or replace function ow_req_waits(r jsonb) returns boolean
language sql immutable as $$ select coalesce(r ->> 'source', '') = 'dropped' and coalesce(r ->> 'note', '') = 'The client waits for it' $$;

-- A research candidate's first price (0072 candidates): the lowest rung of its
-- ladder, else the single quotedPrice older candidates carry; null when none,
-- and never for the new app's rival price or meta entries (kind 'rival', 'meta').
create or replace function ow_lead_price(c jsonb) returns numeric
language sql immutable as $$
  select case when coalesce(c ->> 'kind', '') in ('rival', 'meta') then null else coalesce(
    (select ow_num(t ->> 'price') from jsonb_array_elements(case when jsonb_typeof(c -> 'tiers') = 'array' then c -> 'tiers' else '[]'::jsonb end) t
      where coalesce(ow_num(t ->> 'price'), 0) > 0 order by coalesce(ow_num(t ->> 'minQty'), 0), ow_num(t ->> 'price') limit 1),
    case when coalesce(ow_num(c ->> 'quotedPrice'), 0) > 0 then ow_num(c ->> 'quotedPrice') end) end
$$;

-- What a price row costs, as the apps read it (sourcing.html priceRowCost, 1324): the lowest rung of
-- its ladder, else retail (a row with no pack keeps its price there), else wholesale; null when none.
create or replace function ow_price_row_cost(p_tiers jsonb, p_retail numeric, p_wholesale numeric) returns numeric
language sql immutable as $$
  select coalesce(
    (select ow_num(t ->> 'price') from jsonb_array_elements(case when jsonb_typeof(p_tiers) = 'array' then p_tiers else '[]'::jsonb end) t
      where coalesce(ow_num(t ->> 'price'), 0) > 0 order by coalesce(ow_num(t ->> 'minQty'), 1), ow_num(t ->> 'price') limit 1),
    case when p_retail > 0 then p_retail end,
    case when p_wholesale > 0 then p_wholesale end)
$$;

-- A candidate's supplier as people say it: the name on it, else the supplier on file.
create or replace function ow_lead_supplier(p_shop uuid, c jsonb) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(btrim(coalesce(c ->> 'supplierName', '')), ''),
    (select nullif(btrim(coalesce(s.name, '')), '') from suppliers s where s.shop_id = p_shop and s.id = c ->> 'supplierId'))
$$;
revoke all on function ow_lead_supplier(uuid, jsonb) from public, anon, authenticated;

-- Everyone who asked for a request, one row each (withdrawn asks are nobody's):
--   a person's own ask (by), from Sales, the Buyer's no-order ask, a missed
--     search (D2) or a console chat once it carries by; not Sourcing's own
--     capture (sourcing, spotted) and not an agent's ask taken by Sourcing;
--   whoever took the order a request came from (takenBy), as 0120 did;
--   the chat's salesperson (wa_conversations.owner_user_id, 0170) for a chat ask;
--   the agent who asked (agentId on the request, else its agent_requests row),
--     with the agent's client.
create or replace function ow_lead_askers(p_shop uuid, p_requests jsonb)
returns table (who uuid, agent_id text, client text)
language plpgsql stable security definer set search_path = public as $$
declare
  r jsonb;
  u uuid;
  a text;
  c text;
  chats boolean := to_regclass('public.wa_conversations') is not null and exists (
    select 1 from information_schema.columns x where x.table_schema = 'public' and x.table_name = 'wa_conversations' and x.column_name = 'owner_user_id');
  seen text[] := '{}';
begin
  for r in
    select e from jsonb_array_elements(case when jsonb_typeof(p_requests) = 'array' then p_requests else '[]'::jsonb end) e
     where jsonb_typeof(e) = 'object' and coalesce(e ->> 'withdrawn', '') not in ('true')
  loop
    c := nullif(btrim(coalesce(r ->> 'customerName', '')), '');
    if coalesce(r ->> 'source', '') not in ('sourcing', 'spotted', 'agent', 'dropped') then
      u := ow_uuid(r ->> 'by');
      if u is not null and not (u::text = any(seen)) then seen := seen || u::text; who := u; agent_id := null; client := c; return next; end if;
    end if;
    if coalesce(r ->> 'orderId', '') <> '' then
      select ow_uuid(s.payload ->> 'takenBy') into u from saved_quotes s where s.shop_id = p_shop and s.id::text = r ->> 'orderId';
      if u is not null and not (u::text = any(seen)) then seen := seen || u::text; who := u; agent_id := null; client := c; return next; end if;
    end if;
    if chats and coalesce(r ->> 'conversationId', '') <> '' then
      u := null;
      execute 'select owner_user_id from wa_conversations where shop_id = $1 and id::text = $2' into u using p_shop, r ->> 'conversationId';
      if u is not null and not (u::text = any(seen)) then seen := seen || u::text; who := u; agent_id := null; client := c; return next; end if;
    end if;
    a := nullif(btrim(coalesce(r ->> 'agentId', '')), '');
    if to_regclass('public.agent_requests') is not null and coalesce(r ->> 'agentRequestId', '') <> '' then
      select coalesce(a, ar.agent_id), coalesce(c, nullif(btrim(coalesce(ar.client_name, '')), '')) into a, c
        from agent_requests ar where ar.shop_id = p_shop and ar.id::text = r ->> 'agentRequestId';
    end if;
    if a is not null and not (('a:' || a) = any(seen)) then
      seen := seen || ('a:' || a);
      select ag.user_id into u from agents ag where ag.shop_id = p_shop and ag.id = a;
      if u is not null then who := u; agent_id := a; client := c; return next; end if;
    end if;
  end loop;
end $$;
revoke all on function ow_lead_askers(uuid, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 1. A request moves (replaces 0120's sourcing_leads_ow_push, which sent
--    request.listed only): Found, Not found and Listed to each asker; a new
--    item Listed to the Manager for its markup.
create or replace function sourcing_leads_ow_push() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  x record;
  ref jsonb := jsonb_build_object('table', 'sourcing_leads', 'id', new.id);
  item text := coalesce(nullif(btrim(coalesce(new.name, '')), ''), 'What you asked for');
  sup text;
  why text;
  p products%rowtype;
  cost numeric;
  rival numeric;
  idea numeric;
begin
  -- Found: a supplier has it (quiet).
  if new.status = 'sourced' and old.status in ('asked', 'looking') and not coalesce(new.voided, false) then
    select ow_lead_supplier(new.shop_id, c) into sup
      from jsonb_array_elements(case when jsonb_typeof(new.candidates) = 'array' then new.candidates else '[]'::jsonb end) with ordinality y(c, k)
     where ow_lead_supplier(new.shop_id, c) is not null order by k limit 1;
    for x in select * from ow_lead_askers(new.shop_id, new.requests) loop
      begin
        perform ow_push(new.shop_id, 'request.found', 'Found', item || coalesce(' · ' || sup, ''),
          x.who, null, null, jsonb_build_object('table', 'sourcing_leads', 'id', new.id, 'quiet', true, 'agentId', x.agent_id),
          'rfound:' || new.id || ':' || x.who);
      exception when others then
        raise notice 'push (request found): % (%)', sqlerrm, sqlstate;
      end;
    end loop;
  end if;

  -- Not found: dropped with a reason. A request joined into another is a merge, not an answer.
  if coalesce(new.voided, false) and not coalesce(old.voided, false) and coalesce(new.dropped_reason, '') not like 'Joined %' then
    why := nullif(btrim(coalesce(new.dropped_reason, '')), '');
    for x in select * from ow_lead_askers(new.shop_id, new.requests) loop
      begin
        perform ow_push(new.shop_id, 'request.dropped', 'Not found', item || coalesce(' · ' || why, ''),
          x.who, null, null, jsonb_build_object('table', 'sourcing_leads', 'id', new.id, 'agentId', x.agent_id),
          'notfound:' || new.id || ':' || x.who || ':' || coalesce(new.dropped_at::text, ''));
      exception when others then
        raise notice 'push (request dropped): % (%)', sqlerrm, sqlstate;
      end;
    end loop;
  end if;

  -- Listed: each asker (0120's key, so nobody told before is told again); an agent hears for which client.
  if new.status = 'listed' and old.status is distinct from 'listed' and not coalesce(new.voided, false) then
    for x in select * from ow_lead_askers(new.shop_id, new.requests) loop
      begin
        if x.agent_id is null then
          perform ow_push(new.shop_id, 'request.listed', 'Listed', item, x.who, null, null, ref, 'listed:' || new.id || ':' || x.who);
        else
          perform ow_push(new.shop_id, 'request.listed', 'Listed', item || coalesce(' · ' || x.client, ''),
            x.who, null, null, jsonb_build_object('table', 'sourcing_leads', 'id', new.id, 'agentId', x.agent_id), 'listed:' || new.id || ':a:' || x.agent_id);
        end if;
      exception when others then
        raise notice 'push (request listed): % (%)', sqlerrm, sqlstate;
      end;
    end loop;

    -- A new item to price: the Manager sets its markup (decision-rights product.edit, Told: Manager).
    -- Only an item with no markup of its own, listed by someone who does not set markups.
    if new.product_id is not null and (auth.uid() is null or not has_task(new.shop_id, 'markup.set')) then
      select * into p from products where shop_id = new.shop_id and id = new.product_id;
      if found and coalesce(p.wholesale_markup_value, 0) = 0 and coalesce(p.retail_markup_value, 0) = 0 then
        select min(ow_price_row_cost(r.tiers, r.retail, r.wholesale)) into cost from prices r where r.shop_id = new.shop_id and r.product_id = new.product_id;
        -- The rival and Moses's markup idea the ask carries (the new app's candidates kind 'rival' and
        -- 'meta'.markupSuggestion), else the latest rival price on file.
        select ow_num(c ->> 'price') into rival
          from jsonb_array_elements(case when jsonb_typeof(new.candidates) = 'array' then new.candidates else '[]'::jsonb end) with ordinality y(c, k)
         where c ->> 'kind' = 'rival' and coalesce(ow_num(c ->> 'price'), 0) > 0 order by k desc limit 1;
        select ow_num(c -> 'markupSuggestion' ->> 'pct') into idea
          from jsonb_array_elements(case when jsonb_typeof(new.candidates) = 'array' then new.candidates else '[]'::jsonb end) c
         where c ->> 'kind' = 'meta' and coalesce(ow_num(c -> 'markupSuggestion' ->> 'pct'), 0) > 0 limit 1;
        if rival is null and to_regclass('public.rival_prices') is not null then
          execute 'select price from rival_prices where shop_id = $1 and product_id = $2 order by seen_on desc, id desc limit 1'
            into rival using new.shop_id, new.product_id;
        end if;
        begin
          perform ow_push(new.shop_id, 'markup.new', 'New item to price',
            coalesce(nullif(btrim(coalesce(p.name, '')), ''), item) || coalesce(case when cost > 0 then ' · cost ' || ow_money(cost) end, '') || coalesce(case when rival > 0 then ' · a rival shop ' || ow_money(rival) end, '')
              || coalesce(case when idea > 0 then ' · ' || ow_name_of(new.shop_id, auth.uid()) || ' suggests ' || trim_scale(idea)::text || '%' end, ''),
            null, 'markup.set', null, jsonb_build_object('table', 'products', 'id', new.product_id, 'lead', new.id, 'idea', idea),
            'markup:' || new.product_id);
        exception when others then
          raise notice 'push (markup new): % (%)', sqlerrm, sqlstate;
        end;
      end if;
    end if;
  end if;
  return null;
exception when others then
  raise notice 'push (lead): % (%)', sqlerrm, sqlstate;
  return null;
end $$;

-- ---------------------------------------------------------------------
-- 2. A new ask on a request (replaces 0131's sourcing_leads_ow_push2): Sales'
--    ask kept; a client-waits line is "the client waits", not "dropped"; a
--    line removed at Checking says so; a console chat, quote or assistant ask
--    now pushes too.
create or replace function sourcing_leads_ow_push2() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  ref jsonb := jsonb_build_object('table', 'sourcing_leads', 'id', new.id);
  qty text;
  item text := coalesce(nullif(btrim(coalesce(new.name, '')), ''), 'an item');
  cust text;
  taker uuid;
  finder text;
begin
  if coalesce(new.voided, false) then return null; end if;
  for r in
    select e from jsonb_array_elements(case when jsonb_typeof(new.requests) = 'array' then new.requests else '[]'::jsonb end) e
     where coalesce(e ->> 'withdrawn', '') not in ('true')
       and e ->> 'source' in ('sourcing.ask', 'dropped', 'whatsapp', 'quote', 'assistant')
       and (tg_op = 'INSERT' or not exists (
             select 1 from jsonb_array_elements(case when jsonb_typeof(old.requests) = 'array' then old.requests else '[]'::jsonb end) o
              where o ->> 'source' is not distinct from e ->> 'source' and o ->> 'at' is not distinct from e ->> 'at'
                and o ->> 'by' is not distinct from e ->> 'by' and o ->> 'orderId' is not distinct from e ->> 'orderId'))
  loop
    begin
      qty := case when ow_num(r ->> 'qty') > 0 then trim_scale(ow_num(r ->> 'qty'))::text end;
      cust := nullif(btrim(coalesce(r ->> 'customerName', '')), '');
      if r ->> 'source' = 'sourcing.ask' then
        perform ow_push(new.shop_id, 'sourcing.request', 'A new request',
          coalesce(nullif(split_part(btrim(coalesce(r ->> 'salesName', '')), ' ', 1), ''), ow_first_name(new.shop_id, ow_uuid(r ->> 'by')), 'Sales')
            || ' asks for ' || coalesce(new.name, 'an item') || coalesce(' · ' || qty, '')
            || coalesce(' for ' || cust, ''),
          null, 'sourcing.lead', null, ref, 'req:' || new.id || ':' || md5(r::text));
      elsif r ->> 'source' in ('whatsapp', 'quote', 'assistant') then
        perform ow_push(new.shop_id, 'sourcing.request', 'A new ask',
          'from a chat · ' || coalesce(cust, 'A client') || ' asks for ' || item,
          null, 'sourcing.lead', null, ref, 'req:' || new.id || ':' || md5(r::text));
      elsif ow_req_waits(r) then
        perform ow_push(new.shop_id, 'sourcing.waits',
          coalesce(ow_who(new.shop_id, ow_uuid(r ->> 'droppedBy')), 'The Buyer') || ': the client waits',
          item || ' · find a supplier',
          null, 'sourcing.lead', null, ref, 'req:' || new.id || ':' || md5(r::text));
        -- The order's salesperson: Sourcing is finding it (Buyer handover M5).
        select ow_uuid(s.payload ->> 'takenBy') into taker from saved_quotes s where s.shop_id = new.shop_id and s.id::text = r ->> 'orderId';
        if taker is not null then
          finder := coalesce(
            (select ow_first_word(st.name) from staff st where st.shop_id = new.shop_id and st.id = new.assigned_staff_id),
            (select ow_who(new.shop_id, m.user_id) from shop_members m join role_tasks rt on rt.role = m.role and rt.task = 'sourcing.lead'
              where m.shop_id = new.shop_id and m.role = 'sourcing' order by m.user_id limit 1),
            'Sourcing');
          perform ow_push(new.shop_id, 'sourcing.waits', finder || ' is finding it',
            item || coalesce(' for ' || cust, '') || ' · the client waits',
            taker, null, null, jsonb_build_object('table', 'sourcing_leads', 'id', new.id, 'orderId', r ->> 'orderId'), 'waits:' || new.id || ':' || md5(r::text));
        end if;
      else
        perform ow_push(new.shop_id, 'sourcing.dropped', 'Removed at Checking',
          item || coalesce(' · ' || cust, ''),
          null, 'sourcing.lead', null, ref, 'req:' || new.id || ':' || md5(r::text));
      end if;
    exception when others then
      raise notice 'push (request): % (%)', sqlerrm, sqlstate;
    end;
  end loop;
  return null;
exception when others then
  raise notice 'push (requests): % (%)', sqlerrm, sqlstate;
  return null;
end $$;

-- ---------------------------------------------------------------------
-- 3. Found, moved (replaces 0144's sourcing_leads_ow_push4, which fired at
--    Found, before the supplier was on the list, and for lines removed at
--    Checking too: S8, S9): the first saved price on a client-waits request
--    tells the Buyer who marked it, with the supplier and the price. 0144's
--    key, so a Buyer told under 0144 is not told again.
create or replace function sourcing_leads_ow_push4() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  who uuid;
  c jsonb;
  price numeric;
  unit text;
  item text := coalesce(nullif(btrim(coalesce(new.name, '')), ''), 'An item');
begin
  if coalesce(new.voided, false) or tg_op <> 'UPDATE' then return null; end if;
  if exists (select 1 from jsonb_array_elements(case when jsonb_typeof(old.candidates) = 'array' then old.candidates else '[]'::jsonb end) o
              where ow_lead_price(o) is not null) then return null; end if;
  select y.c into c from jsonb_array_elements(case when jsonb_typeof(new.candidates) = 'array' then new.candidates else '[]'::jsonb end) with ordinality y(c, k)
   where ow_lead_price(y.c) is not null order by y.k limit 1;
  if c is null then return null; end if;
  price := ow_lead_price(c);
  for r in
    select e from jsonb_array_elements(case when jsonb_typeof(new.requests) = 'array' then new.requests else '[]'::jsonb end) e
     where ow_req_waits(e) and coalesce(e ->> 'withdrawn', '') not in ('true')
  loop
    begin
      who := ow_uuid(r ->> 'droppedBy');
      unit := coalesce(nullif(btrim(coalesce(c ->> 'unit', '')), ''), nullif(btrim(coalesce(r ->> 'unit', '')), ''));
      perform ow_push(new.shop_id, 'sourcing.found', 'Found',
        item || coalesce(' · ' || ow_lead_supplier(new.shop_id, c), '') || ' · ' || ow_money(price) || coalesce(' a ' || unit, ''),
        who, case when who is null then 'supplier.confirm' end, null,
        jsonb_build_object('table', 'sourcing_leads', 'id', new.id, 'orderId', r ->> 'orderId'),
        'found:' || new.id || ':' || coalesce(r ->> 'orderId', '') || ':' || coalesce(r ->> 'droppedBy', ''));
    exception when others then
      raise notice 'push (found): % (%)', sqlerrm, sqlstate;
    end;
  end loop;
  return null;
exception when others then
  raise notice 'push (found): % (%)', sqlerrm, sqlstate;
  return null;
end $$;

do $$
begin
  if to_regclass('public.sourcing_leads') is null then
    raise notice 'skipped the request pushes: sourcing_leads is not on this database yet. Run this file again once 0126 is in.';
  else
    drop trigger if exists sourcing_leads_ow_push on sourcing_leads;
    create trigger sourcing_leads_ow_push after update on sourcing_leads
      for each row execute function sourcing_leads_ow_push();
    drop trigger if exists sourcing_leads_ow_push2 on sourcing_leads;
    create trigger sourcing_leads_ow_push2 after insert or update on sourcing_leads
      for each row execute function sourcing_leads_ow_push2();
    drop trigger if exists sourcing_leads_ow_push4 on sourcing_leads;
    create trigger sourcing_leads_ow_push4 after update on sourcing_leads
      for each row execute function sourcing_leads_ow_push4();
  end if;
end $$;

-- markup.new replaces 0184's markup.wanted (a product's insert knew no cost
-- and no rival): one push per item, at its listing, under the same key.
drop trigger if exists products_ow_markup_push on products;
drop function if exists products_ow_markup_push();

-- ---------------------------------------------------------------------
-- 4. An agent's ask (replaces 0146's agent_requests_ow_push): a stock ask as
--    before; "teach a word" now goes to Sourcing, who keeps the names (S22).
create or replace function agent_requests_ow_push() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  who text;
  qty text;
  item text;
begin
  select nullif(split_part(btrim(coalesce(a.name, '')), ' ', 1), '') into who from agents a where a.shop_id = new.shop_id and a.id = new.agent_id;
  if new.kind = 'stock' then
    qty := case when ow_num(new.qty::text) > 0 then trim_scale(ow_num(new.qty::text))::text end;
    perform ow_push(new.shop_id, 'sourcing.request', 'A new request',
      coalesce(who, 'An agent') || ' (agent) asks for ' || left(new.words, 80) || coalesce(' · ' || qty, '')
        || coalesce(' for ' || nullif(btrim(coalesce(new.client_name, '')), ''), ''),
      null, 'sourcing.lead', null, jsonb_build_object('table', 'agent_requests', 'id', new.id), 'areq:' || new.id);
  elsif new.kind = 'name' then
    select nullif(btrim(coalesce(p.name, '')), '') into item from products p where p.shop_id = new.shop_id and p.id = new.product_id;
    perform ow_push(new.shop_id, 'name.ask', 'Teach a word?',
      coalesce(who, 'An agent') || ' says “' || left(new.words, 80) || '” is ' || coalesce(item, 'an item'),
      null, 'product.edit', null, jsonb_build_object('table', 'agent_requests', 'id', new.id, 'productId', new.product_id), 'aname:' || new.id);
  end if;
  return null;
exception when others then
  raise notice 'push (agent request): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
do $$
begin
  if to_regclass('public.agent_requests') is null then
    raise notice 'skipped agent_requests_ow_push: agent_requests is not on this database yet (0112).';
  else
    drop trigger if exists agent_requests_ow_push on agent_requests;
    create trigger agent_requests_ow_push after insert on agent_requests
      for each row execute function agent_requests_ow_push();
    -- Sourcing keeps the names (product.edit): it reads an agent's word and closes it, as it does a stock ask (0126 §6).
    drop policy if exists "sourcing reads name asks" on agent_requests;
    create policy "sourcing reads name asks" on agent_requests
      for select using (kind = 'name' and has_task(shop_id, 'product.edit'));
    drop policy if exists "sourcing takes name asks" on agent_requests;
    create policy "sourcing takes name asks" on agent_requests
      for update using (kind = 'name' and has_task(shop_id, 'product.edit'))
      with check (kind = 'name' and status in ('open', 'done', 'declined') and has_task(shop_id, 'product.edit'));
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 5. A supplier's cost goes up (D3, quiet): the Manager's markup may now sit
--    on a thin margin. Once per price row and new figure.
create or replace function prices_ow_cost_up() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  pname text;
  was numeric := ow_price_row_cost(old.tiers, old.retail, old.wholesale);
  now_ numeric := ow_price_row_cost(new.tiers, new.retail, new.wholesale);
begin
  -- The price the row is used at (ow_price_row_cost: its ladder, else retail, else wholesale).
  if coalesce(was, 0) <= 0 or coalesce(now_, 0) <= was then return null; end if;
  select nullif(btrim(coalesce(name, '')), '') into pname from products where shop_id = new.shop_id and id = new.product_id;
  perform ow_push(new.shop_id, 'cost.up', 'Cost up',
    coalesce(pname, 'An item') || ' · ' || ow_money(was) || ' → ' || ow_money(now_),
    null, 'markup.set', null, jsonb_build_object('table', 'prices', 'id', new.id, 'productId', new.product_id, 'quiet', true),
    'costup:' || new.id || ':' || trim_scale(now_)::text);
  return null;
exception when others then
  raise notice 'push (cost up): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
drop trigger if exists prices_ow_cost_up on prices;
create trigger prices_ow_cost_up after update on prices
  for each row execute function prices_ow_cost_up();

-- ---------------------------------------------------------------------
-- 6. A supplier sends a price (0132 supplier_proposals, kind 'price'): to
--    Sourcing, who keeps the price list (S23: never the owner's queue).
--    "Still right", "add" and "new" carry no agreed words and push nobody yet.
create or replace function supplier_proposals_ow_push() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  sup text;
  pname text;
  was numeric;
begin
  if new.kind <> 'price' or coalesce(ow_num(new.payload ->> 'unitPrice'), 0) <= 0 then return null; end if;
  select nullif(btrim(coalesce(s.name, '')), '') into sup from suppliers s where s.shop_id = new.shop_id and s.id = new.supplier_id;
  select nullif(btrim(coalesce(p.name, '')), '') into pname from products p where p.shop_id = new.shop_id and p.id = new.product_id;
  select ow_price_row_cost(r.tiers, r.retail, r.wholesale) into was from prices r where r.shop_id = new.shop_id and r.id = new.price_id;
  perform ow_push(new.shop_id, 'supplier.proposal', coalesce(sup, 'A supplier') || ' sent a price',
    coalesce(pname, 'An item') || ' ' || ow_money(ow_num(new.payload ->> 'unitPrice')) || coalesce(case when was > 0 then ' (was ' || ow_money(was) || ')' end, ''),
    null, 'price.list', null, jsonb_build_object('table', 'supplier_proposals', 'id', new.id), 'proposal:' || new.id);
  return null;
exception when others then
  raise notice 'push (supplier proposal): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
do $$
begin
  if to_regclass('public.supplier_proposals') is null then
    raise notice 'skipped supplier_proposals_ow_push: supplier_proposals is not on this database yet (0132).';
  else
    drop trigger if exists supplier_proposals_ow_push on supplier_proposals;
    create trigger supplier_proposals_ow_push after insert on supplier_proposals
      for each row execute function supplier_proposals_ow_push();
    drop policy if exists "sourcing answers supplier proposals" on supplier_proposals;
    create policy "sourcing answers supplier proposals" on supplier_proposals
      for update using (has_task(shop_id, 'price.list')) with check (has_task(shop_id, 'price.list'));
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 7. Send to Sales (D1): Sourcing finds we already sell what the client asks
--    for. Sourcing never sells: the client's own salesperson (whoever took
--    their last order and still sells) is pushed, else Sales on duty
--    (quote.make). Once a day per client and item.
create or replace function send_to_sales(p_shop uuid, p_product_id text, p_variant_idx numeric default null,
                                         p_customer_id text default null, p_customer_name text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  pname text;
  cname text;
  taker uuid;
  n numeric;
begin
  if not has_task(p_shop, 'sourcing.lead') then
    raise exception 'Only Sourcing sends a client to Sales.' using errcode = '42501';
  end if;
  select nullif(btrim(coalesce(p.name, '')), '') into pname from products p where p.shop_id = p_shop and p.id = p_product_id;
  if pname is null then raise exception 'That item is not on the list.' using errcode = 'P0002'; end if;
  cname := coalesce(ow_first_word(p_customer_name),
                    (select ow_first_word(c.name) from customers c where c.shop_id = p_shop and c.id = p_customer_id), 'A client');
  if coalesce(p_customer_id, '') <> '' then
    select ow_uuid(q.payload ->> 'takenBy') into taker
      from saved_quotes q
     where q.shop_id = p_shop and q.payload ->> 'customerId' = p_customer_id and not coalesce(q.voided, false)
       and exists (select 1 from shop_members m join role_tasks rt on rt.role = m.role and rt.task = 'quote.make'
                    where m.shop_id = p_shop and m.user_id = ow_uuid(q.payload ->> 'takenBy'))
     order by q.id desc limit 1;
  end if;
  select st.qty into n from stock st where st.shop_id = p_shop and st.key = ow_stock_key(p_product_id, p_variant_idx);
  perform ow_push(p_shop, 'client.wants', cname || ' wants ' || pname,
    trim_scale(greatest(coalesce(n, 0), 0))::text || ' on the shelf',
    taker, case when taker is null then 'quote.make' end, null,
    jsonb_build_object('table', 'products', 'id', p_product_id, 'variantIdx', p_variant_idx,
      'customerId', nullif(p_customer_id, ''), 'customerName', nullif(btrim(coalesce(p_customer_name, '')), '')),
    'wants:' || coalesce(nullif(p_customer_id, ''), lower(coalesce(btrim(p_customer_name), ''))) || ':' || ow_stock_key(p_product_id, p_variant_idx) || ':' || ow_today());
  return jsonb_build_object('ok', true, 'to', coalesce(taker::text, 'quote.make'));
end $$;
revoke all on function send_to_sales(uuid, text, numeric, text, text) from public, anon;
grant execute on function send_to_sales(uuid, text, numeric, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 8. The 08:00 prices (replaces 0131's ow_push_prices_to_confirm): the same
--    count, the agreed words "Confirm today’s prices · {n} to confirm". 0131's
--    schedule calls it by name, unchanged.
create or replace function ow_push_prices_to_confirm()
returns int
language plpgsql security definer set search_path = public as $$
declare
  s record;
  pr jsonb;
  per int;
  stale int;
  done int;
  lft int;
  total int;
  n int := 0;
  d date := ow_today();
  off boolean;
begin
  for s in
    select distinct m.shop_id from shop_members m
     where m.role = 'sourcing'
       and exists (select 1 from role_tasks rt where rt.role = 'sourcing' and rt.task = 'price.confirm')
  loop
    off := false;
    if to_regclass('public.shop_task_off') is not null then
      execute 'select exists (select 1 from shop_task_off where shop_id = $1 and role = $2 and task = $3)'
        into off using s.shop_id, 'sourcing', 'price.confirm';
    end if;
    continue when off;
    pr := coalesce((select a.presets -> 'priceReview' from app_settings a where a.shop_id = s.shop_id), '{}'::jsonb);
    per := case when coalesce(ow_num(pr ->> 'perDay'), 0) > 0 then ow_num(pr ->> 'perDay')::int
                when coalesce(ow_num(pr ->> 'targetPerPeriod'), 0) > 0 then greatest(1, ceil(ow_num(pr ->> 'targetPerPeriod') / 26))::int
                else 6 end;
    stale := case when coalesce(ow_num(pr ->> 'staleDays'), 0) > 0 then ow_num(pr ->> 'staleDays')::int else 30 end;

    create temporary table if not exists _ow_share (supplier_id text, ord int) on commit drop;
    truncate _ow_share;
    with rows as (
      select r.* from prices r
       where r.shop_id = s.shop_id
         and exists (select 1 from products p where p.shop_id = s.shop_id and p.id = r.product_id)
         and exists (select 1 from suppliers su where su.shop_id = s.shop_id and su.id = r.supplier_id)),
    demand as (
      select ow_stock_key(e ->> 'productId', ow_num(e ->> 'variantIdx')) as k
        from saved_quotes q, jsonb_array_elements(case when jsonb_typeof(q.payload -> 'items') = 'array' then q.payload -> 'items' else '[]'::jsonb end) e
       where q.shop_id = s.shop_id and not q.voided and coalesce(e ->> 'productId', '') <> ''
         and coalesce(ow_ts(coalesce(nullif(q.payload ->> 'savedAt', ''), nullif(q.payload ->> 'createdAt', ''))),
                      (q.date + time '08:00') at time zone ow_shop_tz(), now()) >= now() - interval '90 days'
      union
      select st.key from stock st where st.shop_id = s.shop_id and st.qty > 0),
    due as (
      select r.supplier_id, r.id, case when r.date is null then null else d - r.date end as age
        from rows r
       where not (r.date = d and r.price_source in ('confirmed', 'purchase'))
         and ow_stock_key(r.product_id, ow_num(r.variant_idx)) in (select k from demand))
    insert into _ow_share (supplier_id, ord)
    select x.supplier_id, row_number() over (order by (x.age is null) desc, x.age desc, x.id::text)
      from due x where x.age is null or x.age > stale;
    select count(*) into done from prices r where r.shop_id = s.shop_id and r.date = d and r.price_source in ('confirmed', 'purchase');
    lft := greatest(0, per - done);
    select count(*) into total from _ow_share where ord <= lft;
    continue when total = 0;
    perform ow_push(s.shop_id, 'prices.confirm', 'Confirm today’s prices', total || ' to confirm',
      null, null, 'sourcing', jsonb_build_object('table', 'prices', 'date', d), 'confirm:' || d);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function ow_push_prices_to_confirm() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 9. What we pay moved on an order's line (replaces 0138's prices_ow_push).
--    It said "{item} is now {our cost}. Tell them.": the figure is what the
--    shop pays, not the client's price, so a salesperson who passed it on sold
--    at cost. It now says which way our cost went and sends them to the order;
--    the figure stays out. Same line, same person, same once a day.
create or replace function prices_ow_push() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  q record;
  pname text;
  units numeric;
  side text;
  now_each numeric;
  was_each numeric;
begin
  if new.wholesale is not distinct from old.wholesale and new.retail is not distinct from old.retail
     and new.tiers is not distinct from old.tiers then
    return null;
  end if;
  select name into pname from products where shop_id = new.shop_id and id = new.product_id;
  for q in
    select s.id, coalesce(nullif(s.client_name, ''), 'an order') as client, ow_uuid(s.payload ->> 'takenBy') as taker, e.line
      from saved_quotes s
      cross join lateral jsonb_array_elements(case when jsonb_typeof(s.payload -> 'items') = 'array' then s.payload -> 'items' else '[]'::jsonb end) as e(line)
     where s.shop_id = new.shop_id and s.status in ('draft', 'awaiting_goods') and not s.invoiced and not s.voided
       and ow_uuid(s.payload ->> 'takenBy') is not null
       and e.line ->> 'productId' = new.product_id and e.line ->> 'supplierId' = new.supplier_id
       and ow_num(e.line ->> 'variantIdx') is not distinct from ow_num(new.variant_idx)
  loop
    -- What the line would cost now, at its quantity, on the side it buys on.
    units := ow_units_bought(new.shop_id, q.line);
    side := ow_price_side(new, units);
    now_each := coalesce(ow_tiered_unit_price(new, units, side), ow_tiered_unit_price(new, units, case when side = 'wholesale' then 'retail' else 'wholesale' end));
    if now_each is null or now_each is not distinct from ow_num(q.line ->> 'price') then continue; end if;
    was_each := ow_num(q.line ->> 'price');
    perform ow_push(new.shop_id, 'price.changed', case when was_each > now_each then 'We buy cheaper now' else 'Our cost went up' end,
      q.client || ' · ' || coalesce(pname, 'an item') || ' · check your price',
      q.taker, null, null, jsonb_build_object('table', 'saved_quotes', 'id', q.id),
      'pricechg:' || q.id || ':' || new.id || ':' || ow_today());
  end loop;
  return null;
exception when others then
  raise notice 'push (price): % (%)', sqlerrm, sqlstate;
  return null;
end $$;
