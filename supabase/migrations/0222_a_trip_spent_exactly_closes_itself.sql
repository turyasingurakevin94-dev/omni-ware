-- 0222 · A trip that spent exactly what it was given closes itself (the line-up Ac-8;
-- Kevin, 1 Jan 2027: "yes it should close itself").
--
-- Before: Accounts was told "Sam is back · 0 cash back" and had to count 0 before the cash was
-- booked as spent. Now, when every stop of the round is back and the cash paid is the cash given to
-- the shilling, the database counts it with the one function that counts (trip_cash_count), in
-- nobody's name, and Accounts is not asked. Anything over or under is counted by Accounts as before,
-- and so is any trip on a day that is closed. Patched in place. Safe to run again.
--
-- Undo: drop trigger collection_trips_ow_z_settle on collection_trips. The patches do nothing without it
-- but for the message: take "and given is distinct from paid" out of collection_trips_ow_push.
-- ---------------------------------------------------------------------
do $mig$
declare
  src text := replace(pg_get_functiondef('public.trip_cash_count(uuid, text[], numeric, boolean, text)'::regprocedure), chr(13), '');
  a text := 'if uid is null or not (is_shop_admin(p_shop_id) or has_task(p_shop_id, ''trip.cash'')) then';
  g text := 'if new.cash_count is distinct from old.cash_count and not has_task(new.shop_id, ''trip.cash'') then';
  b text := 'if coalesce(given, 0) + coalesce(paid, 0) > 0 and not exists (';
begin
  if position('ow.trip_settles' in src) = 0 then
    if position(a in src) = 0 then raise exception '0222: trip_cash_count is not the shape 0197 left; not changed.'; end if;
    -- Only collection_trips_ow_settle below says so, for its own one call.
    execute replace(src, a, 'if coalesce(current_setting(''ow.trip_settles'', true), '''') <> ''on'' and (uid is null or not (is_shop_admin(p_shop_id) or has_task(p_shop_id, ''trip.cash''))) then');
  end if;
  src := replace(pg_get_functiondef('public.collection_trips_ow_push()'::regprocedure), chr(13), '');
  if position('given is distinct from paid' in src) = 0 then
    if position(b in src) = 0 then raise exception '0222: collection_trips_ow_push is not the shape 0197 left; not changed.'; end if;
    execute replace(src, b, 'if coalesce(given, 0) + coalesce(paid, 0) > 0 and given is distinct from paid and not exists (');
  end if;
  src := replace(pg_get_functiondef('public.collection_trips_cash_guard()'::regprocedure), chr(13), '');
  if position('ow.trip_settles' in src) = 0 then
    if position(g in src) = 0 then raise exception '0222: collection_trips_cash_guard is not the shape 0123 left; not changed.'; end if;
    execute replace(src, g, replace(g, ' then', ' and coalesce(current_setting(''ow.trip_settles'', true), '''') <> ''on'' then'));
  end if;
end $mig$;

create or replace function collection_trips_ow_settle() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rnd text := ow_trip_round(new.id);
  ids text[];
  given numeric;
  paid numeric;
  saved jsonb;
begin
  if new.cash_count is not null or coalesce(new.cash_given, 0) <= 0 or not ow_trip_is_cash(new) then return null; end if;
  if exists (select 1 from collection_trips c where c.shop_id = new.shop_id and ow_trip_round(c.id) = rnd and not coalesce(c.voided, false)
               and coalesce(c.cash_given, 0) > 0 and (c.status not in ('collected', 'confirmed') or c.cash_count is not null)) then return null; end if;
  select array_agg(c.id order by c.collected_at, c.id), sum(coalesce(c.cash_given, 0)), sum(ow_trip_paid(c)) into ids, given, paid
    from collection_trips c where c.shop_id = new.shop_id and ow_trip_round(c.id) = rnd and ow_trip_is_cash(c);
  if given is distinct from paid then return null; end if;
  begin
    saved := ow_system_begin();
    perform set_config('ow.trip_settles', 'on', true);
    perform trip_cash_count(new.shop_id, ids, 0);
    perform set_config('ow.trip_settles', '', true);
    perform ow_system_end(saved);
  exception when others then
    -- Not settled (a closed day, say): it waits for Accounts to count, as before. The block's own settings are undone with it.
    raise notice 'trip settle (%): % (%)', new.id, sqlerrm, sqlstate;
  end;
  return null;
end $$;
revoke all on function collection_trips_ow_settle() from public, anon, authenticated;
create or replace trigger collection_trips_ow_z_settle after update on collection_trips
  for each row execute function collection_trips_ow_settle();
