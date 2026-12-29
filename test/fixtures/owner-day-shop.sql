-- The sample shop (docs/canvas-cast.md) on the morning of Fri 16 Oct 2026, for test/owner-day-db.test.js: what the owner's
-- log of Sat 17 Oct (docs/canvas/owner-agent/tools/day.py) is about. Every name is the canvases'.
set local session_replication_role = replica;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000' || k)::uuid, 'u' || k || '@sample.test' from unnest(array['0a', '0b', '0c', '0d', '0e', '0f', '10', '11', '12', '13', '14', '15']) k;
insert into shops (id, name, created_by) values ('11111111-1111-1111-1111-111111111111', 'Mukasa Hardware', '00000000-0000-0000-0000-00000000000a');
create temp table shop on commit drop as select '11111111-1111-1111-1111-111111111111'::uuid as s;
-- 0d: an admin's login with no name on the team; nobody of that role is on the canvas.
insert into shop_members (shop_id, user_id, role, display_name) select s, ('00000000-0000-0000-0000-0000000000' || k)::uuid, r, n from shop,
  (values ('0a', 'owner', 'Joseph Mukasa'), ('0b', 'manager', 'Ruth Nakato'), ('0c', 'sales', 'Grace Akello'), ('0d', 'admin', 'Office admin'), ('0e', 'store', 'Musa Kiggundu'), ('0f', 'accounts', 'Esther Auma'), ('10', 'buyer', 'Denis Okello'), ('11', 'sourcing', 'Moses Lubega'),
          ('13', 'sales', 'Brian Ouma'), ('14', 'sales', 'Faith Nambi'), ('15', 'staff', 'Hassan')) x(k, r, n);
insert into staff (shop_id, id, name, phone, role, user_id, pay_basis, pay_rate) select s, i, n, '', r, u::uuid, b, p from shop,
  (values ('W1', 'Ruth Nakato', 'manager', '00000000-0000-0000-0000-00000000000b', 'monthly', 1200000), ('W2', 'Esther Auma', 'accounts', '00000000-0000-0000-0000-00000000000f', 'monthly', 1000000),
          ('W3', 'Grace Akello', 'sales', '00000000-0000-0000-0000-00000000000c', 'monthly', 800000), ('W4', 'Brian Ouma', 'sales', '00000000-0000-0000-0000-000000000013', 'monthly', 800000), ('W5', 'Faith Nambi', 'sales', '00000000-0000-0000-0000-000000000014', 'monthly', 800000),
          ('W6', 'Denis Okello', 'buyer', '00000000-0000-0000-0000-000000000010', 'monthly', 900000), ('W7', 'Musa Kiggundu', 'store', '00000000-0000-0000-0000-00000000000e', 'monthly', 700000), ('W8', 'Joy Namata', 'store', null, 'monthly', 600000),
          ('W9', 'Hassan', 'delivery', '00000000-0000-0000-0000-000000000015', 'monthly', 600000), ('W10', 'Ssali', 'delivery', null, 'monthly', 600000), ('W11', 'Moses Lubega', 'sourcing', '00000000-0000-0000-0000-000000000011', 'monthly', 1100000)) x(i, n, r, u, b, p);
insert into agents (shop_id, id, user_id, name, payment_term) select s, 'A1', '00000000-0000-0000-0000-000000000012', 'Peter Sserwadda', 'prepay' from shop;
insert into suppliers (shop_id, id, name, terms_days) select s, i, n, d from shop, (values ('S1', 'Nakawa Cement Depot', 7), ('S2', 'Kiseka Steel', 14), ('S3', 'Owino Plumbing', null), ('S4', 'Namanve Sheets', null), ('S5', 'Katwe Fabricators', 7), ('S6', 'Ndeeba Timber Works', null)) x(i, n, d);
insert into products (shop_id, id, name) select s, i, n from shop, (values ('P1', 'Cement 50 kg'), ('P2', 'Y12 rebar 12 m'), ('P3', 'PVC pipe 4 in'), ('P4', 'Iron sheet G28'), ('P5', 'Ridge cap 3 m'), ('P6', 'Wall plugs'), ('P7', 'Timber 4x2')) x(i, n);
update products set wholesale_markup_type = 'percent', wholesale_markup_value = 25 where id = 'P1';
insert into prices (id, shop_id, product_id, supplier_id, wholesale, retail, date) overriding system value select i, s, p, su, c, c, '2026-10-01' from shop,
  (values (1, 'P1', 'S1', 34000), (2, 'P2', 'S2', 42000), (3, 'P3', 'S3', 28000), (4, 'P4', 'S4', 38000), (5, 'P5', 'S4', 27000), (6, 'P6', 'S3', 3000), (7, 'P7', 'S6', 9000)) x(i, p, su, c);
