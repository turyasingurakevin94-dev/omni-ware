-- 0201 — "Not right" put right (Kevin approved the drawings 29 Dec 2026,
-- docs/canvas/supplier-shop-side/). 0199 records the answer to a supplier's
-- question; nothing could change the bill or the count it is about. Two writes,
-- each with the answer inside it: put right and told, or neither.
--
--   correct_bill(shop, bill, fix, question, key)     Accounts (bill.record)
--       fix: {"lines": [{"i": 0, "qty": 72, "price": 38000}], "due": "2026-10-24"}
--       i is the line's place on the bill. Only what is sent changes. A bill an
--       order raised follows its order (as the console says), so it is refused
--       here; so is one that would come to less than is paid on it.
--   correct_pickup(shop, trip, lines, question, key) the Buyer (supplier.confirm)
--       lines: [{"orderId": 550, "lineId": 3, "got": 58}]
--       Until the Store has checked it in: from then on its count stands. What
--       was paid does not change; each line keeps its share of it.
--
-- No new right and no new table. Needs 0197 and 0199. Safe to run twice.

create or replace function ow_open_question(p_shop uuid, p_id bigint, p_about text, p_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare q supplier_questions%rowtype;
begin
  if p_id is null then return; end if;
  select * into q from supplier_questions where id = p_id and shop_id = p_shop for update;
  if q.id is null or q.about <> p_about or q.ref <> p_ref then raise exception 'That question is about something else.' using errcode = '22023'; end if;
  if q.status <> 'open' then raise exception 'It is answered already.' using errcode = '22023'; end if;
end $$;

create or replace function correct_bill(p_shop_id uuid, p_bill_id bigint, p_fix jsonb, p_question bigint default null, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  b purchase_invoices%rowtype;
  items jsonb;
  l jsonb;
  old jsonb;
  i int;
  q numeric;
  p numeric;
  was numeric;
  total numeric;
  paid numeric;
  due text := nullif(p_fix ->> 'due', '');
  due_was text;
  fixed jsonb;
  said text[] := '{}';
  saved jsonb;
begin
  perform ow_need(p_shop_id, 'bill.record', 'Correcting a supplier''s bill');
  seen := ow_key_seen(p_shop_id, 'correct_bill', p_key);
  if seen is not null then return seen; end if;
  perform ow_day_stop(p_shop_id, ow_today());
  select * into b from purchase_invoices where shop_id = p_shop_id and id = p_bill_id for update;
  if b.id is null or coalesce(b.payload ->> 'voided', '') = 'true' then raise exception 'That bill is not in the books.' using errcode = 'P0002'; end if;
  if b.quote_id is not null then raise exception 'This bill follows order #%. It is put right there.', lpad(b.quote_id::text, 4, '0') using errcode = '22023'; end if;
  if coalesce(b.payload ->> 'owesUs', '') = 'true' or coalesce(b.payload ->> 'consignSettlement', '') = 'true' then raise exception 'That is not a bill of theirs.' using errcode = '22023'; end if;
  perform ow_open_question(p_shop_id, p_question, 'bill', p_bill_id::text);

  was := ow_bill_total(b.payload);
  paid := round(coalesce(ow_num(b.payload ->> 'amountPaid'), 0));
  items := case when jsonb_typeof(b.payload -> 'items') = 'array' then b.payload -> 'items' else '[]'::jsonb end;
  for l in select e from jsonb_array_elements(case when jsonb_typeof(p_fix -> 'lines') = 'array' then p_fix -> 'lines' else '[]'::jsonb end) e loop
    i := case when l ->> 'i' ~ '^\d{1,4}$' then (l ->> 'i')::int end;
    old := items -> i;
    if old is null then raise exception 'That line is not on the bill.' using errcode = 'P0002'; end if;
    q := case when l ? 'qty' then ow_num(l ->> 'qty') else ow_num(old ->> 'qty') end;
    p := case when l ? 'price' then round(ow_num(l ->> 'price')) else ow_num(old ->> 'price') end;
    if not coalesce(q >= 0 and q <= 1000000, false) or not coalesce(l ? 'price' = false or p between 0 and 1000000000000, false) then
      raise exception '% needs its count and its price.', coalesce(nullif(old ->> 'productName', ''), 'A line') using errcode = '22023';
    end if;
    if q is distinct from ow_num(old ->> 'qty') then said := said || (coalesce(nullif(old ->> 'productName', ''), 'Goods') || ' ' || trim_scale(coalesce(ow_num(old ->> 'qty'), 0)) || ' → ' || trim_scale(q)); end if;
    if p is distinct from ow_num(old ->> 'price') then said := said || (coalesce(nullif(old ->> 'productName', ''), 'Goods') || ' ' || ow_money(coalesce(ow_num(old ->> 'price'), 0)) || ' → ' || ow_money(p)); end if;
    items := jsonb_set(items, array[i::text], old || jsonb_build_object('qty', q, 'price', p));
  end loop;
  if due is not null then
    if ow_sup_date(due) is null then raise exception 'When is it due?' using errcode = '22023'; end if;
    due := to_char(ow_sup_date(due), 'YYYY-MM-DD');
    due_was := left(b.payload ->> 'dueDate', 10);
    if due is distinct from due_was then said := said || ('due ' || coalesce(due_was, 'no day') || ' → ' || due); else due := null; end if;
  end if;
  if cardinality(said) = 0 then raise exception 'Nothing has changed.' using errcode = '22023'; end if;
  fixed := b.payload || jsonb_build_object('items', items) || case when due is not null then jsonb_build_object('dueDate', due) else '{}'::jsonb end;
  total := ow_bill_total(fixed);
  if not (total > 0) then raise exception 'What does the bill come to?' using errcode = '22023'; end if;
  if total < paid then raise exception '% is paid on it already.', ow_money(paid) using errcode = '22023'; end if;
  fixed := fixed || jsonb_build_object('docLog', case when jsonb_typeof(b.payload -> 'docLog') = 'array' then b.payload -> 'docLog' else '[]'::jsonb end
    || jsonb_build_object('at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'kind', 'corrected', 'what', 'Corrected by ' || ow_member_name(p_shop_id, auth.uid()) || ': ' || array_to_string(said, ', ')));
  -- An Accounts login may not change a bill's lines by hand (0123); this one write, checked above, may.
  saved := ow_system_begin();
  update purchase_invoices set payload = fixed where shop_id = p_shop_id and id = b.id returning * into b;
  perform ow_system_end(saved);
  perform ow_money_log(p_shop_id, 'bill.record', 'Corrected ' || coalesce(nullif(b.payload ->> 'supplierName', ''), 'a supplier') || '''s bill ' || ow_sup_bill_no(b) || ': ' || array_to_string(said, ', '),
    total, jsonb_build_object('table', 'purchase_invoices', 'id', b.id), jsonb_build_object('total', was, 'due', due_was), jsonb_build_object('total', total, 'due', b.payload ->> 'dueDate'));
  if p_question is not null then perform answer_supplier_question(p_question, true, total); end if;
  return ow_key_keep(p_shop_id, 'correct_bill', p_key, jsonb_build_object('ok', true, 'id', b.id, 'was', was, 'total', total, 'left', total - paid, 'bill', to_jsonb(b)));
end $$;

create or replace function correct_pickup(p_shop_id uuid, p_trip_id text, p_lines jsonb, p_question bigint default null, p_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  seen jsonb;
  t collection_trips%rowtype;
  fixed jsonb;
  f jsonb;
  l jsonb;
  k int;
  n numeric;
  had numeric;
  was numeric;
  got numeric;
begin
  perform ow_need(p_shop_id, 'supplier.confirm', 'Correcting a pickup');
  seen := ow_key_seen(p_shop_id, 'correct_pickup', p_key);
  if seen is not null then return seen; end if;
  select * into t from collection_trips where shop_id = p_shop_id and id = p_trip_id for update;
  if t.id is null or coalesce(t.voided, false) then raise exception 'That pickup is not in the books.' using errcode = 'P0002'; end if;
  if t.status = 'confirmed' or t.yard_checked_at is not null then raise exception 'The Store has counted it in. Its count stands.' using errcode = '22023'; end if;
  if t.status <> 'collected' then raise exception 'Hand it in first.' using errcode = '22023'; end if;
  perform ow_open_question(p_shop_id, p_question, 'pickup', p_trip_id);
  fixed := ow_sup_arr(t.lines);
  select sum(coalesce(ow_num(e ->> 'gotQty'), 0)) into was from jsonb_array_elements(fixed) e;
  for f in select e from jsonb_array_elements(ow_sup_arr(p_lines)) e loop
    select e, (o - 1)::int into l, k from jsonb_array_elements(fixed) with ordinality x(e, o) where e ->> 'orderId' = f ->> 'orderId' and e ->> 'lineId' = f ->> 'lineId' limit 1;
    if not found then raise exception 'That line is not on this pickup.' using errcode = 'P0002'; end if;
    n := ow_num(f ->> 'got');
    if not coalesce(n >= 0 and n <= ow_num(l ->> 'qty'), false) then
      raise exception '%: 0 to %.', coalesce(nullif(l ->> 'productName', ''), 'A line'), trim_scale(coalesce(ow_num(l ->> 'qty'), 0)) using errcode = '22023';
    end if;
    had := coalesce(ow_num(l ->> 'gotQty'), 0);
    -- What was paid for the line stays: the same money over the new count.
    fixed := jsonb_set(fixed, array[k::text], l || jsonb_build_object('gotQty', n)
      || case when n > 0 and had > 0 and n <> had and ow_num(l ->> 'gotPrice') is not null then jsonb_build_object('gotPrice', ow_num(l ->> 'gotPrice') * had / n) else '{}'::jsonb end);
  end loop;
  select sum(coalesce(ow_num(e ->> 'gotQty'), 0)) into got from jsonb_array_elements(fixed) e;
  if fixed = ow_sup_arr(t.lines) then raise exception 'Nothing has changed.' using errcode = '22023'; end if;
  update collection_trips set lines = fixed where shop_id = p_shop_id and id = t.id;
  perform ow_sourcing_log(p_shop_id, 'supplier.confirm', 'Corrected a pickup from ' || coalesce((select s.name from suppliers s where s.shop_id = p_shop_id and s.id = t.supplier_id), 'a supplier') || ': ' || trim_scale(was) || ' → ' || trim_scale(got),
    jsonb_build_object('table', 'collection_trips', 'id', t.id), jsonb_build_object('got', was), jsonb_build_object('got', got));
  if p_question is not null then perform answer_supplier_question(p_question, true, got); end if;
  return ow_key_keep(p_shop_id, 'correct_pickup', p_key, jsonb_build_object('ok', true, 'id', t.id, 'was', was, 'got', got));
end $$;

revoke all on function ow_open_question(uuid, bigint, text, text) from public, anon, authenticated;
revoke all on function correct_bill(uuid, bigint, jsonb, bigint, text) from public, anon;
revoke all on function correct_pickup(uuid, text, jsonb, bigint, text) from public, anon;
grant execute on function correct_bill(uuid, bigint, jsonb, bigint, text) to authenticated;
grant execute on function correct_pickup(uuid, text, jsonb, bigint, text) to authenticated;
