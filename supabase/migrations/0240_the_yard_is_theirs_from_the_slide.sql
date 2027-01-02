-- 0240: passing the yard has no second tap (LINEUP St-44).
-- The Store app no longer draws "I've got it": the jobs move when the yard is passed, and the tap changed nothing.
-- The push that told the colleague to tap it stops saying so. Nothing else in store_asks_ow_push changes.
do $mig$
declare src text; a text := ' || '' Tap "I''''ve got it".'',';
begin
  src := replace(pg_get_functiondef('public.store_asks_ow_push()'::regprocedure), chr(13), '');
  if position(a in src) > 0 then execute replace(src, a, ',');
  elsif position('Tap "I' in src) > 0 then raise exception '0240: store_asks_ow_push is not the shape expected; not changed.'; end if;
end $mig$;