insert into stock (shop_id, key, product_id, qty) select s, p, p, q from shop, (values ('P1', 26), ('P4', 60), ('P6', 40)) x(p, q);
insert into stock_lots (id, shop_id, key, qty, cost) overriding system value select i, s, k, q, c from shop, (values (9001, 'P1', 26, 34000), (9002, 'P4', 60, 38000), (9003, 'P6', 40, 3000)) x(i, k, q, c);
insert into app_settings (shop_id, presets) select s, '{"defaultMarkup": {"wholesaleType": "percent", "wholesaleValue": 25}, "creditHold": {"on": true, "days": 21}, "priceReview": {"perDay": 6}}'::jsonb from shop on conflict (shop_id) do update set presets = excluded.presets;
insert into customers (shop_id, id, name, debt, credit_limit, terms_days) select s, i, n, d, l, t from shop,
  (values ('C1', 'Kato Construction', 0, 5000000, 30), ('C2', 'Ggaba Stores', 0, 2000000, 30), ('C3', 'Kyaligonza & Sons', 0, 1000000, 14), ('C4', 'Lubowa Builders', 0, null::numeric, null::int), ('C5', 'Mukono Roofing', 0, null, null), ('C6', 'Nansana Hardware', 0, null, null)) x(i, n, d, l, t);
insert into manager_notes (shop_id, kind, date, status, body) select s, 'target', '2026-10-01', 'open', jsonb_build_object('metric', 'sales', 'aim', a, 'from', '2026-10-01', 'to', '2026-10-31', 'baseline', 0, 'unit', 'UGX', 'who', u, 'whoName', n) from shop,
  (values ('00000000-0000-0000-0000-000000000013', 'Brian Ouma', 30000000)) x(u, n, a);

