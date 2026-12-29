-- 0198 asked of a real database: the cost comes in, the shop's markup prices the line, the order moves, Sales is told.
grant all on all tables in schema public to authenticated;
grant all on all sequences in schema public to authenticated;
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a','owner@x'),('00000000-0000-0000-0000-00000000000b','manager@x'),
 ('00000000-0000-0000-0000-00000000000c','buyer@x'),('00000000-0000-0000-0000-00000000000d','sales@x');
insert into shops(id, name, created_by) values ('11111111-1111-1111-1111-111111111111','Omni-ware','00000000-0000-0000-0000-00000000000a');
insert into shop_members(shop_id,user_id,role) values
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000a','owner'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000b','manager'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000c','buyer'),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000d','sales');
insert into app_settings(shop_id, presets) values ('11111111-1111-1111-1111-111111111111','{}')
 on conflict (shop_id) do update set presets = excluded.presets;
set session_replication_role = replica;
-- PF: 10,000 a carton. PP: 10 percent. PN: no markup.
insert into products(id, shop_id, name, wholesale_markup_type, wholesale_markup_value, retail_markup_type, retail_markup_value) values
 ('PF','11111111-1111-1111-1111-111111111111','Screws','fixed',10000,'percent',0),
 ('PP','11111111-1111-1111-1111-111111111111','Nails','percent',10,'percent',10),
 ('PN','11111111-1111-1111-1111-111111111111','Hinges','percent',0,'percent',0);
insert into saved_quotes(id, shop_id, client_name, date, status, payload) overriding system value
select v.id, '11111111-1111-1111-1111-111111111111', 'Ken', ow_today(), 'draft', jsonb_build_object('takenBy','00000000-0000-0000-0000-00000000000d','payments','[]'::jsonb,
  'items', jsonb_build_array(jsonb_build_object('lineId',1,'productId',v.p,'productName','Item','qty',20,'price',0,'sellPrice',null,'supplierId','S1','priceBy','00000000-0000-0000-0000-00000000000d','priceNote','nocost','priceAsk',true)))
from (values (701,'PF'),(702,'PF'),(703,'PP'),(704,'PN'),(705,'PP'),(706,'PP'),(707,'PP'),(708,'PP'),(709,'PP'),(710,'PP'),(711,'PP')) v(id,p);
set session_replication_role = origin;

create table _r(n serial, label text, ok boolean, got text);
grant all on _r, _r_n_seq to authenticated;
create function _line(p bigint) returns jsonb language sql security definer as $$ select payload -> 'items' -> 0 from saved_quotes where id = p $$;
create function _is(label text, ok boolean, got text) returns void language sql security definer as $$ insert into _r(label, ok, got) values (label, coalesce(ok, false), got) $$;
-- A save of the whole line, as the apps write it; an error is kept as the answer.
create function _put(p bigint, change jsonb, more jsonb default '{}') returns text language plpgsql as $$
begin
  update saved_quotes set payload = jsonb_set(payload, '{items,0}', (payload -> 'items' -> 0) || change) || more,
    status = coalesce(more ->> 'status', status) where id = p;
  return 'ok';
exception when others then return sqlstate || ' ' || sqlerrm; end $$;
create function _yes(p bigint) returns jsonb language sql security definer as $$
  select jsonb_build_object('supplierConfirms', jsonb_build_object('S1', jsonb_build_object('state','confirmed','terms', ow_supplier_terms(payload -> 'items', 'S1')))) from saved_quotes where id = p $$;
create function _pushes(p bigint, k text) returns bigint language sql security definer as $$
  select count(*) from push_outbox where kind = k and ref ->> 'id' = p::text $$;
create function _bodies(p bigint) returns table(title text, body text) language sql security definer as $$
  select o.title, o.body from push_outbox o where o.kind = 'price.waits' and o.ref ->> 'id' = p::text $$;
create function _two() returns text language plpgsql as $$
begin
  update saved_quotes set payload = jsonb_set(payload, '{items}', (payload -> 'items') || '[{"lineId":2,"productId":"PP","productName":"Nails under","qty":5,"price":5000,"sellPrice":5200,"supplierId":"S1","priceBy":"00000000-0000-0000-0000-00000000000d","priceNote":"under"}]') where id = 710;
  return 'ok';
end $$;
grant execute on all functions in schema public to authenticated;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000c',false), set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}',false);

