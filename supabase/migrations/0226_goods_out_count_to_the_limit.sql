-- 0226 · Goods that left on credit count toward the customer's limit (Kevin, 1 Jan 2027, 14:15: "yes").
--
-- The limit was compared with what is billed. Goods are billed up to 24 hours after they leave, so a customer with
-- 500,000 could carry away 524,700 and still be let to order as if they owed 22,000 (#0718). Now the unpaid part of
-- each of their orders that has left the yard and is not billed yet is counted too. An order that waits at the gate
-- has not left. An order fully paid is not credit, and no longer waits for the Manager's word on it.
-- The Manager still decides: this only changes when he is asked. No money moves. Patched in place. Safe to run again.
--
-- Undo: run 0174's ow_gate_reason again, then drop function ow_out_on_credit(uuid, text, text).
-- ---------------------------------------------------------------------
create or replace function ow_out_on_credit(p_shop_id uuid, p_customer text, p_not_created text) returns numeric
language sql stable set search_path = public as $$
  select coalesce(sum(greatest(0, round(ow_order_total(q.shop_id, q.payload, true)) - coalesce(q.amount_paid, 0))), 0)
    from saved_quotes q
   where q.shop_id = p_shop_id and q.payload ->> 'customerId' = p_customer
     and q.status in ('pending_delivery', 'completed') and not ow_ready_to_collect(q.status, q.payload)
     and not coalesce(q.invoiced, false) and not coalesce(q.voided, false)
     and q.payload ->> 'createdAt' is distinct from p_not_created
$$;
revoke all on function ow_out_on_credit(uuid, text, text) from public, anon;
grant execute on function ow_out_on_credit(uuid, text, text) to authenticated;

do $mig$
declare
  src text := replace(pg_get_functiondef('public.ow_gate_reason(uuid, jsonb, numeric)'::regprocedure), chr(13), '');
  a1 text := 'if coalesce(c.debt, 0) + amt > c.credit_limit and undecided then return ''credit''; end if;';
begin
  if position('ow_out_on_credit' in src) = 0 then
    if position(a1 in src) = 0 then raise exception '0226: ow_gate_reason is not the shape 0174 left; not changed.'; end if;
    execute replace(src, a1, '-- 0226: with what has left the yard and is not billed yet; an order that is paid asks for no credit.
        if amt > 0 and undecided and coalesce(c.debt, 0) + ow_out_on_credit(p_shop_id, c.id, p_payload ->> ''createdAt'') + amt > c.credit_limit then return ''credit''; end if;');
  end if;
end $mig$;
