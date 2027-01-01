-- 0227 · One return is one ask (the line-up, 1 Jan 2027; LINEUP Ma-20).
--
-- Sales asks for a return (invoice_asks, kind credit); the yard then checks what came back and sends its own
-- ask (store_return_ask). Both stayed open, so:
--   1. the Manager had the same return twice, and a yes to both credited the goods twice where the line still
--      had enough (1 of 2 rolls back, 2 rolls credited);
--   2. where Sales asked for all of a line, their ask had used the line up, and the yard's check was refused
--      ("More than that line can take back: 0 left").
-- Now the yard's check takes the place of the Sales ask it answers: what was counted at the gate is what the
-- Manager decides. The Sales ask is withdrawn in the same write and named on the new one (replaces). If the
-- yard takes its check back (Undo), the Sales ask is open again.
--
-- store_return_ask is patched in place, withdraw_invoice_ask restated. No rights, no role_tasks, no record
-- changed. Safe to run twice.
-- To undo: run 0164's store_return_ask and the withdraw_invoice_ask before this one; the column may stay.

alter table invoice_asks add column if not exists replaces uuid;
comment on column invoice_asks.replaces is 'The Sales ask this check at the gate answers (0227); withdrawn with it, open again if the check is taken back.';

do $mig$
declare
  src text := replace(pg_get_functiondef('public.store_return_ask(uuid, bigint, jsonb, text, text)'::regprocedure), chr(13), '');
  a1 text := E'  left_qty numeric;\nbegin\n';
  a2 text := E'  if not found then raise exception ''That order is gone.''; end if;\n';
  a3 text := 'and a.kind = ''credit'' and (e ->> ''idx'') = (l ->> ''idx'')';
  a4 text := E'  returning id into new_id;\n';
begin
  if position('0227:' in src) > 0 then return; end if;
  if position(a1 in src) = 0 or position(a2 in src) = 0 or position(a3 in src) = 0 or position(a4 in src) = 0 then
    raise exception '0227: store_return_ask is not the shape 0164 left; not changed.';
  end if;
  src := replace(src, a1, E'  left_qty numeric;\n  was uuid;\nbegin\n');
  src := replace(src, a2, a2
    || E'  -- 0227: the Sales ask this check answers. It is this return, so it takes nothing off what is left.\n'
    || E'  select a.id into was from invoice_asks a\n'
    || E'   where a.shop_id = p_shop and a.quote_id = p_order and a.kind = ''credit'' and a.status = ''sent''\n'
    || E'     and coalesce(a.asked_role, '''') not in (''store'', ''staff'') and a.asked_by is distinct from auth.uid()\n'
    || E'   order by a.created_at desc limit 1 for update;\n');
  src := replace(src, a3, a3 || ' and a.id is distinct from was');
  src := replace(src, a4, a4
    || E'  if was is not null then\n'
    || E'    update invoice_asks set status = ''withdrawn'', decided_at = now() where id = was;\n'
    || E'    update invoice_asks set replaces = was where id = new_id;\n'
    || E'  end if;\n');
  execute src;
end $mig$;

create or replace function withdraw_invoice_ask(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  was uuid;
begin
  update invoice_asks set status = 'withdrawn', decided_at = now()
  where id = p_id and asked_by = auth.uid() and status = 'sent'
  returning replaces into was;
  if not found then
    raise exception 'That ask is decided already, or it is not yours.' using errcode = '42501';
  end if;
  -- 0227: a check at the gate taken back: the Sales ask it answered is open again.
  if was is not null then
    update invoice_asks set status = 'sent', decided_at = null where id = was and status = 'withdrawn';
  end if;
end $$;