select _is('a carton markup is shared over the carton: 11,000 + 10,000/20 = 11,500', _put(701,'{"price":11000,"packQty":20}') = 'ok' and _line(701) ->> 'sellPrice' = '11500', _line(701)::text);
select _is('it no longer waits, and says the shop priced it', _line(701) -> 'priceNote' is null and _line(701) -> 'priceAsk' is null and _line(701) #>> '{shopPriced,price}' = '11500' and _line(701) -> 'priceReview' is null, _line(701)::text);
select _is('Sales is told once, the Manager never', _pushes(701,'price.decided') = 1 and _pushes(701,'price.waits') = 0, _pushes(701,'price.decided') || '/' || _pushes(701,'price.waits'));
select _is('the move is saved (701)', x = 'ok', x) from _put(701,'{}', _yes(701) || '{"status":"awaiting_goods"}') x;
select _is('the order leaves Checking with no tap from the Manager', (select status from saved_quotes where id=701) = 'awaiting_goods', (select status || ' ' || coalesce(payload #>> '{gateHeldMove,why}','-') from saved_quotes where id=701));
select _is('a carton markup with no carton size waits for the Manager', _put(702,'{"price":11000}') = 'ok' and coalesce(_line(702) ->> 'sellPrice','') = '' and _line(702) ->> 'priceNote' = 'nocost', _line(702)::text);
select _is('and the Manager is asked, Sales is not told', _pushes(702,'price.waits') >= 1 and _pushes(702,'price.decided') = 0, _pushes(702,'price.waits') || '/' || _pushes(702,'price.decided'));
select _is('the move is saved (702)', x = 'ok', x) from _put(702,'{}', _yes(702) || '{"status":"awaiting_goods"}') x;
select _is('and it is held in Checking for the price', (select status || ':' || coalesce(payload #>> '{gateHeldMove,why}','') from saved_quotes where id=702) = 'draft:price', (select status || ':' || coalesce(payload #>> '{gateHeldMove,why}','') from saved_quotes where id=702));
select _is('a percent markup needs no carton: 5,000 + 10%', _put(703,'{"price":5000}') = 'ok' and _line(703) ->> 'sellPrice' = '5500', _line(703)::text);
select _is('no markup at all waits for the Manager', _put(704,'{"price":3000}') = 'ok' and coalesce(_line(704) ->> 'sellPrice','') = '' and _line(704) ->> 'priceNote' = 'nocost', _line(704)::text);
select _put(705,'{"price":5000}');
select _is('the cost changes before they are told: the price follows', _put(705,'{"price":6000}') = 'ok' and _line(705) ->> 'sellPrice' = '6600', _line(705)::text);
select _is('the answer is undone: price coming again', _put(705,'{"price":0}') = 'ok' and coalesce(_line(705) ->> 'sellPrice','') = '' and _line(705) ->> 'priceNote' = 'nocost' and _line(705) -> 'shopPriced' is null, _line(705)::text);
select _put(706,'{"price":5000}');
select _put(706,'{"priceToldAt":"2026-12-28T10:00:00Z"}');
select _is('once they are told, a new cost does not move the price', _put(706,'{"price":5200}') = 'ok' and _line(706) ->> 'sellPrice' = '5500', _line(706)::text);
select _put(707,'{"price":5000}');
select _is('an old copy of the line saved again is priced again', _put(707,'{"sellPrice":null,"priceNote":"nocost","priceAsk":true,"shopPriced":null}') = 'ok' and _line(707) ->> 'sellPrice' = '5500', _line(707)::text);
select _is('and Sales is not told twice', _pushes(707,'price.decided') = 1, _pushes(707,'price.decided')::text);
select _put(708,'{"price":5000}');
select _put(708,'{"sellPrice":5200,"priceNote":"under"}');
select _is('another price typed drops the shop''s mark, and an under price waits', _line(708) -> 'shopPriced' is null and _line(708) ->> 'sellPrice' = '5200' and ow_gate_reason('11111111-1111-1111-1111-111111111111',(select payload from saved_quotes where id=708),0) = 'price', _line(708)::text);
select _is('given away stays given away', _put(709,'{"price":5000,"sellPrice":0}') = 'ok' and _line(709) ->> 'sellPrice' = '0', _line(709)::text);
select _is('the Buyer still cannot write the Manager''s word', _put(709,'{"priceReview":{"state":"changed","price":9000}}') like '42501%', 'refused');
-- 0200: told only when there is a price to decide.
select _put(711,'{"supplierId":"S2","qty":21}');
select _is('no cost yet: the Manager is not told, whatever else changes', _pushes(711,'price.waits') = 0, _pushes(711,'price.waits')::text);
select _is('the cost is in and the markup cannot price it: told once, with the cost', (select count(*) = 1 and bool_and(body like '%cost 11,000%') from _bodies(702)), (select string_agg(body, ' | ') from _bodies(702)));
select _is('an under price beside a line with no cost is told, about that line', _two() = 'ok' and (select count(*) = 1 and bool_and(title like '%Under the shop%' and body like 'Nails under%') from _bodies(710)), (select string_agg(title || ' ' || body, ' | ') from _bodies(710)));
select _is('a carton markup with no carton size is no shop''s price', ow_line_sell_price('11111111-1111-1111-1111-111111111111','{"productId":"PF","qty":1,"price":11000,"supplierId":"__stock__"}','{}') = 11000, ow_line_sell_price('11111111-1111-1111-1111-111111111111','{"productId":"PF","qty":1,"price":11000,"supplierId":"__stock__"}','{}')::text);
select _is('with the carton size it is shared', ow_line_sell_price('11111111-1111-1111-1111-111111111111','{"productId":"PF","qty":20,"packQty":20,"price":11000,"supplierId":"__stock__"}','{}') = 11500, ow_line_sell_price('11111111-1111-1111-1111-111111111111','{"productId":"PF","qty":20,"packQty":20,"price":11000,"supplierId":"__stock__"}','{}')::text);
reset role;
select case when ok then 'PASS' else 'FAIL' end || E'\t' || label || E'\t' || got from _r order by n;
