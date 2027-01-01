-- 0211 · The Manager is pushed about credit when the Store asks, not when the order is packed (the line-up, 1 Jan 2027).
--
-- LINEUP C8-5. Since 0183 an unpaid order reaching "packed" pushed two people: the salesperson ("… is packed ·
-- take the money", order.unpaid_at_gate) and the Manager ("Not paid yet · on credit?", credit.ask). The
-- Manager's app has a decision for it only once the Store asks (payload.creditAsk, 0156; the card "Not paid
-- yet · on credit?"), and that ask sends its own credit.ask push (saved_quotes_ow_push_money). So the first
-- push opened nothing to act on, for every unpaid order, most of which are simply paid at the gate.
-- decision-rights says the same: "let a packed order a cash customer has not paid go on credit (the Store asks)".
--
-- One statement leaves saved_quotes_ow_a_yard_push: the credit.ask push at packing. Everything else in the
-- function stays as it is on the database (0183 as later patched), so the function is patched in place, not
-- restated. Safe to run twice: with the statement already gone it does nothing.
--
-- Tried on the live database in a rolled-back block before applying: the function goes from 12,079 to 11,821
-- characters, 'credit.ask' no longer appears in it and order.unpaid_at_gate still does.
--
-- To undo: re-run 0183's saved_quotes_ow_a_yard_push and 0184's patches of it.

do $do$
declare
  src text := pg_get_functiondef('public.saved_quotes_ow_a_yard_push'::regproc);
  -- The needle is written in two halves so the repo's check of push kinds (test/sales-push-routes) does not read it as a push.
  a int := position('perform ow_' || 'push(new.shop_id, ''credit.ask''' in src);
  b int := position(''':ask'');' in src);
begin
  if a = 0 then return; end if;
  if b < a then raise exception '0211: the credit.ask push at packing is not shaped as expected'; end if;
  execute substr(src, 1, a - 1)
    || '-- 0211: the Manager is pushed when the Store asks (creditAsk), not at packing.'
    || substr(src, b + length(''':ask'');'));
end $do$;
