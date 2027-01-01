-- 0229 · A bill taken off is not money paid, and one thing is told once (the line-up, 1 Jan 2027; LINEUP Ac-18, X-9).
--
-- 1. customer_debt_log wrote a voided bill and a credit note as type 'payment', with the same words as money
--    paid. So Accounts showed "Last paid 197,400" when 95,400 of it was a voided bill, and a promise to pay could
--    be counted kept by a void or a return. The line stays a 'payment' (it takes the debt down; the console's sums
--    read it so) and now says what it was: off = 'void' or 'credit note'. Null is money, as before.
--    Lines already written are left as they are.
-- 2. A return accepted told the salesperson twice (invoice.ask.decided and credit_note.raised, which says the
--    money), and a void or credit Accounts asked for told Accounts twice (invoice.ask.decided, and invoice.voided or
--    credit_note.raised). The second of each goes; a no is told as before.
--
-- Patched in place. No rights, no role_tasks. Safe to run twice.
-- To undo: run 0169's saved_quotes_sync_debt, 0184's two invoice_asks push functions; the column may stay.

alter table customer_debt_log add column if not exists off text;
comment on column customer_debt_log.off is 'A payment line that is no money: what took the debt down instead, void or credit note (0229).';

do $mig$
declare
  src text := replace(pg_get_functiondef('public.saved_quotes_sync_debt()'::regprocedure), chr(13), '');
  a1 text := 'insert into customer_debt_log (id, shop_id, customer_id, date, type, amount, note, quote_id)';
  a2 text := 'else new.id::text end, new.id);';
  b1 text := E'        if taker is not null then\n          perform ow_' || E'push(new.shop_id, ''invoice.ask.decided'', t, b,\n            taker';
  c1 text := 'if tg_op = ''UPDATE'' and old.status = ''sent'' and new.status in (''accepted'', ''declined'') then';
begin
  if position('quote_id, off)' in src) = 0 then
    if position(a1 in src) = 0 or position(a2 in src) = 0 then raise exception '0229: saved_quotes_sync_debt is not the shape 0169 left; not changed.'; end if;
    src := replace(src, a1, 'insert into customer_debt_log (id, shop_id, customer_id, date, type, amount, note, quote_id, off)');
    execute replace(src, a2, E'else new.id::text end, new.id,\n'
      || E'                 -- 0229: what took the debt down, when it was no money.\n'
      || E'                 case when delta >= 0 then null when coalesce(new.voided, false) then ''void''\n'
      || E'                      when round(ow_order_total(new.shop_id, new.payload, false)) < round(ow_order_total(old.shop_id, old.payload, false))\n'
      || E'                       and coalesce(new.amount_paid, 0) <= coalesce(old.amount_paid, 0) then ''credit note'' end);');
  end if;

  src := replace(pg_get_functiondef('public.invoice_asks_ow_a_yard_push()'::regprocedure), chr(13), '');
  if position('taker is not null and new.status = ''declined''' in src) = 0 then
    if position(b1 in src) = 0 then raise exception '0229: invoice_asks_ow_a_yard_push is not the shape 0184 left; not changed.'; end if;
    execute replace(src, b1, E'        -- 0229: a yes tells the salesperson as credit_note.raised, with the money.\n'
      || replace(b1, 'if taker is not null then', 'if taker is not null and new.status = ''declined'' then'));
  end if;

  src := replace(pg_get_functiondef('public.invoice_asks_ow_push2()'::regprocedure), chr(13), '');
  if position('new.asked_role = ''accounts''' in src) = 0 then
    if position(c1 in src) = 0 then raise exception '0229: invoice_asks_ow_push2 is not the shape 0184 left; not changed.'; end if;
    execute replace(src, c1, E'-- 0229: Accounts hears a yes as invoice.voided or credit_note.raised.\n    '
      || replace(c1, ' then', ' and not (new.status = ''accepted'' and new.asked_role = ''accounts'') then'));
  end if;
end $mig$;
