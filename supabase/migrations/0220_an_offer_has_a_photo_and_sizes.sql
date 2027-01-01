-- 0220 · What a supplier offers carries its photo, its sizes and what each price is for.
--
-- Kevin, 1 Jan 2027: the "Offer an item" page is "variable pricing, a picture, name it. Just what's necessary". An
-- offer could hold a name and one bare figure (0199). Now supplier_say takes:
--
--   { kind: 'offer', name, photo?, price, unit, packUnit, packQty, forPack, sizeKind?, sizes?: [{ size, price, … }], typed: { price, unit } }
--
-- The price part is the one an answer to Sourcing has (0207), kept in the same shape (`quote`, by ow_sup_item_quote, and
-- `attrs`, as sourcing_leads.variant_attrs), so the List sheet puts it on the list as it is. `typed` is the lowest
-- price as they typed it ("45,000 a roll", not "1,500 a metre"). `photo` is a link into this shop's own folder of
-- product-images; anything else is dropped. An offer with none of this (a phone on the old page) is kept as before.
--
-- supplier_day and supplier_say are long: each is read from the database, changed in one place, and written back. A
-- place not found as 0207 left it stops the whole migration. Run twice, it changes nothing the second time.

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
  pay jsonb; pid bigint;
begin
  if nm = '' or not coalesce(p > 0, false) then return jsonb_build_object('no', ow_sup_no(null, 'Item and price')); end if;
  if photo !~ ('^https?://[^/\s"''<>]+/storage/v1/object/public/product-images/' || p_shop || '/offer-[a-z0-9-]+\.jpg$') then photo := null; end if;
  pay := jsonb_build_object('name', nm, 'category', '', 'packing', '[]'::jsonb,
      'lines', case when n > 0 then (select jsonb_agg(jsonb_build_object('label', s ->> 'size', 'qty', 1, 'price', round(ow_sup_price(s ->> 'price'))) order by ow_sup_price(s ->> 'price')) from jsonb_array_elements(sz) s)
                    else jsonb_build_array(jsonb_build_object('label', '', 'qty', 1, 'price', p)) end)
    || case when p_say ? 'unit' or n > 0 then jsonb_build_object('quote', ow_sup_item_quote('{}'::jsonb, p_say, sz, vals, p, '')) else '{}'::jsonb end
    || case when n > 0 then jsonb_build_object('attrs', jsonb_build_array(jsonb_build_object('name', case when p_say ->> 'sizeKind' = 'Colour' then 'Colour' else 'Size' end, 'values', vals))) else '{}'::jsonb end
    || case when typed > 0 then jsonb_build_object('typed', jsonb_build_object('price', round(typed), 'unit', left(btrim(coalesce(p_say -> 'typed' ->> 'unit', '')), 16))) else '{}'::jsonb end
    || case when photo is not null then jsonb_build_object('photo', photo) else '{}'::jsonb end;
  -- The same item offered again while it waits: the newest figures, and the photo it had if none came with it.
  update supplier_proposals x set created_at = now(), payload = (x.payload - 'quote' - 'attrs' - 'typed') || pay
   where x.shop_id = p_shop and x.supplier_id = p_supplier and x.kind = 'new' and x.status = 'pending' and lower(x.payload ->> 'name') = lower(nm) returning x.id into pid;
  if pid is null then insert into supplier_proposals (shop_id, supplier_id, kind, payload) values (p_shop, p_supplier, 'new', pay) returning id into pid; end if;
  return jsonb_build_object('id', pid, 'words', 'Offers ' || nm || ' · ' || case when n > 1 then n || ' ' || case when pay -> 'attrs' -> 0 ->> 'name' = 'Colour' then 'colours' else 'sizes' end else ow_money(coalesce(round(typed), p)) end);
end $$;
revoke all on function ow_sup_offer(uuid, text, jsonb, numeric) from public, anon, authenticated;

do $do$
declare src text; was text; now_ text; a int; b int;
begin
  -- supplier_say: the offer's branch is ow_sup_offer.
  src := replace(pg_get_functiondef('supplier_say(uuid,text,jsonb)'::regprocedure), E'\r', '');
  if position('ow_sup_offer(' in src) = 0 then
    a := position(E'  elsif kind = ''offer'' then\n' in src); b := position(E'  elsif kind = ''ready'' then\n' in src);
    if a = 0 or b < a then raise exception '0220: supplier_say is not as 0207 left it'; end if;
    src := left(src, a - 1) || E'  elsif kind = ''offer'' then\n    ask := ow_sup_offer(p_shop, p_supplier, p_say, p);\n    no := ask -> ''no''; words := ask ->> ''words''; ref := jsonb_build_object(''table'', ''supplier_proposals'', ''id'', (ask ->> ''id'')::bigint);\n\n' || substr(src, b);
    execute src;
  end if;
  -- supplier_day: what waits says its photo, how many sizes, and the price as it was typed.
  src := replace(pg_get_functiondef('supplier_day(uuid,text)'::regprocedure), E'\r', '');
  if position('''photo'', x.payload' in src) = 0 then
    was := '''name'', x.payload ->> ''name'', ''unit'', '''')'; now_ := '''name'', x.payload ->> ''name'', ''unit'', coalesce(x.payload -> ''typed'' ->> ''unit'', ''''))';
    if position(was in src) = 0 then raise exception '0220: supplier_day is not as 0207 left it (the item)'; end if;
    src := replace(src, was, now_);
    was := 'round(ow_price_row_cost(p.tiers, p.retail, p.wholesale)) end, ''price'', ow_sup_said(x),';
    if position(was in src) = 0 then raise exception '0220: supplier_day is not as 0207 left it (the price)'; end if;
    src := replace(src, was, 'round(ow_price_row_cost(p.tiers, p.retail, p.wholesale)) end, ''price'', case when x.kind = ''new'' then coalesce(ow_num(x.payload -> ''typed'' ->> ''price''), ow_sup_said(x)) else ow_sup_said(x) end,
                 ''photo'', x.payload ->> ''photo'', ''sizes'', nullif(jsonb_array_length(ow_sup_arr(x.payload -> ''attrs'' -> 0 -> ''values'')), 0),');
    execute src;
  end if;
end $do$;
