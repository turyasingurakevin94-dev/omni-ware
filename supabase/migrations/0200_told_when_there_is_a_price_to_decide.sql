-- 0200: the Manager is told a price waits only when there is one to decide; and no shop's price
-- from a carton's markup with no carton size.
--
-- Both seen on the live test of 0198 (29 Dec 2026, #0626):
--   1. price.waits went to the Manager three times ("Price coming · no cost yet") as the order was
--      placed, given a supplier and asked for. The cost is the Buyer's to find, and 0198 prices the
--      line when it comes. Now a 'nocost' line with no cost pushes nobody; when its cost comes in and
--      the markup cannot price it, the push goes then, with the cost on it. Another line that waits on
--      the same order (under the shop's price) is still told at once. And each is told once for its
--      item, quantity, cost and price, not again at every step of the buying. The Manager's list is unchanged.
--   2. A wholesale markup in shillings is a CARTON's. With no carton size the whole of it went on one
--      box (11,000 + 10,000 = 21,000). ow_line_sell_price now answers as for a line with no markup (the
--      cost), as src/core/price.ts shopPrice and 0198 do; a carton size on the supplier's row counts.
--      And an answer on a push never offers "Shop's price" at the bare cost.
--
-- Orders already placed keep the price written on them. No rights, no role_tasks. Safe to run twice.
--
-- CHECK AFTERWARDS (one row, true, true, true):
--   select position('0200' in pg_get_functiondef('saved_quotes_ow_push()'::regprocedure)) > 0,
--          position('0200' in pg_get_functiondef('ow_push_actions(uuid, text, text, jsonb)'::regprocedure)) > 0,
--          position('0200' in pg_get_functiondef('ow_line_sell_price(uuid, jsonb, jsonb)'::regprocedure)) > 0;
--
-- ROLLBACK: run 0184_manager_pushes.sql again, and ow_line_sell_price from 0119_shared_foundation.sql.

create or replace function ow_line_sell_price(p_shop_id uuid, it jsonb, p_presets jsonb)
returns numeric
language plpgsql stable as $$
declare
  buy numeric := coalesce(ow_num(it ->> 'price'), 0);
  p products;
  r prices;
  vi numeric := ow_num(it ->> 'variantIdx');
  qty numeric := coalesce(ow_num(it ->> 'qty'), 0);
  pack numeric := coalesce(ow_num(it ->> 'packQty'), 0);
  from_stock boolean := coalesce(it ->> 'supplierId', '') = '__stock__';
  kind text;
  rule jsonb;
begin
  if it ? 'sellPrice' and jsonb_typeof(it -> 'sellPrice') <> 'null' and coalesce(it ->> 'sellPrice', '') <> '' then
    return coalesce(ow_num(it ->> 'sellPrice'), 0);
  end if;
  select * into p from products where shop_id = p_shop_id and id = it ->> 'productId';
  if not found then return buy; end if;
  if not from_stock then r := ow_line_row(p_shop_id, it); end if;
  if pack <= 0 then pack := coalesce(r.pack_qty, 0); end if;
  kind := ow_sell_side(r, qty, pack, p, vi, from_stock, p_presets);
  rule := ow_markup_rule(p, vi, kind, from_stock, p_presets);
  -- 0200: a carton's markup in shillings and no carton size is no price.
  if rule ->> 'type' = 'fixed' and kind = 'wholesale' and pack <= 0 then return buy; end if;
  return coalesce(ow_apply_rule(rule, buy, kind, pack), buy);
end $$;

do $mig$
declare
  src text := replace(pg_get_functiondef('saved_quotes_ow_push()'::regprocedure), chr(13), '');
  was1 text := $q$where ow_line_waits_price(new.shop_id, x.e, presets) order by x.k limit 1;$q$;
  now1 text := $q$where ow_line_waits_price(new.shop_id, x.e, presets)
         -- 0200: no cost yet is the Buyer's to find; there is no price to decide.
         and not (coalesce(x.e ->> 'priceNote', '') = 'nocost' and coalesce(ow_num(x.e ->> 'price'), 0) <= 0 and coalesce(ow_num(x.e ->> 'sellPrice'), 0) <= 0)
       order by x.k limit 1;$q$;
  was2 text := $q$perform ow_push(new.shop_id, 'price.waits', t, b, null, 'price.approve', null, ref || jsonb_build_object('line', k), 'price:' || new.id || ':' || terms);$q$;
  -- Once for the line as it stands: picking its supplier or their yes is not a new question.
  now2 text := $q$if line is not null then
        perform ow_push(new.shop_id, 'price.waits', t, b, null, 'price.approve', null, ref || jsonb_build_object('line', k),
          'price:' || new.id || ':' || md5(jsonb_build_array(line -> 'lineId', line -> 'productId', line -> 'variantIdx', line -> 'qty', line -> 'price', line -> 'sellPrice')::text));
      end if;$q$;
begin
  if position('0200' in src) > 0 then return; end if;
  if position(was1 in src) = 0 or position(was2 in src) = 0 then raise exception '0200: saved_quotes_ow_push is not the shape 0184 left; not changed.'; end if;
  execute replace(replace(src, was1, now1), was2, now2);
end $mig$;

do $mig$
declare
  src text := replace(pg_get_functiondef('ow_push_actions(uuid, text, text, jsonb)'::regprocedure), chr(13), '');
  was text := $q$if shop_p > 0 and shop_p >= coalesce(cost, 0) then$q$;
begin
  if position('0200' in src) > 0 then return; end if;
  if position(was in src) = 0 then raise exception '0200: ow_push_actions is not the shape 0184 left; not changed.'; end if;
  execute replace(src, was, $q$if shop_p > 0 and shop_p > coalesce(cost, 0) then  -- 0200: the bare cost is no shop's price$q$);
end $mig$;

notify pgrst, 'reload schema';
