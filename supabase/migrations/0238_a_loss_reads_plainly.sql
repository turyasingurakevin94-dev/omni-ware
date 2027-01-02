-- 0238 · A loss reads plainly (the line-up E-7, 2 Jan 2027).
--
--   write_off_stock        the log line says "Wrote off 1 × Nuts", not "1.000000 × Nuts" (0209 did this for
--                          manager_stock_move; the Manager's write-off of a report goes through this one)
--   stock_reports_ow_push  "on the shelf 88 → 87", the shelf as the Store and the Manager see it: the books less
--                          what is packed and not billed (ow_held_gone, 0142). It said the books' 100 → 99
-- Words only. No rights, no role_tasks, no table; no stock moves differently. Safe to run twice.
-- Undo: run the patches the other way.
-- ---------------------------------------------------------------------
do $mig$
declare
  src text;
  a text;
  p regprocedure;
begin
  select oid::regprocedure into strict p from pg_proc where proname = 'write_off_stock' and pronamespace = 'public'::regnamespace;
  src := replace(pg_get_functiondef(p), chr(13), '');
  a := 'string_agg(abs((m ->> ''delta'')::numeric)::text ||';
  if position(a in src) > 0 then execute replace(src, a, 'string_agg(trim_scale(abs((m ->> ''delta'')::numeric))::text ||');
  elsif position('string_agg(trim_scale(abs(' in src) = 0 then raise exception '0238: write_off_stock is not the shape expected; not changed.'; end if;

  src := replace(pg_get_functiondef('public.stock_reports_ow_push()'::regprocedure), chr(13), '');
  a := 'select s.qty into shelf from stock s';
  if position(a in src) > 0 then execute replace(src, a, 'select greatest(0, s.qty - ow_held_gone(new.shop_id, new.key)) into shelf from stock s');
  elsif position('ow_held_gone(new.shop_id, new.key)' in src) = 0 then raise exception '0238: stock_reports_ow_push is not the shape expected; not changed.'; end if;
end $mig$;
