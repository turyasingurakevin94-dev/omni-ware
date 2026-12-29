#!/usr/bin/env node
'use strict';
/*
 * The owner's day on a database holding every migration (0203 last): the log of the approved canvas
 * (docs/canvas/owner-agent/tools/day.py) made by the shop's own functions and the lines its apps write, then read back
 * by owner_log_days; then stepping in, the team, the rules, deleting for good, and the evening summary
 * (docs/spec/04-screens-owner-data.md). Pushes are read as people get them: the words, and who.
 *
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/owner-day-db.test.js
 */
const fs = require('fs');
const path = require('path');
const { createReporter } = require('./_extract');

const t = createReporter('The owner’s day on a real database (0203)');
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so the day is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const D = require('./_accounts-day-db');
const { lit } = D;
const flat = (x) => JSON.stringify(x, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v));
const same = (got, want, msg) => { const a = flat(got), b = flat(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };
const DB = `ow_owner_day_${process.pid}`, S = '11111111-1111-1111-1111-111111111111';
const uid = (k) => `00000000-0000-0000-0000-0000000000${k}`;
const [JOSEPH, RUTH, GRACE, ADMIN, MUSA, ESTHER, DENIS, MOSES, BRIAN, FAITH, HASSAN] = ['0a', '0b', '0c', '0d', '0e', '0f', '10', '11', '13', '14', '15'].map(uid);
const NAME = { [JOSEPH]: 'JOSEPH', [ADMIN]: 'ADMIN', [RUTH]: 'Ruth', [GRACE]: 'Grace', [MUSA]: 'Musa', [ESTHER]: 'Esther', [DENIS]: 'Denis', [MOSES]: 'Moses', [BRIAN]: 'Brian', [FAITH]: 'Faith', [HASSAN]: 'Hassan' };
let clock = 0;
const at = (day, hm) => { clock = Date.parse(`2026-${day}T${hm}:00+03:00`); };
at('10-16', '08:00');
Date.now = () => clock;

(async () => {
  same(D.build(conn, DB), [], 'every migration is in');
  const db = D.session(conn, DB);
  const root = (sql) => db.ask(sql);
  const j = async (sql, as) => { const x = await db.ask(`select to_json((${sql}))`, as); return x === '' ? null : JSON.parse(x); };
  const no = async (sql, as, code, msg, words) => {
    try { await db.ask(sql, as); t.check(false, `${msg}: it went through`); } catch (e) {
      const ok = e.code === code && (!words || e.message.replace(/^ERROR:\s*/, '') === words);
      t.check(ok, ok ? msg : `${msg}: got ${e.code} ${e.message}, wanted ${code} ${words || ''}`);
    }
  };
  await root(fs.readFileSync(path.join(__dirname, 'fixtures', 'owner-day-shop.sql'), 'utf8'));
  await root(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0203_owner_app.sql'), 'utf8'));
  t.check(true, '0203 runs a second time, on a shop with books');

  const js = (x) => (x == null ? 'null' : `${lit(JSON.stringify(x))}::jsonb`);
  /** A line a phone writes itself, as the Manager's app does (src/core/manager/supabase/write.ts). */
  const log = (as, task, what, { amount = null, ref, before, after } = {}) => db.ask(`insert into decision_log (shop_id, by, by_name, role, task, what, amount, ref, before, after)
    select '${S}', auth.uid(), 'x', m.role, ${lit(task)}, ${lit(what)}, ${amount === null ? 'null' : amount}, ${js(ref)}, ${js(before)}, ${js(after)} from shop_members m where m.user_id = auth.uid()`, as);
  const put = (as, id, payload) => db.ask(`update saved_quotes set payload = payload || ${js(payload)} where id = ${id}`, as);
  const line = async (id) => (await j(`select payload -> 'items' -> 0 from saved_quotes where id = ${id}`));
  const so = (id, extra) => ({ table: 'saved_quotes', id, ...extra });
  const read = (from, to = from, as = JOSEPH) => j(`owner_log_days('${S}', '2026-${from}', '2026-${to}')`, as);
  const acts = async (day) => (await read(day)).acts;
  const say = (a) => [a.who.name, a.word, a.title, a.ref.orderNo || '', a.was || '', a.now || '', a.amount || 0, a.why ? a.why.words : '', a.step].join(' | ');
  const newest = async (n = 1) => { const d = new Date(clock + 3 * 3600e3).toISOString().slice(5, 10); return (await acts(d)).slice(0, n); };

  let seen = 0;
  /** The pushes since the last look, of these kinds: "kind | title · body → who". */
  const pushes = async (like = 'owner.changed') => {
    const rows = await j(`select coalesce(json_agg(json_build_object('kind', o.kind, 'w', o.title || ' · ' || o.body, 'who', (select coalesce(json_agg(r.user_id), '[]') from ow_push_recipients(o.id) r)) order by o.id), '[]') from push_outbox o where o.id > ${seen} and o.kind like '${like}'`);
    seen = await j('select coalesce(max(id), 0) from push_outbox');
    return rows.map((r) => `${like === '%' ? r.kind + ' | ' : ''}${r.w} → ${r.who.map((x) => NAME[x]).sort().join(', ')}`);
  };
  const pushed = async (want, msg, like) => same(await pushes(like), want, msg);

  /* ==== 1. The sample day, through the functions and lines the apps use ==== */
  at('10-17', '07:55');
  let it = await line(549);
  await put(RUTH, 549, { items: [{ ...it, priceReview: { state: 'approved', by: RUTH } }] });
  await log(RUTH, 'price.approve', 'Approved Iron sheet G28 at 47,500 for Kato Construction', { amount: 1425000, ref: so(549, { line: 0 }), before: { price: 47500 }, after: { price: 47500, state: 'approved' } });
  at('10-17', '08:20');
  await j(`close_day('${S}', '2026-10-16', '{"cash": 2150000, "momo": 0, "bank": 5000000}')`, ESTHER);
  at('10-17', '08:30');
  same(await j('ow_invoice_due_orders()'), { invoiced: 1, skipped: [] }, 'the 24-hour run bills #0546');
  const credit = async (order, cust, limit, days, amount, name) => {
    await db.ask(`update customers set credit_limit = ${limit}, terms_days = ${days} where id = '${cust}'`, RUTH);
    await put(RUTH, order, { creditCheck: { decision: 'release', by: RUTH } });
    await log(RUTH, 'credit.release', `On credit: ${name}`, { amount, ref: so(order), after: { decision: 'release', limit: { limit, days } } });
    await j(`tell_customer_change('${S}', '${cust}', '${FAITH}', 'On credit')`, RUTH);
  };
  at('10-17', '09:41');
  await credit(551, 'C6', 1500000, 14, 1240000, 'Nansana Hardware');
  at('10-17', '09:43');
  await j(`raise_credit_note('${S}', 547, '[{"idx": 0, "qty": 3, "restock": true}]', 'One size too small')`, RUTH);
  at('10-17', '09:46');
  it = await line(552);
  await put(RUTH, 552, { items: [{ ...it, sellPrice: 33750, priceReview: { state: 'changed', by: RUTH } }] });
  await log(RUTH, 'price.approve', 'Set Ridge cap 3 m at 33,750 for Mukono Roofing', { amount: 337500, ref: so(552, { line: 0 }), before: { price: 26000 }, after: { price: 33750, state: 'changed' } });
  at('10-17', '09:49');
  await j(`write_off_stock('${S}', array['${uid('a1')}']::uuid[], '[{"key": "P1", "productId": "P1", "name": "Cement 50 kg", "delta": -3, "cost": 34000}]', 'damaged')`, RUTH);
  at('10-17', '09:51');
  it = await line(555);
  await put(RUTH, 555, { items: [{ ...it, sellPrice: 46000, priceReview: { state: 'changed', by: RUTH } }] });
  await log(RUTH, 'price.approve', 'Set Iron sheet G28 at 46,000 for Kyaligonza & Sons', { amount: 1380000, ref: so(555, { line: 0 }), before: { price: 47500 }, after: { price: 46000, state: 'changed' } });
  at('10-17', '09:52');
  await j(`ow_correct_payment('${S}', null, '901', p_date := '2026-09-23')`, ESTHER);
  at('10-17', '09:53');
  await j(`ow_correct_payment('${S}', null, '902', p_date := '2026-10-09')`, ESTHER);
  at('10-17', '09:55');
  await j(`cancel_order('${S}', 556, 'They will take it next month')`, RUTH);
  at('10-17', '09:57');
  it = await line(550);
  await put(RUTH, 550, { items: [{ ...it, qty: 36 }] });
  await log(RUTH, 'pick.settle', 'Billed what went on Kato Construction', { amount: 1710000, ref: so(550), before: [{ idx: 0, ordered: 40, picked: 36 }], after: { pick: 'went' } });
  at('10-17', '09:58');
  await j(`hold_restock_buy('${uid('b2')}', true)`, RUTH);
  at('10-17', '10:06');
  await j(`buyer_confirm_price('${S}', 2, 43500)`, MOSES);
  at('10-17', '10:10');
  await j(`book_money('${S}', 'cost', 40000, 'cash', null, '{"category": "Fuel"}')`, ESTHER);
  at('10-17', '10:15');
  await j(`accept_trip_difference('TRIP-AA-1')`, RUTH);
  at('10-17', '10:20');
  await j(`pay_bills('${S}', '[{"kind": "supplier", "id": "701", "amount": 1240000, "account": "bank"}, {"kind": "supplier", "id": "702", "amount": 1020000, "account": "bank"}, {"kind": "bonus", "id": "7", "amount": 84000, "account": "cash"}]')`, ESTHER);
  at('10-17', '11:20');
  await j(`counter_sale('${S}', null, '{"client_name": "Kyaligonza & Sons", "payload": {"customerId": "C3", "counter": true, "items": [{"lineId": 1, "productId": "P1", "productName": "Cement 50 kg", "unit": "bag", "qty": 10, "price": 34000, "sellPrice": 40000, "supplierId": "__stock__"}]}}', 'cash', 400000)`, GRACE);
  at('10-17', '11:25');
  it = await line(560);
  const change = { ...(await j(`select payload -> 'agentChange' from saved_quotes where id = 560`)), state: 'agreed' }; change.lines[0].decision = 'agreed';
  await put(RUTH, 560, { items: [{ ...it, qty: 12 }], agentChange: change });
  await log(RUTH, 'agent.change', 'Answered Peter Sserwadda on Nansana Hardware', { amount: 510000, ref: so(560), after: { change, cancel: null } });
  at('10-17', '11:40');
  await db.ask(`update customers set credit_limit = 3000000 where id = 'C2'`, RUTH);
  at('10-17', '11:45');
  await j(`give_trip_cash('${S}', '${uid('c1')}', 1500000)`, ESTHER);
  at('10-17', '12:10');
  await j(`record_bill('${S}', '{"supplierId": "S1", "lines": [{"productId": "P1", "name": "Cement 50 kg", "unit": "bag", "qty": 20, "price": 34000}]}')`, ESTHER);
  at('10-17', '13:10');
  await credit(553, 'C5', 3000000, 30, 1287500, 'Mukono Roofing');
  at('10-17', '14:20');
  await j(`void_invoice('${S}', 545, 'Entered twice', false, 'refund')`, RUTH);
  at('10-17', '14:46');
  await j(`trip_cash_count('${S}', array['TRIP-BB-1'], 182000)`, ESTHER);
  at('10-17', '15:05');
  await j(`pay_refund('${S}', (select id from refunds_due where order_id = 545), 'cash')`, ESTHER);
  at('10-17', '15:20');
  await j(`set_product_markup('${S}', 'P1', '{"wholesaleMarkupType": "percent", "wholesaleMarkupValue": 20}')`, RUTH);
  at('10-17', '16:10');
  it = await line(563);
  await put(RUTH, 563, { items: [{ ...it, givenAway: { why: 'A broken packet', by: RUTH } }] });
  await log(RUTH, 'price.approve', 'Kyaligonza & Sons #0563: 1 given away (A broken packet)', { amount: 6000, ref: so(563), after: { givenAway: [{ name: 'Wall plugs', qty: 2, why: 'A broken packet' }] } });
  at('10-17', '16:40');
  await j(`book_money('${S}', 'move', 300000, 'cash', 'bank')`, ESTHER);
  at('10-17', '17:00');
  same(await j('ow_invoice_due_orders()'), { invoiced: 1, skipped: [] }, 'and #0548');
  at('10-17', '18:12');
  const pos = await j(`ow_cash_position('${S}', '2026-10-17')`);
  const drawer = pos.cash.book - pos.withBuyer;
  await j(`close_day('${S}', '2026-10-17', '{"cash": ${drawer - 5000}, "momo": ${pos.momo.book}, "bank": ${pos.bank.book}}')`, ESTHER);

  at('10-17', '18:30');
  const whole = await read('10-17');
  same([...whole.acts].reverse().map(say).sort(), [
    'Ruth | Price approved | Iron sheet G28 | #0549 |  | 47,500 | 1425000 |  | call',
    'Esther | Closed | Fri 16 Oct |  |  | 3,000 over | 3000 | 3,000 over | call',
    'By itself | Billed | Mukono Roofing | #0546 |  |  | 400000 |  | call',
    'Ruth | On credit | Nansana Hardware | #0551 | Cash only | 1,500,000 · 14 d | 1240000 | First credit | set',
    'Ruth | Credit note | Lubowa Builders | #0547 |  |  | 56250 |  | call',
    'Ruth | Price set | Ridge cap 3 m | #0552 | 26,000 | 33,750 | 337500 |  | call',
    'Ruth | Written off | Cement 50 kg · 3 |  | 16 | 13 | 102000 |  | call',
    'Ruth | Price set | Iron sheet G28 | #0555 | 47,500 | 46,000 | 1380000 |  | call',
    'Esther | Corrected | Lubowa Builders |  | Tue 22 Sep | Wed 23 Sep | 276000 |  | call',
    'Esther | Corrected | Ggaba Stores |  | Thu 1 Oct | Fri 9 Oct | 600000 |  | call',
    'Ruth | Cancelled | Ggaba Stores | #0556 |  |  | 430000 |  | call',
    'Ruth | Packed short | Kato Construction | #0550 |  | 1,710,000 | 1710000 |  | call',
    'Ruth | Not yet | Y12 rebar 12 m |  | Go ahead | Not yet | 1680000 |  | set',
    'Moses | New price | Y12 rebar 12 m |  | 42,000 | 43,500 | 0 |  | call',
    'Esther | Money out | Fuel |  |  |  | 40000 |  | call',
    'Ruth | Took the check-in | PVC pipe 4 in |  | 12 | 11 | 28000 |  | call',
    'Esther | Bonus paid | Peter Sserwadda |  |  |  | 84000 |  | call',
    'Esther | Bill paid | Kiseka Steel |  |  |  | 1240000 |  | call',
    'Esther | Bill paid | Nakawa Cement Depot |  |  |  | 1020000 |  | call',
    'Grace | Sold at the counter | Kyaligonza & Sons | #0564 |  |  | 400000 |  | call',
    'Ruth | Agreed | Cement 50 kg | #0560 | 20 | 12 | 510000 |  | call',
    'Ruth | Limit | Ggaba Stores |  | 2,000,000 | 3,000,000 | 1000000 |  | set',
    'Esther | Gave | Denis, for a trip |  |  |  | 1500000 |  | call',
    'Esther | Bill recorded | Nakawa Cement Depot |  |  |  | 680000 |  | call',
    'Ruth | On credit | Mukono Roofing | #0553 | Cash only | 3,000,000 · 30 d | 1287500 | Largest this month | set',
    'Ruth | Voided | Kato Construction | #0545 |  |  | 320000 | 200,000 refunded | call',
    'Esther | Counted | Denis\'s trip |  |  | Agrees | 182000 |  | call',
    'Esther | Refund given | Kato Construction | #0545 |  |  | 200000 |  | call',
    'Ruth | Markup | Cement 50 kg |  | 25% | 20% | 0 | New orders use 20% | set',
    'Ruth | Given away | Wall plugs · 2 | #0563 |  | 0 | 6000 | Under cost | call',
    'Esther | Moved | Cash to Bank |  |  |  | 300000 |  | call',
    'By itself | Billed | Kato Construction | #0548 |  |  | 430000 |  | call',
    'Esther | Closed | Sat 17 Oct |  |  | 5,000 short | 5000 | 5,000 short | call',
  ].sort(), 'the canvas’s day, act by act');
  same(whole.days, [{ day: '2026-10-17', decided: 32, standsOut: 7 }], 'the day’s two figures: the counter sale is in the list and not in the count');
  same(Object.keys(whole.acts[0]).sort(), ['after', 'amount', 'answered', 'answers', 'at', 'before', 'day', 'heard', 'id', 'instead', 'kind', 'lines', 'note', 'now', 'ref', 'score', 'step', 'task', 'title', 'was', 'who', 'why', 'word'], 'an act has the contract’s keys, no more');

  const act = (word, no) => whole.acts.find((a) => a.word === word && (!no || a.ref.orderNo === no));
  const voided = act('Voided');
  same([voided.kind, voided.note, voided.lines.length > 0, voided.instead, await j(`select count(distinct act_id) from decision_log where ref ->> 'id' = '545' and task = 'invoice.void'`)], [9, 'Entered twice', true, 'A new order', 1], 'a void is one act: its money and its order under one line');
  same([act('On credit', '#0551').lines.map((l) => l.what), act('On credit', '#0551').heard.map((h) => h.name)], [['Credit for Nansana Hardware: limit 1500000, terms 14 days'], ['Ruth', 'Grace']], 'a credit and its limit, written in two requests, are one act; Ruth and Grace would hear');
  same((await j(`select before from decision_log where task = 'credit.release' and ref ->> 'id' = '551'`)), { limit: null, terms: null }, 'T3: what they could owe before is on the credit’s own line');
  same(act('Closed').lines.map((l) => [l.what, l.amount]), [['5,000 short, cash · 2026-10-17', -5000]], 'N3: the short is a line of its own, by account');
  same(await j(`select json_agg(distinct what) from decision_log where task in ('invoice.make', 'agent.pay', 'trip.difference') or task = 'price.confirm' or task = 'markup.set'`), [
    'Billed INV-0546 for Mukono Roofing, 24 hours after delivery', 'Billed INV-0548 for Kato Construction, 24 hours after delivery', 'Bonus paid · Peter Sserwadda 84,000 cash', 'Markup changed on Cement 50 kg: 25% → 20%',
    'Price confirmed by phone (wholesale): 42000 → 43500 · Y12 rebar 12 m at Kiseka Steel', 'Took the check-in of trip TRIP-AA-1: 1 line(s) differ from the Buyer\'s'], 'the words the apps use, and the markup’s two numbers in the line');
  same((await read('10-15', '10-17')).days.map((d) => [d.day, d.decided]), [['2026-10-17', 32], ['2026-10-16', 0], ['2026-10-15', 0]], 'one day for each asked, newest first, an empty one too');
  await no(`select owner_log_days('${S}', '2026-10-17', '2026-10-17')`, RUTH, '42501', 'the Manager cannot read the whole log');
  await no(`select owner_log_days('${S}', '2026-10-17', '2026-10-17')`, ESTHER, '42501', 'nor Accounts');
  await no(`select owner_log_days('${S}', '2026-09-01', '2026-10-17')`, JOSEPH, '22023', '31 days at a time');
  await no(`select * from ow_acts('${S}', '2026-10-17', '2026-10-17')`, RUTH, '42501', 'nor is there a way round');
  same((await read('10-17', '10-17', ADMIN)).acts.length, 33, 'an admin reads what the owner reads');

  /* ==== 2. The evening summary ==== */
  await pushes();
  const digest = async () => { await j('ow_owner_digest()'); return pushes('owner.digest'); };
  await root(`update saved_quotes set payload = payload || jsonb_build_object('stageEnteredAt', ${clock} - case id when 552 then 9000000 else 600000 end) where status <> 'completed'`);
  at('10-17', '18:59');
  same(await digest(), [], 'not before seven');
  at('10-17', '19:05');
  same(await digest(), ['Closed · 5,000 short · 1 order stuck · 7 stand out\nMarkup · Cement 50 kg · 25% → 20% → JOSEPH'], 'the summary: the money, the orders, what stands out and the first of it');
  same(await digest(), [], 'once a day');
  await root(`update saved_quotes set payload = payload || jsonb_build_object('stageEnteredAt', 0) where status <> 'completed'`);
  at('10-18', '19:05');
  same(await digest(), [], 'nothing decided and nothing sold: no summary');
  at('10-19', '12:00');
  await j(`book_money('${S}', 'cost', 5000, 'cash', null, '{"category": "Airtime"}')`, ESTHER);
  at('10-19', '19:05');
  same(await digest(), ['Not closed · Orders moving · 1 decided → JOSEPH'], 'a day not closed says so');
  at('10-20', '18:00');
  let p2 = await j(`ow_cash_position('${S}', '2026-10-20')`);
  await j(`close_day('${S}', '2026-10-20', '{"cash": ${p2.cash.book - p2.withBuyer}, "momo": ${p2.momo.book}, "bank": ${p2.bank.book}}')`, ESTHER);
  at('10-20', '19:05');
  same(await digest(), ['All as usual · 1 decided → JOSEPH'], 'a plain day');

  /* ==== 3. Stepping in: each of the eight ==== */
  at('10-21', '08:00');
  await pushes();
  const step = (id, value, key, as = JOSEPH) => j(`owner_step_in('${id}', ${value === undefined ? 'null' : js(value)}, ${lit(key)})`, as);
  // 1 a product's markup
  const mk = act('Markup');
  await no(`select owner_step_in('${mk.id}')`, RUTH, '42501', 'only the owner steps in');
  let r = await step(mk.id, undefined, 'step-0001');
  same([r.ok, r.now, r.heard.map((h) => h.name), await j(`select wholesale_markup_value from products where id = 'P1'`)], [true, '25%', ['Ruth'], 25], 'a markup put back: 25% in the list');
  await pushed(['Joseph put it back · Markup · Cement 50 kg · 25% again → Ruth'], 'one push, to who decided it');
  same(await step(mk.id, undefined, 'step-0001'), { ...r, again: true }, 'the same slide again: the first answer');
  await pushed([], 'and nobody told twice');
  await no(`select owner_step_in('${mk.id}', null, 'step-0002')`, JOSEPH, '22023', 'answered once', 'Joseph stepped in on it already.');
  const mk2 = (await acts('10-17')).find((a) => a.id === mk.id);
  same([mk2.answered.by, mk2.answered.now, mk2.why, mk2.step, (await read('10-21')).acts.length], ['Joseph', '25%', null, 'call', 0], 'the answer shows inside its act, which no longer stands out; the step is no act of its own');
  same((await read('10-17')).days[0], { day: '2026-10-17', decided: 32, standsOut: 6 }, 'one fewer stands out');
  // Who may read the answer.
  same([await j(`select count(*) from decision_log where steps_in = '${mk.id}'`, RUTH), await j(`select count(*) from decision_log where steps_in = '${mk.id}'`, GRACE), await j(`select count(*) from decision_log where steps_in = '${mk.id}'`, MUSA)], [1, 0, 0], 'Ruth reads the line that answers Ruth’s own; Grace and Musa do not');
  // 2 a credit's limit, put back
  const na = act('On credit', '#0551');
  r = await step(na.id);
  same([r.now, await j(`select json_build_array(credit_limit, terms_days) from customers where id = 'C6'`)], ['Cash only', [null, null]], 'a credit: the limit from before is back');
  same((await pushes('%')).sort(), ['Grace', 'Ruth'].map((n) => `owner.changed | Joseph put it back · Limit · Nansana Hardware · cash only again → ${n}`), 'Ruth and Grace, once each, and no second push of the same');
  same((await acts('10-17')).find((a) => a.id === na.id).answered.now, 'Cash only', 'answered on its limit’s line, shown on the act');
  // 3 a limit, set to another value
  r = await step(act('Limit').id, { limit: 2500000, terms: 30 });
  same([r.now, await j(`select credit_limit from customers where id = 'C2'`)], ['2,500,000', 2500000], 'a limit: another value');
  same((await pushes()).sort(), ['Joseph changed it · Limit · Ggaba Stores · 2,500,000 → Grace', 'Joseph changed it · Limit · Ggaba Stores · 2,500,000 → Ruth'], 'the words for another value');
  // 4 a restock
  const rs = act('Not yet');
  r = await step(rs.id);
  same([r.now, await j(`select status from restock_buys where id = '${uid('b2')}'`)], ['Go ahead', 'planned'], 'a restock goes ahead again');
  same((await pushes('%')).sort(), ['owner.changed | Joseph put it back · Restock · Y12 rebar 12 m · Go ahead → Denis', 'owner.changed | Joseph put it back · Restock · Y12 rebar 12 m · Go ahead → Ruth'], 'Ruth and the Buyer, and the restock’s own push does not say it again');
  // 5 a person's goal
  at('10-21', '09:00');
  await j(`set_person_goal('${S}', '${BRIAN}', 33000000, '2026-10-01', '2026-10-31')`, RUTH);
  await j(`set_person_goal('${S}', '${GRACE}', 35000000, '2026-10-01', '2026-10-31')`, RUTH);
  await pushes();
  let [gGrace, gBrian] = await newest(2); if (gGrace.title !== 'Grace Akello') [gGrace, gBrian] = [gBrian, gGrace];
  same([gBrian, gGrace].map(say), ['Ruth | Goal | Brian Ouma |  | 30,000,000 | 33,000,000 | 33000000 |  | set', 'Ruth | Goal | Grace Akello |  |  | 35,000,000 | 35000000 |  | call'], 'two goals: Grace’s is the first, so nothing to put back');
  await no(`select owner_step_in('${gGrace.id}')`, JOSEPH, '22023', 'a first goal has nothing from before');
  r = await step(gBrian.id);
  same(await j(`select json_agg((body ->> 'aim')::numeric) from manager_notes where kind = 'target' and status = 'open' and body ->> 'who' = '${BRIAN}'`), [30000000], 'Brian’s goal is the old one, and one only');
  same((await pushes('%')).sort(), ['owner.changed | Joseph put it back · Goal · Brian · 30,000,000 again → Brian', 'owner.changed | Joseph put it back · Goal · Brian · 30,000,000 again → Ruth'], 'Brian and Ruth, once each');
  // 6, 7, 8 the shop's numbers, when a role changed them
  at('10-21', '10:00');
  await j(`set_shop_preset('${S}', 'creditHold', '{"on": true, "days": 30}')`, RUTH);
  await j(`set_shop_preset('${S}', 'defaultMarkup', '{"wholesaleType": "percent", "wholesaleValue": 27}')`, RUTH);
  await j(`set_shop_preset('${S}', 'orderStageLimits', '{"draft": 120, "awaiting_goods": 1440, "preparing": 120, "pending_delivery": 240}')`, RUTH);
  at('10-21', '10:01');
  await j(`set_shop_preset('${S}', 'orderStageLimits', '{"draft": 120, "awaiting_goods": 1440, "preparing": 180, "pending_delivery": 240}')`, RUTH);
  await j(`set_prices_per_day('${S}', 8)`, MOSES);
  await pushed([], 'a role’s own change is not told as the owner’s');
  const five = await newest(5), by = (w) => five.find((a) => a.word === w && (w !== 'Stage limits' || a.title === 'Packing'));
  same(['Hold credit after', 'Shop\'s markup', 'Stage limits', 'Prices a day'].map((w) => say(by(w))), [
    'Ruth | Hold credit after | The shop |  | 21 days | 30 days | 0 | Hold after 30 days | set', 'Ruth | Shop\'s markup | The shop |  | 25% | 27% | 0 | Every price moves | set',
    'Ruth | Stage limits | Packing |  | 2 h | 3 h | 0 | Packing: 3 h | set', 'Moses | Prices a day | The shop |  | 6 | 8 | 0 | 8 prices a day | set'], 'the shop’s numbers all stand out');
  await step(by('Hold credit after').id); await step(by('Shop\'s markup').id); await step(by('Stage limits').id); await step(by('Prices a day').id);
  await pushed(['Joseph put it back · Hold credit after · 21 days again → Ruth', 'Joseph put it back · Shop\'s markup · 25% again → Ruth', 'Joseph put it back · Stage limits · Packing · 2 h again → Ruth', 'Joseph put it back · Prices a day · 6 again → Moses'], 'each told in its words, to who set it');
  same(await j(`select json_build_array(presets -> 'creditHold' ->> 'days', presets -> 'defaultMarkup' ->> 'wholesaleValue', presets -> 'orderStageLimits' ->> 'preparing', presets -> 'priceReview' ->> 'perDay') from app_settings`), ['21', '25', '120', '6'], 'and every value is really back');
  // Changed since, a kind that can't, no push to an owner.
  at('10-21', '11:00');
  await j(`set_product_markup('${S}', 'P1', '{"wholesaleMarkupType": "percent", "wholesaleMarkupValue": 21}')`, RUTH);
  const first = (await newest())[0];
  at('10-21', '11:05');
  await j(`set_product_markup('${S}', 'P1', '{"wholesaleMarkupType": "percent", "wholesaleMarkupValue": 22}')`, RUTH);
  await no(`select owner_step_in('${first.id}')`, JOSEPH, '22023', 'changed since: refused in the canvas’s words', 'Ruth has changed it since: now 22%.');
  same([(await acts('10-21')).find((a) => a.id === first.id)].map((a) => [a.step, a.instead]), [['call', 'Changed since: now 22%']], 'and the act says so before it is tried');
  r = await step((await newest())[0].id, 24);
  same([r.now, await j(`select wholesale_markup_value from products where id = 'P1'`)], ['24%', 24], 'a bare number is the figure on the screen');
  await no(`select owner_step_in('${voided.id}')`, JOSEPH, '0A000', 'a void is not put back by a tap');
  await no(`select owner_step_in('${uid('ff')}')`, JOSEPH, '22023', 'nor a line that is not there');
  same(await j(`select count(*) from push_outbox o, ow_push_recipients(o.id) x where o.kind = 'owner.changed' and x.user_id in ('${JOSEPH}', '${ADMIN}')`), 0, 'owner.changed never went to an owner');
  // A phone can't mark its own line as the owner's answer.
  await db.ask(`insert into decision_log (shop_id, by, role, task, what, steps_in) values ('${S}', auth.uid(), 'owner', 'promise.record', 'x', '${mk.id}')`, RUTH);
  same(await j(`select json_build_array(steps_in, role) from decision_log where what = 'x'`), [null, 'manager'], 'a line sent as the owner’s answer is not one, and carries the login’s real role');
  await root(`delete from decision_log where what = 'x'`);

  /* ==== 4. The other lines, and every reason ==== */
  await pushes();
  at('10-22', '09:00');
  const one = async (msg, want) => same(say((await newest())[0]), want, msg);
  await j(`accept_stock_count('${uid('e1')}')`, RUTH);
  await log(RUTH, 'stock.correct', 'Count taken: Aisle 2 · Wall plugs 40 → 38', { ref: { table: 'stock_counts', id: uid('e1') } });
  same((await acts('10-22')).map(say), ['Ruth | Count taken | Wall plugs |  | 40 | 38 | 6000 |  | call'], 'N5: a count, with its worth, once though the phone logs it too');
  at('10-22', '09:05'); await j(`ask_recount('${uid('e2')}')`, RUTH);
  await one('a recount', 'Ruth | Count it again | Aisle 3 |  |  |  | 0 |  | call');
  at('10-22', '09:10'); await j(`answer_store_ask('${uid('d1')}', 'accepted', null)`, RUTH);
  await log(RUTH, 'trip.difference', 'Kept: 3 Wall plugs not on the list', { ref: { table: 'store_asks', id: uid('d1') } });
  same((await newest(2)).map((a) => a.word), ['Kept', 'Count it again'], 'N4: an extra kept, once');
  at('10-22', '09:15'); await j(`answer_store_ask('${uid('d2')}', 'declined', null)`, RUTH);
  await one('and one not kept', 'Ruth | Not kept | Timber 4x2 |  |  | 1 | 0 |  | call');
  at('10-22', '09:20');
  await db.ask(`insert into payment_promises (id, shop_id, customer_id, promised_on, made_on, amount) overriding system value values (1, '${S}', 'C1', '2026-10-30', '2026-10-22', 200000)`, ESTHER);
  await log(ESTHER, 'promise.record', 'Promise to pay 200,000 on 2026-10-30', { amount: 200000, ref: { table: 'customers', id: 'C1' } });
  same((await newest(2)).map(say), ['Esther | Promise recorded | Kato Construction |  |  | Fri 30 Oct | 200000 |  | call', 'Ruth | Not kept | Timber 4x2 |  |  | 1 | 0 |  | call'], 'N6: a promise, once');
  at('10-22', '09:25'); await db.ask(`update collection_trips set assigned_worker_id = 'W9', status = 'assigned' where id = 'TRIP-CC-1'`, RUTH);
  await one('N10: a trip given to Hassan', 'Ruth | Job given | Hassan |  |  | Hassan | 0 |  | call');
  at('10-22', '09:30');
  await root(`update saved_quotes set status = 'completed', payload = payload || '{"deliveredAt": "2026-10-20T05:00:00Z", "items": [{"productName": "Timber 4x2", "qty": 1, "price": 9000}]}' where id = 554`);
  await j('ow_invoice_due_orders()');
  same((await newest()).map((a) => [a.who.name, a.word, a.ref.orderNo, a.kind]), [['By itself', 'Not billed', '#0554', 13]], 'N11: what the 24-hour run could not bill');
  at('10-22', '10:00');
  await db.ask(`update customers set credit_limit = 4000000 where id = 'C2'`, JOSEPH);
  await one('N1: the owner’s own limit is in the log', 'Joseph | Limit | Ggaba Stores |  | 2,500,000 | 4,000,000 | 1500000 |  | set');
  at('10-22', '10:05');
  await j(`void_invoice('${S}', 544, 'Wrong customer', false, null)`, JOSEPH);
  await one('N2: and the owner’s own void', 'Joseph | Voided | Kato Construction | #0544 |  |  | 320000 |  | call');
  // The reasons not met yet: each on, and off beside it.
  const why = async (msg, want) => { const a = (await newest())[0]; same(a.why && [a.why.code, a.why.words], want, msg); };
  const price = async (n, msg, want) => { clock += 60e3; await log(RUTH, 'price.approve', `Set Iron sheet G28 at ${n} for Kyaligonza & Sons`, { amount: 30 * n, ref: so(555, { line: 0 }), before: { price: 47500 }, after: { price: n, state: 'changed' } }); await why(msg, want); };
  await price(37000, 'below cost', ['under_cost', 'Under cost']);
  await price(41000, 'under half the shop’s markup', ['half_markup', 'Under half the markup']);
  await price(43000, 'over half: routine', null);
  clock += 60e3; await j(`buyer_confirm_price('${S}', 7, 11000)`, MOSES); await why('a cost up 22%', ['cost_up', 'Cost up 22%']);
  clock += 60e3; await j(`buyer_confirm_price('${S}', 7, 11500)`, MOSES); await why('up a little: routine', null);
  clock += 60e3; await root(`update saved_quotes set invoiced = true, invoiced_at = '2026-09-01', date = '2026-09-01', status = 'completed', payload = payload || '{"debtCharged": 1240000}' where id = 551`);
  await root(`insert into customer_debt_log (id, shop_id, customer_id, date, type, amount, quote_id) values (98, '${S}', 'C6', '2026-09-01', 'charge', 1240000, 551)`);
  await db.ask(`update customers set credit_limit = 900000 where id = 'C6'`, RUTH); await why('a limit up while a bill is past the hold', ['late_limit', 'Already late']);
  clock += 60e3; await db.ask(`update customers set credit_limit = 800000 where id = 'C6'`, RUTH); await why('a limit down: routine', null);
  clock += 60e3; await j(`open_day_again('${S}', '2026-10-20')`, ESTHER); await why('a day opened again', ['reopened', 'Opened again']);
  p2 = await j(`ow_cash_position('${S}', '2026-10-20')`);
  clock += 60e3; await j(`close_day('${S}', '2026-10-20', '{"cash": ${p2.cash.book - p2.withBuyer}, "momo": 0, "bank": ${p2.bank.book}}')`, ESTHER); await why('closed, and it agrees: routine', null);
  clock += 60e3; await j(`ow_correct_payment('${S}', null, '902', p_date := '2026-10-20')`, ESTHER).then(() => t.check(false, 'a closed day took money'), () => t.check(true, 'a closed day still takes no money'));
  await j(`ow_correct_payment('${S}', null, '902', p_date := '2026-10-19')`, ESTHER); await why('money of a day not closed: routine', null);
  clock += 60e3; await j(`ow_correct_payment('${S}', null, '902', p_date := '2026-10-18')`, ESTHER);
  clock += 60e3; await j(`open_day_again('${S}', '2026-10-17')`, ESTHER); await j(`ow_correct_payment('${S}', null, '902', p_date := '2026-10-17')`, ESTHER);
  clock += 60e3; await j(`ow_correct_payment('${S}', null, '902', p_date := '2026-10-14')`, ESTHER); await why('money of a day closed once, opened to put it right', ['after_close', 'After the close']);
  clock += 60e3; await j(`merge_customers('${S}', 'C1', 'C4')`, RUTH); await why('two customers made one', ['rare', 'Merged']);
  clock += 60e3; await log(RUTH, 'customer.edit', 'Kato Construction: place changed', { ref: { table: 'customers', id: 'C1' } }); await why('an edit: routine', null);
  clock += 60e3; await j(`book_money('${S}', 'loan_in', 1200000, 'bank', null, '{"lender": "Centenary Bank", "months": 12}')`, ESTHER); await why('a loan', ['rare', 'Loan']);
  clock += 60e3; await j(`book_money('${S}', 'asset_bought', 300000, 'bank', null, '{"name": "Scale", "category": "Machine"}')`, ESTHER); await why('an asset', ['rare', 'Asset']);
  clock += 60e3; await j(`book_money('${S}', 'cost', 30000, 'cash', null, '{"category": "Fuel"}')`, ESTHER); await why('a cost like the others: routine', null);
  clock += 60e3; await j(`book_money('${S}', 'cost', 90000, 'cash', null, '{"category": "Repairs"}')`, ESTHER); await why('the largest cost in a month', ['largest', 'Largest this month']);
  clock += 60e3; await root(`set local session_replication_role = replica; update saved_quotes set amount_paid = 100000, payload = payload || '{"payments": [{"id": 1, "amount": 100000, "date": "2026-10-20"}]}' where id = 548`);
  await j(`void_invoice('${S}', 548, 'Wrong goods', false, 'deposit')`, RUTH); await why('money kept as a deposit', ['money_back', '100,000 kept as a deposit']);
  // Chat, and the older answer to a payment ask.
  clock += 60e3; await root(`insert into payment_asks (id, shop_id, cash_txn_id, customer_id, amount, what, asked_by, status) values ('${uid('f1')}', '${S}', 900, 'C1', 200000, 'amount', '${GRACE}', 'sent')`);
  await j(`decide_payment_ask('${uid('f1')}', 'declined')`, ESTHER);
  await one('N7: a payment kept as it was', 'Esther | Kept as it was | Kato Construction |  |  |  | 200000 |  | call');

  clock += 60e3; await root(`insert into wa_conversations (id, shop_id, wa_id, profile_name, owner_user_id) overriding system value values (1, '${S}', '256700000000', 'Lubowa Builders', '${GRACE}')`);
  await db.ask(`select set_config('request.jwt.claim.sub', '${RUTH}', true); select ow_chat_set_owner(c, '${FAITH}', 'moved', null) from wa_conversations c where id = 1`);
  same(say((await newest())[0]), 'Ruth | Chat moved | Lubowa Builders |  | Grace | Faith | 0 |  | call', 'T14: a chat moved, from whom to whom');
  clock += 60e3; const no2 = { ...change, state: 'declined' };
  await log(RUTH, 'agent.change', 'Answered Peter Sserwadda on Nansana Hardware', { amount: 510000, ref: so(560), after: { change: no2, cancel: null } });
  same([(await newest())[0].word, await j(`select what from decision_log order by at desc limit 1`)], ['Not yet', 'Answered Peter Sserwadda on Nansana Hardware: not yet'], 'T4: an agent told not yet');

  /* ==== 5. The team and the rules ==== */
  at('10-23', '09:00');
  await pushes();
  r = await j(`owner_set_task('${S}', 'manager', 'invoice.void', false, 'task-0001')`, JOSEPH);
  same([r.ok, await j(`has_task('${S}', 'invoice.void')`, RUTH)], [true, false], 'Void switched off: Ruth can’t');
  await pushed(['Joseph changed your jobs · Void · off for you → Ruth'], 'the role is told');
  same((await j(`owner_set_task('${S}', 'manager', 'invoice.void', false, 'task-0001')`, JOSEPH)).again, true, 'the same slide again');
  await j(`owner_set_task('${S}', 'manager', 'invoice.void', true)`, JOSEPH);
  await pushed(['Joseph changed your jobs · Void · on for you → Ruth'], 'and on again');
  same(await j(`has_task('${S}', 'invoice.void')`, RUTH), true, 'and Ruth can');
  await no(`select owner_set_task('${S}', 'manager', 'day.close', true)`, JOSEPH, '22023', 'a role is not given a job it does not have');
  await no(`select owner_set_task('${S}', 'manager', 'invoice.void', false)`, RUTH, '42501', 'nor does the Manager switch jobs');

  await j(`owner_set_preset('${S}', 'priceReview', '{"perDay": 8}', 'preset-0001')`, JOSEPH);
  await j(`owner_set_preset('${S}', 'priceReview', '{"perDay": 8}', 'preset-0001')`, JOSEPH);
  await j(`set_shop_preset('${S}', 'defaultMarkup', '{"wholesaleType": "percent", "wholesaleValue": 27}')`, JOSEPH);
  await j(`set_shop_preset('${S}', 'creditHold', '{"on": true, "days": 14}')`, JOSEPH);
  await pushed(['Joseph changed it · Prices a day · 8 → Moses', 'Joseph changed it · Shop\'s markup · 27% → Ruth', 'Joseph changed it · Hold credit after · 14 days → Ruth'], 'the owner’s numbers, told once to those who use them');
  const n0 = await j('select count(*) from decision_log');
  await j(`set_shop_preset('${S}', 'defaultMarkup', '{"wholesaleType": "percent", "wholesaleValue": 27}')`, JOSEPH);
  await j(`set_shop_preset('${S}', 'creditHold', '{"on": true, "days": 14}')`, JOSEPH);
  same([await pushes('%'), await j('select count(*) from decision_log') - n0], [[], 0], 'the same number again: nobody told, nothing logged');
  r = await j(`owner_set_goal('${S}', '2026-11-01', 110000000, 'goal-0001')`, JOSEPH);
  await j(`owner_set_goal('${S}', '2026-11-15', 110000000)`, JOSEPH);
  await pushed(['Joseph changed it · Shop\'s goal · November · 110,000,000 → Ruth'], 'the shop’s goal, and the same goal again tells nobody');
  await j(`owner_set_goal('${S}', '2026-11-01', 112000000)`, JOSEPH);
  same(await j(`select json_agg(json_build_array(status, body ->> 'aim', body ->> 'from', body ->> 'to', body -> 'checkpoints' -> -1 ->> 'value')) from manager_notes where kind = 'target' and not body ? 'who'`),
    [['closed', '110000000', '2026-11-01', '2026-11-30', '110000000'], ['open', '112000000', '2026-11-01', '2026-11-30', '112000000']], 'one goal a month is open');
  await no(`select owner_set_goal('${S}', '2026-09-01', 5)`, JOSEPH, '22023', 'a month that is over has no goal');
  await no(`select owner_set_goal('${S}', '2026-11-01', 5)`, RUTH, '42501', 'nor does Ruth set the shop’s');

  await pushes();
  const save = (x, key, as = JOSEPH) => j(`owner_save_person('${S}', ${js(x)}, ${lit(key)})`, as);
  r = await save({ name: 'Allan Mugisha', phone: '', role: 'sales', pay: 700000 }, 'person-0001');
  same([r.id, r.hired, (await save({ name: 'Allan Mugisha', role: 'sales', pay: 700000 }, 'person-0001')).id], ['ST001', true, 'ST001'], 'Allan is hired once');
  same(await j(`select json_build_array(name, role, pay_basis, pay_rate) from staff where id = 'ST001'`), ['Allan Mugisha', 'sales', 'monthly', 700000], 'on the team, paid by the month');
  await pushed([], 'and nobody is told');
  await save({ id: 'W8', pay: 650000 });
  await pushed(['Joseph changed it · Pay · Joy · 650,000 a month → Esther'], 'pay, to who runs the payroll');
  await save({ id: 'W9', off: true });
  same((await pushes()).sort(), ['Joseph changed it · Off today · Hassan → Hassan', 'Joseph changed it · Off today · Hassan → Ruth'], 'a day off, to the person and the Manager');
  await save({ id: 'W4', role: 'store' });
  same([(await pushes()).sort(), await j(`select role from shop_members where user_id = '${BRIAN}'`)], [['Joseph changed it · Role · Brian · Store → Brian', 'Joseph changed it · Role · Brian · Store → Ruth'], 'store'], 'a role: the login goes with them');
  same((await save({ id: 'W4', role: 'store', pay: 800000 })).changed, [], 'saved with nothing new: nothing written');
  await no(`select owner_save_person('${S}', '{"name": "", "role": "sales"}')`, JOSEPH, '22023', 'a name first');
  await no(`select owner_save_person('${S}', '{"id": "W8", "pay": 1}')`, RUTH, '42501', 'the Manager sets no pay');
  same((await read('10-23')).acts, [], 'none of it is an act: the owner’s own housekeeping');

  /* ==== 6. For good ==== */
  const check = (kind, id) => j(`delete_check('${S}', '${kind}', '${id}')`, JOSEPH);
  const gone = (kind, id, name, as = JOSEPH, key = null) => `select delete_for_good('${S}', '${kind}', '${id}', ${lit(name)}, ${lit(key)})`;
  let c = await check('customer', 'C5');
  same([c.name, c.ok, c.owes > 0, c.why.startsWith('Mukono Roofing owes ')], ['Mukono Roofing', false, true, true], 'a customer who owes is not deleted');
  await no(gone('customer', 'C5', 'Mukono Roofing'), JOSEPH, '22023', 'and trying is refused');
  c = await check('customer', 'C1');
  same([c.owes, c.why.startsWith('We hold ')], [await j(`select abs(ow_customer_balance('${S}', 'C1'))`), true], 'nor one whose deposit we hold');
  await root(`update customers set debt = 0 where id = 'C3'`);
  c = await check('customer', 'C3');
  same([c.ok, c.why], [false, '#0555 is still open'], 'nor one with an open order');
  same((await check('supplier', 'S1')).why, 'We owe Nakawa Cement Depot 680,000', 'a supplier we owe');
  same((await check('supplier', 'S4')).why, 'A trip to them is still open', 'one with a trip out');
  c = await check('product', 'P1');
  same([c.ok, c.why, c.checks[0]], [false, 'Some is on its way', { words: 'None on the shelf', sub: 'Some on its way', ok: false }], 'an item on its way');
  same([(await check('customer', 'C5')).checks[0].words, (await check('customer', 'C3')).checks[1]], ['Still owes', { words: '2 open orders', sub: '#0555, #0563', ok: false }], 'each thing looked at, in the canvas’s words');
  await root(`insert into customers (shop_id, id, name, phone, debt) values ('${S}', 'C9', 'Ggaba Stores 2', '', 0)`);
  await root(`insert into customer_debt_log (id, shop_id, customer_id, date, type, amount, quote_id) values (990001, '${S}', 'C9', '2026-10-01', 'charge', 10, 400)`);
  await root(`set local session_replication_role = replica; insert into saved_quotes (id, shop_id, client_name, status, invoiced, amount_paid, payload) overriding system value values (400, '${S}', 'Ggaba Stores 2', 'completed', true, 10, '{"customerId": "C9", "items": [{"productName": "Wall plugs", "qty": 1, "price": 5, "sellPrice": 10}]}')`);
  same(await check('customer', 'C9'), { name: 'Ggaba Stores 2', ok: true, why: null, owes: 0, goes: ['Name, phone and limit', '1 line of what they owed'], stays: ['1 past order'],
    checks: [{ words: 'Owes nothing', sub: 'We owe them nothing', ok: true }, { words: 'No open orders', sub: null, ok: true }], sees: [[FAITH, 'Faith'], [GRACE, 'Grace'], [ESTHER, 'Esther'], [RUTH, 'Ruth']].map(([id, name]) => ({ id, name })) }, 'one who owes nothing: what goes and what stays');
  await no(gone('customer', 'C9', 'Ggaba'), JOSEPH, '22023', 'a wrong name');
  await no(gone('customer', 'C9', 'Ggaba Stores 2'), RUTH, '42501', 'the Manager');
  await no(gone('customer', 'C9', 'Ggaba Stores 2'), ADMIN, '42501', 'and an admin are refused');
  r = await j(gone('customer', 'C9', 'Ggaba Stores 2', JOSEPH, 'gone-0001').replace('select ', ''), JOSEPH);
  same([r.ok, await j(`select count(*) from customers where id = 'C9'`), await j(`select count(*) from customer_debt_log where customer_id = 'C9'`), await j('select client_name from saved_quotes where id = 400')], [true, 0, 0, 'Ggaba Stores 2'], 'gone, with its lines; the past order keeps its name');
  same((await j(gone('customer', 'C9', 'Ggaba Stores 2', JOSEPH, 'gone-0001').replace('select ', ''), JOSEPH)).again, true, 'the same slide again');
  same(await j(`select json_build_array(what, task) from decision_log where task = 'delete.good'`), ['Deleted for good: Ggaba Stores 2, a customer', 'delete.good'], 'and one line in the log, with no phone');
  await j(gone('supplier', 'S5', 'Katwe Fabricators').replace('select ', ''), JOSEPH);
  await root(`insert into products (shop_id, id, name) values ('${S}', 'P9', 'Door hinge')`);
  c = await check('product', 'P9');
  same([c.ok, c.owes, c.checks[0], c.sees.map((x) => x.name)], [true, null, { words: 'None on the shelf', sub: 'None on its way', ok: true }, ['Faith', 'Grace', 'Moses']], 'an item with none here or coming, and who will not find it');
  await j(gone('product', 'P9', 'Door hinge').replace('select ', ''), JOSEPH);
  same([await j(`select count(*) from suppliers where id = 'S5'`), await j(`select count(*) from products where id = 'P9'`)], [0, 0], 'a supplier and an item too');

  /* ==== 7. Lines from before 0203, and a log that fails ==== */
  await root(`set local session_replication_role = replica; insert into decision_log (shop_id, by, by_name, role, task, what, amount, ref, before, after, at) values
    ('${S}', '${RUTH}', 'Ruth Nakato', 'manager', 'invoice.void', 'Voided order #0520 for Kato Construction', null, '{"table": "saved_quotes", "id": 520}', '{"voided": false}', '{"voided": true}', '2026-10-10T08:00:00Z'),
    ('${S}', '${RUTH}', 'Ruth Nakato', 'manager', 'invoice.void', 'Voided #0520 for Kato Construction with 50000 paid: to refund', 50000, '{"table": "saved_quotes", "id": 520}', '{"voided": false}', '{"voided": true, "voidMoney": {"amount": 50000, "choice": "refund"}}', '2026-10-10T08:00:00Z'),
    ('${S}', '${RUTH}', 'Ruth Nakato', 'manager', 'invoice.make', 'Invoiced INV-0521 for Kato Construction', 90000, '{"table": "saved_quotes", "id": 521}', null, null, '2026-10-10T08:00:00Z')`);
  same((await acts('10-10')).map((a) => [a.word, a.lines.length, a.why && a.why.words]).sort(), [['Billed', 0, null], ['Voided', 1, '50,000 to refund']], 'old lines are grouped by person, moment and order, and read as they are');
  same(await j(`select count(*) from decision_log where act_id is null`), 3, 'nothing already in the log is rewritten');
  await root(`alter table decision_log add constraint log_is_broken check (what !~ 'Credit for') not valid`);
  await db.ask(`update customers set credit_limit = 111 where id = 'C5'`, JOSEPH);
  same(await j(`select credit_limit from customers where id = 'C5'`), 111, 'a line that can’t be written stops nothing');

  db.end();
  D.drop(conn, DB);
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); D.drop(conn, DB); process.exit(1); });
