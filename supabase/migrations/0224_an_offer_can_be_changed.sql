-- 0224 · A supplier can change an offer, or take it back, until it is answered.
--
-- Kevin, 1 Jan 2027: "so after offering that's it, the supplier cannot change anything in case he wants to". An offer
-- (supplier_say kind 'offer') may now name the one it changes:
--
--   { kind: 'offer', ref, name, price, … }     the offer `ref` of theirs, as it is now (the name may change too)
--   { kind: 'offer', ref, name, out: true }    taken back: the row goes
--
-- Both only while it waits: once Sourcing has answered, "Becky answered it already". supplier_day gives each waiting offer
-- what the page needs to open filled in (`edit`: the quote and the sizes, as they said them).
--
-- Run twice, it changes nothing the second time.

-- 0223's, with the offer it changes.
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
  ref bigint := ow_num(p_say ->> 'ref');
begin
  -- One they sent before (0224): only while it waits. Taken back, it was never listed and nobody is asked about it.
  if ref is not null then
    select coalesce(nullif(nm, ''), x.payload ->> 'name'), x.id into nm, pid from supplier_proposals x where x.shop_id = p_shop and x.supplier_id = p_supplier and x.id = ref and x.kind = 'new' and x.status = 'pending' for update;
    if pid is null then return jsonb_build_object('no', ow_sup_no('gone', (ow_sup_who(p_shop, null, 'Sourcing') ->> 'name') || ' answered it already')); end if;
    if p_say ->> 'out' = 'true' then
      delete from supplier_proposals x where x.shop_id = p_shop and x.id = ref;
      return jsonb_build_object('id', ref, 'words', 'Took back ' || nm);
    end if;
    pid := null;
  end if;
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
   where x.shop_id = p_shop and x.supplier_id = p_supplier and x.kind = 'new' and x.status = 'pending' and case when ref is null then lower(x.payload ->> 'name') = lower(nm) else x.id = ref end returning x.id into pid;
  if pid is null then insert into supplier_proposals (shop_id, supplier_id, kind, payload) values (p_shop, p_supplier, 'new', pay) returning id into pid; end if;
  return jsonb_build_object('id', pid, 'words', case when ref is null then 'Offers ' else 'Changed ' end || nm || ' · ' || case when n > 1 then n || ' ' || case when pay -> 'attrs' -> 0 ->> 'name' = 'Colour' then 'colours' else 'sizes' end else ow_money(coalesce(round(typed), p)) end);
end $$;

revoke all on function ow_sup_offer(uuid, text, jsonb, numeric) from public, anon, authenticated;

do $do$
declare src text; was text := '''photo'', x.payload ->> ''photo'',';
begin
  src := replace(pg_get_functiondef('supplier_day(uuid,text)'::regprocedure), E'\r', '');
  if position('''edit'', case' in src) = 0 then
    if position(was in src) = 0 then raise exception '0224: supplier_day is not as 0223 left it'; end if;
    execute replace(src, was, was || ' ''edit'', case when x.kind = ''new'' then jsonb_build_object(''tiers'', x.payload -> ''quote'' -> ''tiers'', ''unit'', x.payload -> ''quote'' -> ''unit'', ''packUnit'', x.payload -> ''quote'' -> ''packUnit'', ''packQty'', x.payload -> ''quote'' -> ''packQty'', ''sizes'', x.payload -> ''attrs'' -> 0 -> ''values'', ''sizeTiers'', x.payload -> ''quote'' -> ''variantOverrides'', ''sizePacks'', x.payload -> ''quote'' -> ''packOverrides'') end,');
  end if;
end $do$;
