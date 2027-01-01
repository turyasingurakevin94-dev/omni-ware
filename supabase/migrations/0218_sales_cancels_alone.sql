-- 0218 · Sales cancels its own order alone while nothing is paid and nothing is bought
-- (the line-up, 1 Jan 2027; Kevin: "should be able to cancel"; docs/decision-rights.md).
--
-- Before: every cancel was asked of the Manager (0181). Now ask_cancel cancels at once, through
-- 0177's one cancel_order, when ow_cancels_alone says so; anything else is asked as before.
-- "Nothing bought": no buying trip carries the order (open or done) and no bought line came in.
-- "Nothing gone": still Checking, Buying or Packing. On the road it stays the Manager's.
-- The yard is told to stop packing by cancel_order itself, and the decision log keeps who and why.
-- Safe to run again.
--
-- Undo: run 0181's ask_cancel again, then drop function ow_cancels_alone(saved_quotes) after
-- taking its name out of cancel_order, saved_quotes_stage_move and saved_quotes_sales_guard.
-- ---------------------------------------------------------------------

create or replace function ow_cancels_alone(q saved_quotes)
returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and ow_uuid(q.payload ->> 'takenBy') is not distinct from auth.uid()
     and has_task(q.shop_id, 'cancel.ask')
     and q.status in ('draft', 'awaiting_goods', 'preparing')
     and not coalesce(q.invoiced, false) and not coalesce(q.voided, false)
     and coalesce(q.amount_paid, 0) = 0
     and not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(q.payload -> 'items') = 'array' then q.payload -> 'items' else '[]'::jsonb end) e
                      where jsonb_typeof(e) = 'object' and coalesce(e ->> 'supplierId', '') not in ('', '__stock__') and coalesce(ow_num(e ->> 'receivedQty'), 0) > 0)
     and not exists (select 1 from collection_trips t, jsonb_array_elements(case when jsonb_typeof(t.lines) = 'array' then t.lines else '[]'::jsonb end) l
                      where t.shop_id = q.shop_id and not t.voided and l ->> 'orderId' = q.id::text)
$$;
revoke all on function ow_cancels_alone(saved_quotes) from public, anon, authenticated;
grant execute on function ow_cancels_alone(saved_quotes) to service_role;

-- cancel_order says, for this one write, that the order was checked; the two guards take its word
-- (a saved row alone cannot: only this function sets it).
do $mig$
declare
  src text := replace(pg_get_functiondef('cancel_order(uuid, bigint, text, text, text)'::regprocedure), chr(13), '');
  gate text := E'  if not has_task(p_shop_id, ''order.cancel'') then\n    raise exception ''Cancelling an order is the Manager''''s (order.cancel).'' using errcode = ''42501'';\n  end if;\n';
  found text := E'  lbl := ''#'' || lpad(q.id::text, 4, ''0'');\n';
  by_ text := '''at'', now_ms, ''by'', ''manager''';
begin
  if position('ow_cancels_alone' in src) > 0 then return; end if;
  if position(gate in src) = 0 or position(found in src) = 0 or position(by_ in src) = 0 then raise exception '0218: cancel_order is not the shape 0177 and 0197 left; not changed.'; end if;
  src := replace(src, gate, '');
  src := replace(src, found, found
    || E'  -- 0218: the Manager, or the one who took it while nothing is paid and nothing is bought.\n'
    || E'  if not has_task(p_shop_id, ''order.cancel'') and not ow_cancels_alone(q) then\n'
    || E'    raise exception ''Cancelling an order is the Manager''''s (order.cancel).'' using errcode = ''42501'';\n  end if;\n'
    || E'  perform set_config(''ow.cancel_ok'', q.id::text, true);\n');
  src := replace(src, by_, '''at'', now_ms, ''by'', case when has_task(p_shop_id, ''order.cancel'') then ''manager'' else ''sales'' end');
  execute src;

  src := replace(pg_get_functiondef('saved_quotes_stage_move()'::regprocedure), chr(13), '');
  if position('if has_task(new.shop_id, ''order.cancel'') then return new; end if;' in src) = 0 then raise exception '0218: saved_quotes_stage_move is not the shape 0177 left; not changed.'; end if;
  execute replace(src, 'if has_task(new.shop_id, ''order.cancel'') then return new; end if;',
    'if has_task(new.shop_id, ''order.cancel'') or current_setting(''ow.cancel_ok'', true) = new.id::text then return new; end if;');

  src := replace(pg_get_functiondef('saved_quotes_sales_guard()'::regprocedure), chr(13), '');
  if position('and not coalesce(old.invoiced, false) and has_task(new.shop_id, ''order.cancel'') then' in src) = 0 then raise exception '0218: saved_quotes_sales_guard is not the shape 0177 left; not changed.'; end if;
  execute replace(src, 'and not coalesce(old.invoiced, false) and has_task(new.shop_id, ''order.cancel'') then',
    'and not coalesce(old.invoiced, false) and (has_task(new.shop_id, ''order.cancel'') or current_setting(''ow.cancel_ok'', true) = new.id::text) then');
end $mig$;

-- The ask: done at once when it is hers to do. An ask that already waits is closed by the void (0181).
do $mig$
declare
  src text := replace(pg_get_functiondef('ask_cancel(uuid, bigint, text, text)'::regprocedure), chr(13), '');
  was text := E'  -- Asked already: the ask that waits stands.\n';
begin
  if position('ow_cancels_alone' in src) > 0 then return; end if;
  if position(was in src) = 0 then raise exception '0218: ask_cancel is not the shape 0181 left; not changed.'; end if;
  execute replace(src, was,
       E'  -- 0218: nothing paid, nothing bought: cancelled now, nobody is asked.\n'
    || E'  if ow_cancels_alone(q) then\n'
    || E'    perform cancel_order(p_shop_id, q.id, why || coalesce('' · '' || left(nullif(btrim(coalesce(p_note, '''')), ''''), 300), ''''), null, ''cash'');\n'
    || E'    return jsonb_build_object(''ok'', true, ''id'', ''done:'' || q.id, ''orderId'', q.id, ''status'', ''accepted'', ''amount'', 0, ''at'', now(), ''again'', false);\n'
    || E'  end if;\n\n' || was);
end $mig$;
