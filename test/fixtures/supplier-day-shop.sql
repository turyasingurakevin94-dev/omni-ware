-- The sample shop (docs/canvas-cast.md) for a supplier's day, before Denis asks. Every name is the canvases'; the
-- order numbers, phones and selling prices are odd on purpose, so test/supplier-day-db.test.js can look for them in
-- everything a supplier is sent.
set local session_replication_role = replica;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000' || k)::uuid, 'u' || k || '@sample.test' from unnest(array['0a', '0b', '0c', '0e', '0f', '10', '11']) k;
insert into shops (id, name, created_by) values ('11111111-1111-1111-1111-111111111111', 'Mukasa Hardware', '00000000-0000-0000-0000-00000000000a');
create temp table shop on commit drop as select '11111111-1111-1111-1111-111111111111'::uuid as s;
insert into shop_members (shop_id, user_id, role, display_name) select s, ('00000000-0000-0000-0000-0000000000' || k)::uuid, r, n from shop,
  (values ('0a', 'owner', 'Joseph Mukasa'), ('0b', 'manager', 'Ruth Nakato'), ('0c', 'sales', 'Grace Akello'), ('0e', 'store', 'Musa Kiggundu'), ('0f', 'accounts', 'Esther Auma'), ('10', 'buyer', 'Denis Okello'), ('11', 'sourcing', 'Moses Lubega')) x(k, r, n);
insert into staff (shop_id, id, name, role, user_id) select s, 'W5', 'Denis Okello', 'buyer', '00000000-0000-0000-0000-000000000010' from shop;
insert into app_settings (shop_id, presets) select s, '{"shopPhone": "0700 000 111", "priceReview": {"staleDays": 30}}'::jsonb from shop on conflict (shop_id) do update set presets = excluded.presets;
insert into suppliers (shop_id, id, name, phone, terms_days) select s, i, n, p, d from shop,
  (values ('S1', 'Namanve Sheets', '0700 000 201', 14), ('S2', 'Nakawa Cement Depot', '0700 000 202', 7), ('S3', 'Owino Plumbing', '0700 000 203', null), ('S4', 'Katwe Fabricators', '0700 000 204', null), ('S5', 'Kiseka Steel', null, null)) x(i, n, p, d);
-- S1 is invited in the test. The others are in the app already.
insert into supplier_accounts (shop_id, supplier_id, phone, joined_at) select s, i, p, '2026-10-01T06:00:00Z' from shop, (values ('S2', '700000202'), ('S3', '700000203'), ('S4', '700000204')) x(i, p);
insert into products (shop_id, id, name, type, variants) select s, i, n, case when v is null then 'simple' else 'variable' end, coalesce(v, '[]')::jsonb from shop,
  (values ('P1', 'Iron sheet', '[{"combo": {"Gauge": "G28"}}, {"combo": {"Gauge": "G30"}}]'), ('P2', 'Ridge cap 3 m', null), ('P3', 'Valley gutter 2.4 m', null), ('P4', 'Roofing nails 3 in', null), ('P5', 'Flashing 2.4 m', null),
          ('P6', 'Gutter 4 in', null), ('P7', 'Cement 50 kg', null), ('P8', 'PVC pipe', null), ('P9', 'Wheelbarrow', null)) x(i, n, v);
insert into prices (id, shop_id, product_id, variant_idx, supplier_id, unit, retail, tiers, date, price_source, pack_qty) select i, s, p, v, su, u, r, jsonb_build_array(jsonb_build_object('minQty', 1, 'price', r)), d::date, 'manual', 0 from shop,
  (values (301, 'P1', '0', 'S1', 'pc', 38000, '2026-10-01'), (302, 'P1', '1', 'S1', 'pc', 29000, '2026-09-15'), (303, 'P2', null, 'S1', 'pc', 24000, '2026-10-01'), (304, 'P3', null, 'S1', 'pc', 41000, '2026-09-13'), (305, 'P4', null, 'S1', 'kg', 8000, '2026-09-17'),
          (306, 'P5', null, 'S1', 'pc', 18000, '2026-10-01'), (307, 'P6', null, 'S1', 'pc', 32000, '2026-10-01'), (308, 'P1', '0', 'S2', 'pc', 36777, '2026-10-01'), (309, 'P7', null, 'S2', 'bag', 33773, '2026-10-01')) x(i, p, v, su, u, r, d);

