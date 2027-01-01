-- 0233 · A return's push says what it is, and a refund tells Accounts once (the line-up X-12, 1 Jan 2027).
--
-- Before: the push for a return taken was titled with the customer's name alone ("Kato"), its count read
-- "5 bag", and a void or a return with money to give back sent Accounts two pushes for one job ("Voided ·
-- #0548 … refund 103,750 due" and "Refund 103,750"). Now: "Return taken · Kato · #0540", "5 bags", and where a
-- refund is due Accounts hears only the refund, which opens the place to pay it. Sales is told as before.
--
-- ow_count_word, ow_qty_words and saved_quotes_ow_mgr_push. No rights, no role_tasks, no table. Safe to run twice.
-- Undo: run 0184/0183's ow_count_word and ow_qty_words, and 0197's saved_quotes_ow_mgr_push.
-- ---------------------------------------------------------------------

-- The one plural rule in the database: the units src/core/names.ts UNIT_MANY knows, and the trip's own words.
create or replace function ow_count_word(p_qty numeric, p_unit text)
returns text
language sql immutable as $$
  select btrim(trim_scale(coalesce(p_qty, 0))::text || ' ' || case
    when p_qty = 1 or lower(coalesce(p_unit, '')) not in ('bag', 'box', 'piece', 'roll', 'sheet', 'tin', 'length', 'carton', 'pack', 'packet', 'pair', 'bucket',
      'drum', 'bundle', 'trip', 'set', 'jerrycan', 'bar', 'tube', 'bottle') then coalesce(p_unit, '')
    when lower(p_unit) = 'box' then p_unit || 'es' else p_unit || 's' end) $$;

do $mig$
declare
  src text := replace(pg_get_functiondef('public.ow_qty_words(jsonb,text)'::regprocedure), chr(13), '');
  a text := 'then trim_scale((select sum(n) from l))::text || coalesce('' '' || (select min(u) from l), '''')';
begin
  if position('ow_count_word' in src) = 0 then
    if position(a in src) = 0 then raise exception '0233: ow_qty_words is not the shape expected; not changed.'; end if;
    execute replace(src, a, 'then ow_count_word((select sum(n) from l), (select min(u) from l))');
  end if;

  src := replace(pg_get_functiondef('public.saved_quotes_ow_mgr_push()'::regprocedure), chr(13), '');
  if position('0233:' in src) > 0 then return; end if;
  a := 'perform ow_push(new.shop_id, ''invoice.voided'', ''Voided · '' || lbl, b, null, ''invoice.send''';
  if position(a in src) = 0 or position('perform ow_push(new.shop_id, ''credit_note.raised'', coalesce(ow_first_word(client), client), b, null, ''invoice.send'', null,' in src) = 0 then
    raise exception '0233: saved_quotes_ow_mgr_push is not the shape 0197 left; not changed.';
  end if;
  -- Accounts, only when no refund is due: refund.due tells them, and opens it.
  src := replace(src, a || ', null, ref, ''voided:'' || new.id || '':accounts'');',
    E'-- 0233: a refund due tells Accounts itself.\n      if not (amt > 0 and coalesce(p -> ''voidMoney'' ->> ''choice'', '''') = ''refund'') then\n        '
    || a || E', null, ref, ''voided:'' || new.id || '':accounts'');\n      end if;');
  a := E'perform ow_push(new.shop_id, ''credit_note.raised'', coalesce(ow_first_word(client), client), b, null, ''invoice.send'', null,\n        ref || jsonb_build_object(''creditNote'', cn -> ''no''), ''cn:'' || new.id || '':'' || n || '':accounts'');';
  if position(a in src) = 0 or position('0233:' in src) = 0 then raise exception '0233: a push to Accounts is not where 0197 left it; not changed.'; end if;
  src := replace(src, a, E'if jsonb_typeof(cn -> ''refund'') is distinct from ''object'' then\n        ' || a || E'\n      end if;');
  execute replace(src, '''credit_note.raised'', coalesce(ow_first_word(client), client), b', '''credit_note.raised'', ''Return taken · '' || coalesce(ow_first_word(client), client) || '' · '' || lbl, b');
end $mig$;
