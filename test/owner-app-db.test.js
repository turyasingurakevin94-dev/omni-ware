#!/usr/bin/env node
'use strict';
/*
 * The Owner app's own real-books source (src/core/owner/supabase) on a database holding every migration (0203 last), as
 * test/accounts-day-db.test.js does it for Accounts. The app had met only its demo, and 0203 only its own test: here
 * the app reads, says each thing it can say, and reads again. After every write four things are held together: the
 * figure on the screen, the row, the log's line, and the push with its words, against what `tells()` promised on the
 * phone (src/core/owner/words.ts). Then an admin, a manager at the door, and the same app on a database without 0203
 * (docs/spec/04-screens-owner-data.md §8).
 *
 * The logins are held to their rights: test/_accounts-day-db.js says how. The shop is test/fixtures/owner-day-shop.sql.
 *
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/owner-app-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { ROOT, createReporter } = require('./_extract');

const t = createReporter('The Owner app on a real database (0203)');
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so the app is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const D = require('./_accounts-day-db');
const { lit } = D;
const C = (p) => require(path.join(ROOT, 'src/core', p));
const { ownerSupabase } = C('owner/supabase/index.ts');
const flat = (x) => JSON.stringify(x, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v));
const same = (got, want, msg) => { const a = flat(got), b = flat(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };
const OLD = `ow_owner_app_old_${process.pid}`, NEW = `ow_owner_app_${process.pid}`, S = '11111111-1111-1111-1111-111111111111';
const uid = (k) => `00000000-0000-0000-0000-0000000000${k}`;
const WHO = { JOSEPH: '0a', RUTH: '0b', GRACE: '0c', ADMIN: '0d', MUSA: '0e', ESTHER: '0f', DENIS: '10', MOSES: '11', BRIAN: '13', FAITH: '14', HASSAN: '15' };
Object.keys(WHO).forEach((k) => { WHO[k] = uid(WHO[k]); });
let clock = 0, shop = null;
const at = (day, hm) => { clock = Date.parse(`2026-${day}T${hm}:00+03:00`); };
at('10-16', '08:00');
Date.now = () => clock;

const here = (...p) => path.join(__dirname, ...p);
const FIXTURE = fs.readFileSync(here('fixtures', 'owner-day-shop.sql'), 'utf8');

/** A shop on one of the two databases, and the app over it. */
async function open(name) {
  const db = D.session(conn, name), sb = D.client(db, Object.fromEntries(Object.values(WHO).map((id) => [id, `u${id.slice(-2)}@sample.test`])));
  const root = (sql) => db.ask(sql);
  const j = async (sql, as) => { const x = await db.ask(`select to_json((${sql}))`, as); return x === '' ? null : JSON.parse(x); };
  const js = (x) => (x == null ? 'null' : `${lit(JSON.stringify(x))}::jsonb`);
  /** A line a phone writes itself, as the Manager's app does (src/core/manager/supabase/write.ts). */
  const log = (as, task, what, { amount = null, ref, before, after } = {}) => db.ask(`insert into decision_log (shop_id, by, by_name, role, task, what, amount, ref, before, after)
    select '${S}', auth.uid(), 'x', m.role, ${lit(task)}, ${lit(what)}, ${amount === null ? 'null' : amount}, ${js(ref)}, ${js(before)}, ${js(after)} from shop_members m where m.user_id = auth.uid()`, as);
  await root(FIXTURE);
  sb.functions = { asked: [], answer: { data: null, error: null }, invoke: async (fn, o) => { sb.functions.asked.push([fn, o.body]); return sb.functions.answer; } };
  // The app keeps the one client it made (src/core/supabase/client.ts): a second shop is put behind it.
  shop = sb;
  globalThis.window = { supabase: { createClient: () => new Proxy({}, { get: (_o, k) => shop[k] }) } };
  globalThis.location = { hostname: 'localhost' };
  const names = await j(`select json_object_agg(user_id, coalesce(ow_who(shop_id, user_id), display_name)) from shop_members`);
  let seen = 0;
  /** The pushes since the last look, as people get them. */
  const pushes = async () => {
    const l = await j(`select coalesce(json_agg(json_build_object('kind', o.kind, 'title', o.title, 'words', o.body, 'who', (select coalesce(json_agg(r.user_id), '[]') from ow_push_recipients(o.id) r)) order by o.id), '[]') from push_outbox o where o.id > ${seen}`);
    seen = await j('select coalesce(max(id), 0) from push_outbox');
    return l.map((p) => ({ ...p, who: p.who.map((x) => names[x]).sort() }));
  };
  return { db, sb, root, j, log, pushes, names, close: () => db.end() };
}

