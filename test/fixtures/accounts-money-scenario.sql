-- 0197 asked of a real database: every money function books what it says and
-- nothing twice, refuses the wrong role and a closed day, and every push
-- fires once, in the agreed words, to the right person, and never the owner.
-- Generated names only: the sample shop of docs/canvas-cast.md.
grant all on all tables in schema public to authenticated;
grant all on all sequences in schema public to authenticated;
revoke all on money_keys, refunds_due from authenticated;
grant select on refunds_due to authenticated;
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a','owner0a@x'),
 ('00000000-0000-0000-0000-00000000000b','manager0b@x'),
 ('00000000-0000-0000-0000-00000000000c','sales0c@x'),
 ('00000000-0000-0000-0000-00000000000d','sales0d@x'),
 ('00000000-0000-0000-0000-00000000000e','store0e@x'),
 ('00000000-0000-0000-0000-00000000000f','accounts0f@x'),
 ('00000000-0000-0000-0000-000000000010','buyer10@x'),
 ('00000000-0000-0000-0000-000000000011','sourcing11@x'),
 ('00000000-0000-0000-0000-000000000012','agent12@x');
insert into shops(id, name, created_by) values ('11111111-1111-1111-1111-111111111111','Mukasa Hardware','00000000-0000-0000-0000-00000000000a'), ('22222222-2222-2222-2222-222222222222','Mukasa Hardware, second yard','00000000-0000-0000-0000-00000000000a');
insert into shop_members(shop_id,user_id,role) values
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000a','owner'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000b','manager'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000c','sales'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000d','sales'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000e','store'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000f','accounts'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-000000000010','buyer'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-000000000011','sourcing'),
 ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-00000000000a','owner'),
 ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-00000000000b','manager'),
 ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-00000000000c','sales'),
 ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-00000000000d','sales'),
 ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-00000000000e','store'),
 ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-00000000000f','accounts'),
 ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-000000000010','buyer'),
 ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-000000000011','sourcing');
insert into staff(shop_id,id,name,role,user_id) values
 ('11111111-1111-1111-1111-111111111111','W1','Ruth Nakato','manager','00000000-0000-0000-0000-00000000000b'),
 ('11111111-1111-1111-1111-111111111111','W2','Grace Akello','sales','00000000-0000-0000-0000-00000000000d'),
 ('11111111-1111-1111-1111-111111111111','W3','Joseph Mugisha','sales','00000000-0000-0000-0000-00000000000c'),
 ('11111111-1111-1111-1111-111111111111','W4','Esther Auma','accounts','00000000-0000-0000-0000-00000000000f'),
 ('11111111-1111-1111-1111-111111111111','W5','Denis Okello','buyer','00000000-0000-0000-0000-000000000010'),
 ('11111111-1111-1111-1111-111111111111','W6','Moses Lubega','sourcing','00000000-0000-0000-0000-000000000011'),
 ('11111111-1111-1111-1111-111111111111','W7','Musa Kiggundu','store','00000000-0000-0000-0000-00000000000e'),
 ('22222222-2222-2222-2222-222222222222','X1','Ruth Nakato','manager','00000000-0000-0000-0000-00000000000b'),
 ('22222222-2222-2222-2222-222222222222','X2','Grace Akello','sales','00000000-0000-0000-0000-00000000000d'),
 ('22222222-2222-2222-2222-222222222222','X3','Joseph Mugisha','sales','00000000-0000-0000-0000-00000000000c'),
 ('22222222-2222-2222-2222-222222222222','X4','Esther Auma','accounts','00000000-0000-0000-0000-00000000000f'),
 ('22222222-2222-2222-2222-222222222222','X5','Denis Okello','buyer','00000000-0000-0000-0000-000000000010'),
 ('22222222-2222-2222-2222-222222222222','X6','Moses Lubega','sourcing','00000000-0000-0000-0000-000000000011'),
 ('22222222-2222-2222-2222-222222222222','X7','Musa Kiggundu','store','00000000-0000-0000-0000-00000000000e');
update staff set pay_basis = 'monthly', pay_rate = 600000 where shop_id = '11111111-1111-1111-1111-111111111111' and id = 'W7';
insert into agents(shop_id, id, user_id, name, payment_term) values ('11111111-1111-1111-1111-111111111111','A1','00000000-0000-0000-0000-000000000012','Peter Ssali','pay_on_delivery'), ('11111111-1111-1111-1111-111111111111','A2',null,'Alice Nabirye','prepay');
insert into suppliers(shop_id, id, name) values ('11111111-1111-1111-1111-111111111111','S1','Nakawa Cement Depot'),('11111111-1111-1111-1111-111111111111','S2','Kiseka Steel'),('11111111-1111-1111-1111-111111111111','S3','Owino Plumbing'),('11111111-1111-1111-1111-111111111111','S4','Namanve Sheets'),('22222222-2222-2222-2222-222222222222','T1','Nakawa Cement Depot');
insert into products(shop_id,id,name) values ('11111111-1111-1111-1111-111111111111','P1','Cement'),('11111111-1111-1111-1111-111111111111','P2','Y12 rebar'),('11111111-1111-1111-1111-111111111111','P3','PVC pipe'),('11111111-1111-1111-1111-111111111111','P4','Timber');
begin;
insert into stock_lots(shop_id, key, qty, cost) values ('11111111-1111-1111-1111-111111111111','P1',500,30000);
insert into stock(shop_id, key, product_id, qty) values ('11111111-1111-1111-1111-111111111111','P1','P1',500);
commit;
insert into rent_agreements(id, shop_id, premises, landlord, amount, due_day, start_month) overriding system value values (31,'11111111-1111-1111-1111-111111111111','The yard','Landlord',900000,1,to_char(ow_today(),'YYYY-MM'));
-- The orders stand as the apps leave them (the gates are off while they go in).
set session_replication_role = replica;
insert into customers(shop_id,id,name,debt) values
 ('11111111-1111-1111-1111-111111111111','C1','Kato Construction',430000),('11111111-1111-1111-1111-111111111111','C2','Ggaba Stores',800000),('11111111-1111-1111-1111-111111111111','C3','Kyaligonza Works',2310000),('11111111-1111-1111-1111-111111111111','C4','Lubowa Builders',600000),('11111111-1111-1111-1111-111111111111','C5','Mukono Traders',0),('11111111-1111-1111-1111-111111111111','C6','Nansana Hardware',0);
insert into saved_quotes(id, shop_id, client_name, date, status, invoiced, invoiced_at, amount_paid, voided, payload) overriding system value values
 (548,'11111111-1111-1111-1111-111111111111','Kato Construction',ow_today() - 5,'completed',true,ow_today() - 5,0,false,'{"customerId":"C1","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":430000,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":430000,"supplierId":"__stock__"}],"payments":[]}'),
 (551,'11111111-1111-1111-1111-111111111111','Ggaba Stores',ow_today() - 5,'completed',true,ow_today() - 5,0,false,'{"customerId":"C2","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":400000,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":400000,"supplierId":"__stock__"}],"payments":[]}'),
 (552,'11111111-1111-1111-1111-111111111111','Ggaba Stores',ow_today() - 5,'completed',true,ow_today() - 5,0,false,'{"customerId":"C2","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":400000,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":400000,"supplierId":"__stock__"}],"payments":[]}'),
 (553,'11111111-1111-1111-1111-111111111111','Kyaligonza Works',ow_today() - 5,'completed',true,ow_today() - 5,0,false,'{"customerId":"C3","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":2310000,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":2310000,"supplierId":"__stock__"}],"payments":[]}'),
 (545,'11111111-1111-1111-1111-111111111111','Kato Construction',ow_today() - 5,'completed',true,ow_today() - 5,200000,false,'{"customerId":"C1","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":0,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":200000,"supplierId":"__stock__"}],"payments":[{"id":1,"date":"@D5@","amount":200000,"cashTxnId":9001,"method":"cash"}]}'),
 (523,'11111111-1111-1111-1111-111111111111','Kato Construction',ow_today() - 5,'preparing',false,null,150000,false,'{"customerId":"C1","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":0,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":150000,"supplierId":"__stock__"}],"payments":[{"id":1,"date":"@D5@","amount":150000,"cashTxnId":9002,"method":"cash"}]}'),
 (561,'11111111-1111-1111-1111-111111111111','Lubowa Builders',ow_today() - 5,'completed',true,ow_today() - 5,0,false,'{"customerId":"C4","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":112500,"items":[{"lineId":1,"productId":"P4","productName":"Timber","unit":"bag","qty":10,"price":100,"sellPrice":11250,"supplierId":"__stock__"}],"payments":[]}'),
 (562,'11111111-1111-1111-1111-111111111111','Lubowa Builders',ow_today() - 5,'completed',true,ow_today() - 5,112500,false,'{"customerId":"C4","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":0,"items":[{"lineId":1,"productId":"P4","productName":"Timber","unit":"bag","qty":10,"price":100,"sellPrice":11250,"supplierId":"__stock__"}],"payments":[{"id":1,"date":"@D5@","amount":112500,"cashTxnId":9003,"method":"cash"}]}'),
 (563,'11111111-1111-1111-1111-111111111111','Lubowa Builders',ow_today() - 5,'completed',true,ow_today() - 5,92500,false,'{"customerId":"C4","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":20000,"items":[{"lineId":1,"productId":"P4","productName":"Timber","unit":"bag","qty":10,"price":100,"sellPrice":11250,"supplierId":"__stock__"}],"payments":[{"id":1,"date":"@D5@","amount":92500,"cashTxnId":9004,"method":"cash"}]}'),
 (564,'11111111-1111-1111-1111-111111111111','Mukono Traders',ow_today() - 5,'completed',true,ow_today() - 5,390000,false,'{"customerId":"C5","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":-90000,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":300000,"supplierId":"__stock__"}],"payments":[{"id":1,"date":"@D5@","amount":390000,"cashTxnId":9005,"method":"momo","ref":"MM111"}]}'),
 (565,'11111111-1111-1111-1111-111111111111','Mukono Traders',ow_today() - 5,'completed',true,ow_today() - 5,276000,false,'{"customerId":"C5","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":0,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":276000,"supplierId":"__stock__"}],"payments":[{"id":1,"date":"@D5@","amount":276000,"cashTxnId":9006,"method":"cash"}]}'),
 (566,'11111111-1111-1111-1111-111111111111','Mukono Traders',ow_today() - 3,'completed',true,ow_today() - 3,0,false,'{"customerId":"C5","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":276000,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":276000,"supplierId":"__stock__"}],"payments":[]}'),
 (567,'11111111-1111-1111-1111-111111111111','Ggaba Stores',ow_today() - 5,'completed',true,ow_today() - 5,600000,false,'{"customerId":"C2","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":0,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":600000,"supplierId":"__stock__"}],"payments":[{"id":1,"date":"@D5@","amount":600000,"cashTxnId":9007,"method":"cash"}]}'),
 (568,'11111111-1111-1111-1111-111111111111','Mukono Traders',ow_today() - 5,'preparing',false,null,0,false,'{"customerId":"C5","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":0,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":50000,"supplierId":"__stock__"}],"payments":[]}'),
 (569,'11111111-1111-1111-1111-111111111111','Mukono Traders',ow_today() - 5,'preparing',false,null,0,false,'{"customerId":"C5","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":0,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":60000,"supplierId":"__stock__"}],"payments":[]}'),
 (570,'11111111-1111-1111-1111-111111111111','Mukono Traders',ow_today() - 5,'completed',false,null,0,false,'{"customerId":"C5","deliveredAt":"2026-10-01T08:00:00Z","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":0,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":100000,"supplierId":"__stock__"}],"payments":[]}'),
 (571,'11111111-1111-1111-1111-111111111111','Mukono Traders',ow_today() - 5,'completed',true,ow_today() - 5,340000,false,'{"customerId":"C5","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":-40000,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":300000,"supplierId":"__stock__"}],"payments":[{"id":1,"date":"@D5@","amount":340000,"cashTxnId":9008,"method":"cash"}]}'),
 (560,'11111111-1111-1111-1111-111111111111','Nansana Hardware',ow_today() - 5,'completed',false,null,0,false,'{"customerId":"C6","originAgentId":"A1","shopConfirmedAt":"2026-10-01T08:00:00Z","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":0,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":210000,"supplierId":"__stock__"}],"payments":[]}'),
 (572,'11111111-1111-1111-1111-111111111111','Nansana Hardware',ow_today() - 5,'completed',false,null,0,false,'{"customerId":"C6","originAgentId":"A1","shopConfirmedAt":"2026-10-01T08:00:00Z","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":0,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":90000,"supplierId":"__stock__"}],"payments":[]}'),
 (575,'11111111-1111-1111-1111-111111111111','Nansana Hardware',ow_today() - 5,'completed',false,null,0,false,'{"customerId":"C6","originAgentId":"A2","shopConfirmedAt":"2026-10-01T08:00:00Z","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":0,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":50000,"supplierId":"__stock__"}],"payments":[]}'),
 (573,'11111111-1111-1111-1111-111111111111','Nansana Hardware',ow_today() - 5,'completed',false,null,0,false,'{"customerId":"C6","originAgentId":"A1","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":0,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":70000,"supplierId":"__stock__"}],"payments":[]}'),
 (574,'11111111-1111-1111-1111-111111111111','Kato Construction',ow_today() - 5,'completed',true,ow_today() - 5,80000,false,'{"customerId":"C1","takenBy":"00000000-0000-0000-0000-00000000000d","debtCharged":0,"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":1,"price":100,"sellPrice":80000,"supplierId":"__stock__"}],"payments":[{"id":1,"date":"@D5@","amount":80000,"cashTxnId":9009,"method":"cash"}]}');
