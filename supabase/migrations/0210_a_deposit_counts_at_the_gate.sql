-- 0210 · A deposit counts as payment at the gate (the line-up, 1 Jan 2027).
--
-- Kevin, 1 Jan 2027: "choose workflows that are less bureaucratic". A customer whose balance is below 0
-- has money with the shop (a deposit: paid over, or kept from a credit note). Until now a cash order of
-- theirs was still "Not paid yet": Sales asked for the money again and the gate held the goods, though the
-- bill, when made, uses the deposit first (ow_invoice_core, 0165). The two rules pulled apart.
--
-- One rule changes, in its one place: ow_money_hold (0159; the gate 0183/0208 and the Store's "Not paid
-- yet" label both read it). An unpaid cash order is not held when the customer's deposit, less what their
-- other orders already out of the yard and not yet billed still owe, covers what this one owes. "Other"
-- is every order of that customer but this one (told apart by payload.createdAt, since the function is
-- given the payload and not the row). Nothing is booked here: the deposit moves onto the bill when the
-- bill is made, as before. Everything else in the function is 0159's, unchanged.
--
-- Tried on the live database in a rolled-back block before applying: over all 80 live orders the old and
-- the new function agree (no deposit is in play on any of them), and on a copy of a test order the cases
-- read: deposit covers it -> not held; no deposit -> held; deposit too small -> held.

create or replace function ow_money_hold(p_shop_id uuid, p_payload jsonb, p_amount_paid numeric)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  p jsonb := coalesce(p_payload, '{}'::jsonb);
  c customers;
  owed numeric;
  dec text := p -> 'creditCheck' ->> 'decision';
  dep numeric := 0;
  others numeric := 0;
begin
  if coalesce(p ->> 'originAgentId', '') <> '' then return null; end if;
  if dec = 'release' then return null; end if;
  if coalesce(p ->> 'customerId', '') <> '' then
    select * into c from customers where shop_id = p_shop_id and id = p ->> 'customerId';
    if found and coalesce(c.credit_limit, 0) > 0 then return null; end if;
    if found then dep := greatest(0, -coalesce(c.debt, 0)); end if;
  end if;
  owed := greatest(0, round(ow_order_total(p_shop_id, p, true)) - coalesce(p_amount_paid, 0));
  if owed <= 0 then return null; end if;
  if dep >= owed then
    select coalesce(sum(greatest(0, round(ow_order_total(q.shop_id, q.payload, true)) - coalesce(q.amount_paid, 0))), 0) into others
      from saved_quotes q
     where q.shop_id = p_shop_id and q.payload ->> 'customerId' = p ->> 'customerId'
       and q.status in ('pending_delivery', 'completed')
       and not coalesce(q.invoiced, false) and not coalesce(q.voided, false)
       and q.payload ->> 'createdAt' is distinct from p ->> 'createdAt';
    if dep - others >= owed then return null; end if;
  end if;
  return jsonb_build_object('owed', owed, 'cash', true, 'decision', dec);
end $$;
revoke all on function ow_money_hold(uuid, jsonb, numeric) from public, anon, authenticated;
