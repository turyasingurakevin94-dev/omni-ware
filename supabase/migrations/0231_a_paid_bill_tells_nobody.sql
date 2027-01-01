-- 0231 · A bill already paid in full tells nobody (the line-up, 1 Jan 2027; LINEUP D8, X-11).
--
-- The hourly run billed a walk-in's order that was paid at the gate, and Accounts was pushed "Bill to send ·
-- Walk-in 360,000", the salesperson "Your order is invoiced … paid". Nobody has anything to do: Accounts' own list
-- leaves a paid bill out (src/core/accounts/needs.ts toSend; Kevin, 1 Jan 2027: less bureaucracy). 0197 said it for
-- a counter sale only; it now holds for every bill with nothing left to pay. A bill that still owes is told as before.
--
-- saved_quotes_ow_push4 is patched in place. No rights, no role_tasks. Safe to run twice.
-- To undo: run 0197's saved_quotes_ow_push4.

do $mig$
declare
  src text := replace(pg_get_functiondef('public.saved_quotes_ow_push4()'::regprocedure), chr(13), '');
  a1 text := E'if (coalesce(new.payload ->> ''counter'', '''') = ''true'' or coalesce(new.payload ->> ''counterSale'', '''') = ''true'') and coalesce(new.amount_paid, 0) >= total then return null; end if;';
begin
  if position('0231:' in src) > 0 then return; end if;
  if position(a1 in src) = 0 then raise exception '0231: saved_quotes_ow_push4 is not the shape 0197 left; not changed.'; end if;
  execute replace(src, a1, E'-- 0231: nor does any bill already paid in full.\n  if coalesce(new.amount_paid, 0) >= total then return null; end if;');
end $mig$;
