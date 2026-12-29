-- 0205 asked of a real database: the Buyer is told of a new order to ask for, once; and the Manager's
-- "Approve" (the price as asked) tells the salesperson, at the counter with "Sell it.".
-- Made-up people and figures only.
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
insert into customers(shop_id,id,name,debt,credit_limit) values ('11111111-1111-1111-1111-111111111111','C1','Akello Hardware',0,5000000);

create table _r(n serial, label text, ok boolean, got text);
create function _case(label text, cond_sql text, got_sql text default null) returns void language plpgsql as $$
declare ok boolean; got text := '';
begin
  begin execute 'select (' || cond_sql || ')' into ok; exception when others then ok := false; got := sqlstate || ' ' || sqlerrm; end;
  if got_sql is not null and got = '' then begin execute 'select (' || got_sql || ')::text' into got; exception when others then got := sqlerrm; end; end if;
  insert into _r(label, ok, got) values (label, coalesce(ok, false), coalesce(got, ''));
end $$;
create function _n(p_kind text, p_order bigint) returns int language sql as $$
  select count(*)::int from push_outbox where kind = p_kind and (ref ->> 'id')::bigint = p_order and ref ->> 'table' = 'saved_quotes' $$;

-- ---------------- 1. a new order to ask for tells the Buyer, once
insert into saved_quotes(id, shop_id, client_name, date, status, payload) overriding system value values
 (701,'11111111-1111-1111-1111-111111111111','Akello Hardware',ow_today(),'draft','{"customerId":"C1","takenBy":"00000000-0000-0000-0000-00000000000d","payments":[],"items":[{"lineId":1,"productId":"P1","productName":"Cement 50 kg","qty":10,"price":30000,"sellPrice":38000,"supplierId":"S1"},{"lineId":2,"productId":"P2","productName":"Iron sheet","qty":4,"price":40000,"sellPrice":48000,"supplierId":"S2"},{"lineId":3,"productId":"P3","productName":"Nails","qty":2,"price":5000,"sellPrice":7000,"supplierId":"__stock__"}]}');
select _case('a new order with lines to ask for pushes the Buyer (order.to_ask, to supplier.confirm)',
  $c$(select count(*) from push_outbox where kind = 'order.to_ask' and to_task = 'supplier.confirm' and to_user is null and (ref ->> 'id')::bigint = 701) = 1$c$);
select _case('its words: who took it, "To ask", the order; and how many items (the shelf line is not one)',
  $c$exists (select 1 from push_outbox where kind = 'order.to_ask' and (ref ->> 'id')::bigint = 701 and title like '% · To ask · #0701' and body = 'Akello Hardware — 2 items to ask for')$c$,
  $c$select title || ' | ' || body from push_outbox where kind = 'order.to_ask' and (ref ->> 'id')::bigint = 701$c$);
update saved_quotes set payload = payload || '{"note":"call first"}' where id = 701;
update saved_quotes set payload = payload || '{"note":"call again"}' where id = 701;
select _case('the same order changed again tells the Buyer no second time', $c$_n('order.to_ask', 701) = 1$c$, $c$_n('order.to_ask', 701)$c$);

insert into saved_quotes(id, shop_id, client_name, date, status, payload) overriding system value values
 (702,'11111111-1111-1111-1111-111111111111','Akello Hardware',ow_today(),'draft','{"customerId":"C1","takenBy":"00000000-0000-0000-0000-00000000000d","payments":[],"items":[{"lineId":1,"productId":"P3","productName":"Nails","qty":2,"price":5000,"sellPrice":7000,"supplierId":"__stock__"}]}');
select _case('an order all from our shelf asks nobody', $c$_n('order.to_ask', 702) = 0$c$);

insert into saved_quotes(id, shop_id, client_name, date, status, payload) overriding system value values
 (703,'11111111-1111-1111-1111-111111111111','Walk-in',ow_today(),'draft','{"counter":true,"takenBy":"00000000-0000-0000-0000-00000000000d","payments":[],"items":[{"lineId":1,"productId":"P1","productName":"Cement 50 kg","qty":1,"price":30000,"sellPrice":38000,"supplierId":"S1"}]}');
select _case('a counter sale asks nobody', $c$_n('order.to_ask', 703) = 0$c$);

insert into saved_quotes(id, shop_id, client_name, date, status, payload) overriding system value values
 (704,'11111111-1111-1111-1111-111111111111','Agent client',ow_today(),'draft','{"payments":[],"items":[{"lineId":1,"productId":"P1","productName":"Cement 50 kg","qty":1,"price":30000,"sellPrice":38000,"supplierId":""}]}');
select _case('an order nobody in Sales took (an agent''s), with a line that has no supplier yet, still tells the Buyer',
  $c$exists (select 1 from push_outbox where kind = 'order.to_ask' and (ref ->> 'id')::bigint = 704 and title = 'Sales · To ask · #0704' and body = 'Agent client — 1 item to ask for')$c$,
  $c$select title || ' | ' || body from push_outbox where kind = 'order.to_ask' and (ref ->> 'id')::bigint = 704$c$);

