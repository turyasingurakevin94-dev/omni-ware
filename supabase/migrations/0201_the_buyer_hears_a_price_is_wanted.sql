-- 0201: the Buyer hears it when Sales takes an order for an item with no price.
--
-- A "Price coming" line (priceNote 'nocost', no cost) waits for the Buyer's cost. Until 0200 the only
-- phone that rang was the Manager's, who had nothing to decide; since 0200 nobody's did, and every handoff
-- that waits on someone sends that person a push (CLAUDE.md). Now price.find goes to the Buyer (trip.plan,
-- as order.buying does): "Daphine needs a price · #0626", "Black Screws · 20 boxes · 1 more".
--
--   · Once an order as it is placed; a line added later that needs a price is told once too. Picking a
--     supplier, asking, answering or undoing tells nobody again (the dedupe is the lines' own ids).
--   · Not for a line off our shelf, one the client waits for (Sourcing has it), a counter sale, or an order
--     past Checking, cancelled or billed.
--   · Tapped, it opens that line's Pick sheet (src/apps/buyer/shell/pushes.ts; ref.line is the lineId).
--
-- Orders already placed push nothing until they gain such a line. No rights, no role_tasks. Safe to run twice.
--
-- CHECK AFTERWARDS (1):
--   select count(*) from pg_trigger where tgname = 'saved_quotes_ow_push_price_find';
--
-- ROLLBACK:
--   drop trigger if exists saved_quotes_ow_push_price_find on saved_quotes;
--   drop function if exists saved_quotes_push_price_find(); drop function if exists ow_lines_to_price(jsonb);

-- The lines whose cost the Buyer is to find, in the order's own order.
create or replace function ow_lines_to_price(p_payload jsonb) returns setof jsonb
language sql immutable as $$
  select x.e from jsonb_array_elements(case when jsonb_typeof(p_payload -> 'items') = 'array' then p_payload -> 'items' else '[]'::jsonb end) with ordinality x(e, n)
   where jsonb_typeof(x.e) = 'object' and x.e ->> 'priceNote' = 'nocost' and coalesce(ow_num(x.e ->> 'price'), 0) <= 0
     and coalesce(ow_num(x.e ->> 'sellPrice'), 0) <= 0 and coalesce(x.e ->> 'supplierId', '') <> '__stock__'
     and coalesce(x.e ->> 'clientWaits', '') in ('', 'false') and coalesce(ow_num(x.e ->> 'qty'), 0) > 0
   order by x.n
$$;

create or replace function saved_quotes_push_price_find() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p jsonb := coalesce(new.payload, '{}'::jsonb);
  o jsonb := case when tg_op = 'UPDATE' then coalesce(old.payload, '{}'::jsonb) else '{}'::jsonb end;
  line jsonb;
  fresh jsonb[];
  u text;
  q numeric;
begin
  if new.status is distinct from 'draft' or coalesce(new.voided, false) or coalesce(new.invoiced, false)
     or coalesce(p ->> 'counter', '') = 'true' or coalesce(p ->> 'counterSale', '') = 'true'
     or p -> 'items' is not distinct from o -> 'items' then return null; end if;
  -- New to the order: a line it did not have before, by its id.
  select array_agg(e) into fresh from ow_lines_to_price(p) e
   where not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(o -> 'items') = 'array' then o -> 'items' else '[]'::jsonb end) w
                      where w ->> 'lineId' is not distinct from e ->> 'lineId');
  if fresh is null then return null; end if;
  line := fresh[1];
  q := ow_num(line ->> 'qty');
  -- The line has no unit until its price is known: the item's other sizes say it (as the Buyer's sheet does).
  u := lower(coalesce(nullif(btrim(coalesce(line ->> 'unit', '')), ''),
    (select btrim(r.unit) from prices r where r.shop_id = new.shop_id and r.product_id = line ->> 'productId' and btrim(coalesce(r.unit, '')) <> ''
      group by btrim(r.unit) order by count(*) desc, 1 limit 1), ''));
  if q <> 1 and u <> '' and u !~ '(s|kg)$' then u := u || case when u ~ 'x$' then 'es' else 's' end; end if;
  perform ow_push(new.shop_id, 'price.find',
    coalesce(ow_who(new.shop_id, ow_uuid(p ->> 'takenBy')), 'Sales') || ' needs a price · ' || ow_order_label(new.id),
    coalesce(line ->> 'productName', 'An item') || ' · ' || trim_scale(q)::text || case when u <> '' then ' ' || u else '' end
      || case when array_length(fresh, 1) > 1 then ' · ' || (array_length(fresh, 1) - 1) || ' more' else '' end,
    null, 'trip.plan', null, jsonb_build_object('table', 'saved_quotes', 'id', new.id, 'line', line ->> 'lineId'),
    'pricefind:' || new.id || ':' || (select string_agg(coalesce(e ->> 'lineId', ''), ',') from unnest(fresh) e));
  return null;
exception when others then
  raise notice 'push (price to find %): % (%)', new.id, sqlerrm, sqlstate;
  return null;
end $$;

drop trigger if exists saved_quotes_ow_push_price_find on saved_quotes;
create trigger saved_quotes_ow_push_price_find after insert or update on saved_quotes
  for each row execute function saved_quotes_push_price_find();

notify pgrst, 'reload schema';
