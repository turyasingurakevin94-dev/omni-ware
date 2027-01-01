-- This morning (seed.sql runs this after seed-history.sql): the orders and
-- asks that wait on Ruth, one or more of every kind the Manager's Today queue
-- shows (src/core/manager/supabase/asks.ts), each written the way its asker's
-- app writes it. The kind each makes is in the comment beside it.
set role authenticated;
create temp table o(name text primary key, id bigint);

-- ---- Sales takes the morning's orders (place_order)
select seed.who('a0000000-0000-0000-0000-000000000008');  -- Grace
-- price · under: 20 bags at 40,000, under the shop's 42,500
insert into o select 'under', seed.place('C001', jsonb_build_array(seed.under(seed.line(1,'P-CEM',20,40000), 42500)), 'draft', 30);
-- credit · age: Nansana's bill is 33 days old, past the 21-day hold
insert into o select 'age', seed.place('C006', jsonb_build_array(seed.line(1,'P-CEM',10,42500)), 'draft', 21);
-- short: 30 sheets and 10 ridges on Kato's account, the yard finds 6 ridges
insert into o select 'short', seed.place('C001', jsonb_build_array(seed.line(1,'P-SHT',30,47500), seed.line(2,'P-RDG',10,21250)), 'preparing', 30);
-- cancel: Lubowa changed their mind
insert into o select 'cancel', seed.place('C004', jsonb_build_array(seed.line(1,'P-CEM',5,42500)), 'preparing');
-- agent: an order Peter Sserwadda brought in (his app's ask is set below)
insert into o select 'agent', seed.place('C005', jsonb_build_array(seed.line(1,'P-CEM',20,42500)), 'draft');

select seed.who('a0000000-0000-0000-0000-000000000009');  -- Brian
-- price · coming: a water tank nobody has priced (no cost, no price)
insert into o select 'coming', seed.place('C004', jsonb_build_array(seed.line(1,'P-TNK',1,null,'') - 'sellPrice'
  || '{"supplierId":"","priceNote":"nocost","priceBy":"a0000000-0000-0000-0000-000000000009","priceAsk":true}'::jsonb), 'draft');
-- credit · limit: Kyaligonza owes 1,738,000 of 2,500,000; 20 more sheets on credit is over
insert into o select 'limit', seed.place('C002', jsonb_build_array(seed.line(1,'P-SHT',20,47500)), 'draft', 14);
-- given: one hinge pair at 0 with no why
insert into o select 'given', seed.place('C003', jsonb_build_array(seed.line(1,'P-PAD',2,15000), seed.line(2,'P-HNG',1,0)), 'draft');
-- bill · OWSML: two washers (750), delivered two days ago, the 24-hour run could not bill it
insert into o select 'small', seed.place('C005', jsonb_build_array(seed.line(1,'P-WSH',2,375)), 'preparing');

select seed.who('a0000000-0000-0000-0000-00000000000a');  -- Faith
-- credit · nolimit: Mukono Roofing on credit with no limit set
insert into o select 'nolimit', seed.place('C003', jsonb_build_array(seed.line(1,'P-TMB',20,11250)), 'draft', 7);
-- price · up: 12 PVC pipes from Owino at 28,000, sold at 35,000; Denis finds them at 36,000 (below)
insert into o select 'up', seed.place('C005', jsonb_build_array(seed.line(1,'P-PVC',12,35000,'S04') || '{"supplierName":"Owino Plumbing"}'), 'draft');
-- storecredit: Ggaba's plugs packed, not paid; the yard asks "on credit?"
insert into o select 'letgo', seed.place('C005', jsonb_build_array(seed.line(1,'P-PLG',10,1875), seed.line(2,'P-NL4',3,7500)), 'preparing');
-- twins: the same order for Kato placed twice, a minute apart
insert into o select 'twin1', seed.place('C001', jsonb_build_array(seed.line(1,'P-TMB',8,11250)), 'preparing', 30);
insert into o select 'twin2', seed.place('C001', jsonb_build_array(seed.line(1,'P-TMB',8,11250)), 'preparing', 30);

-- counter: a walk-in at the counter, a padlock at 13,000 (shop's 15,000), paid; the price waits
select seed.who('a0000000-0000-0000-0000-000000000008');
insert into o select 'counter', (counter_sale(:shop, null, jsonb_build_object('client_name', 'Walk-in',
  'payload', jsonb_build_object('client', jsonb_build_object('name', 'Walk-in', 'phone', ''), 'items', jsonb_build_array(seed.under(seed.line(1,'P-PAD',1,13000), 15000)),
  'charges', '[]'::jsonb, 'credit', null, 'customerId', null)), 'cash', 13000) ->> 'id')::bigint;

-- cancel (D-20): Grace asks Ruth to cancel Lubowa's order (ask_cancel, 0181)
-- They paid 50,000 on it, so it is not Sales' alone to cancel (0218); Brian took the money.
select seed.who('a0000000-0000-0000-0000-000000000009');
select receive_payment(:shop, null, 50000, 'cash', null, (select id from o where name = 'cancel'), null, null, null, null);
select seed.who('a0000000-0000-0000-0000-000000000008');
select ask_cancel(:shop, (select id from o where name = 'cancel'), 'Changed their mind', 'They found it cheaper in Ntinda');

-- the small order is paid at the counter so the yard lets it go (receive_payment)
select seed.who('a0000000-0000-0000-0000-000000000009');
select receive_payment(:shop, null, 750, 'cash', null, (select id from o where name = 'small'), null, null, null, null);

-- ---- the Buyer (Denis)
select seed.who('a0000000-0000-0000-0000-000000000005');
-- price · up: the new cost on the line, the old one kept (src/core/buyer/supabase/write.ts answerPrice)
select ow_patch_order(:shop, id, jsonb_build_object('items', jsonb_build_array((seed.q(id)).payload -> 'items' -> 0
  || jsonb_build_object('price', 36000, 'priceWas', 28000, 'repricedAt', (extract(epoch from now()) * 1000)::bigint,
                        'repricedBy', 'a0000000-0000-0000-0000-000000000005', 'priceNote', 'nomargin', 'priceReview', null))), null, null)
  from o where name = 'up';
-- checkin + extra: a trip to Owino Plumbing, collected (src/core/buyer/supabase/trip.ts)
insert into collection_trips(id, shop_id, supplier_id, status, assigned_worker_id, assigned_at, accepted_at, lines)
values ('TR-1009', :shop, 'S04', 'collecting', 'W04', now() - interval '3 hours', now() - interval '3 hours',
  '[{"productId":"P-PVC","productName":"PVC pipe 4 in","unit":"pcs","qty":12,"expectedPrice":28000},
    {"productId":"P-PLG","productName":"Wall plugs","unit":"pack","qty":50,"expectedPrice":1500}]');
update collection_trips set status = 'collected', collected_at = now() - interval '90 minutes',
  lines = '[{"productId":"P-PVC","productName":"PVC pipe 4 in","unit":"pcs","qty":12,"expectedPrice":28000,"gotQty":12,"gotPrice":28000},
            {"productId":"P-PLG","productName":"Wall plugs","unit":"pack","qty":50,"expectedPrice":1500,"gotQty":50,"gotPrice":1500}]'
 where id = 'TR-1009';
-- the Buyer's word on the trip, for Ruth (buyer_handoffs yard_note)
insert into buyer_handoffs(shop_id, kind, for_role, ref, payload)
values (:shop, 'yard_note', 'manager', 'TR-1009', '{"tripId":"TR-1009","words":"12 went on the truck at Owino."}');
-- carton (D-24): a carton of 200 plugs bought for Ggaba's 10, the rest for the shelf: Ruth says (0151)
insert into restock_buys(shop_id, product_id, qty, unit, supplier_id, price, status, for_line)
select :shop, 'P-PLG', 190, 'pack', 'S04', 1500, 'held', id || ':1' from o where name = 'letgo';
-- restock: the Buyer's list for the shelf (planned)
insert into restock_buys(shop_id, product_id, qty, unit, supplier_id, price, status) values
 (:shop, 'P-CEM', 100, 'bag', 'S02', 34000, 'planned'),
 (:shop, 'P-TMB', 50, 'pcs', 'S06', 9000, 'planned'),
 (:shop, 'P-PAD', 10, 'pcs', 'S05', 12000, 'planned');

-- ---- the Store (Musa)
select seed.who('a0000000-0000-0000-0000-000000000006');
-- short: packed with 6 of the 10 ridges (pickingStatus done, line 2 short)
select seed.yard(id, 'claim'), seed.yard(id, 'pack', 'W05', 'W10', '{"1": 6}') from o where name = 'short';
-- storecredit: packed, then "on credit?" with Ssali to carry it (askLetGo: letGoAsk, kept as creditAsk)
select seed.yard(id, 'claim'), seed.yard(id, 'pack') from o where name = 'letgo';
select store_patch_order(:shop, id, jsonb_build_object('letGoAsk', jsonb_build_object('at', (extract(epoch from now()) * 1000)::bigint,
  'by', 'a0000000-0000-0000-0000-000000000006', 'byName', 'Musa Kiggundu',
  'carrier', jsonb_build_object('kind', 'staff', 'name', 'Ssali', 'what', '', 'phone', '', 'at', (extract(epoch from now()) * 1000)::bigint, 'by', 'Musa Kiggundu', 'staffId', 'W10'))), null, null)
  from o where name = 'letgo';
-- bill · OWSML: the paid small order goes out and is delivered
select seed.ship(id, 'W11') from o where name = 'small';
-- checkin: the yard counts the trip in: 11 pipes, not 12 (receive_trip, as the Store's checkIn sends it)
select receive_trip(:shop, 'TR-1009', '[{"shop":11,"pack":1,"why":"One cracked, left at Owino"},{"shop":50,"pack":1}]');
-- extra: 5 packs of plugs came that were not on the list (store_asks kind extra)
insert into store_asks(shop_id, kind, ref, asked_by, asked_by_name, payload)
values (:shop, 'extra', 'TR-1009', 'a0000000-0000-0000-0000-000000000006', 'Musa Kiggundu',
  '{"tripId":"TR-1009","supplierId":"S04","key":"P-PLG","productId":"P-PLG","variantIdx":null,"name":"Wall plugs","qty":5,"unit":"pack","why":"On the truck, not on the list"}');
-- loss: two reports sent together (one decision): 3 bags broken, a padlock gone. 50 minutes ago, but never yesterday: a walk may run just after midnight
insert into stock_reports(shop_id, key, product_id, name, qty, why, note, reported_by, reported_by_name, created_at) values
 (:shop, 'P-CEM', 'P-CEM', 'Cement 50 kg', 3, 'damaged', 'Broken in the rain', 'a0000000-0000-0000-0000-000000000006', 'Musa Kiggundu', greatest(date_trunc('minute', now()) - interval '50 minutes', date_trunc('day', now(), 'Africa/Kampala'))),
 (:shop, 'P-PAD', 'P-PAD', 'Padlock', 1, 'stolen', 'Gone from the counter', 'a0000000-0000-0000-0000-000000000006', 'Musa Kiggundu', greatest(date_trunc('minute', now()) - interval '50 minutes', date_trunc('day', now(), 'Africa/Kampala')));
-- count: a blind count of the fixings aisle (stock_counts, sent)
insert into stock_counts(shop_id, aisle, counted_by, counted_by_name, lines) values
 (:shop, 'Aisle B · Fixings', 'a0000000-0000-0000-0000-000000000006', 'Musa Kiggundu', '[
   {"key":"P-NL4","productId":"P-NL4","variantIdx":null,"name":"Nails 4 in","counted":36,"system":37,"held":0},
   {"key":"P-HNG","productId":"P-HNG","variantIdx":null,"name":"Hinges","counted":52,"system":49,"held":0},
   {"key":"P-WSH","productId":"P-WSH","variantIdx":null,"name":"Washer","counted":498,"system":498,"held":0}]');
-- return (D-18): Kato brought 5 bags back at the gate (store_return_ask)
select store_return_ask(:shop, (select id from h where name = 'kato'),
  '[{"idx":0,"qty":5}]', 'Something else', '5 too many · they never opened them');

-- ---- Accounts (Esther)
select seed.who('a0000000-0000-0000-0000-000000000003');
-- void (D-19): Ggaba's bill was entered twice (invoice_asks kind void, as Sales/Accounts' askBill writes it)
insert into invoice_asks(shop_id, quote_id, customer_id, kind, lines, amount, reason, note, asked_by, asked_by_name, asked_role, status)
select :shop, id, 'C005', 'void', '[]', 103750, 'Entered twice', 'Entered twice · the other one is paid', 'a0000000-0000-0000-0000-000000000003', 'Esther Auma', 'accounts', 'sent'
  from h where name = 'ggaba';
-- a credit limit asked for Ggaba (customer_asks, 0184b; the app does not read these yet)
select ask_credit_limit(:shop, 'C005', 3000000, 14, 'Pays every 2 weeks');

-- ---- Sales asks Accounts to fix a payment (payment_asks; read for the bills, not a Manager card)
select seed.who('a0000000-0000-0000-0000-000000000009');
insert into payment_asks(shop_id, cash_txn_id, customer_id, quote_id, amount, what, want, note, asked_by, asked_by_name, asked_role, status)
select :shop, c.id, 'C004', c.quote_id, c.amount, 'method', '{"method":"momo"}', 'It came by mobile money', 'a0000000-0000-0000-0000-000000000009', 'Brian Ouma', 'sales', 'sent'
  from cash_txns c where c.quote_id = (select id from h where name = 'lubowa') limit 1;

reset role;
-- ---- the direct writes (no app function makes these)
-- agent (D-22): Peter's order, and his ask to bring 20 bags down to 12. The agent app is not in this
-- repo's new front end; the payload is as old/agent.html leaves it (agentChange state 'asked').
update saved_quotes set payload = payload || jsonb_build_object('originAgentId', 'AG001', 'originAgentName', 'Peter Sserwadda',
  'agentChange', jsonb_build_object('state', 'asked', 'at', (extract(epoch from now()) * 1000)::bigint - 1800000,
    'lines', jsonb_build_array(jsonb_build_object('productId', 'P-CEM', 'variantIdx', null, 'to', 12))))
 where id = (select id from o where name = 'agent');
-- bill · OWSML: delivered two days ago (the past, as seed._back does for the history)
select seed._back(id, 2) from o where name = 'small';
-- the twins a minute apart
select seed._back(id, 1.0 / 1440) from o where name = 'twin1';
-- fresh start: the old books carried Mukono 450,000 the shop has not confirmed (ow_fresh_start copies a whole shop)
insert into fresh_starts(shop_id, from_shop, made_at, old_debts) values (:shop, null, now() - interval '20 days', '{"C003": 450000}');

drop schema seed cascade;
