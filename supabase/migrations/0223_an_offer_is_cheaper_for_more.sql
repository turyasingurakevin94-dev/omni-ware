-- 0223 · A supplier's offer can be cheaper for more.
--
-- Kevin, 1 Jan 2027, of "variable pricing" on the Offer page: "i actually meant a cheaper price for buying more". A
-- price said by a supplier (the say of 0207 and 0220, for one kind or for a size) may now carry
--
--   more: [{ qty, price }]            from `qty` units on, `price` for one unit
--   typed.more: [{ from, price }]     the same as they typed it ("from 10 rolls, 42,000 a roll")
--
-- They are kept as further tiers of the quote ({ minQty, price }), the shape the price list, Sales and the Buyer already
-- read (docs/spec/02-money.md), so List puts them on the list as they are. A step that is not for more, or not cheaper
-- than the first price, is dropped; three at most. A say without `more` is kept exactly as before.
--
-- Run twice, it changes nothing the second time.

create or replace function ow_sup_more(p_more jsonb, p_min numeric, p_price numeric) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('minQty', q, 'price', c) order by q), '[]'::jsonb) from
    (select distinct on (floor(ow_num(m ->> 'qty'))) floor(ow_num(m ->> 'qty')) as q, round(ow_sup_price(m ->> 'price')) as c from jsonb_array_elements(ow_sup_arr(p_more)) m
      where floor(ow_num(m ->> 'qty')) > greatest(coalesce(p_min, 1), 1) and ow_sup_price(m ->> 'price') > 0 and round(ow_sup_price(m ->> 'price')) < p_price order by 1 limit 3) z $$;

-- 0207's, with the further tiers.
create or replace function ow_sup_item_quote(c jsonb, p_say jsonb, p_sizes jsonb, p_vals jsonb, p numeric, p_unit text) returns jsonb
language sql stable as $$
  with base as (
    select (c - 'noStock' - 'cantAt') || jsonb_build_object('quotedAt', ow_sup_iso(now()), 'validDays', coalesce(nullif(ow_num(c ->> 'validDays'), 0), 7), 'via', 'supplier') as b),
  said as (
    select distinct on (lower(s ->> 'size')) lower(s ->> 'size') as k, round(ow_sup_price(s ->> 'price')) as price, coalesce(nullif(btrim(s ->> 'unit'), ''), 'Pcs') as unit,
           coalesce(btrim(s ->> 'packUnit'), '') as pack_unit, coalesce(floor(ow_num(s ->> 'packQty')), 0) as pack_qty, coalesce(s ->> 'forPack', '') = 'true' as for_pack, s -> 'more' as more
      from jsonb_array_elements(p_sizes) s),
  place as (
    select z.n - 1 as i, s.k, s.price, s.unit, s.pack_unit, s.pack_qty, s.for_pack, s.more
      from jsonb_array_elements_text(p_vals) with ordinality z(v, n) left join said s on s.k = lower(btrim(z.v))),
  low as (select * from said order by price limit 1)
  select case when jsonb_array_length(p_sizes) = 0 then
    (select b from base) || jsonb_build_object(
      'tiers', jsonb_build_array(jsonb_build_object('minQty', case when coalesce(p_say ->> 'forPack', '') = 'true' and coalesce(floor(ow_num(p_say ->> 'packQty')), 0) > 0 then floor(ow_num(p_say ->> 'packQty')) else 1 end, 'price', p))
        || ow_sup_more(p_say -> 'more', case when coalesce(p_say ->> 'forPack', '') = 'true' then ow_num(p_say ->> 'packQty') end, p),
      'packUnit', coalesce(btrim(p_say ->> 'packUnit'), ''), 'packQty', coalesce(floor(ow_num(p_say ->> 'packQty')), 0),
      'unit', coalesce(nullif(btrim(p_say ->> 'unit'), ''), nullif(c ->> 'unit', ''), p_unit, ''))
  else
    (select b from base) || jsonb_build_object(
      -- No shared price (`tiers`): the console would lend it to the sizes nobody priced (src/core/sourcing/supabase/write.ts quotedSizes).
      'tiers', '[]'::jsonb,
      'variantOverrides', (select coalesce(jsonb_agg(case when x.k is not null then jsonb_build_array(jsonb_build_object('minQty', case when x.for_pack and x.pack_qty > 0 then x.pack_qty else 1 end, 'price', x.price)) || ow_sup_more(x.more, case when x.for_pack then x.pack_qty end, x.price)
                                                           else coalesce(nullif(ow_sup_arr(c -> 'variantOverrides') -> x.i::int, 'null'::jsonb), 'null'::jsonb) end order by x.i), '[]'::jsonb) from place x),
      'packOverrides', (select coalesce(jsonb_agg(case when x.k is not null then jsonb_build_object('unit', x.unit, 'packUnit', x.pack_unit, 'packQty', x.pack_qty, 'piecesPerUnit', null)
                                                        else coalesce(nullif(ow_sup_arr(c -> 'packOverrides') -> x.i::int, 'null'::jsonb), 'null'::jsonb) end order by x.i), '[]'::jsonb) from place x),
      'unit', (select unit from low), 'packUnit', (select pack_unit from low), 'packQty', (select pack_qty from low))
  end $$;

