-- 0230 · The same return sent twice is one return (the line-up, 1 Jan 2027; LINEUP E-3).
--
-- At the door the driver can now say what stays on the truck; the phone marks the order delivered and sends what
-- stayed as a return (store_return_ask). With a weak signal the answer can be lost after it was written, and the
-- phone sends it again: 1 of 2 rolls back became two asks for 1 roll each. Now an ask by the same person, on the
-- same order, for the same lines and quantities, still waiting for the Manager, is given back as it is.
--
-- store_return_ask is patched in place. No rights, no role_tasks, no record changed. Safe to run twice.
-- To undo: run 0164's store_return_ask, then 0227.

do $mig$
declare
  src text := replace(pg_get_functiondef('public.store_return_ask(uuid, bigint, jsonb, text, text)'::regprocedure), chr(13), '');
  a1 text := E'  -- 0227: the Sales ask this check answers.';
begin
  if position('0230:' in src) > 0 then return; end if;
  if position(a1 in src) = 0 then raise exception '0230: store_return_ask is not the shape 0227 left; not changed.'; end if;
  execute replace(src, a1, E'  -- 0230: sent again after a lost answer: the one that waits already.\n'
    || E'  select a.id into new_id from invoice_asks a\n'
    || E'   where a.shop_id = p_shop and a.quote_id = p_order and a.kind = ''credit'' and a.status = ''sent'' and a.asked_by = auth.uid()\n'
    || E'     and (select array_agg((e ->> ''idx'')::int || '':'' || trim_scale((e ->> ''qty'')::numeric) order by (e ->> ''idx'')::int)\n'
    || E'            from jsonb_array_elements(coalesce(a.lines, ''[]''::jsonb)) e)\n'
    || E'       = (select array_agg((e ->> ''idx'')::int || '':'' || trim_scale((e ->> ''qty'')::numeric) order by (e ->> ''idx'')::int)\n'
    || E'            from jsonb_array_elements(coalesce(p_lines, ''[]''::jsonb)) e where (e ->> ''idx'') ~ ''^\\d+$'' and coalesce((e ->> ''qty'')::numeric, 0) > 0)\n'
    || E'   limit 1;\n'
    || E'  if new_id is not null then return jsonb_build_object(''id'', new_id, ''quote_id'', p_order, ''kind'', ''credit'', ''status'', ''sent''); end if;\n'
    || a1);
end $mig$;
