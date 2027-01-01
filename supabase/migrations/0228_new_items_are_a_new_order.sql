-- 0228: an ask that brings new items is a new order, not "asked again" (Kevin, 1 Jan 2027).
--
-- The Buyer's Ask writes every open order of a supplier with one askedAt, so an order asked before and not answered was
-- "again" even when Sam had just added items to it: a supplier saw "Asked again" over goods nobody had asked them for.
-- Again now means the same goods, or fewer. Changes saved_quotes_ow_supplier (0199) in place; safe to run twice.

create or replace function ow_sup_grew(p_shop uuid, p_payload jsonb, p_supplier text, p_items jsonb) returns boolean
language sql stable set search_path = public as $$
  select exists (select 1 from (select l.id, sum(l.qty) as n from ow_sup_lines(p_shop, p_payload, p_supplier) l group by l.id) z
                  where z.n > coalesce((select sum(ow_num(i ->> 'qty')) from jsonb_array_elements(ow_sup_arr(p_items)) i where i ->> 'id' = z.id), 0))
$$;
revoke all on function ow_sup_grew(uuid, jsonb, text, jsonb) from public, anon, authenticated;

do $do$
declare src text; was text;
begin
  src := replace(pg_get_functiondef('saved_quotes_ow_supplier()'::regprocedure), E'\r', '');
  if position('ow_sup_grew(' in src) = 0 then
    was := 'k.id is not null and coalesce((select a.state <> ''confirmed''';
    if position(was in src) = 0 then raise exception '0228: saved_quotes_ow_supplier is not as 0199 left it (again)'; end if;
    src := replace(src, was, 'k.id is not null and not ow_sup_grew(new.shop_id, new.payload, sid, k.items) and coalesce((select a.state <> ''confirmed''');
    was := '(q.id <> new.id and a.asked_at <> ms)';
    if position(was in src) = 0 then raise exception '0228: saved_quotes_ow_supplier is not as 0199 left it (the push)'; end if;
    src := replace(src, was, '(q.id <> new.id and a.asked_at <> ms and not ow_sup_grew(q.shop_id, q.payload, sid, a.items))');
    was := 'select x.again, x.asked_at, x.off_at from supplier_asks x';
    if position(was in src) = 0 then raise exception '0228: saved_quotes_ow_supplier is not as 0199 left it (the last ask)'; end if;
    src := replace(src, was, 'select x.again, x.asked_at, x.off_at, x.items from supplier_asks x');
    execute src;
  end if;
end $do$;