-- 0220's, with the lower prices as typed.
create or replace function ow_sup_offer(p_shop uuid, p_supplier text, p_say jsonb, p_price numeric) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  nm text := left(btrim(regexp_replace(coalesce(p_say ->> 'name', ''), '\s+', ' ', 'g')), 120);
  sz jsonb := ow_sup_sizes_said(p_say);
  vals jsonb := ow_sup_sizes_with('[]'::jsonb, sz);
  p numeric := coalesce((select min(round(ow_sup_price(s ->> 'price'))) from jsonb_array_elements(sz) s), p_price);
  typed numeric := ow_sup_price(p_say -> 'typed' ->> 'price');
  photo text := p_say ->> 'photo';
  n int := jsonb_array_length(vals);
  -- The lower prices as they typed them, only for an item of one kind: the row it waits in says them.
  many jsonb := (select coalesce(jsonb_agg(jsonb_build_object('from', f, 'price', c) order by f), '[]'::jsonb) from
                  (select distinct on (floor(ow_num(m ->> 'from'))) floor(ow_num(m ->> 'from')) as f, round(ow_sup_price(m ->> 'price')) as c from jsonb_array_elements(ow_sup_arr(p_say -> 'typed' -> 'more')) m
                    where ow_num(m ->> 'from') > 1 and ow_sup_price(m ->> 'price') < typed order by 1 limit 3) z);
  pay jsonb; pid bigint;
begin
  if nm = '' or not coalesce(p > 0, false) then return jsonb_build_object('no', ow_sup_no(null, 'Item and price')); end if;
  if photo !~ ('^https?://[^/\s"''<>]+/storage/v1/object/public/product-images/' || p_shop || '/offer-[a-z0-9-]+\.jpg$') then photo := null; end if;
  pay := jsonb_build_object('name', nm, 'category', '', 'packing', '[]'::jsonb,
      'lines', case when n > 0 then (select jsonb_agg(jsonb_build_object('label', s ->> 'size', 'qty', 1, 'price', round(ow_sup_price(s ->> 'price'))) order by ow_sup_price(s ->> 'price')) from jsonb_array_elements(sz) s)
                    else jsonb_build_array(jsonb_build_object('label', '', 'qty', 1, 'price', p)) end)
    || case when p_say ? 'unit' or n > 0 then jsonb_build_object('quote', ow_sup_item_quote('{}'::jsonb, p_say, sz, vals, p, '')) else '{}'::jsonb end
    || case when n > 0 then jsonb_build_object('attrs', jsonb_build_array(jsonb_build_object('name', case when p_say ->> 'sizeKind' = 'Colour' then 'Colour' else 'Size' end, 'values', vals))) else '{}'::jsonb end
    || case when typed > 0 then jsonb_build_object('typed', jsonb_build_object('price', round(typed), 'unit', left(btrim(coalesce(p_say -> 'typed' ->> 'unit', '')), 16)) || case when jsonb_array_length(many) > 0 then jsonb_build_object('more', many) else '{}'::jsonb end) else '{}'::jsonb end
    || case when photo is not null then jsonb_build_object('photo', photo) else '{}'::jsonb end;
  -- The same item offered again while it waits: the newest figures, and the photo it had if none came with it.
  update supplier_proposals x set created_at = now(), payload = (x.payload - 'quote' - 'attrs' - 'typed') || pay
   where x.shop_id = p_shop and x.supplier_id = p_supplier and x.kind = 'new' and x.status = 'pending' and lower(x.payload ->> 'name') = lower(nm) returning x.id into pid;
  if pid is null then insert into supplier_proposals (shop_id, supplier_id, kind, payload) values (p_shop, p_supplier, 'new', pay) returning id into pid; end if;
  return jsonb_build_object('id', pid, 'words', 'Offers ' || nm || ' · ' || case when n > 1 then n || ' ' || case when pay -> 'attrs' -> 0 ->> 'name' = 'Colour' then 'colours' else 'sizes' end else ow_money(coalesce(round(typed), p)) end);
end $$;

revoke all on function ow_sup_more(jsonb, numeric, numeric) from public, anon, authenticated;
revoke all on function ow_sup_item_quote(jsonb, jsonb, jsonb, jsonb, numeric, text) from public, anon, authenticated;
revoke all on function ow_sup_offer(uuid, text, jsonb, numeric) from public, anon, authenticated;

-- supplier_day: what waits says them back.
do $do$
declare src text; was text := '''photo'', x.payload ->> ''photo'',';
begin
  src := replace(pg_get_functiondef('supplier_day(uuid,text)'::regprocedure), E'\r', '');
  if position('''typed'' -> ''more''' in src) = 0 then
    if position(was in src) = 0 then raise exception '0223: supplier_day is not as 0220 left it'; end if;
    execute replace(src, was, was || ' ''more'', x.payload -> ''typed'' -> ''more'',');
  end if;
end $do$;