-- One line each: order, customer, who took it, stage, billed on, item, count, cost, price, paid. 545 has 200,000 in; 546 and 548 are the 24-hour run's.
insert into saved_quotes (id, shop_id, client_name, date, status, invoiced, invoiced_at, amount_paid, voided, payload) overriding system value
select i, s, n, '2026-10-15', st, b is not null, b::date, paid, false,
       jsonb_build_object('customerId', c, 'client', jsonb_build_object('name', n), 'takenBy', ('00000000-0000-0000-0000-0000000000' || tk), 'placedBy', ('00000000-0000-0000-0000-0000000000' || tk), 'createdAt', '2026-10-15T07:00:00Z', 'debtCharged', case when b is not null then q * p - paid else 0 end,
         'stageEnteredAt', extract(epoch from dl::timestamptz) * 1000, 'payments', case when paid > 0 then jsonb_build_array(jsonb_build_object('id', 1, 'date', '2026-10-15', 'amount', paid, 'method', 'cash', 'cashTxnId', 900)) else '[]'::jsonb end,
         'items', jsonb_build_array(jsonb_build_object('lineId', 1, 'productId', pr, 'productName', w, 'unit', 'piece', 'qty', q, 'price', k, 'sellPrice', p, 'supplierId', '__stock__')))
         || case when st = 'completed' then jsonb_build_object('deliveredAt', dl) else '{}'::jsonb end
  from shop, (values
    (544, 'Kato Construction', 'C1', '0c', 'completed', '2026-10-15', '2026-10-15T09:00:00Z', 'P1', 'Cement 50 kg', 8, 34000, 40000, 0), (545, 'Kato Construction', 'C1', '0c', 'completed', '2026-10-15', '2026-10-15T09:00:00Z', 'P1', 'Cement 50 kg', 8, 34000, 40000, 200000),
    (546, 'Mukono Roofing', 'C5', '14', 'completed', null, '2026-10-16T05:30:00Z', 'P1', 'Cement 50 kg', 10, 34000, 40000, 0), (547, 'Lubowa Builders', 'C4', '13', 'completed', '2026-10-15', '2026-10-15T09:00:00Z', 'P3', 'PVC pipe 4 in', 5, 15000, 18750, 0),
    (548, 'Kato Construction', 'C1', '0c', 'completed', null, '2026-10-16T14:00:00Z', 'P1', 'Cement 50 kg', 10, 34000, 43000, 0), (549, 'Kato Construction', 'C1', '13', 'draft', null, '2026-10-17T04:00:00Z', 'P4', 'Iron sheet G28', 30, 38000, 47500, 0),
    (550, 'Kato Construction', 'C1', '0c', 'preparing', null, '2026-10-17T04:00:00Z', 'P4', 'Iron sheet G28', 40, 38000, 47500, 0), (551, 'Nansana Hardware', 'C6', '0c', 'draft', null, '2026-10-17T04:00:00Z', 'P4', 'Iron sheet G28', 20, 38000, 62000, 0),
    (552, 'Mukono Roofing', 'C5', '14', 'draft', null, '2026-10-17T05:00:00Z', 'P5', 'Ridge cap 3 m', 10, 27000, 26000, 0), (553, 'Mukono Roofing', 'C5', '14', 'draft', null, '2026-10-17T05:00:00Z', 'P4', 'Iron sheet G28', 25, 38000, 51500, 0),
    (554, 'Lubowa Builders', 'C4', '0c', 'awaiting_goods', null, '2026-10-17T10:00:00Z', 'P7', 'Timber 4x2', 10, 9000, 11250, 0),
    (555, 'Kyaligonza & Sons', 'C3', '0c', 'draft', null, '2026-10-17T05:35:00Z', 'P4', 'Iron sheet G28', 30, 38000, 47500, 0), (556, 'Ggaba Stores', 'C2', '0c', 'draft', null, '2026-10-17T05:35:00Z', 'P1', 'Cement 50 kg', 10, 34000, 43000, 0),
    (560, 'Nansana Hardware', 'C6', '12', 'preparing', null, '2026-10-17T15:20:00Z', 'P1', 'Cement 50 kg', 20, 34000, 42500, 0), (563, 'Kyaligonza & Sons', 'C3', '13', 'draft', null, '2026-10-17T12:50:00Z', 'P6', 'Wall plugs', 2, 3000, 0, 0)) x(i, n, c, tk, st, b, dl, pr, w, q, k, p, paid);
update saved_quotes set payload = payload || '{"originAgentId": "A1", "originAgentName": "Peter Sserwadda", "shopConfirmedAt": "2026-10-17T05:00:00Z", "agentChange": {"at": "2026-10-17T08:00:00Z", "lines": [{"name": "Cement 50 kg", "productId": "P1", "from": 20, "to": 12}]}}' where id = 560;
insert into cash_txns (id, shop_id, date, account, type, category, amount, description, time, quote_id, entered_by) overriding system value select i, s, d::date, 'cash', 'receipt', c, a, w, '10:00', q, '00000000-0000-0000-0000-00000000000c' from shop,
  (values (900, '2026-10-15', 'Invoice Payment', 200000, 'Payment — INV-0545', 545), (901, '2026-09-22', 'Customer Payment', 276000, 'Payment — Lubowa Builders', null), (902, '2026-10-01', 'Customer Payment', 600000, 'Payment — Ggaba Stores', null)) x(i, d, c, a, w, q);
insert into customer_debt_log (id, shop_id, customer_id, date, type, amount, note, cash_txn_id) select i, s, c, d::date, 'payment', a, 'Payment', t from shop, (values (1, 'C4', '2026-09-22', 276000, 901), (2, 'C2', '2026-10-01', 600000, 902)) x(i, c, d, a, t);

insert into purchase_invoices (id, shop_id, date, payload) overriding system value select i, s, d::date, jsonb_build_object('supplierId', su, 'supplierName', n, 'supplierRef', r, 'items', jsonb_build_array(jsonb_build_object('productName', w, 'unit', 'piece', 'qty', q, 'price', p)),
         'amountPaid', 0, 'payments', '[]'::jsonb, 'voided', false, 'dueDate', due) from shop,
  (values (701, '2026-10-03', 'S2', 'Kiseka Steel', '4471', 'Y12 rebar 12 m', 20, 62000, '2026-10-17'), (702, '2026-10-12', 'S1', 'Nakawa Cement Depot', '0932', 'Cement 50 kg', 30, 34000, '2026-10-17')) x(i, d, su, n, r, w, q, p, due);
