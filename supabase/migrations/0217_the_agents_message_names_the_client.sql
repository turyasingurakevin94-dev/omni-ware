-- 0217: the agent's messages (0214) name the agent's own client.
-- Seen live on #0706: "#0706 is confirmed · pay the shop — (the agent's own name)". On an agent's
-- order the shop's client is the agent; their client is payload.agentClientId, in agent_clients.
do $do$
declare
  src text := pg_get_functiondef('saved_quotes_ow_b_agent_push()'::regprocedure);
  was text := $w$who := ow_short_name(coalesce(nullif(btrim(coalesce(new.client_name, '')), ''), nullif(btrim(coalesce(p -> 'client' ->> 'name', '')), ''), ''));$w$;
  now_is text := $n$-- 0217: on an agent's order the shop's client is the agent; the agent's own client is agentClientId.
    select ow_short_name(coalesce(c.name, '')) into who from agent_clients c where c.shop_id = new.shop_id and c.agent_id = ag.id and c.id::text = p ->> 'agentClientId';$n$;
begin
  if position('0217' in src) > 0 then return; end if;
  if position(was in src) = 0 then raise exception '0217: the function is not the shape 0214 left; not changed.'; end if;
  execute replace(src, was, now_is);
end $do$;
