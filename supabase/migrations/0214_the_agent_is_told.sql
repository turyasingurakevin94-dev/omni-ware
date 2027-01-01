-- 0214: the agent is told when an order waits on them (the line-up, B1-9, 1 Jan 2027).
--
-- Seen live on #0698 and #0704: the shop confirmed the order and it waited for the agent's money,
-- then it was packed and waited at the gate, and the agent was told of neither. The Store's screen
-- even said "push to agent". Two messages, one for each time the order waits on the agent:
--   agent.pay    the shop confirmed it and it is not paid: packing starts when it is
--   agent.ready  packed, at the gate, theirs to collect, nothing owed
-- push-send reads ref.agentId and sends to agent_push_subscriptions; until that version is deployed
-- the rows reach no phone, as agent.paid (0197) and Sourcing's answers (0194) do today.
--
-- No new right and no new task: an agent is told about their own order only.
--
-- Check after applying:
--   select count(*) from pg_trigger where tgname = 'saved_quotes_ow_b_agent_push';   -- 1
create or replace function saved_quotes_ow_b_agent_push()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  p jsonb := coalesce(new.payload, '{}'::jsonb);
  o jsonb := case when tg_op = 'UPDATE' then coalesce(old.payload, '{}'::jsonb) else '{}'::jsonb end;
  was text := case when tg_op = 'UPDATE' then old.status end;
  lbl text;
  who text;
  unpaid boolean := coalesce(p ->> 'agentPaymentStatus', '') <> 'paid';
  ag agents;
  ref jsonb;
begin
  if coalesce(p ->> 'originAgentId', '') = '' or coalesce(new.voided, false) or coalesce(new.invoiced, false) or new.status = 'cancelled' then return null; end if;
  begin
    select * into ag from agents where shop_id = new.shop_id and id = p ->> 'originAgentId';
    if ag.id is null or ag.user_id is null then return null; end if;
    lbl := ow_order_label(new.id);
    who := ow_short_name(coalesce(nullif(btrim(coalesce(new.client_name, '')), ''), nullif(btrim(coalesce(p -> 'client' ->> 'name', '')), ''), ''));
    ref := jsonb_build_object('table', 'saved_quotes', 'id', new.id, 'agentId', ag.id);

    if new.status = 'draft' and unpaid and coalesce(p ->> 'shopConfirmedAt', '') <> '' and coalesce(o ->> 'shopConfirmedAt', '') = '' then
      perform ow_push(new.shop_id, 'agent.pay', lbl || ' is confirmed · pay the shop', coalesce(nullif(who, '') || ' · ', '') || 'packing starts when it is paid',
        ag.user_id, null, null, ref, 'agentpay:' || new.id || ':' || (p ->> 'shopConfirmedAt'));
    end if;

    if p ->> 'deliveryMode' = 'agent_pickup' and not unpaid
       and ow_ready_to_collect(new.status, p) and (tg_op = 'INSERT' or not ow_ready_to_collect(was, o) or coalesce(o ->> 'agentPaymentStatus', '') <> 'paid') then
      perform ow_push(new.shop_id, 'agent.ready', lbl || ' is ready to collect', coalesce(nullif(who, '') || ' · ', '') || 'at the gate · your code is in the app',
        ag.user_id, null, null, ref, 'agentready:' || new.id || ':' || coalesce(p ->> 'pickingDoneAt', ''));
    end if;
  exception when others then
    -- A message never stops the order it is about.
    raise notice 'push (agent, order %): % (%)', new.id, sqlerrm, sqlstate;
  end;
  return null;
end $$;

drop trigger if exists saved_quotes_ow_b_agent_push on saved_quotes;
create trigger saved_quotes_ow_b_agent_push after insert or update on saved_quotes
  for each row execute function saved_quotes_ow_b_agent_push();
