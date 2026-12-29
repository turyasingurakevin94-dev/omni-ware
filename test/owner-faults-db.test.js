#!/usr/bin/env node
'use strict';
/*
 * What a review of 0203 found (29 Dec 2026), each with its own check, on a database holding every migration: two people
 * at one moment, a line in the way, a year's log, what a delete takes with it, and who may ask. The day itself is
 * owner-day-db.test.js; the sign-in link is owner-link.test.js.
 *
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/owner-faults-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { createReporter } = require('./_extract');

const t = createReporter('The owner’s faults on a real database (0203)');
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so the faults are not tried on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const D = require('./_accounts-day-db');
const { lit } = D;
const same = (got, want, msg) => { const a = JSON.stringify(got), b = JSON.stringify(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };
const DB = `ow_owner_faults_${process.pid}`, S = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222';
const uid = (k) => `00000000-0000-0000-0000-0000000000${k}`;
const [JOSEPH, RUTH, GRACE, ESTHER, DENIS, MOSES, BRIAN, HASSAN, THEIRS] = ['0a', '0b', '0c', '0f', '10', '11', '13', '15', '21'].map(uid);
const mig = (f) => path.join(__dirname, '..', 'supabase', 'migrations', f);
let clock = Date.parse('2026-10-19T08:00:00+03:00');
const later = (min = 5) => { clock += min * 60e3; };
Date.now = () => clock;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

(async () => {
  same(D.build(conn, DB), [], 'every migration is in');
  const one = D.session(conn, DB), two = D.session(conn, DB);
  const root = (sql) => one.ask(sql);
  /** A row as the server's own hand writes it: no triggers, no foreign keys. */
  const row = (sql) => root(`set local session_replication_role = replica; ${sql}`);
  const j = async (sql, as) => { const x = await one.ask(`select to_json((${sql}))`, as); return x === '' ? null : JSON.parse(x); };
  const tried = async (p) => { try { await p; return 'went through'; } catch (e) { return `${e.code} ${e.message.replace(/^ERROR:\s*/, '')}`; } };
  const fault = async (name, run) => { try { await run(); } catch (e) { t.check(false, `${name}: ${e.message}`); } };
  await root(fs.readFileSync(path.join(__dirname, 'fixtures', 'owner-day-shop.sql'), 'utf8'));

  const preset = (key, v) => `select set_shop_preset('${S}', '${key}', ${lit(JSON.stringify(v))})`;
  const markup = (n) => `select set_product_markup('${S}', 'P1', '{"wholesaleMarkupType": "percent", "wholesaleMarkupValue": ${n}}')`;
  const limit = (n, id = 'C2') => `update customers set credit_limit = ${n}, terms_days = 30 where id = '${id}'`;
  const goal = (n) => `select set_person_goal('${S}', '${BRIAN}', ${n}, '2026-10-01', '2026-10-31')`;
  const release = `insert into decision_log (shop_id, by, by_name, role, task, what, amount, ref, after) values ('${S}', auth.uid(), 'x', 'manager', 'credit.release', 'On credit: Nansana Hardware', 1240000, '{"table": "saved_quotes", "id": 551}', '{"decision": "release", "limit": {"limit": 1500000, "days": 30}}')`;
  const newest = (task) => j(`select id from decision_log where shop_id = '${S}' and steps_in is null ${task ? `and task = '${task}'` : ''} order by at desc, id desc limit 1`);
  const step = (id) => `select owner_step_in('${id}')`;

  /* ==== 2. Somebody changing it at that very moment, not yet committed: all eight kinds ==== */
  const kinds = [
    ['a product’s markup', RUTH, markup(20), markup(22), 'Ruth has changed it since: now 22%.'],
    ['the shop’s markup', RUTH, preset('defaultMarkup', { wholesaleType: 'percent', wholesaleValue: 27 }), preset('defaultMarkup', { wholesaleType: 'percent', wholesaleValue: 28 }), 'Ruth has changed it since: now 28%.'],
    ['a limit', RUTH, limit(3000000), limit(4000000), 'Ruth has changed it since: now 4,000,000 · 30 d.'],
    ['the credit hold', RUTH, preset('creditHold', { on: true, days: 30 }), preset('creditHold', { on: true, days: 45 }), 'Ruth has changed it since: now 45 days.'],
    ['a credit’s limit', RUTH, `${limit(1500000, 'C6')}; ${release}`, limit(1700000, 'C6'), 'Ruth has changed it since: now 1,700,000 · 30 d.', 'credit.release'],
    ['a restock', RUTH, `select hold_restock_buy('${uid('b2')}', true)`, `select hold_restock_buy('${uid('b2')}', false)`, 'Ruth has changed it since: now go ahead.'],
    ['a person’s goal', RUTH, goal(33000000), goal(36000000), 'Ruth has changed it since: now 36,000,000.'],
    ['prices a day', MOSES, `select set_prices_per_day('${S}', 8)`, `select set_prices_per_day('${S}', 9)`, 'Moses has changed it since: now 9.'],
  ];
  for (const [what, who, first, then, words, task] of kinds) {
    await fault(what, async () => {
      later(); await one.ask(first, who);
      const id = await newest(task);
      later();
      const newer = two.ask(`${then}; select pg_sleep(0.7)`, who);
      await wait(250);
      const got = await tried(one.ask(step(id), JOSEPH));
      await newer;
      same(got, `22023 ${words}`, `${what}, being changed this moment: the owner waits, then hears so`);
    });
  }

  /* ==== 3. Whose figure stands there ==== */
  await fault('changed since', async () => {
    const say = (who, task, id) => one.ask(`insert into decision_log (shop_id, by, by_name, role, task, what, ref, after) values ('${S}', auth.uid(), 'x', 'x', '${task}', 'Promised to pay', '{"table": "customers", "id": "${id}", "promise": 1}', '{"on": "2026-10-30"}')`, who);
    later(); await one.ask(limit(2100000), RUTH);
    const a = await newest();
    later(); await one.ask(limit(2200000), RUTH);
    later(); await say(JOSEPH, 'promise.record', 'C2');
    same(await tried(one.ask(step(a), JOSEPH)), '22023 Ruth has changed it since: now 2,200,000 · 30 d.', 'a promise noted by the owner does not hide a newer limit');
    later(); await say(GRACE, 'promise.record', 'C2');
    same(await tried(one.ask(step(a), JOSEPH)), '22023 Ruth has changed it since: now 2,200,000 · 30 d.', 'nor is the limit put down to who noted one');
    const b = await newest('credit.set');
    await row(`update customers set credit_limit = 2300000 where id = 'C2'`);
    same(await tried(one.ask(step(b), JOSEPH)), '22023 Somebody has changed it since: now 2,300,000 · 30 d.', 'a change with no line in the log is seen too');
    await row(`update customers set credit_limit = 2200000 where id = 'C2'`);
    same([await tried(one.ask(step(b), JOSEPH)), await j(`select credit_limit from customers where id = 'C2'`)], ['went through', 2100000], 'and with none, it goes back');
  });

  /* ==== a restock that was bought already ==== */
  await fault('bought already', async () => {
    later(); await one.ask(`select hold_restock_buy('${uid('b1')}', true)`, RUTH);
    const id = await newest();
    for (const st of ['on_trip', 'collected']) {
      await row(`update restock_buys set status = '${st}' where id = '${uid('b1')}'`);
      same(await tried(one.ask(step(id), JOSEPH)), '22023 Bought already.', `a restock ${st === 'on_trip' ? 'on its trip' : 'already bought'} is not called back`);
      same(await j(`select status from restock_buys where id = '${uid('b1')}'`), st, 'and stays as it is');
    }
    await row(`update restock_buys set status = 'planned' where id = '${uid('b1')}'`);
  });

  /* ==== 7, 8. Which act a line is part of ==== */
  const actsToday = async () => { const d = new Date(clock + 3 * 3600e3).toISOString().slice(0, 10); return (await j(`owner_log_days('${S}', '${d}', '${d}')`, JOSEPH)).acts; };
  await fault('two credit notes', async () => {
    clock = Date.parse('2026-10-20T09:00:00+03:00');
    for (const qty of [1, 2]) { await j(`raise_credit_note('${S}', 547, '[{"idx": 0, "qty": ${qty}, "restock": true}]', 'One size too small')`, RUTH); later(1); }
    const got = (await actsToday()).filter((a) => a.kind === 'creditNote' || /credit/i.test(a.word));
    same([got.length, new Set(got.map((a) => a.id)).size], [2, 2], 'two credit notes on one order a minute apart are two acts');
  });
  await fault('act_id', async () => {
    clock = Date.parse('2026-10-20T11:00:00+03:00');
    await one.ask(limit(2500000), RUTH);
    const act = await j(`select act_id from decision_log where id = '${await newest()}'`);
    later();
    await one.ask(`insert into decision_log (shop_id, by, by_name, role, task, what, ref, act_id) values ('${S}', auth.uid(), 'x', 'sales', 'promise.record', 'Promised to pay', '{"table": "customers", "id": "C1", "promise": 9}', '${act}')`, GRACE);
    same([await j(`select act_id = '${act}' from decision_log where id = '${await newest()}'`), (await actsToday()).filter((a) => a.who.name === 'Grace').length], [false, 1], 'a phone can’t put its line behind somebody else’s act: it is an act of its own');
  });

  /* ==== Counts read as people read them ==== */
  await fault('commas', async () => {
    clock = Date.parse('2026-10-21T09:00:00+03:00');
    await row(`update stock set qty = 1240 where key = 'P6'; update stock_lots set qty = 1240 where key = 'P6';
      update stock_counts set lines = '[{"key": "P6", "productId": "P6", "name": "Wall plugs", "counted": 1200, "system": 1240}]' where id = '${uid('e1')}'`);
    await j(`accept_stock_count('${uid('e1')}')`, RUTH);
    const a = (await actsToday())[0];
    same([a.was, a.now], ['1,240', '1,200'], 'a count of the shelf has its commas');
    same((await j(`delete_check('${S}', 'product', 'P6')`, JOSEPH)).why, '1,200 on the shelf', 'and so has what is on the shelf');
  });

  /* ==== 5, 10. What a delete would take with it ==== */
  const check = (kind, id) => j(`delete_check('${S}', '${kind}', '${id}')`, JOSEPH);
  const gone = (kind, id, name) => `select delete_for_good('${S}', '${kind}', '${id}', ${lit(name)})`;
  await row(`insert into customers (shop_id, id, name, phone, debt) values ('${S}', 'X', 'Ggaba Stores 2', '', 0); insert into suppliers (shop_id, id, name) values ('${S}', 'X', 'Katwe Fabricators 2'); insert into products (shop_id, id, name) values ('${S}', 'X', 'Door hinge')`);
  const open = { customer: [
    [`customer_asks (shop_id, asked_by, customer_id, amount) values ('${S}', '${GRACE}', 'X', 500000)`, '1 ask waits'], [`payment_asks (shop_id, asked_by, customer_id, what) values ('${S}', '${GRACE}', 'X', 'balance')`, '1 ask waits'],
    [`cancel_asks (shop_id, asked_by, customer_id, quote_id, why) values ('${S}', '${GRACE}', 'X', 1, 'x')`, '1 ask waits'], [`invoice_asks (shop_id, asked_by, customer_id, quote_id, kind) values ('${S}', '${GRACE}', 'X', 1, 'void')`, '1 ask waits'],
    [`follow_ups (shop_id, id, customer_id, product_id) values ('${S}', 1, 'X', 'P1')`, '1 follow-up is open'],
  ], supplier: [
    [`supplier_commissions (shop_id, supplier_id, period, amount) values ('${S}', 'X', '2026-09', 84000)`, 'Commission of 84,000 is in the books'],
    [`supplier_asks (shop_id, supplier_id, order_id, asked_at) values ('${S}', 'X', 549, 1)`, '1 ask to them waits'], [`supplier_proposals (shop_id, supplier_id, kind) values ('${S}', 'X', 'price')`, '1 word from them waits'],
    [`supplier_questions (shop_id, supplier_id, why, ref, about, task, label, words) values ('${S}', 'X', 'price', 'x', 'bill', 'bill.record', 'x', 'x')`, '1 word from them waits'],
    [`supplier_answers (shop_id, supplier_id, order_id, state, terms) values ('${S}', 'X', 549, 'confirmed', '')`, '1 word from them waits'],
    [`restock_buys (shop_id, product_id, supplier_id, qty) values ('${S}', 'P1', 'X', 5)`, '1 restock from them'], [`agent_promotions (shop_id, product_id, supplier_id, bonus_type, bonus_value) values ('${S}', 'P1', 'X', 'fixed', 500)`, '1 agents\' bonus runs'],
    [`sourcing_leads (shop_id, id, name, candidates) values ('${S}', 'L1', 'Hinge', '[{"supplierId": "X"}]')`, '1 item Sourcing is finding'],
  ], product: [
    [`agent_promotions (shop_id, product_id, bonus_type, bonus_value) values ('${S}', 'X', 'fixed', 500)`, '1 agents\' bonus runs'], [`stock_reports (shop_id, key, product_id, name, qty) values ('${S}', 'X', 'X', 'Door hinge', 1)`, '1 report from the yard'],
    [`agent_requests (shop_id, agent_id, words, kind, product_id) values ('${S}', 'A1', 'x', 'stock', 'X')`, '1 agent asks about it'], [`follow_ups (shop_id, id, customer_id, product_id) values ('${S}', 1, 'C1', 'X')`, '1 follow-up is open'],
    [`supplier_proposals (shop_id, supplier_id, product_id, kind) values ('${S}', 'S1', 'X', 'price')`, '1 supplier\'s price waits'], [`sourcing_leads (shop_id, id, name, product_id) values ('${S}', 'L1', 'Hinge', 'X')`, '1 item Sourcing is finding'],
    [`stock_counts (shop_id, counted_by, lines) values ('${S}', '${uid('0e')}', '[{"key": "X", "productId": "X"}]')`, '1 shelf count waits'], [`store_asks (shop_id, kind, payload) values ('${S}', 'extra', '{"productId": "X"}')`, '1 ask from the yard'],
    [`catalogue_inquiries (shop_id, agent_id, customer_phone, customer_name, product_id) values ('${S}', 'A1', '', 'x', 'X')`, '1 website question'],
    [`stock (shop_id, key, qty) values ('${S}', 'X', 4)`, '4 on the shelf'], [`stock_lots (id, shop_id, key, qty, cost) overriding system value values (9009, '${S}', 'X::0', 6, 100)`, '6 on the shelf'],
  ] };
  const NAMES = { customer: 'Ggaba Stores 2', supplier: 'Katwe Fabricators 2', product: 'Door hinge' };
  for (const [kind, rows] of Object.entries(open)) {
    for (const [sql, why] of rows) {
      const table = sql.split(' ')[0];
      await fault(`${kind}, ${table}`, async () => {
        await root(`create table if not exists kept_${table} as select * from ${table}`);
        await row(`insert into ${sql}`);
        const c = await check(kind, 'X');
        same([c.ok, c.why, c.checks.some((x) => !x.ok), await tried(one.ask(gone(kind, 'X', NAMES[kind]), JOSEPH))], [false, why, true, `22023 ${why}.`], `${kind === 'product' ? 'an item' : `a ${kind}`} is kept for ${table}${/::0/.test(sql) ? ', a kind of it' : ''}`);
        await row(`delete from ${table} x where not exists (select 1 from kept_${table} k where to_jsonb(k) = to_jsonb(x))`);
      });
    }
  }
  await fault('what goes is said', async () => {
    await row(`insert into payment_promises (shop_id, id, customer_id, promised_on, made_on) values ('${S}', 1, 'X', '2026-10-01', '2026-10-01');
      insert into follow_ups (shop_id, id, customer_id, product_id, closed_at) values ('${S}', 1, 'X', 'P1', now()), ('${S}', 2, 'C1', 'X', now());
      insert into statements_sent (shop_id, id, customer_id, sent_on) values ('${S}', 1, 'X', '2026-10-01');
      insert into supplier_commissions (shop_id, supplier_id, period, amount) values ('${S}', 'X', '2026-09', 0);
      insert into agent_promotions (shop_id, product_id, supplier_id, bonus_type, bonus_value, ends_at) values ('${S}', 'P1', 'X', 'fixed', 500, '2026-01-01'), ('${S}', 'X', null, 'fixed', 500, '2026-01-01');
      insert into agent_clusters (shop_id, agent_id, product_id) values ('${S}', 'A1', 'X'); insert into agent_feed_pins (shop_id, product_id) values ('${S}', 'X');
      insert into agent_price_snapshots (shop_id, product_id, price, taken_on) values ('${S}', 'X', 1, '2026-10-01'); insert into stock (shop_id, key, product_id, qty) values ('${S}', 'X', 'X', 0);
      insert into supplier_accounts (shop_id, supplier_id, phone) values ('${S}', 'X', ''); insert into supplier_proposals (shop_id, supplier_id, kind, status) values ('${S}', 'X', 'price', 'accepted'); insert into supplier_answers (shop_id, supplier_id, order_id, state, terms, folded_at) values ('${S}', 'X', 549, 'confirmed', '', now());
      insert into item_names (shop_id, product_id, word) values ('${S}', 'X', 'bawaba'); insert into rival_prices (shop_id, product_id, rival, price, seen_on) values ('${S}', 'X', 'x', 1, '2026-10-01');
      insert into product_links (shop_id, id, from_id, to_id, verb) values ('${S}', 1, 'P1', 'X', 'with'); update customers set linked_supplier_id = 'X' where id = 'C1'`);
    const goes = async (k) => { const c = await check(k, 'X'); return [c.ok, c.goes.slice(1), c.stays]; };
    same(await goes('customer'), [true, ['1 promise to pay', '1 old follow-up'], ['1 statement sent']], 'a customer: each thing that goes is said');
    same(await goes('supplier'), [true, ['Their sign-in to the app', '1 price they sent', '1 answer they gave', '1 customer\'s tie to them', '1 empty commission line', '1 agents\' bonus that ended'], []], 'a supplier too');
    same(await goes('product'), [true, ['1 old follow-up', '1 agents\' bonus that ended', '1 agent\'s own list', '1 pin at the top for agents', '1 other name for it', '1 price at another shop', '1 link to another item', '1 old price kept for the agents', '1 empty shelf line'], []], 'and an item');
    for (const k of ['customer', 'supplier', 'product']) await one.ask(gone(k, 'X', NAMES[k]), JOSEPH);
    same(await j(`select json_build_array((select count(*) from payment_promises where customer_id = 'X'), (select count(*) from follow_ups where 'X' in (customer_id, product_id)), (select count(*) from agent_promotions where 'X' in (product_id, supplier_id) or supplier_id is null),
      (select count(*) from item_names where product_id = 'X'), (select count(*) from rival_prices where product_id = 'X'), (select count(*) from product_links where 'X' in (from_id, to_id)), (select count(*) from customers where linked_supplier_id = 'X'), (select count(*) from statements_sent where customer_id = 'X'),
      (select count(*) from supplier_proposals where supplier_id = 'X') + (select count(*) from supplier_answers where supplier_id = 'X') + (select count(*) from agent_price_snapshots where product_id = 'X') + (select count(*) from stock where product_id = 'X'))`),
    [0, 0, 0, 0, 0, 0, 0, 1, 0], 'and it went; what is history stayed');
  });
  await fault('every table that names one', async () => {
    // Read in the four functions, or kept as history or a phone's own sign-in that goes with the account.
    const known = ['briefs_sent', 'client_sessions', 'supplier_push_subscriptions', 'supplier_sessions', 'wa_posts'];
    same(await j(`with f as (select string_agg(pg_get_functiondef(p.oid), ' ') as d from pg_proc p where p.proname in ('delete_check', 'delete_for_good', 'ow_delete_open', 'ow_delete_rest'))
      select coalesce(json_agg(distinct c.table_name), '[]') from information_schema.columns c join information_schema.tables t using (table_schema, table_name), f where c.table_schema = 'public' and t.table_type = 'BASE TABLE' and c.table_name not like 'kept\\_%'
         and c.column_name ~ '(customer|supplier|product)_id$' and f.d !~ ('\\m' || c.table_name || '\\M')`), known, 'no table names a customer, supplier or item without the delete knowing it');
  });

  /* ==== 6. An order is never refused or slowed by a delete ==== */
  const order = (id, cust, item = 'P1') => `insert into saved_quotes (id, shop_id, client_name, status, payload) overriding system value values (${id}, '${S}', 'x', 'draft', '{"customerId": "${cust}", "items": [{"productId": "${item}", "productName": "x", "qty": 1, "price": 1, "sellPrice": 2, "supplierId": "S1"}]}')`;
  await fault('an open order', async () => {
    await row(`insert into customers (shop_id, id, name, phone, debt) values ('${S}', 'Y', 'Kato Yard', '', 0)`);
    await one.ask(order(801, 'Y'), GRACE);
    same(await tried(one.ask(gone('customer', 'Y', 'Kato Yard'), JOSEPH)), '22023 #0801 is still open.', 'an order that is open stops the delete');
  });
  await fault('a slow payment', async () => {
    await row(`update saved_quotes set status = 'cancelled', voided = true where id = 801`);
    const paying = two.ask(`update customers set debt = 0 where id = 'Y'; select pg_sleep(1.6)`, ESTHER);
    await wait(150);
    same(await tried(one.ask(gone('customer', 'Y', 'Kato Yard'), JOSEPH)), '55P03 Someone is using it this moment. Try again.', 'a payment being booked: the delete gives up');
    same(await tried(paying), 'went through', 'never the payment');
  });
  // A phone that has not heard: money taken over the counter is money in the book.
  const sale = (cust, name, key) => `select counter_sale('${S}', null, '{"client_name": "${name}", "payload": {"customerId": "${cust}", "counter": true, "items": [{"lineId": 1, "productId": "P4", "productName": "Iron sheet G28", "unit": "piece", "qty": 2, "price": 38000, "sellPrice": 47500, "supplierId": "__stock__"}]}}', 'cash', 95000, null, '${key}')`;
  const booked = () => j(`select json_agg(json_build_array(q.client_name, q.status, q.invoiced, q.amount_paid, (select sum(c.amount) from cash_txns c where c.quote_id = q.id)) order by q.id) from saved_quotes q where q.payload ->> 'customerId' = 'Z' and q.invoiced`);
  const SOLD = ['Lubowa Yard', 'completed', true, 95000, 95000];
  await fault('the delete first', async () => {
    await row(`insert into customers (shop_id, id, name, phone, debt) values ('${S}', 'Z', 'Lubowa Yard', '', 0); insert into products (shop_id, id, name) values ('${S}', 'Z', 'Hasp')`);
    const going = two.ask(`${gone('customer', 'Z', 'Lubowa Yard')}; ${gone('product', 'Z', 'Hasp')}; select pg_sleep(0.8)`, JOSEPH);
    await wait(200);
    const from = process.hrtime.bigint();
    same(await tried(one.ask(sale('Z', 'Lubowa Yard', 'late-0001'), GRACE)), 'went through', 'a cash sale to someone being deleted this moment goes through');
    const ms = Number(process.hrtime.bigint() - from) / 1e6;
    t.check(ms < 450, `and does not wait for the delete (${Math.round(ms)} ms)`);
    await going;
    same(await tried(one.ask(sale('Z', 'Lubowa Yard', 'late-0002'), GRACE)), 'went through', 'and one from a phone that was offline, after it');
    same([await j(`select count(*) from customers where id = 'Z'`), await booked()], [0, [SOLD, SOLD]], 'both are billed and paid, the money in the cash book, under the name they carry');
    same(await tried(one.ask(order(9803, 'Z', 'Z'), GRACE)), 'went through', 'an order naming both a deleted customer and a deleted item is kept');
    same(await tried(one.ask(order(9806, 'brand-new'), GRACE)), 'went through', 'an offline order for a brand-new customer, here before the customer, goes through');
  });
  await fault('put back', async () => {
    const id = await j(`select min(id) from saved_quotes where payload ->> 'customerId' = 'Z' and invoiced`);
    await root(`create table back as select * from saved_quotes where id = ${id}`);
    await root('grant select on back to authenticated');
    await row(`delete from saved_quotes where id = ${id}`);
    same(await tried(one.ask(`insert into saved_quotes overriding system value select * from back on conflict (id) do update set payload = excluded.payload`, JOSEPH)), 'went through', 'a billed order of a deleted customer is put back from a backup');
    same(await booked(), [SOLD, SOLD], 'as it was');
    same(await tried(one.ask(`insert into saved_quotes overriding system value select * from back on conflict (id) do update set payload = excluded.payload || '{"items": []}'`, JOSEPH)), 'went through', 'and over one that is there');
    await row(`update saved_quotes q set payload = b.payload from back b where b.id = q.id`);
  });
  await fault('read by the apps', async () => {
    const C = (f) => require(path.join(__dirname, '..', 'src', 'core', f));
    const users = {}; for (const k of ['0a', '0b', '0c']) users[uid(k)] = `u${k}@sample.test`;
    const sb = D.client(one, users), id = await j(`select min(id) from saved_quotes where payload ->> 'customerId' = 'Z' and invoiced`);
    sb.auth.getSession = async () => ({ data: { session: sb.who.id ? { user: { id: sb.who.id, email: users[sb.who.id], user_metadata: {} } } : null }, error: null });
    const who = async (u, from, ...a) => { sb.who.id = u; return from(sb, ...a); };
    const read = C('supabase/read.ts'), m = C('manager/supabase/read.ts'), o = C('owner/supabase/read.ts');
    const gs = await who(GRACE, read.readSession), g = await read.readBooks(sb, gs, clock);
    const mine = g.orders.find((x) => x.id === id);
    same([!!mine, JSON.stringify(mine || '').includes('Lubowa Yard')], [true, true], 'Sales reads it, by its name');
    const rs = await who(RUTH, m.readManagerSession), b = C('manager/supabase/rows.ts').booksOf(await m.readSnapshot(sb, rs, clock), rs, clock);
    same([b.orders.some((x) => x.id === id), b.orders.some((x) => x.id === 9803)], [true, true], 'so does the Manager, and the open one');
    sb.who.id = JOSEPH;
    const js = await read.readSession(sb, ['owner', 'admin'], 'Owner'), ob = C('owner/supabase/rows.ts').booksOf(await o.readOwner(sb, js, clock));
    t.check(!!ob, 'and the Owner');
    const d = new Date(clock + 3 * 3600e3).toISOString().slice(0, 10);
    same((await j(`owner_log_days('${S}', '${d}', '${d}')`, JOSEPH)).acts.filter((a) => a.kind === 36).map((a) => a.title), ['Lubowa Yard', 'Lubowa Yard'], 'the log names them too');
  });
  await fault('ordinary orders', async () => {
    const held = two.ask(`${order(9804, 'C1')}; select pg_sleep(1.2)`, GRACE);
    await wait(150);
    const from = process.hrtime.bigint();
    await one.ask(order(9805, 'C1'), GRACE);
    const ms = Number(process.hrtime.bigint() - from) / 1e6;
    t.check(ms < 700, `two orders at once never wait for each other (${Math.round(ms)} ms)`);
    await held;
    same(await j(`select json_build_array((select count(*) from pg_trigger where tgname = 'saved_quotes_ow_owner_gone'), (select count(*) from pg_proc where proname in ('saved_quotes_ow_owner_gone', 'ow_order_names')))`), [0, 0], 'nothing of 0203 stands in front of an order');
  });

  /* ==== Another shop's owner, and a yard worker, at every new function ==== */
  await row(`insert into auth.users (id, email) values ('${THEIRS}', 'u21@sample.test'); insert into shops (id, name, created_by) values ('${B}', 'Shop B', '${THEIRS}'); insert into shop_members (shop_id, user_id, role, display_name) values ('${B}', '${THEIRS}', 'owner', 'Shop B')`);
  later(); await one.ask(limit(2600000), RUTH);
  const some = await newest();
  const calls = [`owner_log_days('${S}', '2026-10-01', '2026-10-31')`, `owner_step_in('${some}')`, `owner_set_task('${S}', 'manager', 'invoice.void', false)`, `owner_set_preset('${S}', 'digestHour', '19')`, `owner_set_goal('${S}', '2026-10-01', 1000000)`,
    `owner_save_person('${S}', '{"name": "Joy Namata", "role": "sales"}')`, `delete_check('${S}', 'customer', 'C1')`, `delete_for_good('${S}', 'customer', 'C1', 'Kato Construction')`];
  const seen = await j(`select json_build_array((select count(*) from decision_log), (select count(*) from staff), (select count(*) from customers))`);
  for (const [who, name] of [[THEIRS, 'another shop’s owner'], [HASSAN, 'a yard worker'], [GRACE, 'a salesperson']]) {
    const got = []; for (const c of calls) got.push((await tried(one.ask(`select ${c}`, who))).slice(0, 5));
    same(got, calls.map(() => '42501'), `${name} is refused by all ${calls.length}`);
  }
  same(await j(`select json_build_array((select count(*) from decision_log), (select count(*) from staff), (select count(*) from customers))`), seen, 'and nothing was written');
  const ours = [...new Set([...fs.readFileSync(mig('0203_owner_app.sql'), 'utf8').matchAll(/^create or replace function (\w+)\(/gm)].map((m) => m[1]))].filter((n) => !calls.some((c) => c.startsWith(n + '(')));
  const fresh = ours.filter((n) => !spawnSync('grep', ['-rlE', `function (public\\.)?${n}\\(`, path.dirname(mig('x'))], { encoding: 'utf8' }).stdout.trim().split('\n').some((f) => !f.includes('0203_owner')));
  // ow_log_is_mine: the reading policy of decision_log asks it, so a phone must be able to; it only says whether a line answers one's own.
  same(await j(`select coalesce(json_agg(p.proname), '[]') from pg_proc p where p.proname <> 'ow_log_is_mine' and p.pronamespace = 'public'::regnamespace and p.proname in (${fresh.map(lit)}) and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))`), [], `the ${fresh.length} inside ones can’t be called from a phone at all`);

  /* ==== 4. A year's log, 50,000 lines ==== */
  await fault('a year’s log', async () => {
    const act = await j(`select count(*) from information_schema.columns where table_name = 'decision_log' and column_name = 'act_id'`);
    await row(`insert into customers (shop_id, id, name, credit_limit, terms_days) select '${S}', 'CB' || g, 'Customer ' || g, 1000000, 30 from generate_series(0, 299) g;
      insert into products (shop_id, id, name, wholesale_markup_type, wholesale_markup_value) select '${S}', 'PB' || g, 'Item ' || g, 'percent', 20 from generate_series(0, 499) g;
      insert into saved_quotes (id, shop_id, client_name, status, invoiced, payload) overriding system value select 100000 + g, '${S}', 'Customer', 'completed', true, jsonb_build_object('customerId', 'CB' || g % 300, 'takenBy', '${GRACE}', 'items', (select jsonb_agg(jsonb_build_object('productId', 'PB' || (g + i) % 500, 'productName', 'Item', 'qty', i, 'price', 10000, 'sellPrice', 12000)) from generate_series(1, 6) i)) from generate_series(1, 15000) g;
      insert into decision_log (shop_id, by, by_name, role, at, task, what, amount, ref, before, after${act ? ', act_id' : ''}) select '${S}', case when g % 3 = 0 then '${ESTHER}' else '${RUTH}' end::uuid, 'x', case when g % 3 = 0 then 'accounts' else 'manager' end, timestamptz '2025-11-01' + g * interval '365 days' / 50000,
        (array['price.approve', 'price.approve', 'credit.set', 'markup.set', 'invoice.void', 'credit_note.raise', 'cash.expense', 'credit.release'])[x + 1], (array['Approved Item at 12,000', 'Approved Item at 12,000', 'Credit', 'Markup changed: 20% → 25%', 'Voided order #' || o, 'Credit note', 'Fuel', 'On credit'])[x + 1], 10000 + g % 777 * 100,
        case when x = 2 then jsonb_build_object('table', 'customers', 'id', 'CB' || g % 300) when x = 3 then jsonb_build_object('table', 'products', 'id', 'PB' || g % 500) when x = 6 then jsonb_build_object('table', 'cash_txns', 'id', g) else jsonb_build_object('table', 'saved_quotes', 'id', o, 'line', 0) end,
        case x when 2 then '{"credit_limit": 900000, "terms_days": 30}'::jsonb when 3 then '{"wholesaleMarkupValue": 20}' when 0 then '{"price": 11000}' end, case x when 2 then '{"credit_limit": 1100000, "terms_days": 30}'::jsonb when 3 then '{"wholesaleMarkupValue": 25}' when 0 then '{"price": 12000}' end${act ? ', gen_random_uuid()' : ''}
        from (select g, (g * 7) % 8 as x, 100001 + (g * 31) % 15000 as o from generate_series(1, 50000) g) b`);
    await root('analyze decision_log; analyze saved_quotes');
    const time = async (from) => { const at = process.hrtime.bigint(); const n = await j(`jsonb_array_length(owner_log_days('${S}', '${from}', '2026-10-31') -> 'acts')`, JOSEPH); return [n, Number(process.hrtime.bigint() - at) / 1e6]; };
    await time('2026-10-25');
    const [n7, w] = await time('2026-10-25'), [n, m] = await time('2026-10-01');
    // Under a second on a quiet machine; the room here is for tests that run beside it.
    t.check(n > 4000 && m < 2500, `31 days of a 50,000-line year: ${n} acts in ${Math.round(m)} ms; 7 days: ${n7} in ${Math.round(w)} ms`);
  });

  /* ==== 11. 0127 run again ==== */
  await fault('0127 again', async () => {
    const run = (f) => spawnSync('psql', [`${conn} dbname=${DB}`, '-qAt', '-v', 'ON_ERROR_STOP=1', '-f', mig(f)], { encoding: 'utf8' }).status;
    const two127 = fs.readdirSync(path.dirname(mig('x'))).find((f) => f.startsWith('0127_'));
    const count = () => j(`select json_agg(n order by proname) from (select proname, count(*) as n from pg_proc where proname in ('owner_step_in', 'owner_set_task', 'owner_set_preset') group by proname) x`);
    const head = fs.readFileSync(mig('0203_owner_app.sql'), 'utf8').split('\nbegin;')[0].slice(0, 9000);
    t.check(/DO NOT RUN 0127 AGAIN/.test(head), 'the header warns against running 0127 after this');
    same([run(two127), await count(), run('0203_owner_app.sql'), await count()], [0, [2, 2, 2], 0, [1, 1, 1]], 'and what it says is so: 0127 brings the old three back, this file takes them away again');
  });

  one.end(); two.end();
  D.drop(conn, DB);
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); D.drop(conn, DB); process.exit(1); });
