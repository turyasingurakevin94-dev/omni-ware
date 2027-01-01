-- 0237 · Three pushes say it plainly (the line-up St-39 and St-43, 1 Jan 2027).
--
--   order.ready   "#0738 ready to collect · at the gate" (it ended "· code 0738": the order number again, and the
--                 gate asks for no code any more)
--   agent.ready   "at the gate · show your order" (was "your code is in the app")
--   store.closed  "Jeff closed the yard · 24 out." with what stays packed counted; it printed "[] carried over"
-- Words only. No rights, no role_tasks, no table. Safe to run twice.
-- Undo: run the patches the other way.
-- ---------------------------------------------------------------------
do $mig$
declare
  src text;
  a text;
begin
  src := replace(pg_get_functiondef('public.saved_quotes_ow_a_yard_push()'::regprocedure), chr(13), '');
  a := ''' ready to collect · at the gate · code '' || lpad(new.id::text, 4, ''0'')';
  if position(a in src) > 0 then execute replace(src, a, ''' ready to collect · at the gate''');
  elsif position(''' ready to collect · at the gate''' in src) = 0 then raise exception '0237: saved_quotes_ow_a_yard_push is not the shape expected; not changed.'; end if;

  src := replace(pg_get_functiondef('public.saved_quotes_ow_b_agent_push()'::regprocedure), chr(13), '');
  if position('at the gate · your code is in the app' in src) > 0 then execute replace(src, 'at the gate · your code is in the app', 'at the gate · show your order');
  elsif position('at the gate · show your order' in src) = 0 then raise exception '0237: saved_quotes_ow_b_agent_push is not the shape expected; not changed.'; end if;

  src := replace(pg_get_functiondef('public.store_asks_ow_push()'::regprocedure), chr(13), '');
  a := ''' out · '' || coalesce(p ->> ''carries'', ''0'') || '' carried over.''';
  if position(a in src) > 0 then
    execute replace(src, a, ''' out'' || case coalesce(jsonb_array_length(case when jsonb_typeof(p -> ''carries'') = ''array'' then p -> ''carries'' end), 0)
            when 0 then ''.'' else '' · '' || jsonb_array_length(p -> ''carries'') || '' packed for tomorrow.'' end');
  elsif position('packed for tomorrow' in src) = 0 then raise exception '0237: store_asks_ow_push is not the shape expected; not changed.'; end if;
end $mig$;
