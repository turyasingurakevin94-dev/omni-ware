-- 0207 · A supplier's own price says its size and what it is for.
--
-- Kevin, 30 Dec 2026: "you can't know the price or packing before knowing the variants". The shop's side has typed a
-- supplier's price size by size, each with its packing, since that day (src/apps/sourcing/parts/SizeRows.tsx). The
-- supplier's own app still sent one bare figure, kept as "1 unit, no pack" (0199 supplier_say, kind 'item'). This
-- lets their answer carry what the shop's does:
--
--   { kind: 'item', ref, price, unit, packUnit, packQty, forPack }                       an item of one kind
--   { kind: 'item', ref, price, sizeKind, sizes: [{ size, price, unit, packUnit, packQty, forPack }] }   size by size
--
-- `price` is for one unit, as the price list keeps it (src/core/sourcing/packing.ts perOf). Sizes are written where
-- Sourcing writes them (candidates[].variantOverrides and packOverrides, by the size's place in variant_attrs), so one
-- answer reads the same whoever typed it. An answer with none of this (a phone still on the old page) is kept as before.
--
-- Also put right: ow_sup_leads read a price only from `tiers`, so a supplier whose price was kept size by size (by
-- Sourcing, since 30 Dec) was still shown the ask as unanswered.
--
-- Three functions are written again whole, changed only where marked 0207: ow_sup_leads, supplier_day, supplier_say.

-- The lowest price among a candidate's sizes; null when it has none.
create or replace function ow_sup_size_low(c jsonb) returns numeric
language sql immutable as $$
  select min(round(ow_num(v -> 0 ->> 'price'))) from jsonb_array_elements(ow_sup_arr(c -> 'variantOverrides')) v
   where jsonb_typeof(v) = 'array' and ow_num(v -> 0 ->> 'price') > 0 $$;

-- The sizes an ask comes in (one kind of size only: the phone apps type one), for the supplier's app to list.
create or replace function ow_sup_lead_sizes(p_shop uuid, p_lead text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select case when jsonb_array_length(ow_sup_arr(l.variant_attrs)) = 1 then ow_sup_arr(ow_sup_arr(l.variant_attrs) -> 0 -> 'values') end
                     from sourcing_leads l where l.shop_id = p_shop and l.id = p_lead), '[]'::jsonb) $$;

-- The sizes a supplier said, each with a name and a price: the rest is dropped.
create or replace function ow_sup_sizes_said(p_say jsonb) returns jsonb
language sql immutable as $$
  select coalesce(jsonb_agg(s || jsonb_build_object('size', left(btrim(regexp_replace(s ->> 'size', '\s+', ' ', 'g')), 40)) order by n), '[]'::jsonb)
    from jsonb_array_elements(ow_sup_arr(p_say -> 'sizes')) with ordinality z(s, n)
   where btrim(coalesce(s ->> 'size', '')) <> '' and coalesce(ow_sup_price(s ->> 'price') > 0, false) $$;

-- An ask's sizes with the ones said after them: a size keeps its place, however its letters were typed.
create or replace function ow_sup_sizes_with(p_attrs jsonb, p_said jsonb) returns jsonb
language plpgsql immutable as $$
declare vals jsonb := ow_sup_arr(ow_sup_arr(p_attrs) -> 0 -> 'values'); s jsonb;
begin
  for s in select * from jsonb_array_elements(ow_sup_arr(p_said)) loop
    if not exists (select 1 from jsonb_array_elements_text(vals) v where lower(btrim(v)) = lower(s ->> 'size')) then vals := vals || to_jsonb(s ->> 'size'); end if;
  end loop;
  return vals;
end $$;

