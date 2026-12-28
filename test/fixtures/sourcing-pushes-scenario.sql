-- The Sourcing redesign's pushes (0194), asked of a real database: each new
-- and changed kind fires once, in the agreed words, to the right person or
-- task, and never to the owner.
grant all on all tables in schema public to authenticated;
grant all on all sequences in schema public to authenticated;
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a','owner@x'),('00000000-0000-0000-0000-00000000000b','manager@x'),
 ('00000000-0000-0000-0000-00000000000c','sales2@x'),('00000000-0000-0000-0000-00000000000d','sales@x'),
 ('00000000-0000-0000-0000-000000000010','buyer@x'),('00000000-0000-0000-0000-000000000011','sourcing@x'),
 ('00000000-0000-0000-0000-000000000012','agent@x');
insert into shops(id, name, created_by) values ('11111111-1111-1111-1111-111111111111','Mukasa Hardware','00000000-0000-0000-0000-00000000000a');
insert into shop_members(shop_id,user_id,role) values
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000a','owner'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000b','manager'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000c','sales'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000d','sales'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-000000000010','buyer'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-000000000011','sourcing');
insert into staff(shop_id,id,name,role,user_id) values
 ('11111111-1111-1111-1111-111111111111','W1','Ruth Nakato','manager','00000000-0000-0000-0000-00000000000b'),
 ('11111111-1111-1111-1111-111111111111','W2','Grace Akello','sales','00000000-0000-0000-0000-00000000000d'),
 ('11111111-1111-1111-1111-111111111111','W3','Joseph Mugisha','sales','00000000-0000-0000-0000-00000000000c'),
 ('11111111-1111-1111-1111-111111111111','W5','Denis Okello','buyer','00000000-0000-0000-0000-000000000010'),
 ('11111111-1111-1111-1111-111111111111','W6','Moses Lubega','sourcing','00000000-0000-0000-0000-000000000011');
insert into agents(shop_id, id, user_id, name) values ('11111111-1111-1111-1111-111111111111','A1','00000000-0000-0000-0000-000000000012','Peter Ssali');
insert into customers(shop_id, id, name) values ('11111111-1111-1111-1111-111111111111','C1','Kato Construction');
insert into products(shop_id,id,name,wholesale_markup_type,wholesale_markup_value) values
 ('11111111-1111-1111-1111-111111111111','P1','Wall plug 6 mm',null,null),('11111111-1111-1111-1111-111111111111','P2','Y12 rebar 12 m',null,null),
 ('11111111-1111-1111-1111-111111111111','P5','Door closer medium','percent',30);
begin;
insert into stock_lots(shop_id, key, qty, cost) values ('11111111-1111-1111-1111-111111111111','P1',140,500);
insert into stock(shop_id, key, product_id, qty) values ('11111111-1111-1111-1111-111111111111','P1','P1',140);
commit;
insert into suppliers(shop_id, id, name) values
 ('11111111-1111-1111-1111-111111111111','S1','Kiseka Steel'),('11111111-1111-1111-1111-111111111111','S2','Owino Plumbing'),
 ('11111111-1111-1111-1111-111111111111','S3','Namanve Sheets');
insert into prices(id, shop_id, product_id, supplier_id, wholesale, date, unit) overriding system value values
 (501,'11111111-1111-1111-1111-111111111111','P2','S1',42000,current_date,'piece'),
 (502,'11111111-1111-1111-1111-111111111111','P5','S2',85000,current_date,'piece');
insert into rival_prices(shop_id, product_id, rival, price, seen_on) values ('11111111-1111-1111-1111-111111111111','P5','Kikuubo Tools',110000,current_date);
insert into supplier_accounts(shop_id, supplier_id, phone) values ('11111111-1111-1111-1111-111111111111','S1','0700000001');
insert into saved_quotes(id, shop_id, client_name, status, invoiced, payload) overriding system value values
 (9550,'11111111-1111-1111-1111-111111111111','Kato Construction','completed',false,'{"takenBy":"00000000-0000-0000-0000-00000000000d","customerId":"C1"}'),
 (9556,'11111111-1111-1111-1111-111111111111','Ggaba Stores','awaiting_goods',false,'{"takenBy":"00000000-0000-0000-0000-00000000000d"}');
insert into wa_conversations(id, shop_id, wa_id, owner_user_id) overriding system value values
 (77,'11111111-1111-1111-1111-111111111111','256700000077','00000000-0000-0000-0000-00000000000c');