update saved_quotes set payload = replace(payload::text, '@D5@', (ow_today() - 5)::text)::jsonb;
insert into cash_txns(id, shop_id, date, account, type, category, amount, description, time, quote_id, entered_by, ref) values
 (9001,'11111111-1111-1111-1111-111111111111',ow_today() - 5,'cash','receipt','Invoice Payment',200000,'Payment — INV-0545','10:00',545,'00000000-0000-0000-0000-00000000000d',null),
 (9002,'11111111-1111-1111-1111-111111111111',ow_today() - 5,'cash','receipt','Invoice Payment',150000,'Payment — INV-0523','10:00',523,'00000000-0000-0000-0000-00000000000d',null),
 (9003,'11111111-1111-1111-1111-111111111111',ow_today() - 5,'cash','receipt','Invoice Payment',112500,'Payment — INV-0562','10:00',562,'00000000-0000-0000-0000-00000000000d',null),
 (9004,'11111111-1111-1111-1111-111111111111',ow_today() - 5,'cash','receipt','Invoice Payment',92500,'Payment — INV-0563','10:00',563,'00000000-0000-0000-0000-00000000000d',null),
 (9005,'11111111-1111-1111-1111-111111111111',ow_today() - 5,'momo','receipt','Invoice Payment',390000,'Payment — INV-0564 · ref MM111','10:00',564,'00000000-0000-0000-0000-00000000000d','MM111'),
 (9006,'11111111-1111-1111-1111-111111111111',ow_today() - 5,'cash','receipt','Invoice Payment',276000,'Payment — INV-0565','10:00',565,'00000000-0000-0000-0000-00000000000d',null),
 (9007,'11111111-1111-1111-1111-111111111111',ow_today() - 5,'cash','receipt','Invoice Payment',600000,'Payment — INV-0567','10:00',567,'00000000-0000-0000-0000-00000000000d',null),
 (9008,'11111111-1111-1111-1111-111111111111',ow_today() - 5,'cash','receipt','Invoice Payment',340000,'Payment — INV-0571','10:00',571,'00000000-0000-0000-0000-00000000000d',null),
 (9009,'11111111-1111-1111-1111-111111111111',ow_today() - 5,'cash','receipt','Invoice Payment',80000,'Payment — INV-0574','10:00',574,'00000000-0000-0000-0000-00000000000d',null),
 (9010,'11111111-1111-1111-1111-111111111111',ow_today() - 5,'momo','receipt','Invoice Payment',10,'Payment — old one · ref OLD77','10:00',null,'00000000-0000-0000-0000-00000000000d',null),
 (9011,'11111111-1111-1111-1111-111111111111',ow_today() - 5,'bank','receipt','Invoice Payment',10,'Twice in the old books','10:00',null,null,'DUP1'),
 (9012,'11111111-1111-1111-1111-111111111111',ow_today() - 5,'bank','receipt','Invoice Payment',10,'Twice in the old books','10:00',null,null,'DUP1');
update saved_quotes set payload = payload || jsonb_build_object('items', jsonb_build_array((payload -> 'items' -> 0) || '{"_stockLots":[{"qty":10,"cost":9000,"consign":"S4"}]}'::jsonb)) where id = 562;
insert into purchase_invoices(id, shop_id, date, payload) overriding system value values
 (701,'11111111-1111-1111-1111-111111111111',ow_today() - 9,jsonb_build_object('supplierId','S2','supplierName','Kiseka Steel','items','[{"productName":"Y12 rebar","qty":10,"price":62000}]'::jsonb,'amountPaid',0,'payments','[]'::jsonb,'voided',false,'dueDate',ow_today()::text)),
 (702,'11111111-1111-1111-1111-111111111111',ow_today() - 9,jsonb_build_object('supplierId','S1','supplierName','Nakawa Cement Depot','items','[{"productName":"Cement","qty":10,"price":30000}]'::jsonb,'amountPaid',100000,'payments','[]'::jsonb,'voided',false,'dueDate',(ow_today() + 9)::text));
insert into loans(id, shop_id, lender, principal, rate_pct, method, term_months, started_on, round_to, payload) overriding system value values (41,'11111111-1111-1111-1111-111111111111','Centenary Bank',1200000,0,'reducing_balance',12,(ow_today() - interval '2 months')::date,0,'{"repayments":[]}');
insert into collection_trips(id, shop_id, supplier_id, status, assigned_worker_id, cash_given, lines, pay) values
 ('TRIP-AA-1','11111111-1111-1111-1111-111111111111','S1','assigned','W5',500000,'[{"productName":"Cement","unit":"bag","gotQty":10,"gotPrice":30000,"qty":10}]','{"amount":300000}'),
 ('TRIP-AA-2','11111111-1111-1111-1111-111111111111','S2','assigned','W5',0,'[{"productName":"Y12 rebar","unit":"piece","gotQty":1,"gotPrice":18000,"qty":1}]','{"amount":18000}'),
 ('TRIP-BB-1','11111111-1111-1111-1111-111111111111','S1','collected','W5',100000,'[{"productName":"Cement","unit":"bag","gotQty":4,"gotPrice":30000,"qty":4}]','{"amount":120000}'),
 ('TRIP-CC-1','11111111-1111-1111-1111-111111111111','S1','collected','W5',50000,'[{"productName":"Cement","unit":"bag","gotQty":1,"gotPrice":30000,"qty":1}]',null),
 ('TRIP-DD-1','11111111-1111-1111-1111-111111111111','S1','assigned','W5',500000,'[]',null),
 ('TRIP-EE-1','11111111-1111-1111-1111-111111111111','S1','assigned','W5',null,'[{"productName":"Cement","unit":"bag","gotQty":1,"gotPrice":30000,"qty":1}]',null),
 ('TRIP-FF-1','11111111-1111-1111-1111-111111111111','S3','collected','W5',null,'[{"productName":"PVC pipe","unit":"piece","gotQty":4,"gotPrice":28000,"qty":4,"yardQty":3}]',null),
 ('TRIP-GG-1','11111111-1111-1111-1111-111111111111','S1','assigned','__supplier__',null,'[{"productName":"Cement","unit":"bag","gotQty":20,"gotPrice":34000,"qty":20}]',null),
 ('TRIP-HH-1','11111111-1111-1111-1111-111111111111','S1','assigned','W5',null,'[]',null);
set session_replication_role = origin;

create table _r(n serial, label text, expect text, got text);
create table _k(k text primary key, v jsonb);
create function _try(label text, expect text, q text) returns void language plpgsql as $$
declare got text := 'ok';
begin
  declare n int; begin execute q; get diagnostics n = row_count;
    if n = 0 and (q ilike 'update%' or q ilike 'delete%') then got := 'refused: 0 rows'; end if;
  exception when others then got := 'refused: ' || sqlerrm; end;
  insert into _r(label, expect, got) values (label, expect, got);
end $$;
grant all on _r, _r_n_seq, _k to authenticated; grant execute on function _try to authenticated;
create function _is(cond_sql text) returns void language plpgsql security definer as $$
declare ok boolean;
begin execute 'select (' || cond_sql || ')' into ok;
  if not coalesce(ok, false) then raise exception 'not so: %', cond_sql; end if; end $$;
create function _keep(p_k text, p_v jsonb) returns void language sql security definer as $$ insert into _k values (p_k, p_v) on conflict (k) do update set v = excluded.v $$;
create function _v(p_k text) returns jsonb language sql security definer as $$ select v from _k where k = p_k $$;
create function _book() returns bigint language sql security definer as $$ select count(*) from cash_txns $$;
create function _to(p_kind text, p_title text) returns text language sql security definer as $$
  select coalesce(string_agg(distinct right(r.user_id::text, 2), ',' order by right(r.user_id::text, 2)), '')
    from push_outbox o, lateral ow_push_recipients(o.id) r where o.kind = p_kind and o.title = p_title $$;
create function _says(p_kind text, p_words text, p_quiet boolean default false) returns boolean language sql security definer as $$
  select exists (select 1 from push_outbox where kind = p_kind and title || ' · ' || body like p_words and coalesce((ref ->> 'quiet')::boolean, false) = p_quiet) $$;
create function _debt(p_id text) returns numeric language sql security definer as $$ select debt from customers where id = p_id $$;
create function _line(p_id text) returns text language sql security definer as $$ select account || ' ' || type || ' ' || category || ' ' || trim_scale(amount) from cash_txns where id = p_id::bigint $$;
create function _refund(p_order bigint) returns uuid language sql security definer as $$ select id from refunds_due where order_id = p_order $$;
create function _ask(p_what text) returns uuid language sql security definer as $$ select id from payment_asks where note = p_what $$;
grant execute on function _is, _keep, _v, _book, _to, _says, _debt, _line, _refund, _ask to authenticated;
set role authenticated;

