-- 0201 on a real database: Sales takes an order for an item with no price, and the Buyer is told, once.
grant all on all tables in schema public to authenticated;
grant all on all sequences in schema public to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-00000000000b','manager@x'),('00000000-0000-0000-0000-00000000000c','buyer@x'),('00000000-0000-0000-0000-00000000000d','sales@x');
insert into shops(id, name, created_by) values ('11111111-1111-1111-1111-111111111111','Omni-ware','00000000-0000-0000-0000-00000000000b');
insert into shop_members(shop_id,user_id,role) values
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000b','manager'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000c','buyer'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000d','sales');
set session_replication_role = replica;
insert into products(id, shop_id, name) values ('P1','11111111-1111-1111-1111-111111111111','Black Screws');
insert into prices(shop_id, product_id, variant_idx, supplier_id, wholesale, unit) values ('11111111-1111-1111-1111-111111111111','P1',3,'S1',11000,'Box');
set session_replication_role = origin;
create table _r(n serial, label text, ok boolean, got text);
grant all on _r, _r_n_seq to authenticated;
create function _is(label text, ok boolean, got text) returns void language sql security definer as $$ insert into _r(label, ok, got) values (label, coalesce(ok, false), got) $$;
create function _said(p bigint) returns text language sql security definer as $$
  select string_agg(title || ' | ' || body || ' | ' || coalesce(ref ->> 'line', ''), ' // ' order by id) from push_outbox where kind = 'price.find' and ref ->> 'id' = p::text $$;
create function _who(p bigint) returns text language sql security definer as $$
  select string_agg(distinct m.role, ',') from push_outbox o, lateral ow_push_recipients(o.id) r join shop_members m on m.user_id = r.user_id where o.kind = 'price.find' and o.ref ->> 'id' = p::text $$;
create function _line(id int, more jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('lineId',id,'productId','P1','productName','Black Screws','qty',20,'unit','','price',0,'sellPrice',null,'supplierId','','priceBy','x','priceNote','nocost','priceAsk',true) || more $$;
create function _order(p bigint, items jsonb, more jsonb default '{}') returns text language plpgsql as $$
begin
  insert into saved_quotes(id, shop_id, client_name, date, status, payload) overriding system value
  values (p,'11111111-1111-1111-1111-111111111111','Walk-in',ow_today(),'draft',jsonb_build_object('takenBy','00000000-0000-0000-0000-00000000000d','items',items) || more);
  return 'ok';
exception when others then return sqlstate || ' ' || sqlerrm; end $$;
create function _set(p bigint, items jsonb) returns void language sql as $$ update saved_quotes set payload = jsonb_set(payload,'{items}',items) where id = p $$;
grant execute on all functions in schema public to authenticated;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000d',false), set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}',false);

select _is('the order is placed', x = 'ok', x) from _order(801, jsonb_build_array(_line(1))) x;
select _is('the Buyer is told what is wanted, in the unit its other sizes sell by', _said(801) like '%needs a price · #0801 | Black Screws · 20 boxes | 1', _said(801));
select _is('the Buyer, and nobody else', _who(801) = 'buyer', _who(801));
select _order(802, jsonb_build_array(_line(1,'{"qty":1}'), _line(2), _line(3)));
select _is('one push for an order, however many items', _said(802) like '%#0802 | Black Screws · 1 box · 2 more | 1' and _said(802) not like '%//%', _said(802));
select _order(803, jsonb_build_array(_line(1,'{"price":11000,"sellPrice":11500,"priceNote":null}'), _line(2,'{"supplierId":"__stock__"}'), _line(3,'{"clientWaits":{"at":1}}')));
select _is('a priced line, a shelf line and one the client waits for push nothing', _said(803) is null, _said(803));
select _order(804, jsonb_build_array(_line(1)), '{"counter":true}');
select _is('nor a counter sale', _said(804) is null, _said(804));
select _set(803, (select payload -> 'items' from saved_quotes where id = 803) || jsonb_build_array(_line(4,'{"unit":"kg"}')));
select _is('a line added later is told, once', _said(803) like '%#0803 | Black Screws · 20 kg | 4', _said(803));
reset role;
set session_replication_role = origin;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000c',false);
select _set(801, jsonb_build_array(_line(1,'{"supplierId":"S1"}')));
select _set(801, jsonb_build_array(_line(1,'{"supplierId":"S1","price":11000,"unit":"Box"}')));
select _set(801, jsonb_build_array(_line(1)));
select _is('picked, answered and undone: not told again', _said(801) not like '%//%', _said(801));
select _is('and the Manager is not told either (0200)', not exists (select 1 from push_outbox where kind = 'price.waits' and ref ->> 'id' = '802'), 'price.waits');
select case when ok then 'PASS' else 'FAIL' end || E'\t' || label || E'\t' || coalesce(got,'') from _r order by n;
