-- 0235 · An agent's order leaves Checking by itself when nothing holds it (the line-up G7, 1 Jan 2027).
--
-- Before: the agent paid at the counter, their phone said "Packing starts now", and the order stayed in Checking.
-- It moved only on a supplier's yes (0219) or in the Buyer's app, and neither happens when the money comes last.
-- Now any write to an agent's order in Checking asks the one gate (ow_gate_reason, 0174): every line ours or said
-- yes to, paid first where the agent pays first, no price or credit for the Manager, no change or cancel asked.
-- Nothing in the way: to Buying while goods are to come, else straight to Packing, and the yard is told as always.
--
--   ow_leave_checking(shop, payload, paid)  where 0219 decided the move: taken out whole, now read by both
--   saved_quotes_shelf_checked (0234)       signs the shelf's lines, then asks it
-- No rights, no role_tasks, no table. Books nothing. Safe to run twice.
-- Undo: run 0234's saved_quotes_shelf_checked and 0219's supplier_answers_ow_yes, then drop function ow_leave_checking.
-- ---------------------------------------------------------------------

create or replace function ow_leave_checking(p_shop_id uuid, p_payload jsonb, p_amount_paid numeric) returns jsonb
language plpgsql set search_path = public as $$
declare
  p jsonb := p_payload;
  items jsonb := case when jsonb_typeof(p -> 'items') = 'array' then p -> 'items' else '[]'::jsonb end;
  now_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  target text;
  why text := ow_gate_reason(p_shop_id, p, p_amount_paid);
begin
  if coalesce(why, '') in ('', 'price', 'credit') and jsonb_array_length(items) > 0
     -- The agent asked for fewer or to cancel, and nobody has answered.
     and jsonb_typeof(p -> 'agentCancel') is distinct from 'object'
     and not (p -> 'agentChange' ->> 'state' is not distinct from 'asked' and exists (select 1 from jsonb_array_elements(
           case when jsonb_typeof(p -> 'agentChange' -> 'lines') = 'array' then p -> 'agentChange' -> 'lines' else '[]'::jsonb end) l where coalesce(l ->> 'decision', '') = ''))
     -- A price to be decided that does not say who set it: the gate cannot judge it, so it stays.
     and not exists (select 1 from jsonb_array_elements(items) e where e ->> 'priceNote' in ('under', 'nomargin', 'nocost')
                       and coalesce(e -> 'priceReview' ->> 'state', '') = '' and coalesce(e ->> 'priceBy', '') = '') then
    target := case when exists (select 1 from jsonb_array_elements(items) e where (coalesce(e ->> 'supplierId', '') = '' and coalesce(e ->> 'clientWaits', '') not in ('', 'false', '0'))
                     or (coalesce(e ->> 'supplierId', '') not in ('', '__stock__') and not (coalesce(e ->> 'receivedAt', '') <> '' and coalesce(ow_num(e ->> 'receivedQty'), 0) > 0)))
              then 'awaiting_goods' else 'preparing' end;
    if why is null then
      p := (p - 'gateHeldMove') || jsonb_build_object('stageEnteredAt', now_ms, 'stageLog',
        (case when jsonb_typeof(p -> 'stageLog') = 'array' then p -> 'stageLog' else '[]'::jsonb end) || jsonb_build_array(jsonb_build_object('status', target, 'at', now_ms, 'auto', true)));
    else
      p := p || jsonb_build_object('gateHeldMove', jsonb_build_object('to', target, 'at', now_ms, 'by', null, 'why', why, 'terms', ow_gate_terms(p)));
      target := 'draft';
    end if;
  end if;
  return jsonb_build_object('status', target, 'payload', p);
end $$;
revoke all on function ow_leave_checking(uuid, jsonb, numeric) from public, anon, authenticated;

-- security definer, as 0219's was: the gate reads the shop's settings and agents, whoever's write this is.
create or replace function saved_quotes_shelf_checked() returns trigger
language plpgsql security definer set search_path = public as $$
declare signed text; r jsonb;
begin
  if new.status is distinct from 'draft' or coalesce(new.voided, false) or coalesce(new.payload ->> 'originAgentId', '') = '' then return new; end if;
  -- 0234: every line from our shelf is confirmed as it is sent.
  if ow_all_shelf(new.payload -> 'items') then
    signed := ow_agent_terms(new.payload -> 'items');
    if coalesce(new.payload ->> 'shopConfirmedAt', '') = '' or new.payload ->> 'shopConfirmedTerms' is distinct from signed then
      new.payload := new.payload || jsonb_build_object('shopConfirmedAt', floor(extract(epoch from clock_timestamp()) * 1000), 'shopConfirmedTerms', signed);
    end if;
  end if;
  -- 0235: nothing holds it: on it goes. A price or credit hold is kept by whoever's yes brings it (0219), not here.
  r := ow_leave_checking(new.shop_id, new.payload, new.amount_paid);
  if r ->> 'status' in ('preparing', 'awaiting_goods') then new.status := r ->> 'status'; new.payload := r -> 'payload'; end if;
  return new;
end $$;
revoke all on function saved_quotes_shelf_checked() from public, anon, authenticated;

do $mig$
declare src text := replace(pg_get_functiondef('public.supplier_answers_ow_yes()'::regprocedure), chr(13), ''); i int; j int;
begin
  if position('ow_leave_checking' in src) > 0 then return; end if;
  i := position('why := ow_gate_reason(new.shop_id, p, q.amount_paid);' in src);
  j := position('update saved_quotes set payload = p, status = coalesce(target, status)' in src);
  if i = 0 or j < i then raise exception '0235: supplier_answers_ow_yes is not the shape 0219 left; not changed.'; end if;
  execute left(src, i - 1) || E'rec := ow_leave_checking(new.shop_id, p, q.amount_paid);\n  p := rec -> ''payload''; target := rec ->> ''status'';\n\n  ' || substr(src, j);
end $mig$;
