-- 0243: the push for a return says "owes" only when the client owes (LINEUP E-4, walk 6 on #0776, 2 Jan 2027).
-- A client with a deposit read "owes -17,490 → 0". Now it stops at the amount and the reason. The words only: no money moves.
-- Safe to run twice. CHECK AFTERWARDS: select prosrc like '%debt > 0%' from pg_proc where proname = 'ow_invoice_ask_words'; → true.
-- ROLLBACK: run ow_invoice_ask_words again from 0184.
create or replace function ow_invoice_ask_words(a invoice_asks) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  q saved_quotes%rowtype;
  debt numeric;
  ls jsonb := case when jsonb_typeof(a.lines) = 'array' then a.lines else '[]'::jsonb end;
  what text;
  why text := nullif(btrim(coalesce(a.reason, '')), '');
  b text;
  off numeric;
begin
  select * into q from saved_quotes where shop_id = a.shop_id and id = a.quote_id;
  if a.kind = 'void' then
    b := coalesce(nullif(btrim(coalesce(q.client_name, '')), '') || ' · ', '') || coalesce(ow_money(a.amount), '0')
      || coalesce(' · ' || lower(why), '')
      || case when coalesce(q.amount_paid, 0) > 0 then ' · ' || ow_money(q.amount_paid) || ' paid' else ' · nothing paid' end;
  else
    select c.debt into debt from customers c where c.shop_id = a.shop_id and c.id = coalesce(a.customer_id, q.payload ->> 'customerId');
    what := case when jsonb_array_length(ls) = 0 then null
                 when jsonb_array_length(ls) = 1 and nullif(btrim(coalesce(ls -> 0 ->> 'name', '')), '') is not null
                   then trim_scale(coalesce(ow_num(ls -> 0 ->> 'qty'), 0))::text || ' ' || btrim(ls -> 0 ->> 'name')
                 else ow_qty_words(ls, 'qty') end
         || case when exists (select 1 from jsonb_array_elements(ls) e where e ->> 'condition' = 'damaged') then ' damaged' else '' end;
    -- What the books will take off: the goods and their share of the credit charge (§15, Kevin 24 Dec 2026).
    off := coalesce(a.amount, 0) + ow_credit_charge_share(q.payload, a.amount);
    b := coalesce(what || ' · ', '') || '−' || ow_money(off)
      || case when debt > 0 then ' · owes ' || ow_money(debt) || ' → ' || ow_money(greatest(0, debt - off)) else '' end
      || coalesce(' — ' || why, '');
  end if;
  return jsonb_build_object(
    'title', coalesce(nullif(split_part(btrim(coalesce(a.asked_by_name, '')), ' ', 1), ''), ow_name_of(a.shop_id, a.asked_by))
      || case when a.kind = 'void' then ' · Void asked · ' else ' · Return asked · ' end || ow_order_label(a.quote_id),
    'body', b);
end $$;
revoke all on function ow_invoice_ask_words(invoice_asks) from public, anon, authenticated;