/** The day everybody but the owner has had, through the functions and lines their apps use. */
async function theDay({ db, j, log }) {
  const { RUTH, ESTHER, GRACE, MOSES } = WHO, so = (id, more) => ({ table: 'saved_quotes', id, ...more });
  const preset = (key, v) => j(`set_shop_preset('${S}', '${key}', ${lit(JSON.stringify(v))})`, RUTH);
  at('10-17', '08:20'); await j(`close_day('${S}', '2026-10-16', '{"cash": 2150000, "momo": 0, "bank": 5000000}')`, ESTHER);
  at('10-17', '08:30'); await j('ow_invoice_due_orders()');
  at('10-17', '09:41');
  await db.ask(`update customers set credit_limit = 1500000, terms_days = 14 where id = 'C6'`, RUTH);
  await db.ask(`update saved_quotes set payload = payload || '{"creditCheck": {"decision": "release"}}' where id = 551`, RUTH);
  await log(RUTH, 'credit.release', 'On credit: Nansana Hardware', { amount: 1240000, ref: so(551), after: { decision: 'release', limit: { limit: 1500000, days: 14 } } });
  at('10-17', '09:43'); await j(`raise_credit_note('${S}', 547, '[{"idx": 0, "qty": 3, "restock": true}]', 'One size too small')`, RUTH);
  at('10-17', '09:55'); await j(`cancel_order('${S}', 556, 'They will take it next month')`, RUTH);
  at('10-17', '09:58'); await j(`hold_restock_buy('${uid('b2')}', true)`, RUTH);
  at('10-17', '10:10'); await j(`book_money('${S}', 'cost', 40000, 'cash', null, '{"category": "Fuel"}')`, ESTHER);
  at('10-17', '11:20'); await j(`counter_sale('${S}', null, '{"client_name": "Kyaligonza & Sons", "payload": {"customerId": "C3", "counter": true, "items": [{"lineId": 1, "productId": "P1", "productName": "Cement 50 kg", "unit": "bag", "qty": 10, "price": 34000, "sellPrice": 40000, "supplierId": "__stock__"}]}}', 'cash', 400000)`, GRACE);
  at('10-17', '11:40'); await db.ask(`update customers set credit_limit = 3000000 where id = 'C2'`, RUTH);
  at('10-17', '14:20'); await j(`void_invoice('${S}', 545, 'Entered twice', false, 'refund')`, RUTH);
  at('10-17', '15:20'); await j(`set_product_markup('${S}', 'P1', '{"wholesaleMarkupType": "percent", "wholesaleMarkupValue": 20}')`, RUTH);
  at('10-17', '15:25'); await j(`set_product_markup('${S}', 'P4', '{"retailMarkupType": "percent", "retailMarkupValue": 35}')`, RUTH);
  at('10-17', '15:30'); await j(`set_person_goal('${S}', '${WHO.BRIAN}', 33000000, '2026-10-01', '2026-10-31')`, RUTH);
  at('10-17', '15:31'); await preset('creditHold', { on: true, days: 30 });
  at('10-17', '15:32'); await preset('defaultMarkup', { wholesaleType: 'percent', wholesaleValue: 27 });
  at('10-17', '15:33'); await preset('orderStageLimits', { draft: 120, awaiting_goods: 1440, preparing: 120, pending_delivery: 240 });
  at('10-17', '15:34'); await preset('orderStageLimits', { draft: 120, awaiting_goods: 1440, preparing: 180, pending_delivery: 240 });
  at('10-17', '15:35'); await j(`set_prices_per_day('${S}', 8)`, MOSES);
  at('10-17', '18:12');
  const p = await j(`ow_cash_position('${S}', '2026-10-17')`);
  await j(`close_day('${S}', '2026-10-17', '{"cash": ${p.cash.book - p.withBuyer - 5000}, "momo": ${p.momo.book}, "bank": ${p.bank.book}}')`, ESTHER);
  at('10-17', '18:30');
}

(async () => {
  same(D.build(conn, OLD, '0203'), [], 'every migration before 0203 is in');
  const psql = (...a) => { const r = spawnSync('psql', [...a, '-qAt', '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8' }); return r.status === 0 ? '' : r.stderr; };
  same([psql(conn, '-c', `create database ${NEW} template ${OLD}`), psql(`${conn} dbname=${NEW}`, '-f', here('..', 'supabase', 'migrations', '0203_owner_app.sql')), psql(`${conn} dbname=${NEW}`, '-f', here('..', 'supabase', 'migrations', '0204_owner_round_one.sql'))], ['', '', ''], 'and 0203 and 0204, on a copy of it');
  const kit = { t, same, S, WHO, uid, C, at, lit, theDay, open, ownerSupabase, later: (min = 1) => { clock += min * 60e3; }, now: () => clock };
  await require('./_owner-app-says')({ ...kit, NEW });
  await require('./_owner-app-old')({ ...kit, OLD });
  D.drop(conn, OLD); D.drop(conn, NEW);
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); D.drop(conn, OLD); D.drop(conn, NEW); process.exit(1); });
