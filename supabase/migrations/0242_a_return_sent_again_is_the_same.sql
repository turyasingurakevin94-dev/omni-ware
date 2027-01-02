-- 0242 · A return sent again is the same return, whatever became of it (LINEUP E-4-10, E-4-11; 2 Jan 2027).
--
-- The Store sent a return and its answer was lost on a weak signal. The Manager gave the credit. The phone sent the
-- return again, as it must, and 0230 no longer knew it: it looks only at asks still waiting. So the same dozen came
-- back to the Manager as a new ask for another 17,490, and one careless yes would have credited it twice.
--   1. store_return_ask takes p_id, the ask's own id, named by the phone at the tap. An ask with that id is given back
--      as it is: waiting, answered or withdrawn. A phone that sends none works as before.
--   2. The yard's check says so: "Jeff has it back · #0778", "1 Dozen · Lineup", not "Return asked" a second time.
--      (The new ask names the one it replaces as it is written, so the push can know.)
-- No rights, no role_tasks, no record changed. Safe to run twice.
-- To undo: drop the function of six, run 0164's, 0227 and 0230; then 0227's words in invoice_asks_ow_a_yard_push.

do $mig$
declare
  src text; h text := 'p_note text)';
  a1 text := E'  -- 0230: sent again after a lost answer: the one that waits already.\n';
  a2 text := 'insert into invoice_asks (shop_id, quote_id,';
  a3 text := 'values (p_shop, p_order, nullif(';
begin
  if to_regprocedure('public.store_return_ask(uuid, bigint, jsonb, text, text, uuid)') is not null then
    drop function if exists public.store_return_ask(uuid, bigint, jsonb, text, text); -- 0164 run again brings it back: two would clash
    return;
  end if;
  src := replace(pg_get_functiondef('public.store_return_ask(uuid, bigint, jsonb, text, text)'::regprocedure), chr(13), '');
  if position(h in src) = 0 or position(a1 in src) = 0 or position(a2 in src) = 0 or position(a3 in src) = 0 then
    raise exception '0242: store_return_ask is not the shape 0230 left; not changed.';
  end if;
  src := replace(src, h, 'p_note text, p_id uuid DEFAULT NULL::uuid)');
  src := replace(src, a1, E'  -- 0242: this very ask, sent again: as it is, answered or not.\n'
    || E'  if p_id is not null then\n'
    || E'    select jsonb_build_object(''id'', a.id, ''quote_id'', a.quote_id, ''kind'', a.kind, ''status'', a.status) into priced\n'
    || E'      from invoice_asks a where a.id = p_id and a.shop_id = p_shop and a.asked_by = auth.uid();\n'
    || E'    if found then return priced; end if;\n'
    || E'    priced := ''[]''::jsonb;\n'
    || E'  end if;\n' || a1);
  src := replace(src, a2, 'insert into invoice_asks (id, replaces, shop_id, quote_id,');
  src := replace(src, a3, 'values (coalesce(p_id, gen_random_uuid()), was, p_shop, p_order, nullif(');
  execute 'drop function public.store_return_ask(uuid, bigint, jsonb, text, text)';
  execute src;
  execute 'revoke all on function public.store_return_ask(uuid, bigint, jsonb, text, text, uuid) from public, anon';
  execute 'grant execute on function public.store_return_ask(uuid, bigint, jsonb, text, text, uuid) to authenticated, service_role';
end $mig$;

do $mig$
declare
  src text := replace(pg_get_functiondef('public.invoice_asks_ow_a_yard_push()'::regprocedure), chr(13), '');
  a text := E'        w := ow_invoice_ask_words(new);\n';
begin
  if position('0242:' in src) > 0 then return; end if;
  if position(a in src) = 0 then raise exception '0242: invoice_asks_ow_a_yard_push is not the shape expected; not changed.'; end if;
  execute replace(src, a, a
    || E'        -- 0242: the Manager has Sales'' ask already; this says the goods are in the yard.\n'
    || E'        if new.replaces is not null then\n'
    || E'          w := jsonb_build_object(''title'', coalesce(nullif(split_part(btrim(coalesce(new.asked_by_name, '''')), '' '', 1), ''''), ''The Store'') || '' has it back · '' || lbl,\n'
    || E'            ''body'', what || coalesce('' · '' || ow_short_name(q.client_name), ''''));\n'
    || E'        end if;\n');
end $mig$;

notify pgrst, 'reload schema';
