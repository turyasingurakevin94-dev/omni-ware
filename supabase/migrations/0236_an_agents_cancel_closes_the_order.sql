-- 0236 · An agent's cancel closes the order (the line-up B2, 1 Jan 2027).
--
-- Before: a cancel was only a mark on the order. An agent who cancelled before paying left it for the Manager to
-- "close"; a cancel the Manager agreed to was never closed by anything, so the order stayed open with no lines,
-- kept its place on the board and asked the Manager again with an empty ask. The agent was told of no answer.
-- Now, as 0218 does for Sales:
--   * nothing paid: the agent's own cancel closes it at once. Nobody has to agree, nobody is asked.
--   * paid: the Manager's yes closes it, and what was paid is the agent's credit, used on their next order (as the
--     Agent app says before they ask, and use_agent_credit 0109 spends). No cash moves and nothing is booked.
--   * goods bought for it came in, or a buying trip carries it: it stays for the Manager, as cancel_order refuses it too.
-- The yard is told to stop when it was with them, the Buyer as before (0184 P-5). The agent hears every answer.
--
--   saved_quotes_shelf_checked    (0234, 0235) closes it, before it asks whether the order can go on
--   saved_quotes_ow_b_agent_push  (0214) the answer, to the agent
--   saved_quotes_ow_push          (0205) "Nora asks to cancel · #0736"; no push for a cancel that closed itself
-- No rights, no role_tasks, no table. Safe to run twice.
-- Undo: run 0235's saved_quotes_shelf_checked, 0234's patch of saved_quotes_ow_b_agent_push and 0205's saved_quotes_ow_push.
-- ---------------------------------------------------------------------

/** An agent's cancel that nothing stops: theirs while nothing is paid, else once the Manager agreed. */
create or replace function ow_agent_cancel_done(p_shop_id uuid, p_id bigint, p_payload jsonb, p_amount_paid numeric) returns boolean
language sql stable security definer set search_path = public as $$
  select jsonb_typeof(p_payload -> 'agentCancel') = 'object'
     and coalesce(p_payload -> 'agentCancel' ->> 'declined', '') <> 'true'
     and (coalesce(p_payload -> 'agentCancel' ->> 'agreed', '') = 'true'
          or (round(coalesce(p_amount_paid, 0)) = 0 and coalesce(p_payload ->> 'agentPaymentStatus', '') <> 'paid'))
     and not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p_payload -> 'items') = 'array' then p_payload -> 'items' else '[]'::jsonb end) e
                      where jsonb_typeof(e) = 'object' and coalesce(e ->> 'supplierId', '') not in ('', '__stock__') and coalesce(ow_num(e ->> 'receivedQty'), 0) > 0)
     and not exists (select 1 from collection_trips t, jsonb_array_elements(case when jsonb_typeof(t.lines) = 'array' then t.lines else '[]'::jsonb end) l
                      where t.shop_id = p_shop_id and not t.voided and l ->> 'orderId' = p_id::text)
$$;
revoke all on function ow_agent_cancel_done(uuid, bigint, jsonb, numeric) from public, anon, authenticated;

create or replace function saved_quotes_shelf_checked() returns trigger
language plpgsql security definer set search_path = public as $$
declare signed text; r jsonb; now_ms numeric := floor(extract(epoch from clock_timestamp()) * 1000); paid numeric := round(coalesce(new.amount_paid, 0));
begin
  if coalesce(new.payload ->> 'originAgentId', '') = '' or coalesce(new.voided, false) or coalesce(new.invoiced, false) then return new; end if;
  -- 0236: cancelled, and nothing stops it: closed here.
  if new.status in ('draft', 'awaiting_goods', 'preparing') and ow_agent_cancel_done(new.shop_id, new.id, new.payload, paid) then
    new.payload := (new.payload - 'gateHeldMove') || jsonb_build_object(
      'cancelledAt', now_ms, 'cancelledByName', coalesce((select a.name from agents a where a.shop_id = new.shop_id and a.id = new.payload ->> 'originAgentId'), 'The agent'),
      'cancelWhy', left(coalesce(nullif(new.payload -> 'agentCancel' ->> 'reason', ''), 'Cancelled by the agent'), 200), 'stageEnteredAt', now_ms,
      'voidMoney', jsonb_build_object('amount', paid, 'choice', case when paid > 0 then 'credit' end, 'done', true, 'at', now_ms),
      'stageLog', (case when jsonb_typeof(new.payload -> 'stageLog') = 'array' then new.payload -> 'stageLog' else '[]'::jsonb end)
                  || jsonb_build_array(jsonb_build_object('status', 'cancelled', 'at', now_ms, 'by', 'agent')));
    if paid > coalesce(ow_num(new.payload -> 'agentCredit' ->> 'amount'), 0) then
      new.payload := new.payload || jsonb_build_object('agentCredit',
        '{"used": []}'::jsonb || (case when jsonb_typeof(new.payload -> 'agentCredit') = 'object' then new.payload -> 'agentCredit' else '{}'::jsonb end)
        || jsonb_build_object('amount', paid, 'at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')));
    end if;
    new.status := 'cancelled'; new.voided := true;
    return new;
  end if;
  if new.status is distinct from 'draft' then return new; end if;
  -- 0234: every line from our shelf is confirmed as it is sent.
  if ow_all_shelf(new.payload -> 'items') then
    signed := ow_agent_terms(new.payload -> 'items');
    if coalesce(new.payload ->> 'shopConfirmedAt', '') = '' or new.payload ->> 'shopConfirmedTerms' is distinct from signed then
      new.payload := new.payload || jsonb_build_object('shopConfirmedAt', now_ms, 'shopConfirmedTerms', signed);
    end if;
  end if;
  -- 0235: nothing holds it: on it goes. A price or credit hold is kept by whoever's yes brings it (0219), not here.
  r := ow_leave_checking(new.shop_id, new.payload, new.amount_paid);
  if r ->> 'status' in ('preparing', 'awaiting_goods') then new.status := r ->> 'status'; new.payload := r -> 'payload'; end if;
  return new;