-- ---- receive_payment: a key, a transaction ID once, the push
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('Grace takes 430,000 cash from Kato', 'ok', $q$select _keep('rp', receive_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_customer_id => 'C1', p_amount => 430000, p_method => 'cash', p_key => 'k-rp'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('rp2', receive_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_customer_id => 'C1', p_amount => 430000, p_method => 'cash', p_key => 'k-rp'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('rp2') ->> 'again')::boolean and (_v('rp2') - 'again') = _v('rp') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: Kato owes nothing', 'ok', $q$select _is($c$_debt('C1') = 0$c$)$q$);
select _try('check: Accounts hears "Kato paid · 430,000 cash · Grace", quiet', 'ok', $q$select _is($c$_to('payment.taken','Kato paid') = '0f' and _says('payment.taken','Kato paid · 430,000 cash · Grace', true)$c$)$q$);
select _try('one key for two different slides', 'refused', $q$select mark_sent(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'statement', p_id => 'C1', p_key => 'k-rp')$q$);
select _try('a payment as today''s apps send it (0169''s ten arguments)', 'ok', $q$select _keep('old', receive_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_customer_id => 'C2', p_amount => 500000, p_method => 'momo', p_picks => null, p_order_id => null, p_ref => 'MM900', p_over => null, p_date => null, p_label => null))$q$);
select _try('check: it pays two bills, both receipts carry the ID', 'ok', $q$select _is($c$(select count(*) from cash_txns where ref = 'MM900') = 2 and _debt('C2') = 300000$c$)$q$);
select _try('MM900 again', 'refused', $q$select receive_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_customer_id => 'C2', p_amount => 5000, p_method => 'momo', p_ref => 'mm900')$q$);
select _try('an ID that is only in the words of an old line', 'refused', $q$select receive_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_customer_id => 'C2', p_amount => 5000, p_method => 'momo', p_ref => 'OLD77')$q$);
select _try('the same ID in another account is another payment', 'ok', $q$select receive_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_customer_id => 'C2', p_amount => 5000, p_method => 'bank', p_ref => 'MM900')$q$);
select _try('one payment over two live orders: the first', 'ok', $q$select receive_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_customer_id => 'C5', p_amount => 50000, p_method => 'momo', p_order_id => 568, p_ref => 'MM901')$q$);
select _try('and the second, with the same ID', 'ok', $q$select receive_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_customer_id => 'C5', p_amount => 60000, p_method => 'momo', p_order_id => 569, p_ref => 'MM901')$q$);
select _try('the first one sent again', 'refused', $q$select receive_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_customer_id => 'C5', p_amount => 1000, p_method => 'momo', p_order_id => 568, p_ref => 'MM901')$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('Esther takes 860,000 on mobile money from Kyaligonza', 'ok', $q$select receive_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_customer_id => 'C3', p_amount => 860000, p_method => 'momo')$q$);
select _try('check: Grace hears "Kyaligonza paid · 860,000 mobile · owes 1,450,000"', 'ok', $q$select _is($c$_to('payment.taken','Kyaligonza paid') = '0d' and _says('payment.taken','Kyaligonza paid · 860,000 mobile · owes 1,450,000', true)$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select _try('the Store takes no payment', 'refused', $q$select receive_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_customer_id => 'C3', p_amount => 1000, p_method => 'cash')$q$);

-- ---- counter_sale
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('Grace sells two bags over the counter', 'ok', $q$select _keep('cs', counter_sale(p_shop_id => '11111111-1111-1111-1111-111111111111', p_quote_id => null, p_row => '{"client_name":"Walk-in","payload":{"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":2,"price":30000,"sellPrice":35000,"supplierId":"__stock__"}]}}'::jsonb, p_method => 'momo', p_given => 70000, p_ref => 'CS1', p_key => 'k-cs'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('cs2', counter_sale(p_shop_id => '11111111-1111-1111-1111-111111111111', p_quote_id => null, p_row => '{"client_name":"Walk-in","payload":{"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":2,"price":30000,"sellPrice":35000,"supplierId":"__stock__"}]}}'::jsonb, p_method => 'momo', p_given => 70000, p_ref => 'CS1', p_key => 'k-cs'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('cs2') ->> 'again')::boolean and (_v('cs2') - 'again') = _v('cs') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: 70,000 in, once', 'ok', $q$select _is($c$_line(_v('cs') ->> 'cashTxnId') = 'momo receipt Sales Revenue 70000'$c$)$q$);
select _try('and as today''s Sales app sends it', 'ok', $q$select counter_sale(p_shop_id => '11111111-1111-1111-1111-111111111111', p_quote_id => null, p_row => '{"client_name":"Walk-in","payload":{"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":2,"price":30000,"sellPrice":35000,"supplierId":"__stock__"}]}}'::jsonb, p_method => 'cash', p_given => 100000, p_ref => null)$q$);
select _try('its transaction ID again', 'refused', $q$select counter_sale(p_shop_id => '11111111-1111-1111-1111-111111111111', p_quote_id => null, p_row => '{"client_name":"Walk-in","payload":{"items":[{"lineId":1,"productId":"P1","productName":"Cement","unit":"bag","qty":2,"price":30000,"sellPrice":35000,"supplierId":"__stock__"}]}}'::jsonb, p_method => 'momo', p_given => 70000, p_ref => 'CS1')$q$);
select _try('check: a counter sale sends nobody anything', 'ok', $q$select _is($c$not exists (select 1 from push_outbox where kind in ('payment.taken','order.invoiced') and (body like '%35,000%' or body like '%70,000%'))$c$)$q$);

-- ---- asks to correct a payment
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('Grace: Ggaba 600,000 was for another bill', 'ok', $q$insert into payment_asks(shop_id, cash_txn_id, customer_id, quote_id, amount, what, want, note, asked_by, asked_by_name, asked_role) values ('11111111-1111-1111-1111-111111111111',9007,'C2',567,600000,'bill','{"orderId":552}','n1','00000000-0000-0000-0000-00000000000d','Grace Akello','sales')$q$);
select _try('check: Accounts hears "Grace · Correct · Ggaba 600,000 was for <day>"', 'ok', $q$select _is($c$_to('payment.ask','Grace') = '0f' and _says('payment.ask','Grace · Correct · Ggaba 600,000 was for ' || to_char(ow_today() - 5, 'Dy FMDD Mon')) and (select ref ->> 'customer' = 'C2' and ref ->> 'order' = '567' from push_outbox where kind = 'payment.ask' limit 1)$c$)$q$);
select _try('Grace: Ggaba says they paid already', 'ok', $q$insert into payment_asks(shop_id, cash_txn_id, customer_id, quote_id, amount, what, want, note, asked_by, asked_by_name, asked_role) values ('11111111-1111-1111-1111-111111111111',9007,'C2',552,400000,'bill','{"orderId":552,"paidAlready":true}','n2','00000000-0000-0000-0000-00000000000d','Grace Akello','sales')$q$);
select _try('check: "Grace · Already paid · Ggaba, <day>"', 'ok', $q$select _is($c$_says('payment.ask','Grace · Already paid · Ggaba, ' || to_char(ow_today() - 5, 'Dy FMDD Mon'))$c$)$q$);
select _try('Grace: Mukono paid 90,000 over, give change', 'ok', $q$insert into payment_asks(shop_id, cash_txn_id, customer_id, quote_id, amount, what, want, note, asked_by, asked_by_name, asked_role) values ('11111111-1111-1111-1111-111111111111',9005,'C5',564,90000,'over','{"over":90000,"how":"change"}','n3','00000000-0000-0000-0000-00000000000d','Grace Akello','sales')$q$);
select _try('check: "Grace · Paid over 90,000 · Give change"', 'ok', $q$select _is($c$_says('payment.ask','Grace · Paid over 90,000 · Give change')$c$)$q$);
select _try('Grace: it was the bank', 'ok', $q$insert into payment_asks(shop_id, cash_txn_id, customer_id, quote_id, amount, what, want, note, asked_by, asked_by_name, asked_role) values ('11111111-1111-1111-1111-111111111111',9006,'C5',565,276000,'method','{"method":"bank","ref":"BK55"}','n4','00000000-0000-0000-0000-00000000000d','Grace Akello','sales')$q$);
select _try('check: "Grace · Correct · Mukono 276,000 was bank"', 'ok', $q$select _is($c$_says('payment.ask','Grace · Correct · Mukono 276,000 was bank')$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select _try('Ruth: Ggaba''s balance is 25,000 apart', 'ok', $q$insert into payment_asks(shop_id, cash_txn_id, customer_id, quote_id, amount, what, want, note, asked_by, asked_by_name, asked_role) values ('11111111-1111-1111-1111-111111111111',null,'C2',null,25000,'balance','{}','n5','00000000-0000-0000-0000-00000000000b','Ruth Nakato','manager')$q$);
select _try('check: "Being checked · Ggaba · 25,000 apart"', 'ok', $q$select _is($c$_says('payment.ask','Being checked · Ggaba · 25,000 apart')$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('Sales answers no ask', 'refused', $q$select keep_payment_ask(p_shop_id => '11111111-1111-1111-1111-111111111111', p_ask => _ask('n2'))$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('Esther keeps it: they still owe', 'ok', $q$select _keep('kp', keep_payment_ask(p_shop_id => '11111111-1111-1111-1111-111111111111', p_ask => _ask('n2'), p_why => 'No such payment', p_key => 'k-kp'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('kp2', keep_payment_ask(p_shop_id => '11111111-1111-1111-1111-111111111111', p_ask => _ask('n2'), p_why => 'No such payment', p_key => 'k-kp'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('kp2') ->> 'again')::boolean and (_v('kp2') - 'again') = _v('kp') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: Grace hears "Still owed" with the reason', 'ok', $q$select _is($c$_says('payment.ask.decided','Still owed · Ggaba 400,000 · No such payment') and _to('payment.ask.decided','Still owed') = '0d' and _v('kp') ->> 'outcome' = 'Still owed'$c$)$q$);
select _try('an ask is answered once', 'refused', $q$select keep_payment_ask(p_shop_id => '11111111-1111-1111-1111-111111111111', p_ask => _ask('n2'))$q$);
select _try('Esther corrects the method and the ID', 'ok', $q$select _keep('co', ow_correct_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order_id => 565, p_payment_id => '1', p_account => 'bank', p_ref => 'BK55', p_ask => _ask('n4'), p_key => 'k-co'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('co2', ow_correct_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order_id => 565, p_payment_id => '1', p_account => 'bank', p_ref => 'BK55', p_ask => _ask('n4'), p_key => 'k-co'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('co2') ->> 'again')::boolean and (_v('co2') - 'again') = _v('co') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: the receipt and the bill both say bank, BK55', 'ok', $q$select _is($c$(select account = 'bank' and ref = 'BK55' and amount = 276000 from cash_txns where id = 9006) and (select payload -> 'payments' -> 0 ->> 'ref' = 'BK55' and payload -> 'payments' -> 0 ->> 'method' = 'bank' and amount_paid = 276000 from saved_quotes where id = 565)$c$)$q$);
select _try('check: "Corrected · Mukono 276,000 · Bank" to Grace, the ask closed', 'ok', $q$select _is($c$_says('payment.ask.decided','Corrected · Mukono 276,000 · Bank') and (select status = 'done' and outcome = 'Corrected' from payment_asks where note = 'n4')$c$)$q$);
select _try('a correction to an ID in the books already', 'refused', $q$select ow_correct_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order_id => 565, p_payment_id => '1', p_ref => 'DUP1')$q$);
select _try('0165''s arguments still work: the day', 'ok', $q$select ow_correct_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order_id => 565, p_payment_id => '1', p_amount => null, p_date => ow_today() - 4, p_account => null, p_move_to => null, p_to_deposit => false, p_remove => false)$q$);
select _try('check: "Corrected · 276,000 on <day>" without an ask', 'ok', $q$select _is($c$_says('payment.ask.decided','Corrected · 276,000 on ' || to_char(ow_today() - 4, 'Dy FMDD Mon'))$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select _try('the Manager corrects no payment', 'refused', $q$select ow_correct_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order_id => 565, p_payment_id => '1', p_amount => 5)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('Ggaba 600,000 moves to the other bill', 'ok', $q$select ow_correct_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order_id => 567, p_payment_id => '1', p_amount => 400000, p_ask => _ask('n1'))$q$);
select _try('check: Grace hears "Corrected · Ggaba 400,000"', 'ok', $q$select _is($c$_says('payment.ask.decided','Corrected · Ggaba 400,000')$c$)$q$);
select _try('Mukono''s change is given', 'ok', $q$select _keep('so', ow_settle_over(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order_id => 564, p_how => 'change', p_ask => _ask('n3'), p_key => 'k-so'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('so2', ow_settle_over(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order_id => 564, p_how => 'change', p_ask => _ask('n3'), p_key => 'k-so'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('so2') ->> 'again')::boolean and (_v('so2') - 'again') = _v('so') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: "Change given · Mukono 90,000"', 'ok', $q$select _is($c$_says('payment.ask.decided','Change given · Mukono 90,000') and (select amount_paid = 300000 from saved_quotes where id = 564)$c$)$q$);
select _try('0165''s three arguments still settle one: a deposit', 'ok', $q$select ow_settle_over(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order_id => 571, p_how => 'deposit')$q$);
select _try('check: 40,000 is kept for Mukono', 'ok', $q$select _is($c$(select amount_paid = 300000 from saved_quotes where id = 571)$c$)$q$);
select _try('Ggaba''s balance is right', 'ok', $q$select keep_payment_ask(p_shop_id => '11111111-1111-1111-1111-111111111111', p_ask => _ask('n5'), p_why => 'It adds up')$q$);
select _try('check: Ruth, who asked, and Grace both hear it', 'ok', $q$select _is($c$_to('payment.ask.decided','Kept as it was') = '0b,0d' and _says('payment.ask.decided','Kept as it was · Ggaba 25,000 · It adds up')$c$)$q$);

-- ---- a receipt on no bill yet
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('Lubowa pays 276,000 nobody put on a bill', 'ok', $q$select _keep('ob', receive_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_customer_id => 'C6', p_amount => 276000, p_method => 'momo', p_over => 'deposit', p_ref => 'NB1'))$q$);
select _try('check: "Nansana paid · 276,000 mobile · no bill"', 'ok', $q$select _is($c$_says('payment.taken','Nansana paid · 276,000 mobile · no bill', true) and _debt('C6') = -276000$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('Esther corrects it by its receipt: 270,000', 'ok', $q$select _keep('ob2', ow_correct_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order_id => null, p_payment_id => (_v('ob') -> 'cashRows' -> 0 ->> 'id'), p_amount => 270000))$q$);
select _try('check: the balance follows', 'ok', $q$select _is($c$_debt('C6') = -270000 and (select amount = 270000 and quote_id is null from cash_txns where ref = 'NB1')$c$)$q$);
select _try('and puts it on the bill it was for', 'ok', $q$select _keep('ob3', ow_correct_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order_id => null, p_payment_id => (_v('ob') -> 'cashRows' -> 0 ->> 'id'), p_move_to => 566))$q$);
select _try('check: the bill has it, the balance gives it back', 'ok', $q$select _is($c$_debt('C6') = 0 and (select amount_paid = 270000 and payload -> 'payments' -> 0 ->> 'ref' = 'NB1' from saved_quotes where id = 566) and (select quote_id = 566 from cash_txns where ref = 'NB1')$c$)$q$);

-- ---- mark_sent
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('Esther sends Kato''s bill', 'ok', $q$select _keep('ms', mark_sent(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'bill', p_id => '548', p_key => 'k-ms'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('ms2', mark_sent(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'bill', p_id => '548', p_key => 'k-ms'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('ms2') ->> 'again')::boolean and (_v('ms2') - 'again') = _v('ms') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: one record, "Bill sent · #0548" to Grace, quiet', 'ok', $q$select _is($c$(select jsonb_array_length(payload -> 'invoiceSends') = 1 from saved_quotes where id = 548) and _to('bill.sent','Bill sent') = '0d' and _says('bill.sent','Bill sent · #0548', true)$c$)$q$);
select _try('a statement to Ggaba', 'ok', $q$select mark_sent(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'statement', p_id => 'C2')$q$);
select _try('check: it is on record with what they owed', 'ok', $q$select _is($c$(select count(*) = 1 and max(due) = _debt('C2') from statements_sent where customer_id = 'C2')$c$)$q$);
select _try('an order with no bill', 'refused', $q$select mark_sent(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'bill', p_id => '570')$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select _try('the Store sends no bill', 'refused', $q$select mark_sent(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'bill', p_id => '548')$q$);

-- ---- refunds wait until they are given
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select _try('the book before', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('Ruth voids #0545: 200,000 to refund', 'ok', $q$select void_invoice(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order => 545, p_choice => 'refund', p_account => 'cash', p_why => 'Wrong goods')$q$);
select _try('and cancels #0523', 'ok', $q$select cancel_order(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order => 523, p_why => 'Changed their mind', p_choice => 'refund', p_account => 'cash')$q$);
select _try('check: no money left the book', 'ok', $q$select _is($c$_book() = (_v('_n') #>> '{}')::bigint and (select count(*) = 2 from refunds_due where paid_at is null)$c$)$q$);
select _try('check: Accounts hears both', 'ok', $q$select _is($c$_says('refund.due','Refund 200,000 · Kato · #0545 voided') and _says('refund.due','Refund 150,000 · Kato · #0523 cancelled') and _to('refund.due','Refund 200,000') = '0f'$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('Sales gives no refund', 'refused', $q$select pay_refund(p_shop_id => '11111111-1111-1111-1111-111111111111', p_refund => _refund(545), p_account => 'cash')$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select _try('nor the Manager', 'refused', $q$select pay_refund(p_shop_id => '11111111-1111-1111-1111-111111111111', p_refund => _refund(545), p_account => 'cash')$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('Esther gives Kato 200,000', 'ok', $q$select _keep('pr', pay_refund(p_shop_id => '11111111-1111-1111-1111-111111111111', p_refund => _refund(545), p_account => 'cash', p_key => 'k-pr'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('pr2', pay_refund(p_shop_id => '11111111-1111-1111-1111-111111111111', p_refund => _refund(545), p_account => 'cash', p_key => 'k-pr'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('pr2') ->> 'again')::boolean and (_v('pr2') - 'again') = _v('pr') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: 200,000 out, the order says given', 'ok', $q$select _is($c$_line(_v('pr') ->> 'cashTxnId') = 'cash payment Refund 200000' and (select payload -> 'voidMoney' ->> 'due' = 'false' and payload -> 'voidMoney' ->> 'account' = 'cash' from saved_quotes where id = 545)$c$)$q$);
select _try('given once', 'refused', $q$select pay_refund(p_shop_id => '11111111-1111-1111-1111-111111111111', p_refund => _refund(545), p_account => 'cash')$q$);
select _try('check: "Refund given · 200,000 cash" to Grace and Ruth', 'ok', $q$select _is($c$_to('refund.given','Refund given') = '0b,0d' and _says('refund.given','Refund given · 200,000 cash')$c$)$q$);

-- ---- credit notes: off the bill first, then a refund or a deposit
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select _try('5 Timber back on a bill nobody has paid', 'ok', $q$select _keep('c1', raise_credit_note(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order => 561, p_lines => '[{"idx":0,"qty":5}]', p_reason => 'Too many', p_cash_back => true))$q$);
select _try('check: all 56,250 comes off what they owe, nothing to refund', 'ok', $q$select _is($c$(_v('c1') ->> 'off')::numeric = 56250 and (_v('c1') ->> 'refund')::numeric = 0 and _refund(561) is null and _says('credit_note.raised','Lubowa · 5 Timber back · 56,250 off what they owe')$c$)$q$);
select _try('5 back on a bill paid in full, cash back', 'ok', $q$select _keep('c2', raise_credit_note(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order => 562, p_lines => '[{"idx":0,"qty":5}]', p_reason => 'Too many', p_cash_back => true))$q$);
select _try('check: 56,250 to refund', 'ok', $q$select _is($c$(_v('c2') ->> 'refund')::numeric = 56250 and _says('refund.due','Refund 56,250 · Lubowa · #0562 credit note')$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('given from mobile money', 'ok', $q$select pay_refund(p_shop_id => '11111111-1111-1111-1111-111111111111', p_refund => _refund(562), p_account => 'momo')$q$);
select _try('check: the bill is paid to its new total and the note says given', 'ok', $q$select _is($c$(select amount_paid = 56250 and payload -> 'creditNotes' -> 0 -> 'refund' ->> 'due' = 'false' from saved_quotes where id = 562)$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select _try('Lubowa''s balance', 'ok', $q$select _keep('_d', to_jsonb(_debt('C4')))$q$);
select _try('5 back on one that owes 20,000, not cash back', 'ok', $q$select _keep('c3', raise_credit_note(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order => 563, p_lines => '[{"idx":0,"qty":5}]', p_reason => 'Too many'))$q$);
select _try('check: 20,000 off the bill, 36,250 kept for them: 56,250 less owed in all', 'ok', $q$select _is($c$(_v('c3') ->> 'off')::numeric = 20000 and (_v('c3') ->> 'deposit')::numeric = 36250 and _debt('C4') = (_v('_d') #>> '{}')::numeric - 56250$c$)$q$);

-- ---- the Buyer's cash: asked, given, taken back
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000010';
select _try('Denis asks for 3,500,000 for 3 stops', 'ok', $q$insert into buyer_handoffs(id, shop_id, kind, for_role, ref, payload) values ('aaaaaaaa-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','trip_cash','accounts','r1','{"for":"Denis","amount":3500000,"stops":3,"supplierId":"S1","v":2}')$q$);
select _try('check: "Denis needs 3,500,000 · 3 stops"', 'ok', $q$select _is($c$_says('trip.cash.ask','Denis needs 3,500,000 · 3 stops') and _to('trip.cash.ask','Denis needs 3,500,000') = '0f'$c$)$q$);
select _try('and for another 100,000', 'ok', $q$insert into buyer_handoffs(id, shop_id, kind, for_role, ref, payload) values ('aaaaaaaa-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','trip_cash','accounts','r2','{"for":"Denis","amount":100000,"stops":1,"supplier":"Kiseka","v":2}')$q$);
select _try('then takes that one back', 'ok', $q$update buyer_handoffs set status = 'withdrawn' where id = 'aaaaaaaa-0000-0000-0000-000000000002'$q$);
select _try('check: "Denis took the cash ask back", quiet', 'ok', $q$select _is($c$exists (select 1 from push_outbox where kind = 'trip.cash.withdrawn' and title = 'Denis took the cash ask back' and ref ->> 'quiet' = 'true')$c$)$q$);
select _try('the Buyer gives themself nothing', 'refused', $q$select give_trip_cash(p_shop_id => '11111111-1111-1111-1111-111111111111', p_ask => 'aaaaaaaa-0000-0000-0000-000000000001', p_amount => 5)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('an ask taken back is not given', 'refused', $q$select give_trip_cash(p_shop_id => '11111111-1111-1111-1111-111111111111', p_ask => 'aaaaaaaa-0000-0000-0000-000000000002', p_amount => 100000)$q$);
select _try('the book before', 'ok', $q$select _keep('_n0', to_jsonb(_book()))$q$);
select _try('Esther gives 3,000,000 of it, cash', 'ok', $q$select _keep('gc', give_trip_cash(p_shop_id => '11111111-1111-1111-1111-111111111111', p_ask => 'aaaaaaaa-0000-0000-0000-000000000001', p_amount => 3000000, p_key => 'k-gc'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('gc2', give_trip_cash(p_shop_id => '11111111-1111-1111-1111-111111111111', p_ask => 'aaaaaaaa-0000-0000-0000-000000000001', p_amount => 3000000, p_key => 'k-gc'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('gc2') ->> 'again')::boolean and (_v('gc2') - 'again') = _v('gc') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: no line in the book; the ask says what was given and what was asked', 'ok', $q$select _is($c$_book() = (_v('_n0') #>> '{}')::bigint and (select status = 'done' and payload ->> 'amount' = '3000000' and payload ->> 'asked' = '3500000' from buyer_handoffs where id = 'aaaaaaaa-0000-0000-0000-000000000001')$c$)$q$);
select _try('check: "Gave 3,000,000 · <time>" to Denis', 'ok', $q$select _is($c$_says('trip.cash.ready','Gave 3,000,000 · ' || to_char(now() at time zone ow_shop_tz(), 'FMHH24:') || '%') and _to('trip.cash.ready','Gave 3,000,000') = '10'$c$)$q$);
select _try('given once', 'refused', $q$select give_trip_cash(p_shop_id => '11111111-1111-1111-1111-111111111111', p_ask => 'aaaaaaaa-0000-0000-0000-000000000001', p_amount => 5)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000010';
select _try('Denis starts a round on it: today''s Buyer app still can', 'ok', $q$update buyer_handoffs set payload = payload || '{"round":"TRIP-ZZ","v":2}' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$);
select _try('but never changes the sum', 'refused', $q$update buyer_handoffs set payload = payload || '{"amount":1}' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$);
select _try('on the road, he asks for more', 'ok', $q$insert into buyer_handoffs(id, shop_id, kind, for_role, ref, payload) values ('aaaaaaaa-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111','trip_cash','accounts','r3','{"for":"Denis","amount":80000,"stops":1,"roundOf":"TRIP-HH-1","round":"TRIP-HH","v":2}')$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('given from the bank', 'ok', $q$select _keep('gb', give_trip_cash(p_shop_id => '11111111-1111-1111-1111-111111111111', p_ask => 'aaaaaaaa-0000-0000-0000-000000000003', p_amount => 80000, p_account => 'bank'))$q$);
select _try('check: bank to cash, two lines that name each other, and the stop carries it', 'ok', $q$select _is($c$(select count(*) = 2 and count(distinct t.account) = 2 and bool_and(exists (select 1 from cash_txns o where o.id = t.transfer_id and o.transfer_id = t.id)) from cash_txns t where t.id in (select (x ->> 'id')::bigint from jsonb_array_elements(_v('gb') -> 'cashRows') x)) and (select cash_given = 80000 from collection_trips where id = 'TRIP-HH-1')$c$)$q$);

-- ---- back from a trip
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000010';
select _try('Denis finishes the first of two stops', 'ok', $q$update collection_trips set status = 'collected', collected_at = now() where id = 'TRIP-AA-2'$q$);
select _try('check: nothing yet: the stop with the cash is still out', 'ok', $q$select _is($c$not exists (select 1 from push_outbox where kind = 'trip.cash')$c$)$q$);
select _try('and the second', 'ok', $q$update collection_trips set status = 'collected', collected_at = now() where id = 'TRIP-AA-1'$q$);
select _try('check: "Denis is back · 182,000 cash back" to Accounts', 'ok', $q$select _is($c$_says('trip.cash','Denis is back · 182,000 cash back') and _to('trip.cash','Denis is back') = '0f'$c$)$q$);
select _try('a trip that bought nothing', 'ok', $q$update collection_trips set status = 'collected', collected_at = now() where id = 'TRIP-DD-1'$q$);
select _try('check: "Denis · 500,000 cash back · not used"', 'ok', $q$select _is($c$_says('trip.cash','Denis · 500,000 cash back · not used')$c$)$q$);
select _try('a trip with no shop cash', 'ok', $q$update collection_trips set status = 'collected', collected_at = now() where id = 'TRIP-EE-1'$q$);
select _try('check: no cash push for it', 'ok', $q$select _is($c$(select count(*) = 2 from push_outbox where kind = 'trip.cash')$c$)$q$);
select _try('the Buyer does not count their own trip', 'refused', $q$select trip_cash_count(p_shop_id => '11111111-1111-1111-1111-111111111111', p_trip_ids => array['TRIP-AA-1'], p_counted => 1)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('Esther counts 177,000 where 182,000 should be', 'ok', $q$select _keep('tc', trip_cash_count(p_shop_id => '11111111-1111-1111-1111-111111111111', p_trip_ids => array['TRIP-AA-1','TRIP-AA-2'], p_counted => 177000, p_key => 'k-tc'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('tc2', trip_cash_count(p_shop_id => '11111111-1111-1111-1111-111111111111', p_trip_ids => array['TRIP-AA-1','TRIP-AA-2'], p_counted => 177000, p_key => 'k-tc'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('tc2') ->> 'again')::boolean and (_v('tc2') - 'again') = _v('tc') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: 300,000 and 18,000 spent, 5,000 short, booked', 'ok', $q$select _is($c$(select sum(amount) = 318000 from cash_txns where category = 'Stock Purchase' and description like '%TRIP-AA-%') and _line(_v('tc') ->> 'cashTxnId') = 'cash payment Cash Shortage 5000' and (_v('tc') ->> 'diff')::numeric = -5000$c$)$q$);
select _try('check: Denis and Ruth hear "5,000 short"', 'ok', $q$select _is($c$_to('trip.cash.counted','5,000 short') = '0b,10'$c$)$q$);
select _try('counted once', 'refused', $q$select trip_cash_count(p_shop_id => '11111111-1111-1111-1111-111111111111', p_trip_ids => array['TRIP-AA-1'], p_counted => 177000)$q$);
select _try('paid 120,000 with 100,000 given: counted as today''s page sends it', 'ok', $q$select _keep('to1', trip_cash_count(p_shop_id => '11111111-1111-1111-1111-111111111111', p_trip_ids => array['TRIP-BB-1'], p_counted => 0))$q$);
select _try('check: 100,000 spent, 20,000 owed to Denis, no overage', 'ok', $q$select _is($c$(select sum(amount) = 100000 from cash_txns where description like '%TRIP-BB-1%') and (_v('to1') ->> 'owes')::numeric = 20000 and (_v('to1') ->> 'diff')::numeric = 0 and _v('to1') ->> 'cashTxnId' is null$c$)$q$);
select _try('then paid back', 'ok', $q$select _keep('to2', trip_cash_count(p_shop_id => '11111111-1111-1111-1111-111111111111', p_trip_ids => array['TRIP-BB-1'], p_counted => 0, p_pay_back => true, p_key => 'k-to'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('to22', trip_cash_count(p_shop_id => '11111111-1111-1111-1111-111111111111', p_trip_ids => array['TRIP-BB-1'], p_counted => 0, p_pay_back => true, p_key => 'k-to'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('to22') ->> 'again')::boolean and (_v('to22') - 'again') = _v('to2') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: 20,000 more out, "Paid back 20,000" to Denis alone', 'ok', $q$select _is($c$(select sum(amount) = 120000 from cash_txns where description like '%TRIP-BB-1%') and _to('trip.cash.counted','Paid back 20,000') = '10'$c$)$q$);
select _try('paid back once', 'refused', $q$select trip_cash_count(p_shop_id => '11111111-1111-1111-1111-111111111111', p_trip_ids => array['TRIP-BB-1'], p_counted => 0, p_pay_back => true)$q$);
select _try('one that agrees, from its lines', 'ok', $q$select trip_cash_count(p_shop_id => '11111111-1111-1111-1111-111111111111', p_trip_ids => array['TRIP-CC-1'], p_counted => 20000)$q$);
select _try('check: "Counted · agrees"', 'ok', $q$select _is($c$_says('trip.cash.counted','Counted · agrees') and _to('trip.cash.counted','Counted') = '10'$c$)$q$);

-- ---- bills to record
reset role;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select _try('Musa checks the cement in', 'ok', $q$update collection_trips set lines = '[{"productName":"Cement","unit":"bag","gotQty":20,"gotPrice":34000,"qty":20,"yardQty":20}]', status = 'confirmed', yard_checked_at = now(), yard_checked_by = '00000000-0000-0000-0000-00000000000e' where id = 'TRIP-GG-1'$q$);
select _try('check: "Bill to record · Nakawa · Cement 20 bags" to Accounts', 'ok', $q$select _is($c$_says('delivery.checked','Bill to record · Nakawa · Cement 20 bags') and _to('delivery.checked','Bill to record') = '0f'$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select _try('Ruth accepts the pipe that never came', 'ok', $q$update collection_trips set difference_accepted_at = now(), difference_accepted_by = '00000000-0000-0000-0000-00000000000b' where id = 'TRIP-FF-1'$q$);
select _try('check: "Owino owes us 28,000 · PVC pipe, 1 short"', 'ok', $q$select _is($c$_says('trip.difference.decided','Owino owes us 28,000 · PVC pipe, 1 short')$c$)$q$);
select _try('and keeps 2 extra rebar for the shelf', 'ok', $q$insert into store_asks(id, shop_id, kind, ref, payload, asked_by, asked_by_name) values ('bbbbbbbb-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','extra','x','{"supplierId":"S2","qty":2,"productName":"Y12 rebar","name":"Y12 rebar"}','00000000-0000-0000-0000-00000000000e','Musa')$q$);
select _try('accepted', 'ok', $q$update store_asks set status = 'accepted', decided_by = '00000000-0000-0000-0000-00000000000b', decided_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000001'$q$);
select _try('check: "Bill to record · Kiseka · 2 Y12 rebar kept"', 'ok', $q$select _is($c$_says('store.ask.decided','Bill to record · Kiseka · 2 Y12 rebar kept')$c$)$q$);
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('Esther records Nakawa''s bill', 'ok', $q$select _keep('rb', record_bill(p_shop_id => '11111111-1111-1111-1111-111111111111', p_bill => '{"supplierId":"S1","deliveryId":"TRIP-GG-1","number":"NK-88","lines":[{"productId":"P1","name":"Cement","qty":20,"unit":"bag","price":34000}],"total":690000,"due":"2026-12-31","owesUs":false}'::jsonb, p_key => 'k-rb'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('rb2', record_bill(p_shop_id => '11111111-1111-1111-1111-111111111111', p_bill => '{"supplierId":"S1","deliveryId":"TRIP-GG-1","number":"NK-88","lines":[{"productId":"P1","name":"Cement","qty":20,"unit":"bag","price":34000}],"total":690000,"due":"2026-12-31","owesUs":false}'::jsonb, p_key => 'k-rb'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('rb2') ->> 'again')::boolean and (_v('rb2') - 'again') = _v('rb') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: 680,000 of goods and 10,000 other: 690,000 owed, no money moved, stock untouched', 'ok', $q$select _is($c$(_v('rb') ->> 'toPay')::numeric = 690000 and (select payload ->> 'supplierRef' = 'NK-88' and payload ->> 'noStock' = 'true' and payload ->> 'dueDate' = '2026-12-31' from purchase_invoices where id = (_v('rb') ->> 'id')::bigint) and (select qty = 496 from stock where key = 'P1' and shop_id = '11111111-1111-1111-1111-111111111111')$c$)$q$);
select _try('check: "Bill recorded · Nakawa 690,000" to Denis, quiet', 'ok', $q$select _is($c$_says('bill.recorded','Bill recorded · Nakawa 690,000', true) and '10' = any(string_to_array(_to('bill.recorded','Bill recorded'), ','))$c$)$q$);
select _try('that delivery again', 'refused', $q$select record_bill(p_shop_id => '11111111-1111-1111-1111-111111111111', p_bill => '{"supplierId":"S1","deliveryId":"TRIP-GG-1","number":"NK-89","total":5}'::jsonb)$q$);
select _try('that number again', 'refused', $q$select record_bill(p_shop_id => '11111111-1111-1111-1111-111111111111', p_bill => '{"supplierId":"S1","number":"nk-88","total":5}'::jsonb)$q$);
select _try('a delivery from someone else', 'refused', $q$select record_bill(p_shop_id => '11111111-1111-1111-1111-111111111111', p_bill => '{"supplierId":"S1","deliveryId":"TRIP-FF-1","total":5}'::jsonb)$q$);
select _try('what Owino owes us', 'ok', $q$select _keep('ro', record_bill(p_shop_id => '11111111-1111-1111-1111-111111111111', p_bill => '{"supplierId":"S3","differenceId":"TRIP-FF-1","lines":[{"name":"PVC pipe","qty":1,"unit":"piece","price":28000}],"total":28000,"owesUs":true}'::jsonb))$q$);
select _try('check: "Taken off Owino''s next bill"', 'ok', $q$select _is($c$exists (select 1 from push_outbox where kind = 'bill.recorded' and title = 'Taken off Owino''s next bill')$c$)$q$);
select _try('the same difference again', 'refused', $q$select record_bill(p_shop_id => '11111111-1111-1111-1111-111111111111', p_bill => '{"supplierId":"S3","differenceId":"TRIP-FF-1","total":28000,"owesUs":true}'::jsonb)$q$);
select _try('Owino''s next bill, 100,000', 'ok', $q$select _keep('rn', record_bill(p_shop_id => '11111111-1111-1111-1111-111111111111', p_bill => '{"supplierId":"S3","number":"OW-1","total":100000}'::jsonb))$q$);
select _try('check: 72,000 to pay, and nothing left owing to us', 'ok', $q$select _is($c$(_v('rn') ->> 'toPay')::numeric = 72000 and (select payload ->> 'owedLeft' = '0' from purchase_invoices where id = (_v('ro') ->> 'id')::bigint)$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('Sales records no bill', 'refused', $q$select record_bill(p_shop_id => '11111111-1111-1111-1111-111111111111', p_bill => '{"supplierId":"S1","total":5}'::jsonb)$q$);

-- ---- agents
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000012';
reset role;
select _try('Peter''s September bonus is asked for', 'ok', $q$insert into agent_commission_claims(id, shop_id, agent_id, month, bonus_amount) overriding system value values (61,'11111111-1111-1111-1111-111111111111','A1','2026-09',84000), (62,'11111111-1111-1111-1111-111111111111','A2','2026-09',12000)$q$);
select _try('check: "Peter · Bonus asked · September · 84,000" to Accounts', 'ok', $q$select _is($c$_says('agent.bonus.asked','Peter · Bonus asked · September · 84,000') and _to('agent.bonus.asked','Peter') = '0f'$c$)$q$);
set role authenticated;
select _try('Peter says the cash is on its way', 'ok', $q$select agent_cash_coming(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order => 560)$q$);
select _try('check: "Peter brings 210,000 · #0560"', 'ok', $q$select _is($c$_says('agent.cash.coming','Peter brings 210,000 · #0560') and _to('agent.cash.coming','Peter brings 210,000') = '0f'$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('only the agent says so', 'refused', $q$select agent_cash_coming(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order => 560)$q$);
select _try('Sales settles no agent', 'refused', $q$select settle_agent(p_shop_id => '11111111-1111-1111-1111-111111111111', p_agent_id => 'A1', p_orders => array[560]::bigint[], p_account => 'cash', p_counted => 210000)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('an order the shop has not confirmed', 'refused', $q$select settle_agent(p_shop_id => '11111111-1111-1111-1111-111111111111', p_agent_id => 'A1', p_orders => array[573]::bigint[], p_account => 'cash', p_counted => 70000)$q$);
select _try('more than they owe', 'refused', $q$select settle_agent(p_shop_id => '11111111-1111-1111-1111-111111111111', p_agent_id => 'A1', p_orders => array[560]::bigint[], p_account => 'cash', p_counted => 210001)$q$);
select _try('Peter brings 250,000 for two orders of 300,000', 'ok', $q$select _keep('sa', settle_agent(p_shop_id => '11111111-1111-1111-1111-111111111111', p_agent_id => 'A1', p_orders => array[572,560]::bigint[], p_account => 'cash', p_counted => 250000, p_key => 'k-sa'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('sa2', settle_agent(p_shop_id => '11111111-1111-1111-1111-111111111111', p_agent_id => 'A1', p_orders => array[572,560]::bigint[], p_account => 'cash', p_counted => 250000, p_key => 'k-sa'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('sa2') ->> 'again')::boolean and (_v('sa2') - 'again') = _v('sa') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: the first is paid, 40,000 on the second; the bonus is left alone', 'ok', $q$select _is($c$(select amount_paid = 210000 and payload ->> 'agentPaymentStatus' = 'paid' from saved_quotes where id = 560) and (select amount_paid = 40000 from saved_quotes where id = 572) and (_v('sa') ->> 'cashIn')::numeric = 250000 and (select status = 'requested' from agent_commission_claims where id = 61)$c$)$q$);
select _try('check: "Paid · #0560" to Peter''s login, one push', 'ok', $q$select _is($c$(select count(*) = 1 and bool_and(title = 'Paid' and body = '#0560' and right(to_user::text, 2) = '12' and ref ->> 'agentId' = 'A1') from push_outbox where kind = 'agent.paid')$c$)$q$);

-- ---- pay_bills: all or none
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('the book before', 'ok', $q$select _keep('_n0', to_jsonb(_book()))$q$);
select _try('one line is too much: none is paid', 'refused', $q$select pay_bills(p_shop_id => '11111111-1111-1111-1111-111111111111', p_lines => '[{"kind":"supplier","id":"701","amount":620000,"account":"bank"},{"kind":"supplier","id":"702","amount":200001,"account":"bank"}]')$q$);
select _try('check: nothing was booked', 'ok', $q$select _is($c$_book() = (_v('_n0') #>> '{}')::bigint and (select payload ->> 'amountPaid' = '0' from purchase_invoices where id = 701)$c$)$q$);
select _try('a bonus is paid whole', 'refused', $q$select pay_bills(p_shop_id => '11111111-1111-1111-1111-111111111111', p_lines => '[{"kind":"bonus","id":"61","amount":80000,"account":"bank"}]')$q$);
select _try('everything ticked, in one slide', 'ok', $q$select _keep('pb', pay_bills(p_shop_id => '11111111-1111-1111-1111-111111111111', p_lines => ('[{"kind":"supplier","id":"701","amount":620000,"account":"bank"},{"kind":"supplier","id":"702","amount":50000,"account":"cash"},{"kind":"consignor","id":"S4","amount":90000,"account":"bank"},{"kind":"bonus","id":"61","amount":84000,"account":"momo"},{"kind":"rent","id":"31:' || to_char(ow_today(), 'YYYY-MM') || '","amount":900000,"account":"bank"},{"kind":"wages","id":"W7:' || to_char(ow_today(), 'YYYY-MM') || '","amount":200000,"account":"cash"},{"kind":"loan","id":"41","amount":200000,"account":"bank"}]')::jsonb, p_key => 'k-pb'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('pb2', pay_bills(p_shop_id => '11111111-1111-1111-1111-111111111111', p_lines => ('[{"kind":"supplier","id":"701","amount":620000,"account":"bank"},{"kind":"supplier","id":"702","amount":50000,"account":"cash"},{"kind":"consignor","id":"S4","amount":90000,"account":"bank"},{"kind":"bonus","id":"61","amount":84000,"account":"momo"},{"kind":"rent","id":"31:' || to_char(ow_today(), 'YYYY-MM') || '","amount":900000,"account":"bank"},{"kind":"wages","id":"W7:' || to_char(ow_today(), 'YYYY-MM') || '","amount":200000,"account":"cash"},{"kind":"loan","id":"41","amount":200000,"account":"bank"}]')::jsonb, p_key => 'k-pb'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('pb2') ->> 'again')::boolean and (_v('pb2') - 'again') = _v('pb') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: 2,144,000 out in all, seven lines', 'ok', $q$select _is($c$(_v('pb') ->> 'total')::numeric = 2144000 and _book() = (_v('_n0') #>> '{}')::bigint + 7 and (select sum((x ->> 'amount')::numeric) = 2144000 from jsonb_array_elements(_v('pb') -> 'cashRows') x)$c$)$q$);
select _try('check: each thing paid says so', 'ok', $q$select _is($c$(select payload ->> 'amountPaid' = '620000' from purchase_invoices where id = 701) and (select payload ->> 'amountPaid' = '150000' from purchase_invoices where id = 702) and (select status = 'paid' from agent_commission_claims where id = 61) and (select paid = 900000 from dues where kind = 'rent') and (select paid = 200000 and amount = 600000 from dues where kind = 'wage') and (select jsonb_array_length(payload -> 'repayments') = 1 from loans where id = 41) and (select payload ->> 'amountPaid' = '90000' from purchase_invoices where payload ->> 'consignSettlement' = 'true')$c$)$q$);
select _try('check: "Bonus paid · 84,000" to Peter', 'ok', $q$select _is($c$exists (select 1 from push_outbox where kind = 'agent.paid' and title = 'Bonus paid' and body = '84,000' and right(to_user::text, 2) = '12')$c$)$q$);
select _try('Kiseka is paid already', 'refused', $q$select pay_bills(p_shop_id => '11111111-1111-1111-1111-111111111111', p_lines => '[{"kind":"supplier","id":"701","amount":1,"account":"bank"}]')$q$);
select _try('nothing more of Namanve''s has sold', 'refused', $q$select pay_bills(p_shop_id => '11111111-1111-1111-1111-111111111111', p_lines => '[{"kind":"consignor","id":"S4","amount":1,"account":"bank"}]')$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select _try('the Manager pays no supplier', 'refused', $q$select pay_bills(p_shop_id => '11111111-1111-1111-1111-111111111111', p_lines => '[{"kind":"supplier","id":"702","amount":1,"account":"bank"}]')$q$);

-- ---- a day off
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('Musa is off a day without pay', 'ok', $q$select _keep('do', mark_day_off(p_shop_id => '11111111-1111-1111-1111-111111111111', p_person => 'W7', p_day => ow_today(), p_pay => 'none', p_key => 'k-do'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('do2', mark_day_off(p_shop_id => '11111111-1111-1111-1111-111111111111', p_person => 'W7', p_day => ow_today(), p_pay => 'none', p_key => 'k-do'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('do2') ->> 'again')::boolean and (_v('do2') - 'again') = _v('do') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: 600,000 less a thirtieth', 'ok', $q$select _is($c$(_v('do') ->> 'amount')::numeric = 580000$c$)$q$);
select _try('it was half a day', 'ok', $q$select mark_day_off(p_shop_id => '11111111-1111-1111-1111-111111111111', p_person => 'W7', p_day => ow_today(), p_pay => 'half')$q$);
select _try('check: 590,000: the day is marked once', 'ok', $q$select _is($c$(select amount = 590000 and jsonb_array_length(payload -> 'absences') = 1 from dues where kind = 'wage')$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('Sales marks no day off', 'refused', $q$select mark_day_off(p_shop_id => '11111111-1111-1111-1111-111111111111', p_person => 'W7', p_day => ow_today(), p_pay => 'none')$q$);

-- ---- book_money
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('fuel, 40,000', 'ok', $q$select _keep('b1', book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'cost', p_amount => 40000, p_account => 'cash', p_row => '{"category":"Transport","note":"Fuel"}', p_key => 'k-b1'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('b12', book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'cost', p_amount => 40000, p_account => 'cash', p_row => '{"category":"Transport","note":"Fuel"}', p_key => 'k-b1'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('b12') ->> 'again')::boolean and (_v('b12') - 'again') = _v('b1') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: out of cash', 'ok', $q$select _is($c$_line(_v('b1') ->> 'cashTxnId') = 'cash payment Transport 40000'$c$)$q$);
select _try('rent is not a cost', 'refused', $q$select book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'cost', p_amount => 5, p_account => 'cash', p_row => '{"category":"Rent"}')$q$);
select _try('income', 'ok', $q$select _keep('b_income', book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'income', p_amount => 15000, p_account => 'cash', p_row => '{"note":"Scrap sold"}'))$q$);
select _try('check: income is one line', 'ok', $q$select _is($c$_line(_v('b_income') ->> 'cashTxnId') = 'cash receipt Other Income 15000'$c$)$q$);
select _try('owner_in', 'ok', $q$select _keep('b_owner_in', book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'owner_in', p_amount => 1000000, p_account => 'bank', p_row => '{}'))$q$);
select _try('check: owner_in is one line', 'ok', $q$select _is($c$_line(_v('b_owner_in') ->> 'cashTxnId') = 'bank receipt Owner Investment 1000000'$c$)$q$);
select _try('owner_out', 'ok', $q$select _keep('b_owner_out', book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'owner_out', p_amount => 50000, p_account => 'cash', p_row => '{}'))$q$);
select _try('check: owner_out is one line', 'ok', $q$select _is($c$_line(_v('b_owner_out') ->> 'cashTxnId') = 'cash payment Capital Withdrawal 50000'$c$)$q$);
select _try('loan_in', 'ok', $q$select _keep('b_loan_in', book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'loan_in', p_amount => 2000000, p_account => 'bank', p_row => '{"lender":"Centenary Bank","months":12,"rate":18}'))$q$);
select _try('check: loan_in is one line', 'ok', $q$select _is($c$_line(_v('b_loan_in') ->> 'cashTxnId') = 'bank receipt Loan Received 2000000'$c$)$q$);
select _try('asset_bought', 'ok', $q$select _keep('b_asset_bought', book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'asset_bought', p_amount => 300000, p_account => 'bank', p_row => '{"name":"Wheelbarrow","category":"Machine","years":3}'))$q$);
select _try('check: asset_bought is one line', 'ok', $q$select _is($c$_line(_v('b_asset_bought') ->> 'cashTxnId') = 'bank payment Equipment purchase 300000'$c$)$q$);
select _try('check: the loan and the asset are on the books', 'ok', $q$select _is($c$(select count(*) = 1 from loans where principal = 2000000) and (select count(*) = 1 from fixed_assets where name = 'Wheelbarrow' and life_months = 36)$c$)$q$);
select _try('the wheelbarrow is sold', 'ok', $q$select _keep('b_sold', book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'asset_sold', p_amount => 120000, p_account => 'cash', p_row => jsonb_build_object('assetId', (_v('b_asset_bought') -> 'asset' ->> 'id'))))$q$);
select _try('check: and is off the books', 'ok', $q$select _is($c$_line(_v('b_sold') ->> 'cashTxnId') = 'cash receipt Asset Sale 120000' and (select disposed_on = ow_today() from fixed_assets where name = 'Wheelbarrow')$c$)$q$);
select _try('250,000 from cash to the bank', 'ok', $q$select _keep('b2', book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'move', p_amount => 250000, p_account => 'cash', p_to => 'bank', p_key => 'k-b2'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('b22', book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'move', p_amount => 250000, p_account => 'cash', p_to => 'bank', p_key => 'k-b2'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('b22') ->> 'again')::boolean and (_v('b22') - 'again') = _v('b2') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: two lines that name each other', 'ok', $q$select _is($c$(select sum(case type when 'receipt' then amount else -amount end) = 0 and count(*) = 2 and count(transfer_id) = 2 from cash_txns where id in (select (x ->> 'id')::bigint from jsonb_array_elements(_v('b2') -> 'cashRows') x))$c$)$q$);
select _try('to the same place', 'refused', $q$select book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'move', p_amount => 5, p_account => 'cash', p_to => 'cash')$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('Sales books no cost', 'refused', $q$select book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'cost', p_amount => 5, p_account => 'cash')$q$);
select _try('Sales books no income', 'refused', $q$select book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'income', p_amount => 5, p_account => 'cash')$q$);
select _try('Sales books no owner_in', 'refused', $q$select book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'owner_in', p_amount => 5, p_account => 'cash')$q$);
select _try('Sales books no owner_out', 'refused', $q$select book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'owner_out', p_amount => 5, p_account => 'cash')$q$);
select _try('Sales books no loan_in', 'refused', $q$select book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'loan_in', p_amount => 5, p_account => 'cash')$q$);
select _try('Sales books no asset_bought', 'refused', $q$select book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'asset_bought', p_amount => 5, p_account => 'cash')$q$);
select _try('Sales books no asset_sold', 'refused', $q$select book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'asset_sold', p_amount => 5, p_account => 'cash')$q$);
select _try('Sales books no move', 'refused', $q$select book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'move', p_amount => 5, p_account => 'cash')$q$);

-- ---- order.invoiced
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select _try('Ruth invoices #0570', 'ok', $q$select invoice_order('11111111-1111-1111-1111-111111111111', 570)$q$);
select _try('check: "Bill to send · #0570 · Mukono 100,000" to Accounts', 'ok', $q$select _is($c$_says('order.invoiced','Bill to send · #0570 · Mukono 100,000') and '0f' = any(string_to_array(_to('order.invoiced','Bill to send'), ','))$c$)$q$);

-- ---- mobile money that paid itself
reset role;
set request.jwt.claim.sub = '';
select _try('it lands', 'ok', $q$insert into agent_mobile_payments(id, shop_id, agent_id, order_id, provider, phone, amount, external_reference, provider_transaction_id, status) overriding system value values (71,'11111111-1111-1111-1111-111111111111','A1',572,'mtn','0700000001',50000,gen_random_uuid(),'PTX9','successful')$q$);
select _try('and is applied, once', 'ok', $q$select apply_momo_payment(71), apply_momo_payment(71)$q$);
select _try('check: on the order, with its ID, and "Nansana paid · 50,000 mobile · Peter"', 'ok', $q$select _is($c$(select ref = 'PTX9' and account = 'momo' and date = ow_today() from cash_txns where quote_id = 572 and amount = 50000) and _says('payment.taken','Nansana paid · 50,000 mobile · Peter', true)$c$)$q$);

-- ---- the morning pushes
select _try('07:00', 'ok', $q$select _keep('due', (select jsonb_build_object('n', count(*), 't', sum(amount)) from ow_pay_due('11111111-1111-1111-1111-111111111111', ow_today())))$q$);
select _try('it runs, twice', 'ok', $q$select ow_push_pay_due(), ow_push_pay_due()$q$);
select _try('check: one push with how many and how much', 'ok', $q$select _is($c$(select count(*) = 1 and bool_and(title = (_v('due') ->> 'n') || ' to pay today' and body = ow_money((_v('due') ->> 't')::numeric)) from push_outbox where kind = 'pay.due' and shop_id = '11111111-1111-1111-1111-111111111111') or (_v('due') ->> 'n')::int = 0$c$)$q$);
select _try('one more bill falls due', 'ok', $q$update purchase_invoices set payload = payload || jsonb_build_object('dueDate', ow_today()::text) where id = 702$q$);
select _try('check: the bill is in what is due, at what is left of it', 'ok', $q$select _is($c$exists (select 1 from ow_pay_due('11111111-1111-1111-1111-111111111111', ow_today()) where kind = 'supplier' and id = '702' and amount = 150000)$c$)$q$);
select _try('08:00', 'ok', $q$select ow_push_day_open(), ow_push_day_open()$q$);
select _try('check: "<day> is not closed" to Accounts, once', 'ok', $q$select _is($c$(select count(*) = 1 from push_outbox where kind = 'day.open' and shop_id = '11111111-1111-1111-1111-111111111111') and _to('day.open', to_char(ow_today() - 4, 'Dy FMDD Mon') || ' is not closed') = '0f'$c$)$q$);
select _try('check: no login but the database runs them', 'ok', $q$select _is($c$not has_function_privilege('authenticated','ow_push_pay_due()','execute') and not has_function_privilege('authenticated','ow_push_day_open()','execute') and not has_function_privilege('anon','close_day(uuid,date,jsonb,text)','execute')$c$)$q$);

-- ---- the day, in a shop of its own so the sums are plain
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('Sales sets no opening money', 'refused', $q$select set_opening_money(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today() - 2, p_counts => '{"cash":100000,"momo":0,"bank":500000}')$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('Esther sets the opening money', 'ok', $q$select _keep('om', set_opening_money(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today() - 2, p_counts => '{"cash":100000,"momo":0,"bank":500000}', p_key => 'k-om'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('om2', set_opening_money(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today() - 2, p_counts => '{"cash":100000,"momo":0,"bank":500000}', p_key => 'k-om'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('om2') ->> 'again')::boolean and (_v('om2') - 'again') = _v('om') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
reset role;
insert into cash_txns(id, shop_id, date, account, type, category, amount, description, time) values (9900,'22222222-2222-2222-2222-222222222222',ow_today() - 2,'cash','receipt','Sales Revenue',50000,'Sale','10:00');
insert into buyer_handoffs(id, shop_id, kind, for_role, ref, payload, created_by) values ('aaaaaaaa-0000-0000-0000-000000000007','22222222-2222-2222-2222-222222222222','trip_cash','accounts','q1','{"for":"Denis","amount":30000,"stops":1,"v":2}','00000000-0000-0000-0000-000000000010');
set role authenticated;
select _try('not once the book has started', 'refused', $q$select set_opening_money(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today() - 2, p_counts => '{"cash":1,"momo":0,"bank":0}')$q$);
select _try('every account is counted', 'refused', $q$select close_day(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today() - 2, p_counts => '{"cash":145000,"momo":0}')$q$);
select _try('tomorrow is not closed', 'refused', $q$select close_day(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today() + 1, p_counts => '{"cash":145000,"momo":0,"bank":500000}')$q$);
select _try('the first day: 145,000 where 150,000 should be', 'ok', $q$select _keep('cd', close_day(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today() - 2, p_counts => '{"cash":145000,"momo":0,"bank":500000}', p_key => 'k-cd'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('cd2', close_day(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today() - 2, p_counts => '{"cash":145000,"momo":0,"bank":500000}', p_key => 'k-cd'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('cd2') ->> 'again')::boolean and (_v('cd2') - 'again') = _v('cd') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: 5,000 short is booked on that day and it is closed', 'ok', $q$select _is($c$(_v('cd') ->> 'gap')::numeric = -5000 and (select count(*) = 1 and min(amount) = 5000 from cash_txns where shop_id = '22222222-2222-2222-2222-222222222222' and category = 'Cash Shortage' and date = ow_today() - 2) and (select closed_at is not null and closed_by = '00000000-0000-0000-0000-00000000000f' from cash_days where shop_id = '22222222-2222-2222-2222-222222222222' and date = ow_today() - 2)$c$)$q$);
select _try('check: the owner''s log says "Closed · 5,000 short"', 'ok', $q$select _is($c$exists (select 1 from decision_log where what like 'Closed · 5,000 short%')$c$)$q$);
select _try('closed once', 'refused', $q$select close_day(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today() - 2, p_counts => '{"cash":145000,"momo":0,"bank":500000}')$q$);
reset role;
select _try('a line dated on it, from the database itself', 'refused', $q$insert into cash_txns(id, shop_id, date, account, type, category, amount, description, time) values (9901,'22222222-2222-2222-2222-222222222222',ow_today() - 2,'cash','receipt','Sales Revenue',1,'Late','10:00')$q$);
select _try('nor one taken off it', 'refused', $q$delete from cash_txns where id = 9900$q$);
set request.jwt.claim.sub = '';
select _try('nor moved off it', 'refused', $q$update cash_txns set date = ow_today() where id = 9900$q$);
select _try('its words may still change (the app saves the whole line again)', 'ok', $q$insert into cash_txns(id, shop_id, date, account, type, category, amount, description, time) values (9900,'22222222-2222-2222-2222-222222222222',ow_today() - 2,'cash','receipt','Sales Revenue',50000,'Sale, Kato','10:00') on conflict (id) do update set description = excluded.description$q$);
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('Sales opens no day again', 'refused', $q$select open_day_again(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today() - 2)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('Esther opens it again', 'ok', $q$select _keep('oa', open_day_again(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today() - 2, p_key => 'k-oa'))$q$);
select _try('  before it is sent again', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
select _try('  the same slide again', 'ok', $q$select _keep('oa2', open_day_again(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today() - 2, p_key => 'k-oa'))$q$);
select _try('check:   the first answer, "again", and nothing booked', 'ok', $q$select _is($c$(_v('oa2') ->> 'again')::boolean and (_v('oa2') - 'again') = _v('oa') and _book() = (_v('_n') #>> '{}')::bigint$c$)$q$);
select _try('check: the short is reversed by a line of its own', 'ok', $q$select _is($c$(select sum(case type when 'receipt' then amount else -amount end) = 50000 and count(*) = 3 from cash_txns where shop_id = '22222222-2222-2222-2222-222222222222')$c$)$q$);
reset role;
select _try('08:00 while it is open again', 'ok', $q$select ow_push_day_open()$q$);
select _try('check: the day opened again is asked for', 'ok', $q$select _is($c$exists (select 1 from push_outbox where kind = 'day.open' and shop_id = '22222222-2222-2222-2222-222222222222' and ref ->> 'date' = (ow_today() - 2)::text)$c$)$q$);
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('and closes it right', 'ok', $q$select _keep('cd3', close_day(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today() - 2, p_counts => '{"cash":150000,"momo":0,"bank":500000}'))$q$);
select _try('check: it agrees', 'ok', $q$select _is($c$(_v('cd3') ->> 'gap')::numeric = 0 and jsonb_array_length(_v('cd3') -> 'gaps') = 0$c$)$q$);
select _try('check: and it is open again no more', 'ok', $q$select _is($c$not exists (select 1 from cash_days where reopened_at is not null and closed_at is not null)$c$)$q$);
select _try('today Denis takes 30,000', 'ok', $q$select give_trip_cash(p_shop_id => '22222222-2222-2222-2222-222222222222', p_ask => 'aaaaaaaa-0000-0000-0000-000000000007', p_amount => 30000)$q$);
select _try('close today: 120,000 in the drawer', 'ok', $q$select _keep('cd4', close_day(p_shop_id => '22222222-2222-2222-2222-222222222222', p_day => ow_today(), p_counts => '{"cash":120000,"momo":0,"bank":500000}'))$q$);
select _try('check: it agrees: 30,000 is with Denis, and stays ours', 'ok', $q$select _is($c$(_v('cd4') ->> 'gap')::numeric = 0 and (_v('cd4') ->> 'withBuyer')::numeric = 30000 and (select actual ->> 'cash' = '150000' and actual ->> 'drawer' = '120000' from cash_days where shop_id = '22222222-2222-2222-2222-222222222222' and date = ow_today())$c$)$q$);

-- ---- today is closed: every write is refused, whoever makes it
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('Esther closes today in the first shop', 'ok', $q$select _keep('cl', close_day(p_shop_id => '11111111-1111-1111-1111-111111111111', p_day => ow_today(), p_counts => '{"cash":1,"momo":1,"bank":1}'))$q$);
select _try('the book now', 'ok', $q$select _keep('_n', to_jsonb(_book()))$q$);
reset role;
select _try('a hand-off and a refund wait', 'ok', $q$insert into buyer_handoffs(id, shop_id, kind, for_role, ref, payload, created_by) values ('aaaaaaaa-0000-0000-0000-000000000008','11111111-1111-1111-1111-111111111111','trip_cash','accounts','q8','{"for":"Denis","amount":30000,"stops":1,"v":2}','00000000-0000-0000-0000-000000000010')$q$);
set role authenticated;
select _try('closed: receive_payment', 'refused', $q$select receive_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_customer_id => 'C3', p_amount => 1000, p_method => 'cash')$q$);
select _try('closed: ow_correct_payment to today', 'refused', $q$select ow_correct_payment(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order_id => 565, p_payment_id => '1', p_date => ow_today())$q$);
select _try('closed: pay_refund', 'refused', $q$select pay_refund(p_shop_id => '11111111-1111-1111-1111-111111111111', p_refund => _refund(523), p_account => 'cash')$q$);
select _try('closed: give_trip_cash', 'refused', $q$select give_trip_cash(p_shop_id => '11111111-1111-1111-1111-111111111111', p_ask => 'aaaaaaaa-0000-0000-0000-000000000008', p_amount => 30000)$q$);
select _try('closed: trip_cash_count', 'refused', $q$select trip_cash_count(p_shop_id => '11111111-1111-1111-1111-111111111111', p_trip_ids => array['TRIP-DD-1'], p_counted => 500000)$q$);
select _try('closed: record_bill', 'refused', $q$select record_bill(p_shop_id => '11111111-1111-1111-1111-111111111111', p_bill => '{"supplierId":"S1","total":5}')$q$);
select _try('closed: pay_bills', 'refused', $q$select pay_bills(p_shop_id => '11111111-1111-1111-1111-111111111111', p_lines => '[{"kind":"supplier","id":"702","amount":1,"account":"bank"}]')$q$);
select _try('closed: settle_agent', 'refused', $q$select settle_agent(p_shop_id => '11111111-1111-1111-1111-111111111111', p_agent_id => 'A1', p_orders => array[572]::bigint[], p_account => 'cash')$q$);
select _try('closed: book_money', 'refused', $q$select book_money(p_shop_id => '11111111-1111-1111-1111-111111111111', p_kind => 'cost', p_amount => 5, p_account => 'cash', p_row => '{"category":"Transport"}')$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('closed: counter_sale', 'refused', $q$select counter_sale(p_shop_id => '11111111-1111-1111-1111-111111111111', p_quote_id => null, p_row => {"name":"Wheelbarrow","category":"Machine","years":3}, p_method => 'cash', p_given => 70000)$q$);
select _try('check: nothing was booked', 'ok', $q$select _is($c$_book() = (_v('_n') #>> '{}')::bigint and (select status = 'open' from buyer_handoffs where id = 'aaaaaaaa-0000-0000-0000-000000000008')$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select _try('Ruth can still void: the refund only waits', 'ok', $q$select void_invoice(p_shop_id => '11111111-1111-1111-1111-111111111111', p_order => 574, p_choice => 'refund', p_account => 'cash', p_why => 'Wrong goods')$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('opened again, all goes on', 'ok', $q$select open_day_again(p_shop_id => '11111111-1111-1111-1111-111111111111', p_day => ow_today())$q$);
select _try('settle_agent as today''s page sends it (agent and account)', 'ok', $q$select settle_agent(p_shop_id => '11111111-1111-1111-1111-111111111111', p_agent_id => 'A2', p_account => 'cash')$q$);

-- ---- what nobody may do past the functions
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
select _try('no login writes a refund', 'refused', $q$insert into refunds_due(shop_id, order_id, amount, why) values ('11111111-1111-1111-1111-111111111111',1,5,'voided')$q$);
select _try('nor reads the keys', 'refused', $q$select * from money_keys$q$);
reset role;
select _try('check: every push but the ones to a person stays off the owner', 'ok', $q$select _is($c$not exists (select 1 from push_outbox o, lateral ow_push_recipients(o.id) r where right(r.user_id::text, 2) = '0a' and o.kind <> 'x')$c$)$q$);
select _try('check: the old settle takes every prepaid order and pays the bonus, as before', 'ok', $q$select _is($c$(select amount_paid = 50000 from saved_quotes where id = 575) and (select status = 'paid' from agent_commission_claims where id = 62)$c$)$q$);
select _try('check: every write left its line in the log', 'ok', $q$select _is($c$(select count(distinct task) >= 12 from decision_log)$c$)$q$);

select case when (expect='ok' and got='ok') or (expect='refused' and got like 'refused%') then 'PASS' else 'FAIL' end, label, got from _r order by n;