-- ---------------- 2. "Approve" tells the salesperson
insert into saved_quotes(id, shop_id, client_name, date, status, payload) overriding system value values
 (710,'11111111-1111-1111-1111-111111111111','Akello Hardware',ow_today(),'draft','{"customerId":"C1","takenBy":"00000000-0000-0000-0000-00000000000d","payments":[],"items":[{"lineId":1,"productId":"P1","productName":"Cement 50 kg","qty":1,"price":30000,"sellPrice":36000,"priceBy":"00000000-0000-0000-0000-00000000000d","priceNote":"under","supplierId":"__stock__"}]}'),
 (711,'11111111-1111-1111-1111-111111111111','Walk-in',ow_today(),'draft','{"counter":true,"takenBy":"00000000-0000-0000-0000-00000000000d","payments":[],"items":[{"lineId":1,"productId":"P1","productName":"Cement 50 kg","qty":1,"price":30000,"sellPrice":36000,"priceBy":"00000000-0000-0000-0000-00000000000d","priceNote":"under","supplierId":"__stock__"}]}'),
 (712,'11111111-1111-1111-1111-111111111111','Akello Hardware',ow_today(),'draft','{"customerId":"C1","takenBy":"00000000-0000-0000-0000-00000000000d","payments":[],"items":[{"lineId":1,"productId":"P1","productName":"Cement 50 kg","qty":1,"price":30000,"sellPrice":36000,"priceBy":"00000000-0000-0000-0000-00000000000d","priceNote":"under","supplierId":"__stock__"}]}');
select _case('each waits for the Manager''s price first', $c$(select count(*) from saved_quotes where id in (710,711,712) and ow_gate_reason(shop_id, payload, 0) = 'price') = 3$c$,
  $c$select string_agg(id || ':' || coalesce(ow_gate_reason(shop_id, payload, 0), 'none'), ' ') from saved_quotes where id in (710,711,712)$c$);
select _case('nothing told to the salesperson yet', $c$_n('price.decided', 710) + _n('price.decided', 711) + _n('price.decided', 712) = 0$c$);

update saved_quotes set payload = jsonb_set(payload, '{items,0,priceReview}', '{"state":"approved","price":36000,"was":36000,"qty":1,"by":"00000000-0000-0000-0000-00000000000b","byName":"Ruth Nakato","at":"2026-12-29T10:00:00Z"}') where id in (710, 711);
select _case('approved as asked: the salesperson is told (price.decided, to them alone)',
  $c$(select count(*) from push_outbox where kind = 'price.decided' and (ref ->> 'id')::bigint = 710 and to_user = '00000000-0000-0000-0000-00000000000d' and to_task is null) = 1$c$, $c$_n('price.decided', 710)$c$);
select _case('its words: "Ruth approved your price", the item and the price',
  $c$exists (select 1 from push_outbox where kind = 'price.decided' and (ref ->> 'id')::bigint = 710 and title = 'Ruth approved your price' and body = 'Akello Hardware — Cement 50 kg at ' || ow_money(36000) || ' each.')$c$,
  $c$select title || ' | ' || body from push_outbox where kind = 'price.decided' and (ref ->> 'id')::bigint = 710$c$);
select _case('at the counter the words end "Sell it."',
  $c$exists (select 1 from push_outbox where kind = 'price.decided' and (ref ->> 'id')::bigint = 711 and title = 'Ruth approved your price' and body like '% each. Sell it.')$c$,
  $c$select title || ' | ' || body from push_outbox where kind = 'price.decided' and (ref ->> 'id')::bigint = 711$c$);
update saved_quotes set payload = payload || '{"note":"told"}' where id = 710;
select _case('told once: a later change to the order tells nobody again', $c$_n('price.decided', 710) = 1$c$, $c$_n('price.decided', 710)$c$);

update saved_quotes set payload = jsonb_set(jsonb_set(payload, '{items,0,sellPrice}', '37000'), '{items,0,priceReview}', '{"state":"changed","price":37000,"was":36000,"qty":1,"by":"00000000-0000-0000-0000-00000000000b","byName":"Ruth Nakato","at":"2026-12-29T10:05:00Z"}') where id = 712;
select _case('a price the Manager changed still says "set a new price · Tell them." (as before)',
  $c$exists (select 1 from push_outbox where kind = 'price.decided' and (ref ->> 'id')::bigint = 712 and title = 'Ruth set a new price' and body like '%is now ' || ow_money(37000) || ' each. Tell them.')$c$,
  $c$select title || ' | ' || body from push_outbox where kind = 'price.decided' and (ref ->> 'id')::bigint = 712$c$);

select case when ok then 'PASS' else 'FAIL' end, label, got from _r order by n;
