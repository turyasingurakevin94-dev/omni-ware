-- 0232 · A merge keeps both phones (the line-up Cu-1, 1 Jan 2027).
--
-- Before: merging two records of one customer kept the phone of the record that stays and dropped the
-- other's, so a call or a WhatsApp from it came from a stranger again. Now the other number goes in
-- phone2 (Sales finds a customer by either), when that is free and it is another number; and the place
-- is kept when the one that stays has none. Patched in place. Safe to run again.
--
-- Undo: run merge_customers' patch the other way (the two lines after "phone =" go).
-- ---------------------------------------------------------------------
do $mig$
declare
  src text := replace(pg_get_functiondef('public.merge_customers(uuid, text, text)'::regprocedure), chr(13), '');
  a text := 'phone = coalesce(nullif(btrim(coalesce(phone, '''')), ''''), d.phone)';
begin
  if position('0232' in src) > 0 then return; end if;
  if position(a in src) = 0 then raise exception '0232: merge_customers is not the shape expected; not changed.'; end if;
  execute replace(src, a, a || ',
         -- 0232: the other number is theirs too.
         phone2 = coalesce(nullif(btrim(coalesce(phone2, '''')), ''''), (
           select x from unnest(array[d.phone, d.phone2]) x
            where length(regexp_replace(coalesce(x, ''''), ''[^0-9]'', '''', ''g'')) >= 9
              and right(regexp_replace(x, ''[^0-9]'', '''', ''g''), 9) <> right(regexp_replace(coalesce(nullif(btrim(coalesce(k.phone, '''')), ''''), d.phone, ''''), ''[^0-9]'', '''', ''g''), 9) limit 1)),
         location = coalesce(nullif(btrim(coalesce(location, '''')), ''''), d.location)');
end $mig$;
