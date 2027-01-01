-- 0225 · A delivery that could not be made comes home (the line-up E-2, 1 Jan 2027).
--
-- "Can't deliver" marked an order as coming back (0183, payload.comingBack) and there it stayed for good: nothing
-- in any app could say the goods were back, so they could not go out again and could not be put away (#0722).
-- Now the yard says "It's back": the order goes from On the road to Packing, packed as it was, with no carrier, and
-- waits for the next truck; comingBack.home keeps when. It is the one step back the yard may take, and only on an
-- order it said was coming back. Loading it again forgets the old try. No money and no stock moves.
-- Patched in place, as 0221 does. Safe to run again.
--
-- Undo: run 0183's store_patch_order and 0178's saved_quotes_stage_move again.
-- ---------------------------------------------------------------------
do $mig$
declare
  src text := replace(pg_get_functiondef('public.store_patch_order(uuid, bigint, jsonb, text, jsonb, jsonb)'::regprocedure), chr(13), '');
  a1 text := '(q.status = ''pending_delivery'' and p_status = ''completed'')) then';
  a2 text := '  -- A line''s pick fields, merged into that line (found by lineId, else by index).';
  b1 text := '  -- 0178: the yard''s own moves, by whom store_patch_order (0164) lets make them: a Store or a staff (worker) login.';
begin
  if position('0225' in src) = 0 then
    if position(a1 in src) = 0 or position(a2 in src) = 0 then raise exception '0225: store_patch_order is not the shape 0183 left; not changed.'; end if;
    src := replace(src, a1, '(q.status = ''pending_delivery'' and p_status = ''completed'')
            or (q.status = ''pending_delivery'' and p_status = ''preparing'' and coalesce(jsonb_typeof(q.payload -> ''comingBack''), '''') = ''object'')) then');
    execute replace(src, a2, '  -- 0225: back in the yard, no carrier holds it and the time is the server''s; loaded again, the old try is over.
  if q.status = ''pending_delivery'' and p_status = ''preparing'' then
    p := jsonb_set((p - ''carrier'' - ''assignedDeliveryId'') || jsonb_build_object(''comingBack'', q.payload -> ''comingBack''),
                   ''{comingBack,home}'', to_jsonb((extract(epoch from now()) * 1000)::bigint));
  elsif q.status = ''preparing'' and p_status = ''pending_delivery'' then
    p := p - ''comingBack'';
  end if;
' || a2);
  end if;
  src := replace(pg_get_functiondef('public.saved_quotes_stage_move()'::regprocedure), chr(13), '');
  if position('0225' in src) = 0 then
    if position(b1 in src) = 0 then raise exception '0225: saved_quotes_stage_move is not the shape 0178 left; not changed.'; end if;
    execute replace(src, b1, '  -- 0225: a delivery the yard could not make is back in the yard.
  if tg_op = ''UPDATE'' and was = ''pending_delivery'' and new.status = ''preparing'' and jsonb_typeof(old.payload -> ''comingBack'') = ''object''
     and jsonb_typeof(new.payload -> ''carrier'') is distinct from ''object''
     and exists (select 1 from shop_members m where m.shop_id = new.shop_id and m.user_id = auth.uid() and m.role in (''store'', ''staff'')) then
    return new;
  end if;
' || b1);
  end if;
end $mig$;
