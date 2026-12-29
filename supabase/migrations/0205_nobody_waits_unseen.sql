-- 0205: nobody waits unseen (the whole-project review, step 4, 29 Dec 2026; docs/review-2026-12-29.md,
-- docs/spec/06-offline-sync-push.md §6b). Two handoffs that waited on someone and told nobody:
--
--   1. A new order in Checking waits for the Buyer to ask its suppliers. No push went, unless a line had
--      no cost (0201's price.find). Now the Buyer (supplier.confirm) is told once an order, when it
--      enters Checking with a line that is not off our shelf:
--        order.to_ask   "Grace · To ask · #0550"   "Akello Hardware — 3 items to ask for"
--      A counter sale and an order all from the shelf ask nobody.
--   2. The Manager's "Approve" (the price as the salesperson asked) told nobody: price.decided went only
--      when the price changed. Now the salesperson is told then too, and at the counter, where the
--      customer stands waiting, the words end "Sell it.":
--        price.decided  "Ruth approved your price"  "Akello Hardware — Cement 50 kg at 38,000 each."
--
-- saved_quotes_ow_push is written out whole here, as it stands after 0200 with these two additions, so
-- the repo holds the function it runs. No rights, no role_tasks, no table. Safe to run twice.
--
-- CHECK AFTERWARDS (one row, true):
--   select position('0205' in pg_get_functiondef('saved_quotes_ow_push()'::regprocedure)) > 0;
--
-- ROLLBACK: run 0184_manager_pushes.sql, then 0200_told_when_there_is_a_price_to_decide.sql again.

create or replace function saved_quotes_ow_push()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p jsonb := coalesce(new.payload, '{}'::jsonb);
  o jsonb := case when tg_op = 'UPDATE' then coalesce(old.payload, '{}'::jsonb) else '{}'::jsonb end;
  client text := coalesce(nullif(btrim(coalesce(new.client_name, '')), ''), nullif(btrim(coalesce(p -> 'client' ->> 'name', '')), ''), 'an order');
  lbl text := ow_order_label(new.id);
  taker uuid := ow_uuid(p ->> 'takenBy');
  asker text;
  ref jsonb := jsonb_build_object('table', 'saved_quotes', 'id', new.id);
  presets jsonb;
  n_why text;
  o_why text;
  terms text;
  line jsonb;
  k int;
  n int;
  c customers;
  counter boolean := coalesce(p ->> 'counter', '') = 'true' or coalesce(p ->> 'counterSale', '') = 'true';
  cost numeric;
  now_p numeric;
  shop_p numeric;
  owe numeric;
  age int;
  hold int;
  t text;
  b text;
  i int;
  it jsonb;
  was jsonb;
  r jsonb;
  olds jsonb;
begin
  if coalesce(new.voided, false) then return null; end if;
  begin
    presets := coalesce((select a.presets from app_settings a where a.shop_id = new.shop_id), '{}'::jsonb);
    terms := ow_gate_terms(p);
    asker := coalesce(ow_who(new.shop_id, taker), 'Sales');
    if new.status = 'draft' and not new.invoiced then
      n_why := ow_gate_reason(new.shop_id, p, new.amount_paid);
    end if;
    if tg_op = 'UPDATE' and old.status = 'draft' and not old.invoiced and not coalesce(old.voided, false) then
      o_why := ow_gate_reason(old.shop_id, o, old.amount_paid);
    end if;

    -- A price that waits: under the shop's price, price coming, or at the counter.
    if n_why = 'price' then
      select x.e, (x.k - 1)::int into line, k from jsonb_array_elements(ow_items(p)) with ordinality x(e, k)
       where ow_line_waits_price(new.shop_id, x.e, presets)
         -- 0200: no cost yet is the Buyer's to find; there is no price to decide.
         and not (coalesce(x.e ->> 'priceNote', '') = 'nocost' and coalesce(ow_num(x.e ->> 'price'), 0) <= 0 and coalesce(ow_num(x.e ->> 'sellPrice'), 0) <= 0)
       order by x.k limit 1;
      cost := ow_num(line ->> 'price');
      now_p := round(case when coalesce(ow_num(line ->> 'sellPrice'), 0) > 0 then ow_num(line ->> 'sellPrice') else ow_line_sell_price(new.shop_id, line, presets) end);
      shop_p := case when coalesce(cost, 0) > 0 then round(ow_line_sell_price(new.shop_id, line - 'sellPrice', presets)) end;
      if counter or coalesce(line ->> 'priceNote', '') = 'under' then
        t := asker || case when counter then ' · At the counter · under the shop''s price' else ' · Under the shop''s price · ' || lbl end;
        b := coalesce(line ->> 'productName', 'A line') || ' · ' || ow_line_qty(line) || ' at ' || ow_money(now_p)
          || case when shop_p > now_p then ', shop''s ' || ow_money(shop_p) else '' end
          || case when cost > 0 then ' · cost ' || ow_money(cost) else '' end;
      else
        t := asker || ' · Price coming · ' || lbl;
        b := client || ' — ' || coalesce(line ->> 'productName', 'a line') || ' · ' || ow_line_qty(line)
          || case when cost > 0 then ' · cost ' || ow_money(cost) else ' · no cost yet' end;
      end if;
      if line is not null then
        perform ow_push(new.shop_id, 'price.waits', t, b, null, 'price.approve', null, ref || jsonb_build_object('line', k),
          'price:' || new.id || ':' || md5(jsonb_build_array(line -> 'lineId', line -> 'productId', line -> 'variantIdx', line -> 'qty', line -> 'price', line -> 'sellPrice')::text));
      end if;
    end if;

    -- On credit? (0167's no limit set, 0174's owed past the hold days, as a chip).
    if n_why = 'credit' then
      select * into c from customers where shop_id = new.shop_id and id = p ->> 'customerId';
      owe := coalesce(c.debt, 0) + greatest(0, round(ow_order_total(new.shop_id, p, true)) - coalesce(new.amount_paid, 0));
      hold := ow_hold_days(presets);
      age := case when coalesce(c.debt, 0) > 0 then ow_oldest_debt_days(new.shop_id, c.id) end;
      b := concat_ws(' · ',
        case when coalesce(c.credit_limit, 0) <= 0 then 'No limit set' when owe > c.credit_limit then 'Over the limit' end,
        case when age > hold then 'Old bill ' || age || ' d (held at ' || hold || ')' end,
        'would owe ' || ow_money(owe) || case when coalesce(c.credit_limit, 0) > 0 then ' of ' || ow_money(c.credit_limit) else '' end);
      perform ow_push(new.shop_id, 'credit.hold', asker || ' · On credit? · ' || client, b,
        null, 'credit.release', null, ref, 'credit:' || new.id || ':' || terms);
    end if;

    -- 0205: a new order with something to ask suppliers tells the Buyer, once. It waited in Checking unseen
    -- unless a line had no cost (0201's price.find). A counter sale and a shelf-only order ask nobody.
    if new.status = 'draft' and not new.invoiced and not counter and (tg_op = 'INSERT' or old.status is distinct from 'draft') then
      select count(*) into n from jsonb_array_elements(ow_items(p)) x(e)
       where coalesce(x.e ->> 'supplierId', '') <> '__stock__' and coalesce(ow_num(x.e ->> 'qty'), 0) > 0;
      if n > 0 then
        perform ow_push(new.shop_id, 'order.to_ask', asker || ' · To ask · ' || lbl,
          client || ' — ' || n || case when n = 1 then ' item to ask for' else ' items to ask for' end,
          null, 'supplier.confirm', null, ref, 'toask:' || new.id);
      end if;
    end if;

    -- The price decided: the salesperson tells the customer when it moved, and is told when it stands (0205).
    if o_why = 'price' and n_why is distinct from 'price' and taker is not null then
      olds := ow_items(o);
      for i in 0 .. jsonb_array_length(ow_items(p)) - 1 loop
        it := ow_items(p) -> i;
        r := it -> 'priceReview';
        was := null;
        if coalesce(it ->> 'lineId', '') <> '' then
          select e into was from jsonb_array_elements(olds) e where e ->> 'lineId' = it ->> 'lineId' limit 1;
        elsif i < jsonb_array_length(olds) then
          was := olds -> i;
        end if;
        if jsonb_typeof(r) = 'object' and r ->> 'state' = 'changed' and (was -> 'priceReview') is distinct from r
           and ow_num(r ->> 'price') is distinct from ow_num(r ->> 'was') then
          perform ow_push(new.shop_id, 'price.decided',
            coalesce(nullif(split_part(btrim(coalesce(r ->> 'byName', '')), ' ', 1), ''), ow_name_of(new.shop_id, auth.uid())) || ' set a new price',
            client || ' — ' || coalesce(it ->> 'productName', 'an item') || ' is now ' || ow_money(ow_num(r ->> 'price')) || ' each. Tell them.',
            taker, null, null, ref, 'upset:' || new.id || ':' || coalesce(it ->> 'lineId', i::text) || ':' || coalesce(r ->> 'at', ''));
        elsif jsonb_typeof(r) = 'object' and r ->> 'state' = 'approved' and (was -> 'priceReview') is distinct from r then
          -- 0205: approved as asked. Nobody was told; at the counter the customer stands waiting.
          perform ow_push(new.shop_id, 'price.decided',
            coalesce(nullif(split_part(btrim(coalesce(r ->> 'byName', '')), ' ', 1), ''), ow_name_of(new.shop_id, auth.uid())) || ' approved your price',
            client || ' — ' || coalesce(it ->> 'productName', 'an item') || ' at ' || ow_money(ow_num(r ->> 'price')) || ' each.'
              || case when counter then ' Sell it.' else '' end,
            taker, null, null, ref, 'upok:' || new.id || ':' || coalesce(it ->> 'lineId', i::text) || ':' || coalesce(r ->> 'at', ''));
        end if;
      end loop;
    end if;

    -- Packed short: "Musa · Packed short · #0550".
    if ow_pick_shortfall(p) and (tg_op = 'INSERT' or not ow_pick_shortfall(o)) then
      select x.e, count(*) over () into line, n from jsonb_array_elements(ow_items(p)) x(e)
       where x.e ->> 'pickStatus' = 'short' and ow_line_picked(x.e) < coalesce(ow_num(x.e ->> 'qty'), 0) limit 1;
      t := coalesce((select nullif(split_part(btrim(coalesce(s.name, '')), ' ', 1), '') from staff s where s.shop_id = new.shop_id and s.id = p ->> 'assignedWorkerId'),
                    ow_name_of(new.shop_id, auth.uid())) || ' · Packed short · ' || lbl;
      b := coalesce(line ->> 'productName', 'A line') || ' ' || trim_scale(ow_line_picked(line))::text || ' of ' || ow_line_qty(line)
        || ' · bill ' || ow_money(round(ow_order_total(new.shop_id, ow_went_payload(p), false)))
        || ' (full ' || ow_money(round(ow_order_total(new.shop_id, p, false))) || ')'
        || case when n > 1 then ' · +' || (n - 1) || ' more' else '' end;
      perform ow_push(new.shop_id, 'pick.short', t, b, null, 'pick.settle', null, ref, 'short:' || new.id || ':' || md5(coalesce(p -> 'items', '[]'::jsonb)::text));
    end if;

    -- An agent's request: a change asked for, or a cancel to close.
    if p -> 'agentChange' ->> 'state' = 'asked' and (o -> 'agentChange' ->> 'state') is distinct from 'asked' then
      perform ow_push(new.shop_id, 'agent.change', 'An agent asks to change an order',
        client || case when p -> 'agentChange' ->> 'cancel' = 'true' then ' — they ask to cancel it.' else ' — they ask for fewer.' end,
        null, 'agent.change', null, ref, 'agentchange:' || new.id || ':' || coalesce(p -> 'agentChange' ->> 'at', ''));
    end if;
    if p ? 'agentCancel' and not o ? 'agentCancel' and not new.invoiced then
      perform ow_push(new.shop_id, 'agent.cancel', 'An agent cancelled an order', client || ' — close it.',
        null, 'agent.change', null, ref, 'agentcancel:' || new.id);
    end if;
    -- (Delivered pushed the Manager here until 0184: it waits on nobody.)
  exception when others then
    raise notice 'push (order %): % (%)', new.id, sqlerrm, sqlstate;
  end;
  return null;
end $$;