-- A supplier's price on their place on an ask: one figure with what it is for, or size by size.
create or replace function ow_sup_item_quote(c jsonb, p_say jsonb, p_sizes jsonb, p_vals jsonb, p numeric, p_unit text) returns jsonb
language sql stable as $$
  with base as (
    select (c - 'noStock' - 'cantAt') || jsonb_build_object('quotedAt', ow_sup_iso(now()), 'validDays', coalesce(nullif(ow_num(c ->> 'validDays'), 0), 7), 'via', 'supplier') as b),
  said as (
    select distinct on (lower(s ->> 'size')) lower(s ->> 'size') as k, round(ow_sup_price(s ->> 'price')) as price, coalesce(nullif(btrim(s ->> 'unit'), ''), 'Pcs') as unit,
           coalesce(btrim(s ->> 'packUnit'), '') as pack_unit, coalesce(floor(ow_num(s ->> 'packQty')), 0) as pack_qty, coalesce(s ->> 'forPack', '') = 'true' as for_pack
      from jsonb_array_elements(p_sizes) s),
  place as (
    select z.n - 1 as i, s.k, s.price, s.unit, s.pack_unit, s.pack_qty, s.for_pack
      from jsonb_array_elements_text(p_vals) with ordinality z(v, n) left join said s on s.k = lower(btrim(z.v))),
  low as (select * from said order by price limit 1)
  select case when jsonb_array_length(p_sizes) = 0 then
    (select b from base) || jsonb_build_object(
      'tiers', jsonb_build_array(jsonb_build_object('minQty', case when coalesce(p_say ->> 'forPack', '') = 'true' and coalesce(floor(ow_num(p_say ->> 'packQty')), 0) > 0 then floor(ow_num(p_say ->> 'packQty')) else 1 end, 'price', p)),
      'packUnit', coalesce(btrim(p_say ->> 'packUnit'), ''), 'packQty', coalesce(floor(ow_num(p_say ->> 'packQty')), 0),
      'unit', coalesce(nullif(btrim(p_say ->> 'unit'), ''), nullif(c ->> 'unit', ''), p_unit, ''))
  else
    (select b from base) || jsonb_build_object(
      -- No shared price (`tiers`): the console would lend it to the sizes nobody priced (src/core/sourcing/supabase/write.ts quotedSizes).
      'tiers', '[]'::jsonb,
      'variantOverrides', (select coalesce(jsonb_agg(case when x.k is not null then jsonb_build_array(jsonb_build_object('minQty', case when x.for_pack and x.pack_qty > 0 then x.pack_qty else 1 end, 'price', x.price))
                                                           else coalesce(nullif(ow_sup_arr(c -> 'variantOverrides') -> x.i::int, 'null'::jsonb), 'null'::jsonb) end order by x.i), '[]'::jsonb) from place x),
      'packOverrides', (select coalesce(jsonb_agg(case when x.k is not null then jsonb_build_object('unit', x.unit, 'packUnit', x.pack_unit, 'packQty', x.pack_qty, 'piecesPerUnit', null)
                                                        else coalesce(nullif(ow_sup_arr(c -> 'packOverrides') -> x.i::int, 'null'::jsonb), 'null'::jsonb) end order by x.i), '[]'::jsonb) from place x),
      'unit', (select unit from low), 'packUnit', (select pack_unit from low), 'packQty', (select pack_qty from low))
  end $$;

-- One supplier's place on Sourcing's searches (0199), its price also read from its sizes (0207).
create or replace function ow_sup_leads(p_shop uuid, p_supplier text)
returns table (id text, name text, unit text, qty numeric, asked timestamptz, price numeric, no boolean, own boolean, quoted timestamptz, status text, shut boolean)
language sql stable security definer set search_path = public as $$
  select l.id, coalesce(nullif(btrim(l.name), ''), 'An item'),
         coalesce(nullif(c ->> 'unit', ''), (select nullif(r ->> 'unit', '') from jsonb_array_elements(ow_sup_arr(l.requests)) r where nullif(r ->> 'unit', '') is not null limit 1), ''),
         coalesce((select sum(ow_num(r ->> 'qty')) from jsonb_array_elements(ow_sup_arr(l.requests)) r where coalesce(r ->> 'withdrawn', 'false') = 'false'), 0),
         ow_ts(c ->> 'askedAt'), coalesce(round(ow_num(ow_sup_arr(c -> 'tiers') -> 0 ->> 'price')), ow_sup_size_low(c)), coalesce(c ->> 'noStock', '') = 'true', c ->> 'via' = 'supplier', ow_ts(c ->> 'quotedAt'),
         l.status, coalesce(l.voided, false) or l.status = 'listed'
    from sourcing_leads l, jsonb_array_elements(ow_sup_arr(l.candidates)) c
   where l.shop_id = p_shop and c ->> 'supplierId' = p_supplier and coalesce(c ->> 'kind', '') = '' $$;

