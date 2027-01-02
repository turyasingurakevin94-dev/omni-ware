#!/usr/bin/env node
'use strict';
/*
 * The Buyer's side of the supplier app on a database holding every migration, with the real source
 * (src/core/buyer/supabase) as Denis's login: Ask in the app, 40 of 60 and a new price folded once from two phones,
 * Take it, the 20 bought elsewhere and put back, off on the trip, Ready, Not right put right.
 *
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/buyer-said-db.test.js
 */
const fs = require('fs');
const path = require('path');
const { ROOT, createReporter } = require('./_extract');

const t = createReporter('the Buyer and the supplier app, on a database');
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so this is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const D = require('./_accounts-day-db'), { lit } = D;
const { buyerSupabase } = require(path.join(ROOT, 'src/core/buyer/supabase/index.ts'));
const Said = require(path.join(ROOT, 'src/core/buyer/said.ts')), R = require(path.join(ROOT, 'src/core/buyer/rules.ts'));
const DB = `ow_buyer_said_${process.pid}`, S = '11111111-1111-1111-1111-111111111111';
const [ESTHER, DENIS] = ['0f', '10'].map((k) => `00000000-0000-0000-0000-0000000000${k}`);
let clock = 0;
const at = (hm) => { clock = Date.parse(`2026-10-17T${hm}:00+03:00`); };
Date.now = () => (clock += 1);
const kept = new Map();
globalThis.localStorage = { getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => { kept.set(k, String(v)); }, removeItem: (k) => { kept.delete(k); } };
const same = (got, want, msg) => { const a = JSON.stringify(got), b = JSON.stringify(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };
const why = async (p) => { try { await p; return 'ok'; } catch (e) { return e.message; } };

(async () => {
  at('09:05');
  same(D.build(conn, DB), [], 'every migration is in');
  const db = D.session(conn, DB), users = { [DENIS]: 'u10@sample.test', [ESTHER]: 'u0f@sample.test' }, sb = D.client(db, users);
  globalThis.window = { supabase: { createClient: () => sb } };
  globalThis.location = { hostname: 'localhost' };
  const root = (q) => db.ask(q), j = async (q) => { const x = await db.ask(`select to_json((${q}))`); return x === '' ? null : JSON.parse(x); };
  await root(fs.readFileSync(path.join(__dirname, 'fixtures', 'supplier-day-shop.sql'), 'utf8'));
  // Two orders of the shop's own, each with Namanve's sheets and ridge caps (the fixture's are an agent's).
  await root(`update saved_quotes set payload = payload - 'originAgentId' where shop_id = '${S}'`);
  await root(`insert into supplier_accounts (shop_id, supplier_id, phone, joined_at) values ('${S}', 'S1', '700000201', now()) on conflict do nothing`);
  await root(`insert into supplier_sessions (shop_id, supplier_id, token_hash, device_id, expires_at) values ('${S}', 'S1', 'h1', 'd1', now() + interval '30 days')`);
  await root(`insert into supplier_push_subscriptions (shop_id, supplier_id, platform, push_token, session_id) select '${S}', 'S1', 'android', 'tok-1', id from supplier_sessions where supplier_id = 'S1'`);
  sb.who.id = DENIS;
  const app = buyerSupabase(), phone2 = buyerSupabase();
  await app.session(); await phone2.session();
  const sup = (b, id) => b.suppliers.find((x) => x.id === id), items = () => j("select json_agg(json_build_array(id, (select json_agg(json_build_array(i ->> 'lineId', (i ->> 'qty')::numeric, i ->> 'supplierId') order by n) from jsonb_array_elements(payload -> 'items') with ordinality z(i, n))) order by id) from saved_quotes where id in (88550, 88551)");
  const total = () => j("select sum((i ->> 'qty')::numeric * (i ->> 'sellPrice')::numeric) from saved_quotes, jsonb_array_elements(payload -> 'items') i where id in (88550, 88551)");
  const pushes = (k) => j(`select coalesce(json_agg(title order by id), '[]') from push_outbox where kind = '${k}' and to_supplier = 'S1'`);
  let b = await app.books();
  same([sup(b, 'S1').inApp, sup(b, 'S5').inApp], [true, false], 'Namanve is in the app with its pushes on');

  await app.ask('S1', 'app');
  same([await j("select payload -> 'supplierConfirms' -> 'S1' ->> 'askedHow' from saved_quotes where id = 88551"), (await pushes('supplier.ask')).length], ['app', 1], 'Ask goes to their app: one push');
  same(R.lineRefs(await app.books()).filter((r) => r.line.supplierId === 'S1').map((r) => r.state).join(' '), 'asked asked asked asked', 'and every line of theirs reads Asked');

  at('09:17');
  let n = 0;
  const say = async (x) => { const r = await j(`supplier_say('${S}', 'S1', ${lit(JSON.stringify({ key: `buyer-said-${(n += 1)}`, ...x }))}::jsonb)`); if (!r.ok) t.check(false, `the supplier could not say it: ${JSON.stringify(r).slice(0, 200)}`); return r; };
  const day = async () => j(`supplier_day('${S}', 'S1')`), ask = (await day()).ask;
  const [SHEET, RIDGE] = ask.lines.map((l) => l.item.id), before = await total();
  await say({ kind: 'answer', ref: ask.ref, lines: [{ itemId: SHEET, have: 40, price: 38000 }, { itemId: RIDGE, have: 10, price: 27000 }] });
  at('09:20');
  await Promise.all([app.books(), phone2.books()]);
  b = await app.books(); await phone2.books();
  same(await items(), [[88550, [['1', 40, 'S1'], ['2', 6, 'S1'], ['3', 77, 'S2']]], [88551, [['1', 20, ''], ['2', 4, 'S1']]]], 'the oldest order is filled; the other order’s 20 wait, once, whatever the phones and reads');
  const rest = () => R.lineRefs(b).find((r) => Said.outBy(r.line));
  same([Said.shortOf(b, rest().line), Said.priceJobs(b).map((x) => [x.was, x.now, x.prices.length]), await total() === before], [{ have: 40, asked: 60 }, [[24000, 27000, 2]], true], '40 of 60; one new price over both orders; the clients pay what they did');
  same(await pushes('supplier.taken_off'), [], 'they are not told the 20 are off');

  const job = Said.priceJobs(b)[0];
  same(await why(app.takePrice('S1', job.prices.map((p) => ({ ...p, cost: 26000 })))), 'Namanve changed it. Look again', 'another price than theirs is refused');
  await app.takePrice('S1', job.prices); await app.takePrice('S1', job.prices);
  b = await app.books();
  same([Said.priceJobs(b).length, await j("select json_agg(json_build_array(payload -> 'supplierConfirms' -> 'S1' ->> 'state', (select max((i ->> 'price')::numeric) from jsonb_array_elements(payload -> 'items') i where i ->> 'productId' = 'P2')) order by id) from saved_quotes where id in (88550, 88551)")], [0, [['confirmed', 27000], ['confirmed', 27000]]], 'Take it, twice: the price on both orders, and they are confirmed');

  await app.otherSupplier(88551, '1', 'S2', 36777); await app.ask('S2', 'app');
  b = await app.books();
  t.check(!rest() && (await items())[1][1][0][2] === 'S2', 'the 20 are asked of another supplier');
  await app.putBack(88551, '1'); b = await app.books();
  same([Said.shortOf(b, rest().line), await total() === before], [{ have: 40, asked: 60 }, true], 'Undo: they wait again');

  /* ---- The trip ---- */
  at('11:30');
  for (const s of ['S2']) await app.answerYes(s);
  await app.askCash();
  const h = await j("select id from buyer_handoffs where kind = 'trip_cash' and status = 'open'"), amt = await j("select (payload ->> 'amount')::numeric from buyer_handoffs where kind = 'trip_cash' and status = 'open'");
  same(await why(app.setOff()), 'Waiting for Accounts to hand over the cash', 'no cash, no round');
  await app.askCash();
  same(await j("select json_agg(json_build_array(id, status)) from buyer_handoffs where kind = 'trip_cash'"), [[h, 'open']], 'the same ask sent again (its answer was lost) is the one Accounts has: not taken back, not asked twice');
  await db.ask(`update buyer_handoffs set status = 'done' where id = '${h}'`, ESTHER);
  at('11:45');
  await app.setOff(); await app.setOff(); await phone2.books(); await phone2.setOff();
  b = await app.books();
  const mine = () => b.trip.stops.find((x) => x.supplierId === 'S1');
  same([b.trip.state, b.trip.cash.amount === amt, await j("select json_agg(status) from collection_trips where supplier_id = 'S1'"), (await pushes('supplier.pickup')).length], ['on', true, ['collecting'], 1], 'off on the trip: the round is written once, and they hear he is coming');
  at('12:05');
  const pick = (await day()).pickup;
  await say({ kind: 'ready', pickupId: pick.id, lines: pick.lines.map((l) => ({ itemId: l.item.id, qty: l.item.id === SHEET ? 36 : l.asked })) });
  b = await app.books();
  same(mine().ready.items.map((i) => [i.have, i.asked]).sort(), [[36, 40], [5, 5], [6, 6]], 'Ready, on his stop, item by item (the order whose 20 still wait is not on the trip)');

  at('13:00');
  const counts = (s) => s.lines.map((l) => ({ orderId: l.orderId, key: l.key, got: b.orders.find((o) => o.id === l.orderId).lines.find((x) => x.key === l.key).name.startsWith('Iron') ? 36 : b.orders.find((o) => o.id === l.orderId).lines.find((x) => x.key === l.key).qty }));
  await app.stopDone('S1', counts(mine()), 36 * 38000 + 6 * 27000 + 5 * 8000);
  b = await app.books();
  const s2 = b.trip.stops.find((x) => x.supplierId === 'S2');
  await app.stopDone('S2', counts(s2), s2.planned);
  await app.handIn();
  at('14:10');
  const paid = await j("select pay ->> 'amount' from collection_trips where supplier_id = 'S1'");
  await say({ kind: 'question', about: 'pickup', id: pick.id, why: 'how_many' });
  b = await app.books();
  let q = b.questions[0];
  same([b.questions.length, q.shut, q.tripId, q.lines.map((l) => l.got).sort((x, y) => y - x)], [1, null, pick.id, [36, 6, 5]], 'Not right: how many, with the counts he typed');
  const fix = q.lines.map((l) => ({ orderId: l.orderId, key: l.key, got: l.got === 36 ? 38 : l.got }));
  await app.correctPickup(q.id, q.tripId, fix, 'key-correct-1'); await app.correctPickup(q.id, q.tripId, fix, 'key-correct-1');
  b = await app.books();
  same([b.questions.length, await j("select max((l ->> 'gotQty')::numeric) from collection_trips, jsonb_array_elements(lines) l where supplier_id = 'S1'"), await j("select pay ->> 'amount' from collection_trips where supplier_id = 'S1'")], [0, 38, paid], 'Correct to 38, once for one key; what was paid stays as it was paid');
  await say({ kind: 'question', about: 'payment', id: `trip:${pick.id}`, why: 'how_much' });
  b = await app.books(); [q] = b.questions;
  same(q && q.shut, 'money', 'a question about the money cannot be corrected here');
  await app.leaveQuestion(q.id); await app.leaveQuestion(q.id);
  same([(await app.books()).questions.length, await j('select status from supplier_questions order by id desc limit 1') !== 'open'], [0, true], 'Leave it: answered, twice is once');

  db.end(); D.drop(conn, DB);
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { t.check(false, e.stack); D.drop(conn, DB); t.done(); process.exit(1); });
