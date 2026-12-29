-- 0198: the shop's markup sets the price of a line that had none, when its cost comes in.
--
-- A line Sales sends with no price ("Price coming", priceNote 'nocost') waited twice: for the
-- Buyer's cost, then for the Manager to tap the very price the shop's markup gives (live, 28 Dec
-- 2026, #0624: "Set 11,500"). The shop's price needs no decision (decision-rights: Sales sells at
-- it with no yes), so the server sets it with the cost, in the one place every app writes through.
--
-- THE MANAGER STILL DECIDES when the shop's price cannot be known:
--   · no markup on the size, the product or the shop's default;
--   · a wholesale markup in shillings, which is a CARTON's, and no carton size known: the whole
--     10,000 would go on one box (#0622: 21,000 for a box the shop sells at 11,500);
--   · and, as before, any price under the shop's, or a cost that rose past the price.
--
-- WHAT IS KEPT on the line: sellPrice, priceShop, and shopPriced {price, cost, at} (who set it: the
-- shop). priceNote and priceAsk go, so the Checking gate (0119, 0174) lets the order move.
--   · The cost changes before the customer is told (priceToldAt): the price follows it.
--   · The cost is taken back (the Buyer's Undo): the line is Price coming again.
--   · Someone types another price: shopPriced goes, and the usual rules judge that price.
-- priceReview is not touched: it is the Manager's word (price.approve, 0175).
--
-- The salesperson is told as when the Manager prices it (price.decided): the customer is still to hear it.
--
-- Orders already placed change only when next saved with a cost. No rights, no role_tasks. Safe to run twice.
--
-- CHECK AFTERWARDS (2):
--   select count(*) from pg_trigger where tgname in ('saved_quotes_ow_b_shop_price', 'saved_quotes_ow_push_shop_price');
--
-- ROLLBACK:
--   drop trigger if exists saved_quotes_ow_b_shop_price on saved_quotes;
--   drop trigger if exists saved_quotes_ow_push_shop_price on saved_quotes;
--   drop function if exists saved_quotes_shop_price(); drop function if exists saved_quotes_push_shop_price();
--   drop function if exists ow_shop_price_known(uuid, jsonb, jsonb);

-- The shop's price of a line at its cost, or null when the Manager must decide it.
create or replace function ow_shop_price_known(p_shop_id uuid, it jsonb, p_presets jsonb)
returns numeric
language plpgsql stable as $$
declare
  cost numeric := coalesce(ow_num(it ->> 'price'), 0);
  vi numeric := ow_num(it ->> 'variantIdx');
  qty numeric := coalesce(ow_num(it ->> 'qty'), 0);
  p products;
  r prices;
  pack numeric;
  kind text;
  rule jsonb;
  s numeric;
begin
  if cost <= 0 or qty <= 0 or coalesce(it ->> 'supplierId', '') in ('', '__stock__') then return null; end if;
  select * into p from products where shop_id = p_shop_id and id = it ->> 'productId';
  if not found then return null; end if;
  r := ow_line_row(p_shop_id, it);
  pack := coalesce(nullif(coalesce(ow_num(it ->> 'packQty'), 0), 0), r.pack_qty, 0);
  kind := ow_sell_side(r, qty, pack, p, vi, false, p_presets);
  rule := ow_markup_rule(p, vi, kind, false, p_presets);
  if rule is null then return null; end if;
  if rule ->> 'type' = 'fixed' and kind = 'wholesale' and pack <= 0 then return null; end if;
  s := round(ow_apply_rule(rule, cost, kind, pack));
  return case when s >= cost then s end;
end $$;

-- After saved_quotes_ow_a_* (who may write what), before saved_quotes_ow_checking_gate (what still waits).
create or replace function saved_quotes_shop_price() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  items jsonb := new.payload -> 'items';
  presets jsonb;
  it jsonb;
  ot jsonb;
  mark jsonb;
  cost numeric;
  sell numeric;
  s numeric;
  i int;
begin
  if old.status is distinct from 'draft' or coalesce(new.voided, false) or coalesce(new.invoiced, false)
     or jsonb_typeof(items) is distinct from 'array' or items is not distinct from old.payload -> 'items' then
    return new;
  end if;
  presets := coalesce((select a.presets from app_settings a where a.shop_id = new.shop_id), '{}'::jsonb);
  for i in 0 .. jsonb_array_length(items) - 1 loop
    it := items -> i;
    continue when jsonb_typeof(it) is distinct from 'object';
    cost := coalesce(ow_num(it ->> 'price'), 0);
    sell := coalesce(ow_num(it ->> 'sellPrice'), 0);
    mark := it -> 'shopPriced';

    if jsonb_typeof(mark) = 'object' then
      -- Another price was typed, or the Manager decided it: the shop's mark goes.
      if sell is distinct from ow_num(mark ->> 'price') or jsonb_typeof(it -> 'priceReview') = 'object' then
        items := jsonb_set(items, array[i::text], it - 'shopPriced');
        continue;
      end if;
      -- The same cost, or the customer has heard the price: it stands.
      continue when cost = ow_num(mark ->> 'cost') or coalesce(it ->> 'priceToldAt', '') <> '';
      s := case when cost > 0 then ow_shop_price_known(new.shop_id, it - 'sellPrice', presets) end;
      if s is null then
        items := jsonb_set(items, array[i::text], (it - 'shopPriced') || jsonb_build_object('sellPrice', null, 'priceShop', null, 'priceNote', 'nocost', 'priceAsk', true));
        continue;
      end if;
    else
      continue when coalesce(it ->> 'priceNote', '') <> 'nocost' or coalesce(it ->> 'priceBy', '') = ''
                 or sell > 0 or cost <= 0 or jsonb_typeof(it -> 'priceReview') = 'object';
      -- Typed at 0 (given away) is somebody's own word, not a price to come.
      continue when jsonb_typeof(it -> 'sellPrice') not in ('null') and coalesce(it ->> 'sellPrice', '') <> '';
      s := ow_shop_price_known(new.shop_id, it - 'sellPrice', presets);
      continue when s is null;
    end if;
    items := jsonb_set(items, array[i::text], (it - 'priceNote' - 'priceAsk') || jsonb_build_object('sellPrice', s, 'priceShop', s,
      'shopPriced', jsonb_build_object('price', s, 'cost', cost, 'at', to_char(clock_timestamp() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))));
  end loop;
  if items is distinct from new.payload -> 'items' then new.payload := jsonb_set(new.payload, '{items}', items); end if;
  return new;
end $$;

drop trigger if exists saved_quotes_ow_b_shop_price on saved_quotes;
create trigger saved_quotes_ow_b_shop_price before update on saved_quotes
  for each row execute function saved_quotes_shop_price();

-- The salesperson tells the customer.
create or replace function saved_quotes_push_shop_price() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  taker uuid := ow_uuid(new.payload ->> 'takenBy');
  client text := coalesce(nullif(btrim(coalesce(new.client_name, '')), ''), 'an order');
  it jsonb;
begin
  if taker is null or coalesce(new.voided, false) or new.payload -> 'items' is not distinct from old.payload -> 'items' then return null; end if;
  for it in select e from jsonb_array_elements(case when jsonb_typeof(new.payload -> 'items') = 'array' then new.payload -> 'items' else '[]'::jsonb end) e
             where jsonb_typeof(e -> 'shopPriced') = 'object' loop
    continue when exists (select 1 from jsonb_array_elements(case when jsonb_typeof(old.payload -> 'items') = 'array' then old.payload -> 'items' else '[]'::jsonb end) o
      where o ->> 'lineId' is not distinct from it ->> 'lineId' and o -> 'shopPriced' -> 'price' is not distinct from it -> 'shopPriced' -> 'price');
    perform ow_push(new.shop_id, 'price.decided', 'The price is in · ' || ow_order_label(new.id),
      client || ' — ' || coalesce(it ->> 'productName', 'an item') || ' is ' || ow_money(ow_num(it -> 'shopPriced' ->> 'price')) || ' each. Tell them.',
      taker, null, null, jsonb_build_object('table', 'saved_quotes', 'id', new.id),
      'shopprice:' || new.id || ':' || coalesce(it ->> 'lineId', '') || ':' || (it -> 'shopPriced' ->> 'price'));
  end loop;
  return null;
exception when others then
  raise notice 'push (shop price %): % (%)', new.id, sqlerrm, sqlstate;
  return null;
end $$;

drop trigger if exists saved_quotes_ow_push_shop_price on saved_quotes;
create trigger saved_quotes_ow_push_shop_price after update on saved_quotes
  for each row execute function saved_quotes_push_shop_price();

notify pgrst, 'reload schema';