end $$;
revoke all on function saved_quotes_shelf_checked() from public, anon, authenticated;

do $mig$
declare src text; a text;
begin
  src := replace(pg_get_functiondef('public.saved_quotes_ow_b_agent_push()'::regprocedure), chr(13), '');
  if position('0236:' in src) = 0 then
    a := 'if coalesce(p ->> ''originAgentId'', '''') = '''' or coalesce(new.voided, false) or coalesce(new.invoiced, false) or new.status = ''cancelled'' then return null; end if;';
    if position(a in src) = 0 then raise exception '0236: saved_quotes_ow_b_agent_push is not the shape 0214 left; not changed.'; end if;
    execute replace(src, a, $new$-- 0236: the shop's answer to what the agent asked, and the yard told to stop.
  if tg_op = 'UPDATE' and coalesce(p ->> 'originAgentId', '') <> '' then
    begin
      select * into ag from agents where shop_id = new.shop_id and id = p ->> 'originAgentId';
      lbl := ow_order_label(new.id);
      ref := jsonb_build_object('table', 'saved_quotes', 'id', new.id, 'agentId', ag.id);
      if coalesce(new.voided, false) and not coalesce(old.voided, false) and jsonb_typeof(p -> 'agentCancel') = 'object' then
        if was in ('preparing', 'pending_delivery') then
          perform ow_push(new.shop_id, 'order.cancelled', 'Cancelled · put it back · ' || lbl, coalesce(ow_first_word(ag.name), 'The agent') || ' cancelled it.',
            null, 'order.pick', null, jsonb_build_object('table', 'saved_quotes', 'id', new.id), 'cancel:' || new.id || ':yard');
        end if;
        if p -> 'agentCancel' ->> 'agreed' = 'true' and ag.user_id is not null then
          perform ow_push(new.shop_id, 'agent.answer', 'Cancelled · ' || lbl,
            case when round(coalesce(new.amount_paid, 0)) > 0 then ow_money(round(new.amount_paid)) || ' is your credit · it pays your next order' else 'The shop agreed' end,
            ag.user_id, null, null, ref, 'agentanswer:' || new.id || ':cancelled');
        end if;
      elsif ag.user_id is not null and o -> 'agentChange' ->> 'state' = 'asked' and p -> 'agentChange' ->> 'state' in ('agreed', 'declined') then
        perform ow_push(new.shop_id, 'agent.answer', case when p -> 'agentChange' ->> 'state' = 'agreed' then 'The shop agreed · ' else 'Kept as it was · ' end || lbl,
          case when p -> 'agentChange' ->> 'state' = 'agreed' then 'Your order is changed' else 'The shop could not change it' end,
          ag.user_id, null, null, ref, 'agentanswer:' || new.id || ':' || coalesce(p -> 'agentChange' ->> 'decidedAt', ''));
      end if;
    exception when others then
      raise notice 'push (agent answer, order %): % (%)', new.id, sqlerrm, sqlstate;
    end;
  end if;
  $new$ || a);
  end if;

  src := replace(pg_get_functiondef('public.saved_quotes_ow_push()'::regprocedure), chr(13), '');
  if position('0236:' in src) = 0 then
    if position('''An agent asks to change an order'',' in src) = 0 or position('if p ? ''agentCancel'' and not o ? ''agentCancel'' and not new.invoiced then' in src) = 0
       or position('client || case when p -> ''agentChange'' ->> ''cancel'' = ''true'' then '' — they ask to cancel it.'' else '' — they ask for fewer.'' end,' in src) = 0 then
      raise exception '0236: saved_quotes_ow_push is not the shape 0205 left; not changed.'; end if;
    src := replace(src, '''An agent asks to change an order'',', E'-- 0236: who, what and which, in the title.\n        coalesce((select ow_first_word(a.name) from agents a where a.shop_id = new.shop_id and a.id = p ->> ''originAgentId''), ''An agent'')\n          || case when p -> ''agentChange'' ->> ''cancel'' = ''true'' then '' asks to cancel · '' else '' asks for fewer · '' end || lbl,');
    src := replace(src, 'client || case when p -> ''agentChange'' ->> ''cancel'' = ''true'' then '' — they ask to cancel it.'' else '' — they ask for fewer.'' end,',
      'ow_money(round(coalesce(new.amount_paid, 0))) || '' paid'',');
    execute replace(src, 'if p ? ''agentCancel'' and not o ? ''agentCancel'' and not new.invoiced then', 'if p ? ''agentCancel'' and not o ? ''agentCancel'' and not new.invoiced and not coalesce(new.voided, false) then');
  end if;
end $mig$;
