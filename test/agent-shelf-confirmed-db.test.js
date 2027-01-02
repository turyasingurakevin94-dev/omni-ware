#!/usr/bin/env node
'use strict';
/*
 * An agent's order from our shelf is confirmed as it is sent, so the cash at the counter can be taken (0234; LINEUP G7).
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/agent-shelf-confirmed-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { read, createReporter } = require('./_extract');
const t = createReporter('A shelf order is confirmed (0234)');
t.check(/\| 0234 \| /.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0234');
const agent = read('agent.html');
t.check(/rpc\('agent_cash_coming', \{ p_shop_id: currentShopId, p_order: Number\(o\.id\) \}\)/.test(agent), 'the Agent app says the cash is coming when the agent picks the counter');
const conn = process.env.OW_PG;
if (!conn) { console.log('skip   - OW_PG is not set'); process.exit(t.done() ? 1 : 0); }
const db = 'ow_agent_shelf_test', S = '11111111-1111-1111-1111-111111111111', U = (x) => `00000000-0000-0000-0000-00000000000${x}`;
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
onDb(['-qAt'], fs.readFileSync(path.join(__dirname, 'fixtures/supabase-shim.sql'), 'utf8'));
const dir = path.join(__dirname, '../supabase/migrations'), failed = [];
fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().concat('0234_a_shelf_order_is_confirmed.sql', '0235_a_paid_agent_order_moves.sql', '0236_an_agents_cancel_closes_the_order.sql', '0237_the_gate_has_no_code.sql', '0238_a_loss_reads_plainly.sql', '0239_a_priced_item_asks_nobody.sql', '0240_the_yard_is_theirs_from_the_slide.sql', '0241_the_gate_push_says_how_much.sql', '0242_a_return_sent_again_is_the_same.sql', '0243_owes_only_when_they_owe.sql', '0244_paid_over_is_their_deposit.sql').forEach((f) => { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(dir, f)]); if (r.status) failed.push(f + ' ' + r.stderr.slice(0, 200)); });
t.check(!failed.length, 'every migration applied, 0234 to 0239 twice ' + failed.join('; '));
const run = (sql) => { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], sql); if (r.status) throw new Error(r.stderr.slice(0, 400)); return r.stdout.trim(); };
const as = (who, sql) => { const r = onDb(['-qAt'], `set role authenticated;\nset request.jwt.claim.sub = '${U(who)}';\n${sql};`); return r.stderr.trim() || r.stdout.trim(); };
run(`set session_replication_role = replica;
insert into auth.users values ('${U('a')}','owner@x'),('${U('f')}','warren@x'),('${U('7')}','agent@x');
insert into shops(id, name, created_by) values ('${S}','Shop','${U('a')}');
insert into shop_members(shop_id,user_id,role,display_name) values ('${S}','${U('a')}','owner','Owner'),('${S}','${U('f')}','accounts','Warren');
insert into app_settings(shop_id, presets) values ('${S}','{}') on conflict (shop_id) do update set presets = '{}';
insert into agents(id, shop_id, name, payment_term, user_id) values ('A1','${S}','Nora Agent','prepay','${U('7')}');`);
const line = (x) => ({ productId: 'P1', variantIdx: 0, productName: 'Hose', qty: 2, price: 45000, sellPrice: 47700, agentSellPrice: 50000, supplierId: '__stock__', ...x });
const send = (id, items, more) => run(`set ow.system = 'on'; set request.jwt.claims = '{"role":"service_role"}';
  insert into saved_quotes(id, shop_id, client_name, date, status, agent_id, payload) overriding system value values (${id}, '${S}', 'Nora Agent', current_date, 'draft', ${id === 903 ? 'null' : id === 904 ? "'A2'" : "'A1'"}, '${JSON.stringify({ originAgentId: 'A1', agentPaymentStatus: 'unpaid', items, ...more })}')`);
const at = (id) => JSON.parse(run(`select jsonb_build_object('ok', coalesce(payload ->> 'shopConfirmedAt', '') <> '', 'terms', payload ->> 'shopConfirmedTerms', 'paid', amount_paid, 'st', status, 'void', voided, 'credit', (payload -> 'agentCredit' ->> 'amount')::numeric, 'vm', payload -> 'voidMoney') from saved_quotes where id = ${id}`));
const told = (kind, id) => run(`select coalesce(string_agg(title, '; '), '') from push_outbox where kind = '${kind}' and ref ->> 'id' = '${id}'`);

send(901, [line()]);
t.check(at(901).ok && at(901).terms === 'P1:0:2:47700', `all from the shelf: confirmed as it is sent, for the lines it holds (${at(901).terms})`);
t.check(told('agent.pay', 901) === '', 'and the agent, who is looking at Pay now, gets no push');
run(`set ow.system = 'on'; set request.jwt.claims = '{"role":"service_role"}'; update saved_quotes set payload = jsonb_set(payload, '{items,0,qty}', '1') where id = 901`);
t.check(at(901).terms === 'P1:0:1:47700', 'changed while it is still from the shelf: signed again for the new lines');
send(902, [line(), line({ productId: 'P2', supplierId: 'S1' })]);
t.check(!at(902).ok, 'a line from a supplier still waits for its yes');
send(903, [line()], { originAgentId: undefined });
t.check(!at(903).ok, 'nothing is written on an order that is not an agent\'s');

const said = as('7', `select agent_cash_coming('${S}', 901)`);
t.check(/"amount": 47700/.test(said), `the agent says the cash is coming (${said.slice(0, 120)})`);
t.check(/Nora brings 47,700 · #0901/.test(run(`select string_agg(title || ' · ' || body, '; ') from push_outbox where kind = 'agent.cash.coming'`)), 'and Accounts is told');
const took = as('f', `select settle_agent('${S}', 'A1', array[901]::bigint[], 'cash', 47700)`);
t.check(at(901).paid === 47700, `Accounts takes it at the counter, once, on the order (${took.slice(0, 160)})`);
// 0235: paid, nothing holds it: to Packing, and the yard hears.
t.check(at(901).st === 'preparing', `paid, it goes to Packing by itself (${at(901).st})`);
t.check(/#0901/.test(run("select coalesce(string_agg(title || ' ' || body, '; '), '') from push_outbox where kind = 'order.pick'")), 'and the yard is told to pack it');
run(`insert into agents(id, shop_id, name, payment_term) values ('A2', '${S}', 'Later Agent', 'pay_on_delivery')`);
send(904, [line()], { originAgentId: 'A2' });
t.check(at(904).st === 'preparing', 'an agent who pays later: straight to Packing');
// 0236: a cancel closes the order.
const sys = (sql) => run(`set ow.system = 'on'; set request.jwt.claims = '{"role":"service_role"}'; ${sql}`);
const put = (id, p) => sys(`update saved_quotes set payload = payload || '${JSON.stringify(p)}' where id = ${id}`);
send(905, [line()]); put(905, { agentCancel: { at: 1, reason: 'Client changed their mind' } });
t.check(at(905).st === 'cancelled' && at(905).void, 'nothing paid: the agent\'s own cancel closes it at once');
t.check(told('agent.cancel', 905) === '', 'and nobody is asked to close it');
// 901 is paid (47,700) and with the yard.
put(901, { agentChange: { at: 'x', state: 'asked', cancel: true, lines: [{ productId: 'P1', variantIdx: 0, from: 1, to: 0 }] } });
t.check(/^Nora asks to cancel · #0901$/.test(told('agent.change', 901)) && at(901).st === 'preparing', `paid: the Manager is asked, by name (${told('agent.change', 901)})`);
put(901, { items: [], agentChange: { at: 'x', state: 'agreed', cancel: true, lines: [{ productId: 'P1', decision: 'agreed' }] }, agentCredit: { amount: 47700, used: [], at: 'x' }, agentCancel: { at: 'x', reason: 'Agreed with the shop', agreed: true } });
t.check(at(901).st === 'cancelled' && at(901).void && at(901).paid === 47700 && at(901).credit === 47700 && at(901).vm.done === true, `the Manager's yes closes it, and 47,700 is their credit (${JSON.stringify(at(901))})`);
t.check(run('select count(*) from cash_txns') === '1' && run('select count(*) from refunds_due') === '0', 'no money moved, nothing booked');
t.check(/put it back · #0901/.test(told('order.cancelled', 901)) && /^Cancelled · #0901$/.test(told('agent.answer', 901)), 'the yard is told to put it back, and the agent hears');
send(906, [line({ qty: 1 })]);
const used = sys(`select use_agent_credit('${S}', 'A1', 906, '[{"from":901,"amount":47700}]'::jsonb, now())`);
t.check(/"ok": true/.test(used) && at(906).st === 'preparing' && at(906).paid === 47700, `it pays the next order, which goes to Packing (${used.slice(0, 120)})`);
send(907, [line(), line({ productId: 'P2', supplierId: 'S1', receivedQty: 2 })]); put(907, { agentCancel: { at: 1 } });
t.check(at(907).st === 'draft' && !at(907).void, 'goods that came in for it: it stays for the Manager');
send(908, [line({ qty: 3 })]); put(908, { agentChange: { at: 'y', state: 'asked', lines: [] } }); put(908, { agentChange: { at: 'y', state: 'declined', decidedAt: 'z' } });
t.check(/^Kept as it was · #0908$/.test(told('agent.answer', 908)), 'a no is told too');
run(`set ow.system = 'on'; set request.jwt.claims = '{"role":"service_role"}'; update saved_quotes set payload = payload || '{"agentPaymentStatus":"paid"}' where id = 902`);
t.check(at(902).st === 'draft', 'one a supplier has not answered stays');
// 0237: the words.
const close = (carries) => run(`set session_replication_role = origin; insert into store_asks(shop_id, kind, ref, payload, asked_by) values ('${S}', 'close', '${carries.length}', '{"out": 24, "carries": ${JSON.stringify(carries)}}', '${U('a')}')`);
const last = (kind = 'store.closed') => run(`select body from push_outbox where kind = '${kind}' order by id desc limit 1`);
close([]); t.check(/closed the yard · 24 out\.$/.test(last()), `the yard closed with nothing left: no empty list (${last()})`);
close(['530', '531']); t.check(/24 out · 2 packed for tomorrow\.$/.test(last()), `two stay packed: counted (${last()})`);
// 0240: the yard is theirs from the slide.
run(`set session_replication_role = origin; insert into store_asks(shop_id, kind, ref, payload, asked_by) select '${S}', 'handover', 'x', jsonb_build_object('orders', '[1]'::jsonb, 'toUserId', user_id), user_id from shop_members where shop_id = '${S}' limit 1;`);
t.check(/1 half-done job moves to you\.$/.test(last('store.handover')), `passed: no tap is asked for (${last('store.handover')})`);
t.check(run("select count(*) from pg_proc where prosrc ~ 'gate · (your )?code'") === '0', 'no push names a code for a collection');
// 0241: packed with 20,000 of 52,470 paid: the push says what is left to take.
run(`set session_replication_role = replica; insert into saved_quotes(id, shop_id, client_name, date, status, amount_paid, payload) overriding system value values (980, '${S}', 'Walk-in', current_date, 'preparing', 20000,
  '{"takenBy":"${U('a')}","pickingStatus":"in_progress","fulfilment":"pickup","items":[{"productId":"P8","productName":"Bolts","qty":3,"price":16500,"sellPrice":17490,"supplierId":"__stock__"}]}')`);
run(`set session_replication_role = origin; set ow.system = 'on'; set request.jwt.claims = '{"role":"service_role"}'; update saved_quotes set payload = payload || '{"pickingStatus":"done","pickingDoneAt":"2027-01-02T13:00:00Z"}' where id = 980`);
t.check(last('order.unpaid_at_gate') === '32,470 to take · leaves when paid', `a part-paid order at the gate: what is left (${last('order.unpaid_at_gate')})`);
// 0242: a return sent again after the Manager answered it is that return, not a second one.
run(`set session_replication_role = replica; insert into auth.users values ('${U('5')}','jeff@x') on conflict do nothing; insert into shop_members(shop_id,user_id,role,display_name) values ('${S}','${U('5')}','store','Jeff B') on conflict do nothing;
  insert into saved_quotes(id, shop_id, client_name, date, status, amount_paid, payload) overriding system value values (981, '${S}', 'Walk-in', current_date, 'completed', 34980,
  '{"takenBy":"${U('a')}","items":[{"productId":"P8","productName":"Bolts","unit":"Dozen","qty":2,"price":16500,"sellPrice":17490,"supplierId":"__stock__"}]}')`);
run(`set session_replication_role = origin; insert into invoice_asks(shop_id, quote_id, kind, lines, amount, reason, asked_by, asked_by_name, asked_role, status) values ('${S}', 981, 'credit', '[{"idx":0,"qty":1}]', 17490, 'Not needed', '${U('a')}', 'Owner', 'sales', 'sent')`);
const ID = '99999999-9999-4999-8999-999999999999', back = () => as('5', `select store_return_ask('${S}', 981, '[{"idx":0,"qty":1,"name":"Bolts","unit":"Dozen","condition":"good"}]'::jsonb, 'Good', null, '${ID}')`);
const b1 = back(); t.check(b1.includes(ID), `the yard's check goes under its own id (${b1.slice(0, 120)})`);
t.check(run(`select title || ' | ' || body from push_outbox where kind = 'invoice.ask' order by id desc limit 1`) === 'Jeff has it back · #0981 | 1 Dozen · Walk-in', 'the Manager is told the goods are back, not asked twice: ' + run(`select title || ' | ' || body from push_outbox where kind = 'invoice.ask' order by id desc limit 1`));
run(`set session_replication_role = replica; update invoice_asks set status = 'accepted' where id = '${ID}'`);
const b2 = back(); t.check(/"status": "accepted"/.test(b2), `sent again after the yes: that one, answered (${b2.slice(0, 120)})`);
t.check(run('select count(*) from invoice_asks where quote_id = 981') === '2' && run("select count(*) from invoice_asks where quote_id = 981 and status = 'sent'") === '0', 'and no new ask waits');
t.check(run("select string_agg(has_function_privilege(r, 'public.store_return_ask(uuid, bigint, jsonb, text, text, uuid)', 'execute')::text, ',') from unnest(array['anon','authenticated']) r") === 'false,true', 'only a signed-in phone can send one');
// 0243: "owes" only when they owe: a client with a deposit, one with nothing, one who owes.
run(`set session_replication_role = replica; insert into customers(id, shop_id, name, debt) values ('CD1', '${S}', 'Lineup D', -17490) on conflict do nothing; update invoice_asks set customer_id = 'CD1' where id = '${ID}'`);
const words = (debt) => { run(`set session_replication_role = replica; update customers set debt = ${debt} where id = 'CD1' and shop_id = '${S}'`); return run(`select ow_invoice_ask_words(a) ->> 'body' from invoice_asks a where id = '${ID}'`); };
t.check(!/owes/.test(words(-17490)) && !/owes/.test(words(0)) && /owes 50,000 → /.test(words(50000)), `"owes" only when they owe (${words(-17490)} | ${words(50000)})`);
// 0244: paid 34,980 in two receipts on a day since closed, packed short, billed 17,490: the rest is their deposit, and no day's total moves.
run(`set session_replication_role = replica; insert into customers(id, shop_id, name, debt) values ('CO1', '${S}', 'Lineup Over', 0);
  insert into cash_txns(id, shop_id, date, account, type, category, amount, description, time, quote_id) values (77001, '${S}', current_date - 1, 'cash', 'receipt', 'Invoice Payment', 24980, 'x', '10:00', 985), (77002, '${S}', current_date - 1, 'momo', 'receipt', 'Invoice Payment', 10000, 'x', '10:01', 985);
  insert into saved_quotes(id, shop_id, client_name, date, status, amount_paid, payload) overriding system value select n, '${S}', 'Lineup Over', current_date, 'completed', 34980, jsonb_build_object('takenBy', '${U('a')}', 'pickSettle', '{"pick":"went"}'::jsonb,
    'payments', jsonb_build_array(jsonb_build_object('id', 1, 'amount', 24980, 'cashTxnId', 77001, 'method', 'cash'), jsonb_build_object('id', 2, 'amount', 10000, 'cashTxnId', 77002, 'method', 'momo')),
    'items', '[{"productId":"P8","productName":"Bolts","unit":"Dozen","qty":1,"price":16500,"sellPrice":17490,"supplierId":"__stock__"}]'::jsonb) || case when n = 985 then '{"customerId":"CO1"}'::jsonb else '{}'::jsonb end from unnest(array[985, 986]) n`);
const closedDef = run("select pg_get_functiondef('cash_day_is_closed(uuid, date)'::regprocedure)");
run(`create or replace function cash_day_is_closed(p_shop_id uuid, p_date date) returns boolean language sql stable security definer set search_path = public as $x$ select p_date < current_date $x$`);
const dayOf = () => run("select string_agg(account || ' ' || s::int, ', ' order by account) from (select account, sum(case when type = 'receipt' then amount else -amount end) s from cash_txns where date = current_date - 1 group by 1) x"), before = dayOf();
const bill = (id) => run(`set session_replication_role = origin; set ow.system = 'on'; set request.jwt.claims = '{"role":"service_role"}'; select ow_invoice_core('${S}', ${id}, 'auto', null, 'The books') ->> 'ok'`);
bill(985);
t.check(run("select debt::int from customers where id = 'CO1'") === '-17490' && run('select amount_paid::int from saved_quotes where id = 985') === '17490', `billed: 17,490 paid, 17,490 on deposit (${run("select debt from customers where id = 'CO1'")})`);
t.check(dayOf() === before && run("select string_agg(amount::int::text, ',' order by id) from cash_txns where id in (77001, 77002)") === '17490,0', `the closed day's totals stand (${before} | ${dayOf()})`);
t.check(run("select count(*) from decision_log where what = 'Kept 17,490 paid over on #0985 as a deposit'") === '1', 'the log says it once');
bill(986);
t.check(run('select amount_paid::int from saved_quotes where id = 986') === '34980', 'a walk-in\'s is left for Accounts to give back: there is nobody to keep it for');
run(closedDef);
// 0238: a loss, with 12 of 100 packed for an order at the gate: 88 stand on the shelf.
run(`set session_replication_role = replica; insert into products(id, shop_id, name) values ('P9', '${S}', 'Nuts') on conflict do nothing; insert into stock(shop_id, key, qty) values ('${S}', 'P9', 100) on conflict (shop_id, key) do update set qty = 100; insert into stock_lots(shop_id, key, qty, cost) values ('${S}', 'P9', 100, 1000);
  insert into saved_quotes(id, shop_id, client_name, date, status, payload) overriding system value values (990, '${S}', 'Walk-in', current_date, 'pending_delivery', '{"pickingStatus":"done","items":[{"productId":"P9","qty":12,"pickStatus":"done","pickedQty":12,"supplierId":"__stock__"}]}')`);
const rep = run(`set session_replication_role = origin; insert into stock_reports(shop_id, key, product_id, name, qty, why, reported_by, reported_by_name) values ('${S}', 'P9', 'P9', 'Nuts', 1, 'damaged', '${U('a')}', 'Jeff B') returning id`);
const lossPush = run("select title || ' | ' || body from push_outbox where kind = 'stock.report' order by id desc limit 1");
t.check(lossPush === 'Jeff · Damaged · 1 Nuts | on the shelf 88 → 87 · Write it off?', `the Manager's push gives the shelf as the Store sees it (${lossPush})`);
const wroteOff = as("a", `select write_off_stock('${S}', array['${rep}']::uuid[], '[{"key":"P9","productId":"P9","name":"Nuts","delta":-1}]'::jsonb, 'damaged')`);
const log = run("select coalesce(string_agg(what, ' ; '), '') from decision_log where what like 'Wrote off%'");
t.check(/^Wrote off 1 × Nuts/.test(log), `the log counts plainly (${log || wroteOff.slice(0, 240)})`);
t.check(run("select trim_scale(qty)::text from stock where key = 'P9'") === '99', 'the books go 100 to 99: only the words changed');
// 0239: an item Sourcing lists. The shop's markup prices it: nobody is asked. No markup, or an idea to weigh: the Manager is.
const listed = (id, presets, candidates) => {
  run(`set session_replication_role = replica; update app_settings set presets = '${presets}' where shop_id = '${S}';
    insert into products(id, shop_id, name) values ('${id}', '${S}', 'Roller ${id}'); insert into sourcing_leads(id, shop_id, name, status, candidates) values ('L${id}', '${S}', 'Roller ${id}', 'priced', '${candidates}')`);
  run(`set session_replication_role = origin; set ow.system = 'on'; set request.jwt.claims = '{"role":"service_role"}'; update sourcing_leads set status = 'listed', product_id = '${id}' where id = 'L${id}'`);
  return run(`select count(*) from push_outbox where kind = 'markup.new' and dedupe = 'markup:${id}'`);
};
const shopMarkup = '{"defaultMarkup":{"wholesaleType":"percent","wholesaleValue":6,"retailType":"percent","retailValue":6}}';
t.check(listed('R1', shopMarkup, '[]') === '0', 'a new item the shop markup prices: nobody is asked to price it');
t.check(listed('R2', '{}', '[]') === '1', 'no markup covers it: the Manager is asked');
t.check(listed('R3', shopMarkup, '[{"kind":"meta","markupSuggestion":{"pct":12}}]') === '1', 'Sourcing sends an idea: the Manager is asked');
process.exit(t.done() ? 1 : 0);
