-- The sample shop (docs/canvas-cast.md) on the morning of Sat 17 Oct 2026, before its cash book is opened: who owes,
-- what is to pay, a trip back and one asked for. Every name is the canvases'. For test/accounts-day-db.test.js.
set local session_replication_role = replica;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000' || k)::uuid, 'u' || k || '@sample.test' from unnest(array['0a', '0b', '0c', '0e', '0f', '10', '11', '12']) k;
insert into shops (id, name, created_by) values ('11111111-1111-1111-1111-111111111111', 'Mukasa Hardware', '00000000-0000-0000-0000-00000000000a');
create temp table shop on commit drop as select '11111111-1111-1111-1111-111111111111'::uuid as s;
insert into shop_members (shop_id, user_id, role, display_name) select s, ('00000000-0000-0000-0000-0000000000' || k)::uuid, r, n from shop,
  (values ('0a', 'owner', 'Joseph Mukasa'), ('0b', 'manager', 'Ruth Nakato'), ('0c', 'sales', 'Grace Akello'), ('0e', 'store', 'Musa Kiggundu'), ('0f', 'accounts', 'Esther Auma'), ('10', 'buyer', 'Denis Okello'), ('11', 'sourcing', 'Moses Lubega')) x(k, r, n);
insert into staff (shop_id, id, name, role, user_id, pay_basis, pay_rate) select s, i, n, r, u::uuid, b, p from shop,
  (values ('W1', 'Ruth Nakato', 'manager', '00000000-0000-0000-0000-00000000000b', 'monthly', 900000), ('W3', 'Grace Akello', 'sales', '00000000-0000-0000-0000-00000000000c', null, null),
          ('W5', 'Denis Okello', 'buyer', '00000000-0000-0000-0000-000000000010', 'weekly', 140000), ('W7', 'Musa Kiggundu', 'store', '00000000-0000-0000-0000-00000000000e', 'monthly', 600000), ('W8', 'Hassan', 'driver', null, 'daily', 15000)) x(i, n, r, u, b, p);
insert into agents (shop_id, id, user_id, name, payment_term) select s, 'A1', '00000000-0000-0000-0000-000000000012', 'Peter Sserwadda', 'prepay' from shop;
insert into suppliers (shop_id, id, name, terms_days) select s, i, n, d from shop, (values ('S1', 'Nakawa Cement Depot', 7), ('S2', 'Kiseka Steel', 14), ('S3', 'Owino Plumbing', null), ('S4', 'Namanve Sheets', null)) x(i, n, d);
insert into products (shop_id, id, name) select s, i, n from shop, (values ('P1', 'Cement 50 kg'), ('P2', 'Y12 rebar'), ('P3', 'PVC pipe'), ('P4', 'Roofing sheet')) x(i, n);
insert into app_settings (shop_id, presets) select s, '{}'::jsonb from shop on conflict (shop_id) do nothing;

insert into customers (shop_id, id, name, debt) select s, i, n, d from shop,
  (values ('C1', 'Kato Construction', 500000), ('C2', 'Ggaba Stores', 525000), ('C3', 'Kyaligonza & Sons', 376000), ('C4', 'Lubowa Builders', 0), ('C5', 'Mukono Roofing', 320000), ('C6', 'Nansana Hardware', 0)) x(i, n, d);
insert into customer_debt_log (id, shop_id, customer_id, date, type, amount, note) select 1, s, 'C2', '2026-09-07', 'charge', 125000, 'Opening balance' from shop;
-- Orders: one line each; nothing was paid on any before this book was opened.
insert into saved_quotes (id, shop_id, client_name, date, status, invoiced, invoiced_at, amount_paid, voided, payload) overriding system value
select i, s, n, d::date, case when inv then 'completed' else 'preparing' end, inv, case when inv then d::date end, 0, false,
       jsonb_build_object('customerId', c, 'takenBy', '00000000-0000-0000-0000-00000000000c', 'createdAt', d || 'T07:00:00Z', 'debtCharged', case when inv then a else 0 end, 'payments', '[]'::jsonb,
         'items', jsonb_build_array(jsonb_build_object('lineId', 1, 'productId', p, 'productName', w, 'unit', 'piece', 'qty', q, 'price', 100, 'sellPrice', a / q, 'supplierId', '__stock__')
           || case when lot is null then '{}'::jsonb else jsonb_build_object('_stockLots', jsonb_build_array(jsonb_build_object('qty', q, 'cost', lot, 'consign', 'S4'))) end))
         || case when ag then jsonb_build_object('originAgentId', 'A1', 'shopConfirmedAt', '2026-10-17T05:00:00Z') else '{}'::jsonb end
  from shop, (values
    (520, 'Kato Construction', 'C1', '2026-09-14', true, 300000, 10, 'P1', 'Cement 50 kg', null::int, false), (545, 'Kato Construction', 'C1', '2026-10-15', true, 200000, 5, 'P1', 'Cement 50 kg', null, false),
    (533, 'Ggaba Stores', 'C2', '2026-10-05', true, 400000, 10, 'P2', 'Y12 rebar', null, false),
    (541, 'Kyaligonza & Sons', 'C3', '2026-10-10', true, 100000, 10, 'P3', 'PVC pipe', null, false), (547, 'Kyaligonza & Sons', 'C3', '2026-10-16', true, 276000, 12, 'P1', 'Cement 50 kg', null, false),
    (549, 'Mukono Roofing', 'C5', '2026-10-12', true, 320000, 10, 'P4', 'Roofing sheet', 21000, false),
    (551, 'Lubowa Builders', 'C4', '2026-10-16', false, 150000, 10, 'P3', 'PVC pipe', null, false),
    (552, 'Nansana Hardware', 'C6', '2026-10-16', false, 210000, 10, 'P1', 'Cement 50 kg', null, true), (553, 'Nansana Hardware', 'C6', '2026-10-16', false, 90000, 10, 'P3', 'PVC pipe', null, true),
    (554, 'Nansana Hardware', 'C6', '2026-10-16', false, 60000, 10, 'P3', 'PVC pipe', null, true)) x(i, n, c, d, inv, a, q, p, w, lot, ag);