insert into customers (shop_id, id, name, phone, debt) select s, i, n, p, 0 from shop, (values ('C1', 'Kato Construction', '0700 555 301'), ('C2', 'Mukono Roofing', '0700 555 302'), ('C3', 'Lubowa Builders', '0700 555 303')) x(i, n, p);
insert into agents (shop_id, id, name, payment_term) select s, 'A1', 'Peter Sserwadda', 'prepay' from shop;
-- Three orders in Checking: two want Namanve's sheets, the third is made one after the Ask.
insert into saved_quotes (id, shop_id, client_name, client_phone, date, status, payload) overriding system value
select i, s, n, p, '2026-10-17', case when i = 88552 then 'preparing' else 'draft' end, jsonb_build_object('customerId', c, 'customerName', n, 'takenBy', '00000000-0000-0000-0000-00000000000c', 'originAgentId', 'A1', 'items', it::jsonb) from shop, (values
  (88550, 'Kato Construction', '0700 555 301', 'C1', '[{"lineId":1,"productId":"P1","variantIdx":0,"productName":"Iron sheet","unit":"pc","qty":40,"price":38000,"sellPrice":47111,"supplierId":"S1"},
     {"lineId":2,"productId":"P2","variantIdx":null,"productName":"Ridge cap 3 m","unit":"pc","qty":6,"price":24000,"sellPrice":31337,"supplierId":"S1"},
     {"lineId":3,"productId":"P7","variantIdx":null,"productName":"Cement 50 kg","unit":"bag","qty":77,"price":33773,"sellPrice":39913,"supplierId":"S2"}]'),
  (88551, 'Mukono Roofing', '0700 555 302', 'C2', '[{"lineId":1,"productId":"P1","variantIdx":0,"productName":"Iron sheet","unit":"pc","qty":20,"price":38000,"sellPrice":47111,"supplierId":"S1"},
     {"lineId":2,"productId":"P2","variantIdx":null,"productName":"Ridge cap 3 m","unit":"pc","qty":4,"price":24000,"sellPrice":31337,"supplierId":"S1"}]'),
  (88552, 'Lubowa Builders', '0700 555 303', 'C3', '[{"lineId":1,"productId":"P4","variantIdx":null,"productName":"Roofing nails 3 in","unit":"kg","qty":5,"price":8000,"sellPrice":11119,"supplierId":"S1"}]')) x(i, n, p, c, it);
-- Katwe's ten wheelbarrows, left with the shop on 1 Sep: four sold.
insert into saved_quotes (id, shop_id, client_name, client_phone, date, status, invoiced, invoiced_at, payload) overriding system value
select 88540, s, 'Kato Construction', '0700 555 301', '2026-10-05', 'completed', true, '2026-10-05', '{"customerId": "C1", "items": [{"lineId": 1, "productId": "P9", "variantIdx": null, "productName": "Wheelbarrow", "unit": "pc", "qty": 4, "price": 95000, "sellPrice": 121117, "supplierId": "__stock__", "_stockLots": [{"qty": 4, "cost": 95000, "consign": "S4"}]}]}'::jsonb from shop;
insert into stock_lots (shop_id, key, qty, cost, consign) select s, 'P9', 6, 95000, 'S4' from shop;
insert into stock_log (shop_id, key, product_id, type, delta, date, supplier_id) select s, 'P9', 'P9', t, d, dt::date, su from shop, (values ('restock', 10, '2026-09-01', 'S4'), ('count', 0, '2026-10-15', null)) x(t, d, dt, su);
insert into stock_counts (shop_id, counted_by, lines, status, created_at) select s, '00000000-0000-0000-0000-00000000000e', '[{"productId": "P9", "name": "Wheelbarrow", "counted": 6}]', 'accepted', '2026-10-15T07:00:00Z' from shop;

-- A search of Moses', with who wants it.
insert into sourcing_leads (id, shop_id, name, status, requests, candidates) select 'SRC-1', s, 'Valley flashing 3 m', 'asked',
  '[{"qty": 15, "unit": "pcs", "customerName": "Lubowa Builders", "customerPhone": "0700 555 303", "orderId": 88552}]'::jsonb, '[]'::jsonb from shop;
-- Older bills of Namanve's, paid.
insert into purchase_invoices (id, shop_id, date, payload) overriding system value select i, s, d::date, jsonb_build_object('supplierId', 'S1', 'supplierName', 'Namanve Sheets', 'supplierRef', r, 'recordedBy', '00000000-0000-0000-0000-00000000000f', 'voided', false,
    'items', jsonb_build_array(jsonb_build_object('productId', 'P1', 'variantIdx', 0, 'productName', 'Iron sheet', 'unit', 'pc', 'qty', 50, 'price', a / 50)), 'amountPaid', a, 'payments', jsonb_build_array(jsonb_build_object('date', pd, 'amount', a, 'account', ac))) from shop,
  (values (720, '2026-09-19', '2191', 1900000, '2026-10-03', 'bank'), (711, '2026-09-08', '2184', 1140000, '2026-09-22', 'momo')) x(i, d, r, a, pd, ac);
insert into supplier_commissions (shop_id, id, supplier_id, period, amount) overriding system value select s, 1, 'S1', '2026-09', 45000 from shop;
