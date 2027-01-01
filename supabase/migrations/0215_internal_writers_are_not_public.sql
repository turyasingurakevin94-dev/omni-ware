-- 0215: functions only the database itself calls are not open to the outside.
--
-- Found reading every money write for a once-only key (the line-up, 1 Jan 2027). Five functions that
-- other database functions call wrote with the owner's rights, checked nobody's right, and could be
-- called by anyone with the site's public key. The worst, ow_accounts_cash, puts a line in any
-- shop's cash book. Every one of their callers is itself SECURITY DEFINER and checks the right
-- first, so they go on working; the apps call none of the five.
--
-- Check after applying (all false):
--   select p.proname, has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')
--     from pg_proc p where p.proname in ('ow_accounts_cash', 'ow_accounts_log', 'ow_reserve_row_ids', 'sourcing_take_dropped_lines', 'sourcing_take_waiting_lines');
do $do$
declare f record;
begin
  for f in select p.oid::regprocedure::text as sig from pg_proc p
            where p.pronamespace = 'public'::regnamespace
              and p.proname in ('ow_accounts_cash', 'ow_accounts_log', 'ow_reserve_row_ids', 'sourcing_take_dropped_lines', 'sourcing_take_waiting_lines') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $do$;
