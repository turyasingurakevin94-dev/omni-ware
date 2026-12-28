-- The test shop's rows: Mukasa Hardware and its people (docs/canvas-cast.md),
-- run by tools/test-shop/setup.sh on an empty database.
--
--   seed.sql          the shop as it stands before the day: people, customers,
--                     suppliers, the catalogue, the shelf. Inserted directly as
--                     the database owner: these are the shop's first-day rows,
--                     which no app writes (the owner's console made them).
--   seed-history.sql  past orders delivered and billed, payments, promises
--                     and goals: the books Money and Team read.
--   seed-asks.sql     this morning's orders and asks: every kind of decision
--                     the Manager's Today queue shows.
--
-- The two later files act as each person, through the functions their apps
-- call, by setting request.jwt.claims (prep.sql) under role authenticated.
-- Where a row has to be moved back in time, or no function writes it, the
-- file says so beside it.
\set ON_ERROR_STOP on
\o /dev/null
\set shop '''5a000000-0000-0000-0000-000000000001'''

-- ---- the people: a login each (password "test" at the front door) and their role
insert into auth.users(id, email) values
 ('a0000000-0000-0000-0000-000000000001','joseph@mukasa.test'),   -- Owner
 ('a0000000-0000-0000-0000-000000000002','ruth@mukasa.test'),     -- Manager: sign in as her
 ('a0000000-0000-0000-0000-000000000003','esther@mukasa.test'),   -- Accounts
 ('a0000000-0000-0000-0000-000000000004','moses@mukasa.test'),    -- Sourcing
 ('a0000000-0000-0000-0000-000000000005','denis@mukasa.test'),    -- Buyer
 ('a0000000-0000-0000-0000-000000000006','musa@mukasa.test'),     -- Store (lead)
 ('a0000000-0000-0000-0000-000000000007','joy@mukasa.test'),      -- Store
 ('a0000000-0000-0000-0000-000000000008','grace@mukasa.test'),    -- Sales
 ('a0000000-0000-0000-0000-000000000009','brian@mukasa.test'),    -- Sales
 ('a0000000-0000-0000-0000-00000000000a','faith@mukasa.test');    -- Sales

insert into shops(id, name, created_by, created_at) values
 (:shop, 'Mukasa Hardware', 'a0000000-0000-0000-0000-000000000001', now() - interval '400 days');

insert into shop_members(shop_id, user_id, role, display_name) values
 (:shop,'a0000000-0000-0000-0000-000000000001','owner','Joseph Mukasa'),
 (:shop,'a0000000-0000-0000-0000-000000000002','manager','Ruth Nakato'),
 (:shop,'a0000000-0000-0000-0000-000000000003','accounts','Esther Auma'),
 (:shop,'a0000000-0000-0000-0000-000000000004','sourcing','Moses Lubega'),
 (:shop,'a0000000-0000-0000-0000-000000000005','buyer','Denis Okello'),
 (:shop,'a0000000-0000-0000-0000-000000000006','store','Musa Kiggundu'),
 (:shop,'a0000000-0000-0000-0000-000000000007','store','Joy Namata'),
 (:shop,'a0000000-0000-0000-0000-000000000008','sales','Grace Akello'),
 (:shop,'a0000000-0000-0000-0000-000000000009','sales','Brian Ouma'),
 (:shop,'a0000000-0000-0000-0000-00000000000a','sales','Faith Nambi');

-- The staff rows (the yard, the road and the pay read these); the drivers have no login.
insert into staff(shop_id, id, name, role, user_id, phone) values
 (:shop,'W01','Ruth Nakato','manager','a0000000-0000-0000-0000-000000000002','0772100001'),
 (:shop,'W02','Esther Auma','accounts','a0000000-0000-0000-0000-000000000003','0772100002'),
 (:shop,'W03','Moses Lubega','sourcing','a0000000-0000-0000-0000-000000000004','0772100003'),
 (:shop,'W04','Denis Okello','buyer','a0000000-0000-0000-0000-000000000005','0772100004'),
 (:shop,'W05','Musa Kiggundu','store','a0000000-0000-0000-0000-000000000006','0772100005'),
 (:shop,'W06','Joy Namata','store','a0000000-0000-0000-0000-000000000007','0772100006'),
 (:shop,'W07','Grace Akello','sales','a0000000-0000-0000-0000-000000000008','0772100007'),
 (:shop,'W08','Brian Ouma','sales','a0000000-0000-0000-0000-000000000009','0772100008'),
 (:shop,'W09','Faith Nambi','sales','a0000000-0000-0000-0000-00000000000a','0772100009'),
 (:shop,'W10','Ssali','driver',null,'0772100010'),
 (:shop,'W11','Hassan','driver',null,'0772100011');

insert into agents(shop_id, id, name, phone, payment_term) values
 (:shop,'AG001','Peter Sserwadda','0772200001','pay_on_delivery'),
 (:shop,'AG002','Aisha Namutebi','0772200002','prepay');

-- ---- the shop's settings: 25% markup, credit charge 2%, a bill older than 21 days holds credit
insert into app_settings(shop_id, presets) values (:shop, '{
  "defaultMarkup": {"wholesaleType": "percent", "wholesaleValue": 25, "retailType": "percent", "retailValue": 30},
  "creditHold": {"days": 21}, "creditPct": 2, "chaseAfterDays": 14,
  "orderStageLimits": {"draft": 120, "awaiting_goods": 1440, "preparing": 120, "pending_delivery": 240}
}');

-- ---- outside the shop
insert into customers(shop_id, id, name, phone, location, credit_limit, terms_days) values
 (:shop,'C001','Kato Construction','0701300001','Ntinda',5000000,30),
 (:shop,'C002','Kyaligonza & Sons','0701300002','Kireka',2500000,14),
 (:shop,'C003','Mukono Roofing','0701300003','Mukono',null,null),
 (:shop,'C004','Lubowa Builders','0701300004','Lubowa',2000000,14),
 (:shop,'C005','Ggaba Stores','0701300005','Ggaba',null,null),
 (:shop,'C006','Nansana Hardware','0701300006','Nansana',3000000,21);

insert into suppliers(shop_id, id, name, phone, location, terms_days) values
 (:shop,'S01','Namanve Sheets','0752400001','Namanve',null),
 (:shop,'S02','Nakawa Cement Depot','0752400002','Nakawa',7),
 (:shop,'S03','Kiseka Steel','0752400003','Kiseka',null),
 (:shop,'S04','Owino Plumbing','0752400004','Owino',null),
 (:shop,'S05','Katwe Fabricators','0752400005','Katwe',null),
 (:shop,'S06','Ndeeba Timber Works','0752400006','Ndeeba',null);

-- ---- the catalogue: the shop's markup (25%) applies unless an item says otherwise
insert into products(shop_id, id, name, category) values
 (:shop,'P-CEM','Cement 50 kg','Cement'),
 (:shop,'P-SHT','Iron sheet G28','Roofing'),
 (:shop,'P-RDG','Ridge G28','Roofing'),
 (:shop,'P-PVC','PVC pipe 4 in','Plumbing'),
 (:shop,'P-PLG','Wall plugs','Fixings'),
 (:shop,'P-TMB','Timber 2×4','Timber'),
 (:shop,'P-NL4','Nails 4 in','Fixings'),
 (:shop,'P-HNG','Hinges','Fixings'),
 (:shop,'P-PAD','Padlock','Fixings'),
 (:shop,'P-WSH','Washer','Fixings'),
 (:shop,'P-TNK','Water tank 1000 L','Plumbing');

-- What each supplier asks (wholesale = our cost each).
insert into prices(id, shop_id, product_id, supplier_id, wholesale, unit, date) values
 (1,:shop,'P-CEM','S02',34000,'bag',current_date - 3),
 (2,:shop,'P-SHT','S01',38000,'sht',current_date - 5),
 (3,:shop,'P-RDG','S01',17000,'pcs',current_date - 5),
 (4,:shop,'P-PVC','S04',28000,'pcs',current_date - 9),
 (5,:shop,'P-PLG','S04',1500,'pack',current_date - 20),
 (6,:shop,'P-TMB','S06',9000,'pcs',current_date - 2),
 (7,:shop,'P-NL4','S03',6000,'kg',current_date - 12),
 (8,:shop,'P-HNG','S05',3500,'pair',current_date - 30),
 (9,:shop,'P-PAD','S05',12000,'pcs',current_date - 30),
 (10,:shop,'P-WSH','S03',300,'pcs',current_date - 30);
-- The water tank has no price from anyone yet: a line of it waits for Ruth ("Price coming").

-- The shelf, each key with its lots (0169: a key's stock and its lots go in together).
begin;
insert into stock(shop_id, key, product_id, qty) values
 (:shop,'P-CEM','P-CEM',120),(:shop,'P-SHT','P-SHT',200),(:shop,'P-RDG','P-RDG',40),(:shop,'P-PLG','P-PLG',300),
 (:shop,'P-TMB','P-TMB',30),(:shop,'P-NL4','P-NL4',40),(:shop,'P-HNG','P-HNG',50),(:shop,'P-PAD','P-PAD',20),(:shop,'P-WSH','P-WSH',500);
insert into stock_lots(shop_id, key, qty, cost) values
 (:shop,'P-CEM',120,34000),(:shop,'P-SHT',200,38000),(:shop,'P-RDG',40,17000),(:shop,'P-PLG',300,1500),
 (:shop,'P-TMB',30,9000),(:shop,'P-NL4',40,6000),(:shop,'P-HNG',50,3500),(:shop,'P-PAD',20,12000),(:shop,'P-WSH',500,300);
commit;

-- Orders are numbered from #0540, as the canvas's day is.
insert into entity_id_counters(shop_id, kind, last_issued) values (:shop, 'row:saved_quote', 539);

\ir seed-history.sql
\ir seed-asks.sql
