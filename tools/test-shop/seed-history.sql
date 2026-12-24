-- The books before today (seed.sql runs this): orders taken by Sales through
-- place_order, packed, loaded and delivered by the Store through
-- store_patch_order, invoiced by Ruth through invoice_order, and paid through
-- receive_payment -- each as the person whose app makes that write.
--
-- The one direct write: once an order is billed, its dates are moved back
-- (seed._back) so the bill is as old as the story says (Nansana's is past the
-- 21-day credit hold). No function writes the past; the rows are otherwise
-- exactly as the functions left them.

-- ---- helpers, as the database owner; dropped at the end of seed-asks.sql
create schema seed;
grant usage on schema seed to authenticated;

-- Act as a person: their login in the claims PostgREST would set.
create function seed.who(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, false), null::void $$;

-- A shelf line as Sales writes it (src/core/orders.ts linePayload).
create function seed.line(p_id int, p_product text, p_qty numeric, p_sell numeric, p_from text default '__stock__') returns jsonb
language sql stable as $$
  select jsonb_build_object('lineId', p_id, 'productId', p.id, 'variantIdx', null, 'productName', p.name,
    'unit', coalesce((select r.unit from prices r where r.shop_id = p.shop_id and r.product_id = p.id order by r.id limit 1), ''),
    'qtyIn', 'unit', 'qty', p_qty, 'supplierId', p_from, 'supplierName', case when p_from = '__stock__' then 'Our shelf' else '' end,
    'price', coalesce((select l.cost from stock_lots l where l.shop_id = p.shop_id and l.key = p.id order by l.id limit 1),
                      (select r.wholesale from prices r where r.shop_id = p.shop_id and r.product_id = p.id order by r.id limit 1), 0),
    'sellPrice', p_sell)
  from products p where p.id = p_product $$;