-- The day (0199): an item asked for also says the sizes it comes in (0207).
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
    'itemAsks', (select coalesce(jsonb_agg(jsonb_build_object('ref', l.id, 'by', ow_sup_who(p_shop, null, 'Sourcing'), 'at', ow_sup_iso(l.asked), 'item', jsonb_build_object('id', l.id, 'name', l.name, 'unit', l.unit), 'qty', l.qty, 'sizes', ow_sup_lead_sizes(p_shop, l.id)) order by l.asked), '[]'::jsonb)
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

-- What a supplier says (0199): kind 'item' takes sizes and packing (0207).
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
  sz jsonb := ow_sup_sizes_said(p_say);
  vals jsonb;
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
    elsif coalesce(p_say ->> 'out', '') <> 'true' and not coalesce(p > 0, false) and jsonb_array_length(sz) = 0 then no := ow_sup_no(null, 'Type the price');
    elsif coalesce(p_say ->> 'out', '') <> 'true' and jsonb_array_length(sz) > 0 and jsonb_array_length(ow_sup_arr(lead.variant_attrs)) > 1 then no := ow_sup_no(null, 'It comes in two kinds of size: tell ' || (ow_sup_who(p_shop, null, 'Sourcing') ->> 'name'));
    else
      -- Size by size (0207): the sizes said join the ask's own, new ones after those it has; a price keeps its size's place.
      vals := ow_sup_sizes_with(lead.variant_attrs, sz);
      if jsonb_array_length(sz) > 0 then p := (select min(ow_sup_price(s ->> 'price')) from jsonb_array_elements(sz) s); end if;
      select jsonb_agg(case when c ->> 'supplierId' <> p_supplier or coalesce(c ->> 'kind', '') <> '' then c
                 when p_say ->> 'out' = 'true' then (c - 'cantAt') || jsonb_build_object('noStock', true, 'tiers', '[]'::jsonb, 'via', 'supplier')
                 else ow_sup_item_quote(c, p_say, sz, vals, p, (select x.unit from ow_sup_leads(p_shop, p_supplier) x where x.id = lead.id limit 1)) end order by k) into ask
        from jsonb_array_elements(ow_sup_arr(lead.candidates)) with ordinality z(c, k);
      -- The stage, by Sourcing's own rule (src/core/sourcing/rules.ts stageOf): a price in, and nobody still to answer, is priced.
      select case when count(*) filter (where c ->> 'pr' is not null) = 0 then 'looking' when count(*) filter (where c ->> 'pr' is null and coalesce(c ->> 'noStock', '') <> 'true') > 0 then 'sourced' else 'priced' end into nm
        from (select x || jsonb_build_object('pr', coalesce(x -> 'tiers' -> 0 ->> 'price', ow_sup_size_low(x)::text)) as c from jsonb_array_elements(ask) x where coalesce(x ->> 'kind', '') = '' and x ->> 'askedAt' is not null) z;
      if nm <> 'looking' and exists (select 1 from jsonb_array_elements(ow_sup_arr(lead.requests)) q where q ->> 'source' = 'dropped' and q ->> 'note' ~* 'client waits') then nm := 'sourced'; end if;
      update sourcing_leads set candidates = ask, variant_attrs = case when jsonb_array_length(sz) > 0 and coalesce(p_say ->> 'out', '') <> 'true' then jsonb_build_array(jsonb_build_object('name', coalesce(nullif(ow_sup_arr(variant_attrs) -> 0 ->> 'name', ''), case when p_say ->> 'sizeKind' = 'Colour' then 'Colour' else 'Size' end), 'values', vals)) else variant_attrs end, status = nm, stage_entered_at = case when status is distinct from nm then (extract(epoch from now()) * 1000)::bigint else stage_entered_at end where shop_id = p_shop and id = lead.id;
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

-- The new helpers are for the functions above only, as every ow_sup_ function is (0199).
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname in ('ow_sup_size_low', 'ow_sup_lead_sizes', 'ow_sup_sizes_said', 'ow_sup_sizes_with', 'ow_sup_item_quote') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;
