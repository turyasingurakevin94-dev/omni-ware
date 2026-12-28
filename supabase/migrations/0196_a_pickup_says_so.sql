-- 0196: a pickup says so.
--
-- place_order (0180) kept `deliverTo` only when it named a place, so an order
-- the customer collects was saved with nothing said. The Store reads nothing
-- said as an old order and falls back to the customer's address
-- (src/core/store/yard.ts destinationOf), so a pickup went out on a truck:
-- live, 28 Dec 2026, #0620 was placed as a pickup and the yard was told
-- "we deliver", with no address at the door.
--
-- Now Sales sends '' for a pickup and place_order keeps it. The Store already
-- reads '' as "they collect" (0183's own words), and so does the yard's push.
-- An order that says nothing at all is still saved as it was (an app not
-- updated yet), and orders already placed are not touched.
--
-- Safe to run twice. Goes live before or after the app: with only one of the
-- two, orders are placed exactly as today.
--
-- CHECK AFTERWARDS (one row, true):
--   select position('0196: a pickup says so' in pg_get_functiondef('place_order(uuid, jsonb, text)'::regprocedure)) > 0;
--
-- ROLLBACK: run 0180_place_order.sql again.

do $mig$
declare
  src text := replace(pg_get_functiondef('place_order(uuid, jsonb, text)'::regprocedure), chr(13), '');
  was text := $q$if jsonb_typeof(src -> 'deliverTo') = 'string' and btrim(src ->> 'deliverTo') <> '' then$q$;
  now_ text := $q$if jsonb_typeof(src -> 'deliverTo') = 'string' then  -- 0196: a pickup says so, ''$q$;
begin
  if position('0196: a pickup says so' in src) > 0 then return; end if;
  if position(was in src) = 0 then raise exception '0196: place_order is not the shape 0180 left; not changed.'; end if;
  execute replace(src, was, now_);
end $mig$;

notify pgrst, 'reload schema';
