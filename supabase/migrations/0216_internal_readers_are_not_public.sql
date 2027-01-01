-- 0216: helpers only the database itself calls do not read for outsiders (0215's other half).
--
-- The second look of 1 Jan 2027: every function that writes checks the caller's right. Five helpers
-- that only read did not, and were open: ow_cash_rows gave any shop's cash lines by number, and
-- ow_staff_name_of a login's name or email. Every caller is SECURITY DEFINER; no app, policy or view
-- uses them. Left open on purpose: ow_oldest_debt_days (ow_gate_reason runs as the caller and needs
-- it; signed-in people only).
--
-- The cause: the project grants every new function in public to anon and authenticated by default,
-- so "revoke ... from public" alone (0141) closes nothing. A helper is revoked from all three.
--
-- Check after applying (no rows):
--   select proname from pg_proc p where proname in ('ow_cash_rows', 'ow_staff_name_of', 'ow_staff_user', 'cash_day_is_closed', 'ow_held_gone')
--      and (has_function_privilege('anon', oid, 'execute') or has_function_privilege('authenticated', oid, 'execute'));
do $do$
declare f record;
begin
  for f in select p.oid::regprocedure::text as sig from pg_proc p
            where p.pronamespace = 'public'::regnamespace
              and p.proname in ('ow_cash_rows', 'ow_staff_name_of', 'ow_staff_user', 'cash_day_is_closed', 'ow_held_gone') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $do$;
