-- 0219 · A supplier's plain yes ("have all") moves the order on by itself
-- (the line-up B1-10, 1 Jan 2027; Kevin: "yes"; docs/decision-rights.md).
--
-- Before: the answer waited in supplier_answers until the Buyer's app was next opened and
-- folded it in (write.ts foldAnswers), up to three hours on one agent order. Now the yes is
-- written on the order as it arrives, and the order leaves Checking when nothing else holds it.
-- The one gate stays ow_gate_reason (0174): every supplier's yes on the lines as they stand, a
-- price or credit the Manager decides, a line nobody is buying, an agent who pays first. A price
-- or credit hold is kept on the order (gateHeldMove, 0119) and released by the Manager's answer.
--
-- Only a plain yes. "Short", "none" and a new price stay the Buyer's choice, as before. The
-- Buyer's app folding the same answer later finds it heard and writes nothing.
-- What is written is what src/core/buyer/supabase/order.ts setConfirm and leaveDraft write;
-- test/supplier-yes-db.test.js holds the two against each other. Safe to run again.
--
-- Undo: drop trigger supplier_answers_ow_yes on supplier_answers; drop function supplier_answers_ow_yes();
-- ---------------------------------------------------------------------

create or replace function supplier_answers_ow_yes()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  q saved_quotes%rowtype;
  p jsonb;
  items jsonb;
  rec jsonb;
  at_ms numeric := floor(extract(epoch from new.at) * 1000);
  now_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000);
  signed text;
  target text;
  why text;
begin
  if new.state <> 'confirmed' then return null; end if;
  select * into q from saved_quotes where shop_id = new.shop_id and id = new.order_id for update;
  if not found or coalesce(q.voided, false) or q.status <> 'draft' then return null; end if;
  p := coalesce(q.payload, '{}'::jsonb);
  items := case when jsonb_typeof(p -> 'items') = 'array' then p -> 'items' else '[]'::jsonb end;
  rec := case when jsonb_typeof(p -> 'supplierConfirms' -> new.supplier_id) = 'object' then p -> 'supplierConfirms' -> new.supplier_id else '{}'::jsonb end;
  -- It answers the lines as they stand, and nothing newer was heard.
  if new.terms = '' or new.terms is distinct from ow_supplier_terms(items, new.supplier_id)
     or greatest(coalesce(ow_num(rec ->> 'at'), 0), coalesce(ow_num(rec ->> 'heard'), 0)) >= at_ms then return null; end if;

  p := p || jsonb_build_object('supplierConfirms', (case when jsonb_typeof(p -> 'supplierConfirms') = 'object' then p -> 'supplierConfirms' else '{}'::jsonb end)
    || jsonb_build_object(new.supplier_id, jsonb_build_object('state', 'confirmed', 'at', at_ms, 'askedAt', rec -> 'askedAt', 'terms', new.terms,
         'note', 'Said have all' || case when new.note <> '' then ': “' || new.note || '”' else '' end, 'by', 'supplier', 'short', null)));

  -- An agent's order with every line ours or said yes to: the shop has checked it, so the agent can pay.
  if coalesce(p ->> 'originAgentId', '') <> '' and jsonb_array_length(items) > 0
     and not exists (select 1 from jsonb_array_elements(items) e where coalesce(e ->> 'supplierId', '') <> '__stock__'
                       and (coalesce(e ->> 'supplierId', '') = '' or p -> 'supplierConfirms' -> (e ->> 'supplierId') ->> 'state' is distinct from 'confirmed'
                            or p -> 'supplierConfirms' -> (e ->> 'supplierId') ->> 'terms' is distinct from ow_supplier_terms(items, e ->> 'supplierId'))) then
    select string_agg(coalesce(e ->> 'productId', '') || ':' || coalesce(e ->> 'variantIdx', '') || ':' || trim_scale(coalesce(ow_num(e ->> 'qty'), 0))::text
             || ':' || floor(coalesce(ow_num(e ->> 'sellPrice'), 0) + 0.5)::text, '|' order by n) into signed from jsonb_array_elements(items) with ordinality x(e, n);
    if coalesce(p ->> 'shopConfirmedAt', '') = '' or p ->> 'shopConfirmedTerms' is distinct from signed then
      p := p || jsonb_build_object('shopConfirmedAt', now_ms, 'shopConfirmedTerms', signed);
    end if;
  end if;

  -- Out of Checking: to Buying while goods are to come, else straight to Packing.
  why := ow_gate_reason(new.shop_id, p, q.amount_paid);
  if coalesce(why, '') in ('', 'price', 'credit')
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

  update saved_quotes set payload = p, status = coalesce(target, status) where shop_id = q.shop_id and id = q.id;
  return null;
exception when others then
  -- The answer itself is kept whatever happens here: the Buyer's app folds it when next opened, as before.
  raise notice 'supplier yes (order %): % (%)', new.order_id, sqlerrm, sqlstate;
  return null;
end $$;
revoke all on function supplier_answers_ow_yes() from public, anon, authenticated;

drop trigger if exists supplier_answers_ow_yes on supplier_answers;
create trigger supplier_answers_ow_yes after insert on supplier_answers
  for each row execute function supplier_answers_ow_yes();