insert into agent_mobile_payments (id, shop_id, agent_id, order_id, provider, phone, amount, status, provider_transaction_id, external_reference) overriding system value select 1, s, 'A1', 554, 'mtn', '256700000000', 60000, 'successful', 'MM554', gen_random_uuid() from shop;
insert into agent_commission_claims (shop_id, id, agent_id, month, bonus_amount, status, requested_at) overriding system value select s, 7, 'A1', '2026-09', 84000, 'requested', '2026-10-16T05:30:00Z' from shop;

insert into purchase_invoices (id, shop_id, date, payload) overriding system value select i, s, d::date, jsonb_build_object('supplierId', su, 'supplierName', n, 'supplierRef', r, 'items', jsonb_build_array(jsonb_build_object('productName', w, 'unit', 'piece', 'qty', q, 'price', p)),
         'amountPaid', 0, 'payments', '[]'::jsonb, 'voided', false, 'dueDate', due) from shop,
  (values (701, '2026-10-03', 'S2', 'Kiseka Steel', '4471', 'Y12 rebar', 10, 62000, '2026-10-17'), (702, '2026-10-12', 'S1', 'Nakawa Cement Depot', '0932', 'Cement 50 kg', 10, 34000, '2026-10-19')) x(i, d, su, n, r, w, q, p, due);
insert into rent_agreements (id, shop_id, premises, landlord, amount, due_day, start_month) overriding system value select 31, s, 'The yard', 'Mr Kasozi', 900000, 17, '2026-10' from shop;
insert into loans (id, shop_id, lender, principal, rate_pct, method, term_months, started_on, round_to, payload) overriding system value select 41, s, 'Centenary Bank', 1200000, 0, 'reducing_balance', 12, '2026-08-17', 0, '{"repayments": [{"date": "2026-09-01", "amount": 100000}]}' from shop;
insert into fixed_assets (id, shop_id, name, category, cost, acquired_on, method, life_months) overriding system value select 51, s, 'Old scale', 'Machine', 300000, '2025-01-10', 'straight_line', 60 from shop;

-- Denis' rounds, back in the yard (one paid from his own pocket), and a supplier's own delivery the yard counted in.
insert into collection_trips (id, shop_id, supplier_id, status, assigned_worker_id, cash_given, lines, pay, created_at, collected_at, confirmed_at, yard_checked_by, difference_accepted_at, difference_accepted_by)
select i, s, su, st, w, null, l::jsonb, p::jsonb, '2026-10-17T04:00:00Z', '2026-10-17T07:00:00Z', c::timestamptz, case when c is null then null else '00000000-0000-0000-0000-00000000000e'::uuid end, df::timestamptz, case when df is null then null else '00000000-0000-0000-0000-00000000000b'::uuid end from shop, (values
  ('TRIP-AA-1', 'S1', 'collected', 'W5', '[{"productId":"P1","productName":"Cement 50 kg","unit":"bag","qty":4,"gotQty":4,"gotPrice":30000}]', '{"amount": 120000}', null, null),
  ('TRIP-AA-2', 'S3', 'collected', 'W5', '[{"productId":"P3","productName":"PVC pipe","unit":"piece","qty":2,"gotQty":2,"gotPrice":25000}]', '{"amount": 50000}', null, null),
  ('TRIP-BB-1', 'S1', 'collected', 'W5', '[{"productId":"P1","productName":"Cement 50 kg","unit":"bag","qty":4,"gotQty":4,"gotPrice":30000}]', '{"amount": 120000}', null, null),
  ('TRIP-CC-1', 'S3', 'collected', 'W5', '[{"productId":"P3","productName":"PVC pipe","unit":"piece","qty":1,"gotQty":1,"gotPrice":30000}]', '{"amount": 30000, "own": true}', null, null),
  ('TRIP-GG-1', 'S1', 'confirmed', '__supplier__', '[{"productId":"P1","productName":"Cement 50 kg","unit":"bag","qty":20,"gotQty":20,"yardQty":20,"gotPrice":34000}]', null, '2026-10-17T05:30:00Z', null),
  ('TRIP-FF-1', 'S3', 'confirmed', 'W5', '[{"productId":"P3","productName":"PVC pipe","unit":"piece","qty":4,"gotQty":4,"yardQty":3,"gotPrice":28000}]', null, '2026-10-17T05:30:00Z', '2026-10-17T05:45:00Z')) x(i, su, st, w, l, p, c, df);
