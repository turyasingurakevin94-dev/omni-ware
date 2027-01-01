-- 0212 · "Take the money" is pushed after a short pick is settled, not before (the line-up, 1 Jan 2027).
--
-- LINEUP E-1-6. An unpaid order reaching "packed" pushes its salesperson "… is packed · take the money"
-- (order.unpaid_at_gate, 0183). When a line was packed short, what the order owes is not known until the
-- Manager settles it (pick.short: bill what went, or bill it all), and the Sales app now asks for no money until
-- then. The push still said to take it, and for an order of which nothing was packed it asked for the full sum.
--
-- Two places in saved_quotes_ow_a_yard_push change, patched in place as 0211 did:
--   1. the push is held while a short pick waits: packed (pickingStatus done), a line pickStatus short, no
--      pickSettle and no pickShortfallAckAt (the rule the Manager's app reads, lines.ts shortWaits);
--   2. the same block also runs the moment pickSettle is written, so the push goes then, with the same dedupe
--      key as before (it is sent once, whichever moment comes).
-- An order that is paid, or not short, is pushed exactly as before. Safe to run twice.
--
-- Tried on the live database in a rolled-back block on a test order: packed short -> no push; settled -> one push.
--
-- To undo: re-run 0183's saved_quotes_ow_a_yard_push, 0184's patches of it and 0211.

do $do$
declare
  src text := pg_get_functiondef('public.saved_quotes_ow_a_yard_push'::regproc);
  a1 text := 'if (ready_now or packed_now) and not counter then';
  -- The needle is written in two halves so the repo's check of push kinds does not read it as a push.
  a2 text := E'      if h is not null then\n        if taker is not null then\n          perform ow_' || 'push(new.shop_id, ''order.unpaid_at_gate''';
  sw text := '(p ->> ''pickingStatus'' = ''done'' and jsonb_typeof(p -> ''pickSettle'') is distinct from ''object'' and coalesce(p ->> ''pickShortfallAckAt'', '''') = '''' and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p -> ''items'') = ''array'' then p -> ''items'' else ''[]''::jsonb end) e where e ->> ''pickStatus'' = ''short''))';
begin
  if position('0212:' in src) > 0 then return; end if;
  if position(a1 in src) = 0 or position(a2 in src) = 0 then raise exception '0212: saved_quotes_ow_a_yard_push is not shaped as expected'; end if;
  src := replace(src, a1, 'if (ready_now or packed_now or (jsonb_typeof(p -> ''pickSettle'') = ''object'' and jsonb_typeof(o -> ''pickSettle'') is distinct from ''object'')) and not counter then');
  src := replace(src, a2, E'      if h is not null then\n        -- 0212: packed short and not settled, what it owes is the Manager''s answer first.\n        if taker is not null and not ' || sw || E' then\n          perform ow_' || 'push(new.shop_id, ''order.unpaid_at_gate''');
  execute src;
end $do$;
