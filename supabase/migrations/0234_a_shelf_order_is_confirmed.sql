-- 0234 · An agent's order the shelf covers is confirmed the moment it is sent (the line-up G7, Ac-23, 1 Jan 2027).
--
-- Before: the agent's app said "Pay now" (every line is ours, nobody to ask), but shopConfirmedAt was only written
-- when a supplier answered (0219) or the Buyer signed it off. So an agent who came to the counter with the cash
-- was nowhere in Accounts: "cash coming" and settle_agent (0197) both ask for shopConfirmedAt. Now a draft agent
-- order whose every line is from our shelf is signed off as it is written, with the lines it was signed for.
--
--   ow_agent_terms(items)          the signature of the lines: one rule, now read by 0219's function too
--   saved_quotes_zy_shelf_checked  before insert or update; agents' drafts only
--   saved_quotes_ow_b_agent_push   "is confirmed · pay the shop" is not sent for these: the agent is looking at Pay now
-- An order already waiting is signed at its next change. No rights, no role_tasks, no table. Books nothing. Safe to run twice.
-- Undo: drop trigger saved_quotes_zy_shelf_checked on saved_quotes; drop function saved_quotes_shelf_checked();
--       then run 0219's and 0214's functions again and drop ow_agent_terms and ow_all_shelf.
-- ---------------------------------------------------------------------

create or replace function ow_agent_terms(p_items jsonb) returns text
language sql immutable set search_path = public as $$
  select string_agg(coalesce(e ->> 'productId', '') || ':' || coalesce(e ->> 'variantIdx', '') || ':' || trim_scale(coalesce(ow_num(e ->> 'qty'), 0))::text
           || ':' || floor(coalesce(ow_num(e ->> 'sellPrice'), 0) + 0.5)::text, '|' order by n)
    from jsonb_array_elements(case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end) with ordinality x(e, n) $$;

create or replace function ow_all_shelf(p_items jsonb) returns boolean
language sql immutable set search_path = public as $$
  select case when jsonb_typeof(p_items) = 'array' and jsonb_array_length(p_items) > 0
    then not exists (select 1 from jsonb_array_elements(p_items) e where coalesce(e ->> 'supplierId', '') <> '__stock__') else false end $$;

create or replace function saved_quotes_shelf_checked() returns trigger
language plpgsql set search_path = public as $$
declare signed text;
begin
  if new.status = 'draft' and not coalesce(new.voided, false) and coalesce(new.payload ->> 'originAgentId', '') <> '' and ow_all_shelf(new.payload -> 'items') then
    signed := ow_agent_terms(new.payload -> 'items');
    if coalesce(new.payload ->> 'shopConfirmedAt', '') = '' or new.payload ->> 'shopConfirmedTerms' is distinct from signed then
      new.payload := new.payload || jsonb_build_object('shopConfirmedAt', floor(extract(epoch from clock_timestamp()) * 1000), 'shopConfirmedTerms', signed);
    end if;
  end if;
  return new;
end $$;
revoke all on function saved_quotes_shelf_checked() from public, anon, authenticated;
drop trigger if exists saved_quotes_zy_shelf_checked on saved_quotes;
create trigger saved_quotes_zy_shelf_checked before insert or update on saved_quotes
  for each row execute function saved_quotes_shelf_checked();

do $mig$
declare src text; i int; j int;
begin
  src := replace(pg_get_functiondef('public.supplier_answers_ow_yes()'::regprocedure), chr(13), '');
  if position('ow_agent_terms' in src) = 0 then
    i := position('select string_agg(coalesce(e ->> ''productId''' in src);
    j := position('into signed from jsonb_array_elements(items) with ordinality x(e, n);' in src);
    if i = 0 or j < i then raise exception '0234: supplier_answers_ow_yes is not the shape 0219 left; not changed.'; end if;
    execute left(src, i - 1) || 'signed := ow_agent_terms(items);' || substr(src, j + length('into signed from jsonb_array_elements(items) with ordinality x(e, n);'));
  end if;

  src := replace(pg_get_functiondef('public.saved_quotes_ow_b_agent_push()'::regprocedure), chr(13), '');
  if position('ow_all_shelf' in src) = 0 then
    if position('if new.status = ''draft'' and unpaid and coalesce(p ->> ''shopConfirmedAt'', '''') <> ''''' in src) = 0 then
      raise exception '0234: saved_quotes_ow_b_agent_push is not the shape 0214 left; not changed.'; end if;
    execute replace(src, 'if new.status = ''draft'' and unpaid and coalesce(p ->> ''shopConfirmedAt'', '''') <> ''''', 'if new.status = ''draft'' and unpaid and not ow_all_shelf(p -> ''items'') and coalesce(p ->> ''shopConfirmedAt'', '''') <> ''''');
  end if;
end $mig$;
