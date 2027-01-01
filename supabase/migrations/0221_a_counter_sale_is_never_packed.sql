-- 0221 · A counter sale is never the yard's (the line-up A5-1, 1 Jan 2027).
--
-- A counter sale under the shop's price waits for the Manager. His yes moved it out of Checking into
-- Packing for the seconds until the customer pays, and the yard was told "New to pack · they collect"
-- for goods the customer was holding at the counter (#0716). If they left instead, the yard was told to
-- put back what it never took out. Neither is sent for a counter sale now. Nothing else moves.
-- Patched in place, as 0211 and 0212 do. Safe to run again.
--
-- Undo: take "and not counter" out of saved_quotes_ow_a_yard_push, and the counter test out of cancel_order.
-- ---------------------------------------------------------------------
do $mig$
declare
  src text := replace(pg_get_functiondef('public.saved_quotes_ow_a_yard_push()'::regprocedure), chr(13), '');
  a1 text := 'if new.status = ''preparing'' and (tg_op = ''INSERT'' or was in (''draft'', ''awaiting_goods'')) then';
  a2 text := 'if was in (''preparing'', ''pending_delivery'') then';
  b1 text := 'in_yard := q.status in (''preparing'', ''pending_delivery'');';
begin
  if position(replace(a1, ' then', ' and not counter then') in src) = 0 then
    if position(a1 in src) = 0 or position(a2 in src) = 0 or position('counter boolean :=' in src) = 0 then
      raise exception '0221: saved_quotes_ow_a_yard_push is not the shape 0183, 0211 and 0212 left; not changed.';
    end if;
    src := replace(src, a1, replace(a1, ' then', ' and not counter then'));
    execute replace(src, a2, replace(a2, ' then', ' and not counter then'));
  end if;
  src := replace(pg_get_functiondef('public.cancel_order(uuid, bigint, text, text, text)'::regprocedure), chr(13), '');
  if position('''counterSale''' in src) = 0 then
    if position(b1 in src) = 0 then raise exception '0221: cancel_order is not the shape 0177 left; not changed.'; end if;
    execute replace(src, b1, 'in_yard := q.status in (''preparing'', ''pending_delivery'') and coalesce(q.payload ->> ''counter'', '''') <> ''true'' and coalesce(q.payload ->> ''counterSale'', '''') <> ''true'';');
  end if;
end $mig$;