create table _r(n serial, label text, expect text, got text);
create function _try(label text, expect text, q text) returns void language plpgsql as $$
declare got text := 'ok';
begin
  declare n int; begin execute q; get diagnostics n = row_count;
    if n = 0 and (q ilike 'update%' or q ilike 'delete%') then got := 'refused: 0 rows (row-level security hid them)'; end if;
  exception when others then got := 'refused: ' || sqlerrm; end;
  insert into _r(label, expect, got) values (label, expect, got);
end $$;
grant all on _r, _r_n_seq to authenticated; grant execute on function _try to authenticated;
create function _is(cond_sql text) returns void language plpgsql security definer as $$
declare ok boolean;
begin execute 'select (' || cond_sql || ')' into ok;
  if not coalesce(ok, false) then raise exception 'not so: %', cond_sql; end if; end $$;
grant execute on function _is to authenticated;
-- Who one kind of push reaches (shop members, through push-send's own rule): the logins' last two hex digits.
create function _to(p_kind text, p_like text default '%') returns text language sql security definer as $$
  select coalesce(string_agg(distinct right(r.user_id::text, 2), ',' order by right(r.user_id::text, 2)), '')
    from push_outbox o, lateral ow_push_recipients(o.id) r where o.kind = p_kind and o.dedupe like p_like
$$;
create function _n(p_kind text) returns int language sql security definer as $$ select count(*)::int from push_outbox where kind = p_kind $$;
create function _says(p_kind text, p_title text, p_body text) returns boolean language sql security definer as $$
  select exists (select 1 from push_outbox where kind = p_kind and title = p_title and body = p_body)
$$;
grant execute on function _to, _n, _says to authenticated;

-- ---- a line the client waits for (0139 writes it; Denis marked it)
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000010';
select _try('Denis: the client waits for a line nobody sells', 'ok', $q$insert into sourcing_leads(id, shop_id, name, status, requests) values ('CW-9556-1-','11111111-1111-1111-1111-111111111111','Valley flashing 3 m','asked','[{"at":"2026-12-28T09:10:00Z","source":"dropped","orderId":9556,"customerName":"Ggaba Stores","reason":"Nobody has it","droppedBy":"00000000-0000-0000-0000-000000000010","unit":"piece","note":"The client waits for it"}]')$q$);
select _try('check: Sourcing hears "Denis: the client waits · Valley flashing 3 m · find a supplier"', 'ok', $q$select _is($c$_to('sourcing.waits', 'req:%') = '11' and _says('sourcing.waits', 'Denis: the client waits', 'Valley flashing 3 m · find a supplier')$c$)$q$);
select _try('check: Grace, who took the order, hears "Moses is finding it · Valley flashing 3 m for Ggaba Stores · the client waits"', 'ok', $q$select _is($c$_to('sourcing.waits', 'waits:%') = '0d' and _says('sourcing.waits', 'Moses is finding it', 'Valley flashing 3 m for Ggaba Stores · the client waits')$c$)$q$);
select _try('check: it is no longer "A line was dropped at Checking"', 'ok', $q$select _is($c$_n('sourcing.dropped') = 0$c$)$q$);

-- ---- a line removed at Checking (0126)
select _try('Denis removes a line at Checking: too dear', 'ok', $q$insert into sourcing_leads(id, shop_id, name, status, requests) values ('DRP-9556-1-','11111111-1111-1111-1111-111111111111','Waterproof cement','asked','[{"at":"2026-12-28T09:20:00Z","source":"dropped","orderId":9556,"customerName":"Lubowa Builders","reason":"Too dear","droppedBy":"00000000-0000-0000-0000-000000000010","note":"Too dear"}]')$q$);
select _try('check: Sourcing hears "Removed at Checking · Waterproof cement · Lubowa Builders"', 'ok', $q$select _is($c$_to('sourcing.dropped') = '11' and _n('sourcing.dropped') = 1 and _says('sourcing.dropped', 'Removed at Checking', 'Waterproof cement · Lubowa Builders')$c$)$q$);

-- ---- one ask, from Grace, a console chat and an agent
set request.jwt.claim.sub = '';
select _try('Grace, a WhatsApp chat (Joseph''s) and agent Peter ask for a crane filler', 'ok', $q$insert into sourcing_leads(id, shop_id, name, status, requests) values ('SRC-1','11111111-1111-1111-1111-111111111111','Crane filler 20 L','asked','[{"at":"2026-12-28T08:00:00Z","source":"sourcing.ask","by":"00000000-0000-0000-0000-00000000000d","salesName":"Grace Akello","qty":4,"customerName":"Kato"},{"at":"2026-12-28T08:05:00Z","source":"whatsapp","customerName":"Nansana Hardware","conversationId":"77"},{"at":"2026-12-28T08:10:00Z","source":"agent","by":"00000000-0000-0000-0000-000000000011","agentId":"A1","customerName":"Nansana Hardware"},{"at":"2026-12-28T08:12:00Z","source":"sourcing.ask","by":"00000000-0000-0000-0000-00000000000c","withdrawn":true}]')$q$);
select _try('check: Grace''s ask is kept, "A new request · Grace asks for Crane filler 20 L · 4 for Kato"', 'ok', $q$select _is($c$_says('sourcing.request', 'A new request', 'Grace asks for Crane filler 20 L · 4 for Kato')$c$)$q$);
select _try('check: the chat''s ask, "A new ask · from a chat · Nansana Hardware asks for Crane filler 20 L", to Sourcing', 'ok', $q$select _is($c$_says('sourcing.request', 'A new ask', 'from a chat · Nansana Hardware asks for Crane filler 20 L') and _to('sourcing.request') = '11' and _n('sourcing.request') = 2$c$)$q$);

-- ---- Found
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';
select _try('Moses starts looking', 'ok', $q$update sourcing_leads set status='looking' where id='SRC-1'$q$);
select _try('check: Looking tells nobody', 'ok', $q$select _is($c$_n('request.found') = 0$c$)$q$);
select _try('Moses finds it at Owino Plumbing', 'ok', $q$update sourcing_leads set status='sourced', candidates='[{"id":"c1","supplierName":"Owino Plumbing","unit":"piece","tiers":[{"minQty":1,"price":85000}]}]' where id='SRC-1'$q$);
select _try('check: "Found · Crane filler 20 L · Owino Plumbing" to Grace and Joseph (the chat''s salesperson), quiet', 'ok', $q$select _is($c$_to('request.found') = '0c,0d' and _says('request.found', 'Found', 'Crane filler 20 L · Owino Plumbing') and (select bool_and((ref ->> 'quiet')::boolean) from push_outbox where kind='request.found')$c$)$q$);
select _try('check: and to Peter, the agent who asked, by his login and agent id', 'ok', $q$select _is($c$exists(select 1 from push_outbox where kind='request.found' and to_user='00000000-0000-0000-0000-000000000012' and ref ->> 'agentId' = 'A1') and _n('request.found') = 3$c$)$q$);
select _try('check: not Moses, who made the write, nor Joseph''s withdrawn ask twice', 'ok', $q$select _is($c$not exists(select 1 from push_outbox where kind='request.found' and to_user='00000000-0000-0000-0000-000000000011')$c$)$q$);
select _try('check: no "sourcing.found": nobody''s client waits on this ask', 'ok', $q$select _is($c$_n('sourcing.found') = 0$c$)$q$);

-- ---- sourcing.found, moved to the first saved price of a client-waits ask
select _try('Moses notes a supplier for the flashing, no price yet', 'ok', $q$update sourcing_leads set status='looking', candidates='[{"id":"c1","supplierId":"S3","unit":"piece"}]' where id='CW-9556-1-'$q$);
select _try('check: no price, no push', 'ok', $q$select _is($c$_n('sourcing.found') = 0$c$)$q$);
select _try('Moses saves the first price: 28,000 a piece', 'ok', $q$update sourcing_leads set candidates='[{"id":"c1","supplierId":"S3","unit":"piece","tiers":[{"minQty":10,"price":26000},{"minQty":1,"price":28000}]}]' where id='CW-9556-1-'$q$);
select _try('check: Denis hears "Found · Valley flashing 3 m · Namanve Sheets · 28,000 a piece"', 'ok', $q$select _is($c$_to('sourcing.found') = '10' and _n('sourcing.found') = 1 and _says('sourcing.found', 'Found', 'Valley flashing 3 m · Namanve Sheets · 28,000 a piece') and (select ref ->> 'orderId' from push_outbox where kind='sourcing.found') = '9556'$c$)$q$);
select _try('Moses saves a second price and moves it to Found', 'ok', $q$update sourcing_leads set status='sourced', candidates = candidates || '[{"id":"c2","supplierName":"Kiseka Steel","tiers":[{"minQty":1,"price":27000}]}]' where id='CW-9556-1-'$q$);
select _try('check: still one push to Denis', 'ok', $q$select _is($c$_n('sourcing.found') = 1$c$)$q$);
select _try('Moses prices the line removed at Checking', 'ok', $q$update sourcing_leads set candidates='[{"id":"c1","supplierName":"Owino Plumbing","tiers":[{"minQty":1,"price":30000}]}]' where id='DRP-9556-1-'$q$);
select _try('check: a line removed at Checking is not "the client waits": no push', 'ok', $q$select _is($c$_n('sourcing.found') = 1$c$)$q$);

-- ---- Listed, and the Manager prices the new item
select _try('Moses adds the item: no markup.wanted at the product''s insert any more', 'ok', $q$insert into products(shop_id, id, name, variants) values ('11111111-1111-1111-1111-111111111111','P6','Crane filler 20 L','[]')$q$);
select _try('check: nothing to Ruth yet', 'ok', $q$select _is($c$_n('markup.wanted') = 0 and _n('markup.new') = 0$c$)$q$);
insert into prices(shop_id, product_id, supplier_id, wholesale, date, unit) values ('11111111-1111-1111-1111-111111111111','P6','S2',85000,current_date,'piece');
insert into rival_prices(shop_id, product_id, rival, price, seen_on) values ('11111111-1111-1111-1111-111111111111','P6','Kikuubo Tools',110000,current_date);
select _try('Moses lists it, with the rival shop''s price he saw and his markup idea', 'ok', $q$update sourcing_leads set status='listed', product_id='P6', graduated_at=now(), candidates = candidates || '[{"kind":"rival","price":105000},{"kind":"meta","markupSuggestion":{"pct":30,"kind":"wholesale"}}]' where id='SRC-1'$q$);
select _try('check: Grace and Joseph hear "Listed · Crane filler 20 L"', 'ok', $q$select _is($c$_to('request.listed') = '0c,0d' and (select count(*) from push_outbox where kind='request.listed' and title='Listed' and body='Crane filler 20 L') = 2$c$)$q$);
select _try('check: Peter hears "Listed · Crane filler 20 L · Nansana Hardware"', 'ok', $q$select _is($c$exists(select 1 from push_outbox where kind='request.listed' and to_user='00000000-0000-0000-0000-000000000012' and title='Listed' and body='Crane filler 20 L · Nansana Hardware' and ref ->> 'agentId' = 'A1')$c$)$q$);
select _try('check: Ruth hears "New item to price · Crane filler 20 L · cost 85,000 · a rival shop 105,000 · Moses suggests 30%" (the ask''s rival and idea)', 'ok', $q$select _is($c$_to('markup.new') = '0b' and _n('markup.new') = 1 and _says('markup.new', 'New item to price', 'Crane filler 20 L · cost 85,000 · a rival shop 105,000 · Moses suggests 30%')$c$)$q$);
select _try('the lead is saved again', 'ok', $q$update sourcing_leads set notes='done' where id='SRC-1'$q$);
select _try('check: nothing more is sent', 'ok', $q$select _is($c$_n('request.listed') = 3 and _n('markup.new') = 1 and (select count(*) from push_outbox where dedupe like 'rfound:SRC-1:%') = 3$c$)$q$);
select _try('an item that has its own markup is listed', 'ok', $q$insert into sourcing_leads(id, shop_id, name, status, product_id, requests) values ('SRC-2','11111111-1111-1111-1111-111111111111','Door closer medium','priced',null,'[]')$q$);
select _try('Moses lists the door closer', 'ok', $q$update sourcing_leads set status='listed', product_id='P5' where id='SRC-2'$q$);
select _try('check: its markup is set, so Ruth is not asked', 'ok', $q$select _is($c$_n('markup.new') = 1$c$)$q$);

-- ---- Not found
select _try('Grace asks for a butterfly hinge', 'ok', $q$insert into sourcing_leads(id, shop_id, name, status, requests) values ('SRC-3','11111111-1111-1111-1111-111111111111','Butterfly hinge 4 in','looking','[{"at":"2026-12-28T10:00:00Z","source":"sourcing.ask","by":"00000000-0000-0000-0000-00000000000d"}]')$q$);
select _try('Moses drops it: no supplier has it', 'ok', $q$update sourcing_leads set voided=true, dropped_reason='No supplier has it', dropped_at=now() where id='SRC-3'$q$);
select _try('check: Grace hears "Not found · Butterfly hinge 4 in · No supplier has it"', 'ok', $q$select _is($c$_to('request.dropped') = '0d' and _n('request.dropped') = 1 and _says('request.dropped', 'Not found', 'Butterfly hinge 4 in · No supplier has it')$c$)$q$);
select _try('Moses joins a twin ask into another', 'ok', $q$insert into sourcing_leads(id, shop_id, name, status, requests) values ('SRC-4','11111111-1111-1111-1111-111111111111','Butterfly hinges','asked','[{"at":"2026-12-28T10:05:00Z","source":"sourcing.ask","by":"00000000-0000-0000-0000-00000000000d"}]')$q$);
select _try('it is joined', 'ok', $q$update sourcing_leads set voided=true, dropped_reason='Joined Butterfly hinge 4 in (SRC-3)', dropped_at=now() where id='SRC-4'$q$);
select _try('Moses drops his own walk-in note nobody else asked for', 'ok', $q$insert into sourcing_leads(id, shop_id, name, status, requests) values ('SRC-5','11111111-1111-1111-1111-111111111111','Tile spacers','asked','[{"at":"2026-12-28T10:06:00Z","source":"sourcing","by":"00000000-0000-0000-0000-000000000011"}]')$q$);
select _try('dropped', 'ok', $q$update sourcing_leads set voided=true, dropped_reason='Too dear', dropped_at=now() where id='SRC-5'$q$);
select _try('check: a merge, and an ask nobody made, tell nobody', 'ok', $q$select _is($c$_n('request.dropped') = 1$c$)$q$);

-- ---- Cost up (quiet)
select _try('Moses confirms the rebar at a higher cost', 'ok', $q$update prices set wholesale = 43500, price_source = 'confirmed' where id = 501$q$);
select _try('check: Ruth hears "Cost up · Y12 rebar 12 m · 42,000 → 43,500", quiet', 'ok', $q$select _is($c$_to('cost.up') = '0b' and _n('cost.up') = 1 and _says('cost.up', 'Cost up', 'Y12 rebar 12 m · 42,000 → 43,500') and (select (ref ->> 'quiet')::boolean from push_outbox where kind='cost.up')$c$)$q$);
select _try('the same figure saved again, then a lower one', 'ok', $q$update prices set wholesale = 43500 where id = 501$q$);
select _try('lower', 'ok', $q$update prices set wholesale = 41000 where id = 501$q$);
select _try('check: still one', 'ok', $q$select _is($c$_n('cost.up') = 1$c$)$q$);
update prices set wholesale = 43500 where id = 501;
insert into prices(id, shop_id, product_id, supplier_id, retail, date, unit) overriding system value values (503,'11111111-1111-1111-1111-111111111111','P1','S1',600,current_date,'piece');
select _try('a row with no pack, priced by retail, goes up', 'ok', $q$update prices set retail = 650 where id = 503$q$);
select _try('check: Ruth hears "Cost up · Wall plug 6 mm · 600 → 650"', 'ok', $q$select _is($c$_n('cost.up') = 2 and _says('cost.up', 'Cost up', 'Wall plug 6 mm · 600 → 650')$c$)$q$);

-- ---- A supplier's price (0132, through supplier-portal: no login)
set request.jwt.claim.sub = '';
select _try('Kiseka Steel sends a new price for the rebar', 'ok', $q$insert into supplier_proposals(shop_id, supplier_id, kind, price_id, product_id, payload) values ('11111111-1111-1111-1111-111111111111','S1','price',501,'P2','{"unitPrice":45000}')$q$);
select _try('check: Moses hears "Kiseka Steel sent a price · Y12 rebar 12 m 45,000 (was 43,500)"', 'ok', $q$select _is($c$_to('supplier.proposal') = '11' and _n('supplier.proposal') = 1 and _says('supplier.proposal', 'Kiseka Steel sent a price', 'Y12 rebar 12 m 45,000 (was 43,500)')$c$)$q$);
select _try('Kiseka says another price is still right', 'ok', $q$insert into supplier_proposals(shop_id, supplier_id, kind, price_id, product_id, payload) values ('11111111-1111-1111-1111-111111111111','S1','still',501,'P2','{}')$q$);
select _try('check: "still right" waits on nobody', 'ok', $q$select _is($c$_n('supplier.proposal') = 1$c$)$q$);
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';
select _try('Moses (price.list) answers the proposal, not the owner', 'ok', $q$update supplier_proposals set status='accepted', decided_at=now() where kind='price'$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('Grace cannot', 'refused', $q$update supplier_proposals set status='declined' where kind='still'$q$);
reset role;

-- ---- An agent's word (0112 kind 'name')
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000012';
select _try('Peter says "mpanyi" is the wall plug', 'ok', $q$insert into agent_requests(shop_id, agent_id, kind, words, product_id) values ('11111111-1111-1111-1111-111111111111','A1','name','mpanyi','P1')$q$);
select _try('check: Sourcing hears "Teach a word? · Peter says “mpanyi” is Wall plug 6 mm"', 'ok', $q$select _is($c$_to('name.ask') = '11' and _n('name.ask') = 1 and _says('name.ask', 'Teach a word?', 'Peter says “mpanyi” is Wall plug 6 mm')$c$)$q$);
select _try('Peter asks the shop to stock something: kept', 'ok', $q$insert into agent_requests(shop_id, agent_id, kind, words, qty, client_name) values ('11111111-1111-1111-1111-111111111111','A1','stock','Butterfly hinge 4 in',10,'Nansana Hardware')$q$);
select _try('check: "A new request · Peter (agent) asks for Butterfly hinge 4 in · 10 for Nansana Hardware"', 'ok', $q$select _is($c$_says('sourcing.request', 'A new request', 'Peter (agent) asks for Butterfly hinge 4 in · 10 for Nansana Hardware')$c$)$q$);
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';
select _try('Moses (product.edit) reads and closes the word', 'ok', $q$update agent_requests set status='done', resolved_at=now() where kind='name'$q$);
reset role;

-- ---- Send to Sales (D1)
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';
select _try('Moses: Kato wants wall plugs, and we sell them', 'ok', $q$select send_to_sales('11111111-1111-1111-1111-111111111111','P1',null,'C1',null)$q$);
select _try('check: Grace, Kato''s salesperson, hears "Kato wants Wall plug 6 mm · 140 on the shelf"', 'ok', $q$select _is($c$_to('client.wants') = '0d' and _n('client.wants') = 1 and _says('client.wants', 'Kato wants Wall plug 6 mm', '140 on the shelf')$c$)$q$);
select _try('Moses taps it again', 'ok', $q$select send_to_sales('11111111-1111-1111-1111-111111111111','P1',null,'C1',null)$q$);
select _try('check: once a day per client and item', 'ok', $q$select _is($c$_n('client.wants') = 1$c$)$q$);
select _try('a walk-in, Musoke, wants rebar', 'ok', $q$select send_to_sales('11111111-1111-1111-1111-111111111111','P2',null,null,'Musoke')$q$);
select _try('check: the salesperson on duty (quote.make): "Musoke wants Y12 rebar 12 m · 0 on the shelf"', 'ok', $q$select _is($c$_to('client.wants', 'wants:musoke%') = '0c,0d' and _says('client.wants', 'Musoke wants Y12 rebar 12 m', '0 on the shelf')$c$)$q$);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select _try('Grace cannot send a client to Sales', 'refused', $q$select send_to_sales('11111111-1111-1111-1111-111111111111','P1',null,'C1',null)$q$);

-- ---- 08:00: today's prices
reset role;
set request.jwt.claim.sub = '';
insert into prices(shop_id, product_id, supplier_id, wholesale, date, unit) values ('11111111-1111-1111-1111-111111111111','P1','S2',500,current_date - 60,'piece');
select _try('08:00: the day''s prices', 'ok', $q$select _is($c$ow_push_prices_to_confirm() = 1$c$)$q$);
select _try('check: Sourcing hears "Confirm today’s prices · 1 to confirm"', 'ok', $q$select _is($c$_to('prices.confirm') = '11' and _says('prices.confirm', 'Confirm today’s prices', '1 to confirm')$c$)$q$);
select _try('08:00 runs twice', 'ok', $q$select _is($c$ow_push_prices_to_confirm() = 1 and _n('prices.confirm') = 1$c$)$q$);

-- ---- none of it reaches the owner, and agents are not push-send's
reset role;
select _try('check: the owner gets none of these', 'ok', $q$select _is($c$not exists(select 1 from push_outbox o, lateral ow_push_recipients(o.id) r where r.user_id='00000000-0000-0000-0000-00000000000a')$c$)$q$);
select _try('check: an agent''s row is addressed to the agent, for agent-nudge (no shop member gets it)', 'ok', $q$select _is($c$not exists(select 1 from push_outbox o, lateral ow_push_recipients(o.id) r where o.to_user='00000000-0000-0000-0000-000000000012')$c$)$q$);

select case when (expect='ok' and got='ok') or (expect='refused' and got like 'refused%') then 'PASS' else 'FAIL' end, label, got from _r order by n;
