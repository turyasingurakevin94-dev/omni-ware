-- docs/live/apply-0207.sql · 0207 on the live books, as a patch of what is there.
--
-- The three big functions of 0199 are not typed again: each is read from the database, changed in the places 0207
-- changes, and checked against the fingerprint of the function 0207 makes on a practice database. Any line that is
-- not as 0199 left it, or a result that is not 0207's, stops it and changes nothing (one DO block: all or none).
-- Made by hand from supabase/migrations/0207_a_suppliers_price_says_its_size.sql; practised on a local database.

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

do $apply$
declare d text; f text;
begin
  d := replace(pg_get_functiondef('public.ow_sup_leads(uuid,text)'::regprocedure), E'\r', '');
  if position($o$round(ow_num(ow_sup_arr(c -> 'tiers') -> 0 ->> 'price'))$o$ in d) = 0 then raise exception 'ow_sup_leads: change 1 does not find its place'; end if;
  d := replace(d, $o$round(ow_num(ow_sup_arr(c -> 'tiers') -> 0 ->> 'price'))$o$, $n$coalesce(round(ow_num(ow_sup_arr(c -> 'tiers') -> 0 ->> 'price')), ow_sup_size_low(c))$n$);
  execute d;
  select md5(p.prosrc) into f from pg_proc p where p.oid = 'public.ow_sup_leads(uuid,text)'::regprocedure;
  if f <> 'c5191bd335b2a4db4ffc7f47d0b432f2' then raise exception 'ow_sup_leads: not what 0207 makes (%)', f; end if;
  d := replace(pg_get_functiondef('public.supplier_day(uuid,text)'::regprocedure), E'\r', '');
  if position($o$'qty', l.qty) order by l.asked)$o$ in d) = 0 then raise exception 'supplier_day: change 1 does not find its place'; end if;
  d := replace(d, $o$'qty', l.qty) order by l.asked)$o$, $n$'qty', l.qty, 'sizes', ow_sup_lead_sizes(p_shop, l.id)) order by l.asked)$n$);
  execute d;
  select md5(p.prosrc) into f from pg_proc p where p.oid = 'public.supplier_day(uuid,text)'::regprocedure;
  if f <> 'bc3ecf5296ec6f1a61fcd95da453e6e6' then raise exception 'supplier_day: not what 0207 makes (%)', f; end if;
  d := replace(pg_get_functiondef('public.supplier_say(uuid,text,jsonb)'::regprocedure), E'\r', '');
  if position($o$  nm text; words text; n numeric; m numeric; pid bigint;$o$ in d) = 0 then raise exception 'supplier_say: change 1 does not find its place'; end if;
  d := replace(d, $o$  nm text; words text; n numeric; m numeric; pid bigint;$o$, $n$  nm text; words text; n numeric; m numeric; pid bigint;
  sz jsonb := ow_sup_sizes_said(p_say);
  vals jsonb;$n$);
  if position($o$then no := ow_sup_no('decided', (ow_sup_who(p_shop, null, 'Sourcing') ->> 'name') || ' has decided');
    elsif coalesce(p_say ->> 'out', '') <> 'true' and not coalesce(p > 0, false) then no := ow_sup_no(null, 'Type the price');
    else
$o$ in d) = 0 then raise exception 'supplier_say: change 2 does not find its place'; end if;
  d := replace(d, $o$then no := ow_sup_no('decided', (ow_sup_who(p_shop, null, 'Sourcing') ->> 'name') || ' has decided');
    elsif coalesce(p_say ->> 'out', '') <> 'true' and not coalesce(p > 0, false) then no := ow_sup_no(null, 'Type the price');
    else
$o$, $n$then no := ow_sup_no('decided', (ow_sup_who(p_shop, null, 'Sourcing') ->> 'name') || ' has decided');
    elsif coalesce(p_say ->> 'out', '') <> 'true' and not coalesce(p > 0, false) and jsonb_array_length(sz) = 0 then no := ow_sup_no(null, 'Type the price');
    elsif coalesce(p_say ->> 'out', '') <> 'true' and jsonb_array_length(sz) > 0 and jsonb_array_length(ow_sup_arr(lead.variant_attrs)) > 1 then no := ow_sup_no(null, 'It comes in two kinds of size: tell ' || (ow_sup_who(p_shop, null, 'Sourcing') ->> 'name'));
    else
      -- Size by size (0207): the sizes said join the ask's own, new ones after those it has; a price keeps its size's place.
      vals := ow_sup_sizes_with(lead.variant_attrs, sz);
      if jsonb_array_length(sz) > 0 then p := (select min(ow_sup_price(s ->> 'price')) from jsonb_array_elements(sz) s); end if;
$n$);
  if position($o$else (c - 'noStock' - 'cantAt') || jsonb_build_object('tiers', jsonb_build_array(jsonb_build_object('minQty', 1, 'price', p)), 'packUnit', '', 'packQty', 0, 'quotedAt', ow_sup_iso(now()),
                        'validDays', coalesce(nullif(ow_num(c ->> 'validDays'), 0), 7), 'via', 'supplier', 'unit', coalesce(nullif(c ->> 'unit', ''), (select x.unit from ow_sup_leads(p_shop, p_supplier) x where x.id = lead.id limit 1), '')) end order by k) into ask$o$ in d) = 0 then raise exception 'supplier_say: change 3 does not find its place'; end if;
  d := replace(d, $o$else (c - 'noStock' - 'cantAt') || jsonb_build_object('tiers', jsonb_build_array(jsonb_build_object('minQty', 1, 'price', p)), 'packUnit', '', 'packQty', 0, 'quotedAt', ow_sup_iso(now()),
                        'validDays', coalesce(nullif(ow_num(c ->> 'validDays'), 0), 7), 'via', 'supplier', 'unit', coalesce(nullif(c ->> 'unit', ''), (select x.unit from ow_sup_leads(p_shop, p_supplier) x where x.id = lead.id limit 1), '')) end order by k) into ask$o$, $n$else ow_sup_item_quote(c, p_say, sz, vals, p, (select x.unit from ow_sup_leads(p_shop, p_supplier) x where x.id = lead.id limit 1)) end order by k) into ask$n$);
  if position($o$jsonb_build_object('pr', x -> 'tiers' -> 0 ->> 'price')$o$ in d) = 0 then raise exception 'supplier_say: change 4 does not find its place'; end if;
  d := replace(d, $o$jsonb_build_object('pr', x -> 'tiers' -> 0 ->> 'price')$o$, $n$jsonb_build_object('pr', coalesce(x -> 'tiers' -> 0 ->> 'price', ow_sup_size_low(x)::text))$n$);
  if position($o$update sourcing_leads set candidates = ask, status = nm,$o$ in d) = 0 then raise exception 'supplier_say: change 5 does not find its place'; end if;
  d := replace(d, $o$update sourcing_leads set candidates = ask, status = nm,$o$, $n$update sourcing_leads set candidates = ask, variant_attrs = case when jsonb_array_length(sz) > 0 and coalesce(p_say ->> 'out', '') <> 'true' then jsonb_build_array(jsonb_build_object('name', coalesce(nullif(ow_sup_arr(variant_attrs) -> 0 ->> 'name', ''), case when p_say ->> 'sizeKind' = 'Colour' then 'Colour' else 'Size' end), 'values', vals)) else variant_attrs end, status = nm,$n$);
  execute d;
  select md5(p.prosrc) into f from pg_proc p where p.oid = 'public.supplier_say(uuid,text,jsonb)'::regprocedure;
  if f <> '2c10e16ba9108c524f49e6411e0bddeb' then raise exception 'supplier_say: not what 0207 makes (%)', f; end if;
end $apply$;

-- The new helpers are for the functions above only, as every ow_sup_ function is (0199).
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname in ('ow_sup_size_low', 'ow_sup_lead_sizes', 'ow_sup_sizes_said', 'ow_sup_sizes_with', 'ow_sup_item_quote') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;
