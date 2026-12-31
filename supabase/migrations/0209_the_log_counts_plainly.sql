-- 0209 · The log says "1 × Garden hose", not "1.000000 × Garden hose" (the line-up, E-4-5, 1 Jan 2027).
--
-- manager_stock_move (0122) writes the Manager's log line for a write-off, a return or a void. It
-- printed the moved quantity as the raw numeric, so the Owner's and the Manager's log read
-- "Took back on a return: 1.000000 × Garden hose". One call changes: trim_scale() on the quantity.
-- Nothing else moves: the stock write, its value, the task check and the before/after are 0122's.

create or replace function manager_stock_move(p_shop_id uuid, p_lines jsonb, p_type text, p_note text, p_task text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  res jsonb;
begin
  if p_task not in ('stock.writeoff', 'credit_note.raise', 'invoice.void') then
    raise exception 'Stock moves here for a write-off, a return or a void only.' using errcode = '22023';
  end if;
  if not has_task(p_shop_id, p_task) then
    raise exception 'Moving stock for this needs %.', p_task using errcode = '42501';
  end if;
  if p_type not in ('writeoff', 'reversal')
     or (p_task = 'stock.writeoff') <> (p_type = 'writeoff') then
    raise exception 'A write-off is type writeoff; a return or a void is type reversal.' using errcode = '22023';
  end if;
  res := manager_apply_stock_lines(p_shop_id, p_lines, p_type, nullif(trim(coalesce(p_note, '')), ''),
                                   case when p_task = 'stock.writeoff' then -1 else 1 end);
  perform manager_log_decision(p_shop_id, p_task,
    case p_task when 'stock.writeoff' then 'Wrote off ' when 'credit_note.raise' then 'Took back on a return: '
                else 'Put back on the shelf from a void: ' end
      || coalesce((select string_agg(trim_scale(abs((m ->> 'delta')::numeric))::text || ' × ' || coalesce(m ->> 'name', m ->> 'key'), ', ')
                     from jsonb_array_elements(res -> 'moved') m), 'nothing (no change on the shelf)')
      || coalesce(' · ' || nullif(trim(coalesce(p_note, '')), ''), ''),
    nullif((res ->> 'value')::numeric, 0), jsonb_build_object('table', 'stock_log'),
    (select coalesce(jsonb_agg(jsonb_build_object('key', m ->> 'key', 'qty', (m ->> 'before')::numeric)), '[]'::jsonb)
       from jsonb_array_elements(res -> 'moved') m),
    (select coalesce(jsonb_agg(jsonb_build_object('key', m ->> 'key', 'qty', (m ->> 'after')::numeric)), '[]'::jsonb)
       from jsonb_array_elements(res -> 'moved') m));
  return jsonb_build_object('ok', true, 'changed', (res ->> 'changed')::int);
end $$;
revoke all on function manager_stock_move(uuid, jsonb, text, text, text) from public, anon;
grant execute on function manager_stock_move(uuid, jsonb, text, text, text) to authenticated;
