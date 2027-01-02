-- 0241: "packed · take the money" says how much (LINEUP Sa-40).
-- The push said "Not paid yet" when 20,000 of 52,470 was already paid. ow_money_hold has worked out what is left;
-- the push now says it: "32,470 to take · leaves when paid". Words only. Safe to run twice.
-- To undo: put the old words back the same way.
do $mig$
declare src text; a text := '''Not paid yet · leaves when paid'',';
  b text := 'to_char((h ->> ''owed'')::numeric, ''FM999,999,999,999'') || '' to take · leaves when paid'',';
begin
  src := replace(pg_get_functiondef('public.saved_quotes_ow_a_yard_push'::regproc), chr(13), '');
  if position(a in src) > 0 then execute replace(src, a, b);
  elsif position(b in src) = 0 then raise exception '0241: saved_quotes_ow_a_yard_push is not the shape expected; not changed.'; end if;
end $mig$;
