-- 0208 · The gate lets the ask through (the line-up, C8-1, 31 Dec 2026).
--
-- A packed, unpaid pickup waits at the gate (Ready to collect). The Store's "Ask Charlie · to let it
-- go" writes the ask on the order (store_patch_order, letGoAsk -> creditAsk). The money gate refused
-- that write with "Not paid · cash customer", so the ask never reached the Manager and the Store saw
-- "Not paid yet · it leaves when paid" for the very button that asks.
--
-- Cause: `carried` was NULL, not false, when the order has no carrier (jsonb_typeof of a missing key
-- is NULL). "ready and (completed or (on the road and NULL))" is NULL, "not NULL" is NULL, so the
-- early "nothing is leaving: let it through" was skipped and every Store write on a ready, unpaid
-- pickup fell to the hold. One word changes: `carried` is false when there is no carrier. The rule
-- itself (what counts as leaving, who may pass, what holds) is 0183's, unchanged.

create or replace function saved_quotes_ow_money_gate() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role text;
  h jsonb;
  carried boolean := coalesce(jsonb_typeof(coalesce(new.payload, '{}'::jsonb) -> 'carrier') = 'object', false);
begin
  if not ((old.status = 'preparing' and new.status = 'completed')
       or (old.status = 'preparing' and new.status = 'pending_delivery' and not ow_ready_to_collect(new.status, new.payload))
       or (ow_ready_to_collect(old.status, old.payload) and (new.status = 'completed' or (new.status = 'pending_delivery' and carried)))) then
    return new;
  end if;
  if coalesce(new.voided, false) or coalesce(new.invoiced, false) then return new; end if;
  select m.role into v_role from shop_members m where m.shop_id = new.shop_id and m.user_id = auth.uid() limit 1;
  if v_role is null or v_role not in ('store', 'staff') or has_task(new.shop_id, 'credit.release') then return new; end if;
  begin
    h := ow_money_hold(new.shop_id, new.payload, new.amount_paid);
  exception when others then
    raise notice 'money gate (order %): % (%)', new.id, sqlerrm, sqlstate;
    return new;
  end;
  if h is not null then
    raise exception 'Not paid · cash customer. The Manager decides whether it goes on credit.' using errcode = '42501', hint = 'OWCSH';
  end if;
  return new;
end $$;