-- A line priced under the shop's, tagged for the Manager as Sales tags it (linePayload: priceBy, priceNote 'under').
create function seed.under(p_line jsonb, p_shop_price numeric) returns jsonb language sql stable as $$
  select p_line || jsonb_build_object('priceBy', auth.uid()::text, 'priceNote', 'under', 'priceShop', p_shop_price,
    'priceAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) $$;

-- Sales places an order (place_order, 0180), as the person seed.who set.
create function seed.place(p_customer text, p_lines jsonb, p_status text default 'preparing', p_credit_days int default null, p_key text default null)
returns bigint language plpgsql as $$
declare r jsonb;
begin
  r := place_order('5a000000-0000-0000-0000-000000000001', jsonb_build_object(
    'client_name', (select name from customers where id = p_customer), 'status', p_status,
    'payload', jsonb_build_object('customerId', p_customer, 'items', p_lines,
      'credit', case when p_credit_days is null then null else jsonb_build_object('days', p_credit_days) end)), p_key);
  return (r ->> 'id')::bigint;
end $$;

-- An order as the books hold it (the yard may not read saved_quotes itself since 0164; the seed may).
create function seed.q(p_id bigint) returns saved_quotes language sql stable security definer as $$ select * from saved_quotes where id = p_id $$;

-- The Store's writes for one order (src/core/store/supabase/order.ts claim, pick, finishPack, load, deliver).
create function seed.yard(p_id bigint, p_step text, p_worker text default 'W05', p_driver text default 'W10', p_short jsonb default '{}') returns void
language plpgsql as $$
declare
  ms bigint := (extract(epoch from now()) * 1000)::bigint;
  q saved_quotes;
  items jsonb;
  log jsonb;
begin
  q := seed.q(p_id);
  log := coalesce(q.payload -> 'stageLog', '[]'::jsonb);
  if p_step = 'claim' then
    perform store_patch_order(q.shop_id, p_id, jsonb_build_object('assignedWorkerId', p_worker, 'pickingStatus', 'in_progress',
      'pickingAssignedAt', ms, 'workerAcceptedAt', ms, 'pickCursor', 0), null,
      (select jsonb_agg(jsonb_build_object('idx', o - 1, 'pickStatus', 'pending')) from jsonb_array_elements(q.payload -> 'items') with ordinality x(e, o)));
  elsif p_step = 'pack' then
    -- every line packed in full, except those in p_short {"<idx>": packed}
    items := (select jsonb_agg(case when p_short ? (o - 1)::text
                 then jsonb_build_object('idx', o - 1, 'pickStatus', 'short', 'pickedQty', (p_short ->> (o - 1)::text)::numeric)
                 else jsonb_build_object('idx', o - 1, 'pickStatus', 'done', 'pickedQty', (e ->> 'qty')::numeric) end)
              from jsonb_array_elements(q.payload -> 'items') with ordinality x(e, o));
    perform store_patch_order(q.shop_id, p_id, jsonb_build_object('pickingStatus', 'done', 'pickingDoneAt', ms), null, items);
  elsif p_step = 'load' then
    perform store_patch_order(q.shop_id, p_id, jsonb_build_object(
      'carrier', jsonb_build_object('kind', 'staff', 'name', (select name from staff where id = p_driver), 'what', '', 'phone', '', 'at', ms, 'by', 'Musa Kiggundu', 'staffId', p_driver),
      'assignedDeliveryId', p_driver, 'stageEnteredAt', ms, 'stageLog', log || jsonb_build_object('status', 'pending_delivery', 'at', ms)), 'pending_delivery', null);
  elsif p_step = 'deliver' then
    perform store_patch_order(q.shop_id, p_id, jsonb_build_object(
      'deliveredTo', q.client_name, 'deliveredAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'deliveredPhotoKind', 'none', 'deliveredNote', 'Signed at the site',
      'stageEnteredAt', ms, 'stageLog', log || jsonb_build_object('status', 'completed', 'at', ms)), 'completed', null);
  end if;
end $$;

-- Through the whole yard: packed, loaded, delivered.
create function seed.ship(p_id bigint, p_driver text default 'W10') returns void language sql as $$
  select seed.yard(p_id, 'claim'), seed.yard(p_id, 'pack'), seed.yard(p_id, 'load', 'W05', p_driver), seed.yard(p_id, 'deliver') $$;

-- Move an order's dates back (direct, as the owner of the database: no function writes the past).
create function seed._back(p_id bigint, p_days numeric) returns void language plpgsql security definer as $$
declare d interval := make_interval(secs => p_days * 86400); ms bigint := (p_days * 86400000)::bigint;
begin
  set local session_replication_role = replica;  -- the guards judged the real write already
  update saved_quotes set
    date = (date - make_interval(days => ceil(p_days)::int))::date,
    invoiced_at = (invoiced_at - make_interval(days => ceil(p_days)::int))::date,
    invoiced_ts = invoiced_ts - d,
    payload = payload
      || jsonb_build_object('createdAt', to_char(((payload ->> 'createdAt')::timestamptz - d) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                            'savedAt', to_char(((payload ->> 'savedAt')::timestamptz - d) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                            'stageEnteredAt', (payload ->> 'stageEnteredAt')::bigint - ms)
      || case when payload ? 'deliveredAt' then jsonb_build_object('deliveredAt',
           to_char(((payload ->> 'deliveredAt')::timestamptz - d) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) else '{}'::jsonb end
      || case when payload ? 'pickingDoneAt' then jsonb_build_object('pickingDoneAt', (payload ->> 'pickingDoneAt')::bigint - ms) else '{}'::jsonb end
      || jsonb_build_object('stageLog', (select coalesce(jsonb_agg(e || jsonb_build_object('at', (e ->> 'at')::bigint - ms)), '[]')
                                          from jsonb_array_elements(coalesce(payload -> 'stageLog', '[]')) e))
   where id = p_id;
  update customer_debt_log set date = date - ceil(p_days)::int where quote_id = p_id and type = 'charge';
  update cash_txns set date = date - ceil(p_days)::int where quote_id = p_id and category = 'Invoice Payment';
  update decision_log set at = at - d where ref ->> 'id' = p_id::text;
end $$;
grant execute on all functions in schema seed to authenticated;

set role authenticated;
-- ---- past orders: taken, shipped, billed (ids from #0540)
create temp table h(name text primary key, id bigint);

select seed.who('a0000000-0000-0000-0000-000000000008');  -- Grace
insert into h select 'kato', seed.place('C001', jsonb_build_array(seed.line(1,'P-CEM',30,42500), seed.line(2,'P-SHT',20,47500)), 'preparing', 30);
insert into h select 'nansana', seed.place('C006', jsonb_build_array(seed.line(1,'P-SHT',30,47500), seed.line(2,'P-RDG',10,21250)), 'preparing', 21);
select seed.who('a0000000-0000-0000-0000-000000000009');  -- Brian
insert into h select 'kyali', seed.place('C002', jsonb_build_array(seed.line(1,'P-SHT',40,47500)), 'preparing', 14);
insert into h select 'lubowa', seed.place('C004', jsonb_build_array(seed.line(1,'P-TMB',10,11250), seed.line(2,'P-NL4',5,7500)), 'preparing');
select seed.who('a0000000-0000-0000-0000-00000000000a');  -- Faith
insert into h select 'ggaba', seed.place('C005', jsonb_build_array(seed.line(1,'P-PAD',4,15000), seed.line(2,'P-HNG',10,4375)), 'preparing');
insert into h select 'mukono', seed.place('C003', jsonb_build_array(seed.line(1,'P-SHT',16,47500), seed.line(2,'P-RDG',6,21250)), 'preparing');

-- Cash customers pay before the goods go (the Store's money gate): Brian and Faith take it.
select seed.who('a0000000-0000-0000-0000-000000000009');
select receive_payment(:shop, null, 150000, 'cash', null, (select id from h where name = 'lubowa'), null, null, null, null);
select seed.who('a0000000-0000-0000-0000-00000000000a');
select receive_payment(:shop, null, 103750, 'momo', null, (select id from h where name = 'ggaba'), 'MP2412A', null, null, null);
select receive_payment(:shop, null, 887500, 'bank', null, (select id from h where name = 'mukono'), 'STB-88123', null, null, null);

select seed.who('a0000000-0000-0000-0000-000000000006');  -- Musa
select seed.ship(id) from h order by id;

select seed.who('a0000000-0000-0000-0000-000000000002');  -- Ruth bills them
select invoice_order(:shop, id) from h order by id;

-- Kato pays part of theirs (Grace), Kyaligonza a little (Esther at the desk).
select seed.who('a0000000-0000-0000-0000-000000000008');
select receive_payment(:shop, 'C001', 1000000, 'bank', null, null, 'STB-90211', null, null, null);
select seed.who('a0000000-0000-0000-0000-000000000003');
select receive_payment(:shop, 'C002', 200000, 'cash', null, null, null, null, null, null);

reset role;
select seed._back(id, case name when 'nansana' then 33 when 'kato' then 12 when 'kyali' then 9 when 'mukono' then 6 when 'ggaba' then 3 else 2 end) from h;
set role authenticated;

-- ---- promises and goals
select seed.who('a0000000-0000-0000-0000-000000000008');  -- Grace: Kato will pay on Friday
insert into payment_promises(shop_id, id, customer_id, promised_on, made_on, amount, note)
  values (:shop, (next_row_id_blocks(:shop, array['row:payment_promise'], 1, '{}') ->> 'row:payment_promise')::bigint, 'C001', current_date + 2, current_date - 1, 800000, '');
select seed.who('a0000000-0000-0000-0000-000000000002');  -- Ruth sets the month's goals
select set_person_goal(:shop, 'a0000000-0000-0000-0000-000000000008', 35000000, date_trunc('month', current_date)::date, (date_trunc('month', current_date) + interval '1 month - 1 day')::date);
select set_person_goal(:shop, 'a0000000-0000-0000-0000-000000000009', 30000000, date_trunc('month', current_date)::date, (date_trunc('month', current_date) + interval '1 month - 1 day')::date);
select set_person_goal(:shop, 'a0000000-0000-0000-0000-00000000000a', 30000000, date_trunc('month', current_date)::date, (date_trunc('month', current_date) + interval '1 month - 1 day')::date);
reset role;