insert into agent_commission_claims (shop_id, id, agent_id, month, bonus_amount, status, requested_at) overriding system value select s, 7, 'A1', '2026-09', 84000, 'requested', '2026-10-16T05:30:00Z' from shop;
insert into stock_reports (id, shop_id, key, product_id, name, qty, why, status, reported_by, reported_by_name) select '00000000-0000-0000-0000-0000000000a1', s, 'P1', 'P1', 'Cement 50 kg', 3, 'damaged', 'sent', '00000000-0000-0000-0000-00000000000e', 'Musa Kiggundu' from shop;
insert into restock_buys (id, shop_id, product_id, qty, unit, supplier_id, price, status, created_by) select ('00000000-0000-0000-0000-0000000000' || i)::uuid, s, p, q, 'pack', su, c, 'planned', '00000000-0000-0000-0000-000000000010' from shop, (values ('b1', 'P6', 200, 'S3', 1492.5), ('b2', 'P2', 40, 'S2', 42000)) x(i, p, q, su, c);
insert into buyer_handoffs (id, shop_id, kind, for_role, payload, status, created_by) select '00000000-0000-0000-0000-0000000000c1', s, 'trip_cash', 'accounts', '{"amount": 1500000, "for": "Denis Okello", "roundOf": "TRIP-BB-1"}', 'open', '00000000-0000-0000-0000-000000000010' from shop;
insert into collection_trips (id, shop_id, supplier_id, status, assigned_worker_id, cash_given, lines, created_at, collected_at, confirmed_at, yard_checked_at, yard_checked_by) select i, s, su, st, 'W6', g, l::jsonb, '2026-10-17T04:00:00Z', c::timestamptz, y::timestamptz, y::timestamptz, case when y is not null then '00000000-0000-0000-0000-00000000000e'::uuid end from shop, (values
  ('TRIP-AA-1', 'S3', 'confirmed', null::numeric, '[{"productId": "P3", "productName": "PVC pipe 4 in", "unit": "piece", "qty": 12, "gotQty": 12, "yardQty": 11, "gotPrice": 28000}]', '2026-10-17T05:00:00Z', '2026-10-17T06:00:00Z'),
  ('TRIP-BB-1', 'S4', 'collected', 0, '[{"productId": "P4", "productName": "Iron sheet G28", "unit": "piece", "qty": 20, "gotQty": 20, "gotPrice": 65900}]', '2026-10-17T11:30:00Z', null),
  ('TRIP-CC-1', 'S1', 'open', null, '[{"productId": "P1", "productName": "Cement 50 kg", "unit": "bag", "qty": 4}]', null, null)) x(i, su, st, g, l, c, y);
update collection_trips set assigned_worker_id = null where id = 'TRIP-CC-1';
insert into store_asks (id, shop_id, kind, payload, asked_by, asked_by_name, status) select ('00000000-0000-0000-0000-0000000000' || i)::uuid, s, 'extra', p::jsonb, '00000000-0000-0000-0000-00000000000e', 'Musa Kiggundu', 'sent' from shop,
  (values ('d1', '{"name": "Wall plugs", "qty": 3, "productId": "P6", "supplierId": "S3"}'), ('d2', '{"name": "Timber 4x2", "qty": 1, "productId": "P7", "supplierId": "S6"}')) x(i, p);
insert into stock_counts (id, shop_id, aisle, counted_by, counted_by_name, lines, status) select ('00000000-0000-0000-0000-0000000000' || i)::uuid, s, a, '00000000-0000-0000-0000-00000000000e', 'Musa Kiggundu', l::jsonb, 'sent' from shop,
  (values ('e1', 'Aisle 2', '[{"key": "P6", "productId": "P6", "name": "Wall plugs", "counted": 38, "system": 40}]'), ('e2', 'Aisle 3', '[{"key": "P4", "productId": "P4", "name": "Iron sheet G28", "counted": 10, "system": 60}]')) x(i, a, l);
insert into cash_days (shop_id, date, opening, opening_set) select s, '2026-10-16', '{"cash": 2147000, "momo": 0, "bank": 5000000}', true from shop;
