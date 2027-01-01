#!/usr/bin/env node
'use strict';
/*
 * A supplier's whole day on a database holding every migration (0199 last): the sample day of the approved canvas
 * (docs/canvas/supplier-agent/tools/day.py) through every hand-off of docs/audit/supplier/handover.md section 1. Each
 * step is written the way its app writes it, then: who was pushed and in what exact words, and what the supplier's one
 * read (supplier_day) says. The day also holds what a supplier must never get (docs/spec/04 S2): customers, their
 * phones, order numbers, selling prices, an agent and other suppliers. After every step, all of it is looked for in
 * the day and in every push to a supplier.
 *
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/supplier-day-db.test.js
 */
const fs = require('fs');
const path = require('path');
const { createReporter } = require('./_extract');

const t = createReporter('A supplier’s day on a real database (0199)');
const conn = process.env.OW_PG;
if (!conn) {
  console.log('skip   - OW_PG is not set, so the day is not run on a database (see the header of this file)');
  process.exit(t.done() ? 1 : 0);
}
const D = require('./_accounts-day-db');
const { lit } = D;
/** Keys in one order, so two objects that say the same compare the same. */
const flat = (x) => JSON.stringify(x, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v));
const same = (got, want, msg) => { const a = flat(got), b = flat(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };
const DB = `ow_supplier_day_${process.pid}`, S = '11111111-1111-1111-1111-111111111111', NAM = 'S1';
const uid = (k) => `00000000-0000-0000-0000-0000000000${k}`;
const [JOSEPH, RUTH, GRACE, MUSA, ESTHER, DENIS, MOSES] = ['0a', '0b', '0c', '0e', '0f', '10', '11'].map(uid);
const NAME = { [JOSEPH]: 'Joseph', [RUTH]: 'Ruth', [GRACE]: 'Grace', [MUSA]: 'Musa', [ESTHER]: 'Esther', [DENIS]: 'Denis', [MOSES]: 'Moses' };
let clock = 0;
const at = (day, hm) => { clock = Date.parse(`2026-${day}T${hm}:00+03:00`); };
at('10-10', '09:00');
Date.now = () => clock;

/*
 * types.ts, the app's own shapes, read as rules: every key supplier_day sends is a field of its interface with the right
 * kind of value, and every field that is not optional is there.
 */
const SHAPES = {}, ALIAS = {};
{
  const src = fs.readFileSync(path.join(__dirname, '..', 'src/core/supplier/types.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, n, body] of src.matchAll(/^export interface (\w+) \{([\s\S]*?)\}$/gm)) SHAPES[n] = body;
  for (const [, n, v] of src.matchAll(/^export type (\w+) = ('[^;\n]*);/gm)) ALIAS[n] = v;
}
const cut = (s, on) => { const out = []; let depth = 0, cur = ''; for (const c of s) { if ('{('.includes(c)) depth += 1; if ('})'.includes(c)) depth -= 1; if (!depth && on.includes(c)) { out.push(cur); cur = ''; } else cur += c; } return [...out, cur].map((x) => x.trim()).filter(Boolean); };
function misfit(v, type, at) {
  type = type.trim();
  const either = cut(type, '|');
  if (either.length > 1) { const bad = either.map((x) => misfit(v, x, at)); return bad.some((b) => !b.length) ? [] : bad.sort((a, b) => a.length - b.length || b.join().length - a.join().length)[0]; }
  if (type.endsWith('[]')) return Array.isArray(v) ? v.flatMap((x, i) => misfit(x, type.slice(0, -2), `${at}[${i}]`)) : [`${at} is no list`];
  if (ALIAS[type]) return misfit(v, ALIAS[type], at);
  if (type === 'null') return v === null ? [] : [`${at} is not null`];
  if (type.startsWith("'")) return `'${v}'` === type ? [] : [`${at}: ${v}`];
  if (['string', 'number', 'boolean'].includes(type)) return typeof v === type ? [] : [`${at} is ${v === null ? 'null' : typeof v}, not ${type}`];
  const body = SHAPES[type] || (type.startsWith('{') ? type.slice(1, -1) : null);
  if (body == null) return [`${at}: no such type ${type}`];
  if (!v || typeof v !== 'object' || Array.isArray(v)) return [`${at} is no object`];
  const fields = cut(body, ';\n').map((f) => /^(\w+)(\?)?: ([\s\S]+)$/.exec(f)), names = fields.map((f) => f[1]);
  return [...Object.keys(v).filter((k) => !names.includes(k)).map((k) => `${at}.${k} is not in ${SHAPES[type] ? type : 'types.ts'}`),
    ...fields.flatMap(([, k, may, ty]) => (k in v ? misfit(v[k], ty, `${at}.${k}`) : may ? [] : [`${at}.${k} is missing`]))];
}

/** What no supplier may be sent, whatever the key it hides under. */
const NEVER = ['Kato', 'Mukono Roofing', 'Lubowa', '555 30', '555301', '88550', '88551', '88552', '88540', '88560', '88561', '47111', '47,111', '31337', '39913', '11119', '121117', '33773', '36777', 'Nakawa', 'Cement', 'Sserwadda', 'C1', 'C2', 'C3',
  'gives a good price', 'sellPrice', 'customer', 'orderId'];

(async () => {
  same(D.build(conn, DB), [], 'every migration is in');
  const db = D.session(conn, DB);
  const root = (sql) => db.ask(sql);
  const j = async (sql, as) => { const x = await db.ask(`select to_json((${sql}))`, as); return x === '' ? null : JSON.parse(x); };
  const no = async (sql, as, code, msg) => { try { await db.ask(sql, as); t.check(false, `${msg}: it went through`); } catch (e) { t.check(e.code === code, e.code === code ? msg : `${msg}: got ${e.code} ${e.message}, wanted ${code}`); } };
  await root(fs.readFileSync(path.join(__dirname, 'fixtures', 'supplier-day-shop.sql'), 'utf8'));
  await root(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0199_supplier_app.sql'), 'utf8'));
  // 0199 run again puts its own three functions back: 0207 writes them again, and is run again after it (it too runs twice).
  await root(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0207_a_suppliers_price_says_its_size.sql'), 'utf8'));
  await root(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0228_new_items_are_a_new_order.sql'), 'utf8')); await root(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0228_new_items_are_a_new_order.sql'), 'utf8'));
  // 0220 changes two of them in place: run again after, and once more, when it must change nothing.
  for (let i = 0; i < 2; i++) for (const f of ['0220_an_offer_has_a_photo_and_sizes', '0223_an_offer_is_cheaper_for_more', '0224_an_offer_can_be_changed']) await root(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', `${f}.sql`), 'utf8'));
  t.check(true, '0199 runs a second time, on a shop with books');

  let seen = 0, shapes = 0;
  const clean = async (what, sup = NAM) => {
    const whole = await j(`supplier_day('${S}', '${sup}')`), off = misfit(whole, 'SupplierDay', 'day');
    if (off.length) { t.check(false, `${what}: the day is not the app's shape: ${off.slice(0, 6).join('; ')}`); shapes += 1; }
    const text = JSON.stringify(whole) + JSON.stringify(await j(`select coalesce(json_agg(json_build_object('title', title, 'body', body, 'ref', ref, 'actions', actions)), '[]') from push_outbox where to_supplier = '${sup}'`));
    const found = NEVER.filter((w) => text.includes(w));
    if (found.length) t.check(false, `${what}: the supplier was sent ${found.join(', ')}`);
    return found.length === 0;
  };
  let leaks = 0;
  /** The pushes since the last look: "Denis asks · 2 items → S1 [yes: Yes · all 2]". Nothing here names itself twice. */
  const pushed = async (want, msg) => {
    const rows = await j(`select coalesce(json_agg(json_build_object('id', o.id, 'kind', o.kind, 'w', o.title || case when o.body <> '' then ' · ' || o.body else '' end, 'sup', o.to_supplier, 'acts', o.actions,
      'who', (select coalesce(json_agg(r.user_id), '[]') from ow_push_recipients(o.id) r)) order by o.id), '[]') from push_outbox o where o.id > ${seen} and o.kind like 'supplier.%'`);
    seen = await j('select coalesce(max(id), 0) from push_outbox');
    const got = rows.map((r) => `${r.kind} | ${r.w} → ${r.sup || r.who.map((x) => NAME[x]).sort().join(', ')}${r.sup && r.acts ? ` [${r.acts.map((a) => `${a.id}: ${a.label}`).join(', ')}]` : ''}`);
    same(got, want, msg);
    if (!(await clean(msg))) leaks += 1;
  };
  const day = (sup = NAM) => j(`supplier_day('${S}', '${sup}')`);
  let nth = 0;
  const say = async (body, sup = NAM, key = `key-000${(nth += 1)}`) => j(`supplier_say('${S}', '${sup}', ${lit(JSON.stringify({ key, ...body }))}::jsonb)`);
  const sql = (as, text) => db.ask(text, as);
  const ms = () => clock;

  /* ---- The link: Moses invites, the supplier opens ---- */
  await no(`select invite_supplier('${S}', '${NAM}')`, GRACE, '42501', 'Grace, without supplier.edit, cannot invite');
  await no(`select invite_supplier('${S}', '${NAM}')`, DENIS, '42501', 'nor can Denis');
  await no(`select invite_supplier('${S}', 'S5')`, MOSES, '22023', 'one with no number on file is not invited');
  const inv = await j(`invite_supplier('${S}', '${NAM}')`, MOSES);
  t.check(/^[0-9a-f]{32}$/.test(inv.code) && inv.name === 'Namanve Sheets' && inv.phone === '256700000201', 'Moses, not an admin, gets a link code and the number to send it to');
  same(await j(`select count(*) from supplier_accounts where to_jsonb(supplier_accounts)::text like '%${inv.code}%'`), 0, 'only the code’s hash is kept');
  same(misfit(await j(`supplier_open_who('${inv.code}')`), 'Invite', 'invite'), [], 'the invite is the shape the app reads');
  same(await j(`supplier_open_who('${inv.code}')`), { name: 'Namanve Sheets', phoneMasked: '+256 7•• ••• •01', shop: 'Mukasa Hardware', by: { name: 'Moses', job: 'Sourcing' }, buyer: { name: 'Denis', job: 'Buyer' } }, 'the Open screen says whose it is, with the number hidden');
  same(await j("supplier_open_who('0123456789abcdef0123')"), null, 'a made-up code is nobody’s');
  await root(`update shop_members set role = 'buyer' where user_id = '${MOSES}'`);
  same('buyer' in (await j(`supplier_open_who('${inv.code}')`)), false, 'with two Buyers it names neither');
  await root(`update shop_members set role = 'sourcing' where user_id = '${MOSES}'`);
  const open = await j(`supplier_open('${inv.code}', 'phone-1')`);
  t.check(open.shopId === S && open.name === 'Namanve Sheets' && open.token.length === 64 && open.phone === '0700000201', 'the link opens the app');
  same(await j(`select json_build_object('n', count(*), 'plain', count(*) filter (where token_hash = '${open.token}'), 'days', max(expires_at::date) - ow_today()) from supplier_sessions where supplier_id = '${NAM}'`), { n: 1, plain: 0, days: 30 }, 'a 30-day session, its token kept only as a hash');
  same((await j(`supplier_open('${inv.code}', 'phone-2')`)).code, 'gone', 'the link is used once');
  same((await j(`supplier_open_who('${inv.code}')`)).old, true, 'and is said to be old');
  const again = await j(`new_supplier_pin('${S}', '${NAM}')`, MOSES);
  at('10-17', '09:00');
  same([(await j(`supplier_open('${again.code}', 'phone-2')`)).code, (await j(`supplier_open_who('${again.code}')`)).old], ['gone', true], 'a link is dead after 7 days');
  await pushed(['supplier.joined | Namanve Sheets · In the app → Moses'], 'Moses hears they are in the app, once');
  await root(`update supplier_accounts set pin_requested_at = now() where supplier_id = '${NAM}'`);
  await pushed(['supplier.pin.asked | Namanve Sheets · New PIN asked → Moses'], 'a new PIN asked for tells Moses');
  same((await j(`select json_agg(x) from suppliers_in_app('${S}') x where supplier_id = '${NAM}'`, DENIS))[0].pushes, false, 'the shop’s Ask knows a phone that takes no push yet');

  /* ---- Rights: the supplier's functions are the server's alone ---- */
  for (const f of [`supplier_day('${S}', '${NAM}')`, `supplier_say('${S}', '${NAM}', '{}')`, "supplier_open('x', 'y')", "supplier_open_who('x')", `ow_push_supplier('${S}', '${NAM}', 'k', 'w', '{}', null)`]) {
    await no(`select ${f}`, JOSEPH, '42501', `a login cannot call ${f.split('(')[0]}`);
    await no(`set local role anon; select ${f}`, null, '42501', `nor can a visitor`);
  }
  for (const tb of ['supplier_asks', 'supplier_push_subscriptions']) await no(`select * from ${tb}`, JOSEPH, '42501', `${tb} is the server’s alone`);
  same((await day('nobody')), null, 'a supplier not on file has no day');

  /* ---- 2207 on Sat 10 Oct, so its due day is a fortnight on ---- */
  at('10-10', '10:00');
  const b2207 = (await j(`record_bill('${S}', '{"supplierId": "S1", "number": "2207", "due": "2026-10-24", "lines": [{"productId": "P1", "variantIdx": 0, "name": "Iron sheet", "unit": "pc", "qty": 70, "price": 38000}]}', 'bill-key-1')`, ESTHER)).id;
  await pushed(['supplier.bill | Bill 2207 · 2,660,000 · due Sat 24 Oct → S1'], 'a bill Accounts records reaches the supplier');

  /* ---- Sat 17 Oct 09:05: Denis asks. One tap, two orders written one after the other ---- */
  const ask = async (orders, extra = '') => { const k = ms(); for (const o of orders) await sql(DENIS, `update saved_quotes set payload = jsonb_set(jsonb_set(payload, '{supplierConfirms}', coalesce(payload -> 'supplierConfirms', '{}')), '{supplierConfirms,${NAM}}', '{"state": "pending", "askedAt": ${k}, "askedHow": "app"${extra}}') where id = ${o}`); };
  at('10-17', '09:05');
  await ask([88550, 88551], ', "note": "Kato gives a good price"');
  await pushed(['supplier.ask | Denis asks · 2 items · 2,520,000 → S1 [yes: Yes · all 2]'], 'one Ask over two orders is one push, with the whole of it');
  // An order that came in after the Ask, with lines of theirs: not asked about yet.
  await sql(GRACE, "update saved_quotes set status = 'draft' where id = 88552");
  let d = await day();
  same(d.ask.lines.map((l) => [l.item.name, l.qty, l.price]), [['Iron sheet G28', 60, 38000], ['Ridge cap 3 m', 10, 24000]], 'the same item once, its quantities added; the line of the order not asked about is not there (S5)');
  same([d.ask.by, d.ask.again, d.me.name, d.shop], [{ job: 'Buyer', name: 'Denis' }, false, 'Namanve Sheets', { name: 'Mukasa Hardware', phone: '0700 000 111' }], 'who asks, and the shop’s line');
  same(await j("select ref from push_outbox where kind = 'supplier.ask' order by id desc limit 1"), { ref: d.ask.ref }, 'its button answers exactly the ask it was sent for (S10)');
  same(d.team, { Buyer: { job: 'Buyer', name: 'Denis' }, Sourcing: { job: 'Sourcing', name: 'Moses' }, Accounts: { job: 'Accounts', name: 'Esther' } }, 'who holds each job');
  await root("update suppliers set terms_days = null where id = 'S1'");
  const unsaid = 'pays' in (await day()).ask;
  await root("update suppliers set terms_days = 0 where id = 'S1'");
  const none = (await day()).ask.pays;
  await root("update suppliers set terms_days = 14 where id = 'S1'");
  same([d.ask.pays, none, unsaid], ['later', 'cash', false], 'how the shop pays, by their terms; left out when there are none on file');
  same((await day('S2')).ask, null, 'another supplier on the same order is not asked');

  /* ---- Short: the oldest order first; twice with one key is once ---- */
  const [G28, RIDGE] = d.ask.lines.map((l) => l.item.id);
  const answer = (have, price, ref = d.ask.ref) => ({ kind: 'answer', ref, lines: [{ itemId: G28, have, price: 38000 }, { itemId: RIDGE, have: 10, price }] });
  at('10-17', '09:12');
  same((await say(answer(45, 24000, 'old'))).code, 'changed', 'an ask that changed while they looked is refused');
  let r = await say(answer(45, 24000), NAM, 'key-short');
  t.check(r.ok === true && r.day.ask.answered.lines[0].have === 45 && r.day.ask.answered.canChange, 'the answer comes back in the day');
  await say(answer(45, 24000), NAM, 'key-short');
  await pushed(['supplier.answered | Namanve Sheets · Short · 45 of 60 Iron sheet G28 → Denis'], 'Short reaches Denis with its number (D2), once for one key');
  same(await j("select json_agg(json_build_array(order_id, state, (select json_agg((c ->> 'have')::int) from jsonb_array_elements(changes) c)) order by order_id) from supplier_answers"), [[88550, 'confirmed', null], [88551, 'short', [5, 4]]], 'the oldest order is filled first (S6)');
  same(await j("select payload -> 'supplierConfirms' -> 'S1' ->> 'state' from saved_quotes where id = 88550"), 'confirmed', 'a plain yes goes on the order as it is said (S4, 0219)');
  same(await j("select payload -> 'supplierConfirms' -> 'S1' ->> 'state' from saved_quotes where id = 88551"), 'pending', 'a short writes no order: the Buyer decides (S4)');

  /* ---- 09:17: answered again, all of it, one price new ---- */
  at('10-17', '09:17');
  d = await day();
  r = await say(answer(60, 27000));
  await pushed(['supplier.answered | Namanve Sheets · New price · Ridge cap 3 m 27,000 (24,000) → Denis', 'supplier.answered | Namanve Sheets · New price · Ridge cap 3 m 27,000 (24,000) → Moses'], 'the last answer stands: a new price reaches Denis, and Moses');
  same(r.day.waiting.filter((w) => w.kind === 'price').map((w) => [w.with.name, w.item.name, w.was, w.price]), [['Denis', 'Ridge cap 3 m', 24000, 27000]], 'and waits with Denis');
  same(await j("select json_agg(json_build_array(state) order by id) from (select * from supplier_answers order by id desc limit 2) x"), [['short'], ['short']], 'a new price is never a plain yes');
  same(await j('select json_build_array(date, confirmed_via) from prices where id = 301'), ['2026-10-17', 'supplier'], 'yes at the listed price dates that price today');
  same(await j('select retail from prices where id = 303'), 24000, 'the new one changes no price');

  /* ---- 10:11: Moses asks for an item the shop does not have ---- */
  at('10-17', '10:11');
  await sql(MOSES, `update sourcing_leads set status = 'looking', candidates = '[{"supplierId": "S1", "askedAt": "${new Date(clock).toISOString()}", "tiers": []}, {"supplierId": "S2", "askedAt": "${new Date(clock).toISOString()}", "tiers": [{"minQty": 1, "price": 36777}]}]' where id = 'SRC-1'`);
  await pushed(['supplier.item.ask | Moses asks · Valley flashing 3 m · 15 pcs → S1'], 'an item asked for; the one whose price is in already is not asked');
  same((await day()).itemAsks.map((x) => [x.item.name, x.qty, x.item.unit, x.by.name]), [['Valley flashing 3 m', 15, 'pcs', 'Moses']], 'it is in the day, with no customer');
  at('10-17', '10:25');
  r = await say({ kind: 'item', ref: 'SRC-1', price: 28000 });
  await pushed(['supplier.priced | Namanve Sheets · New price · Valley flashing 3 m 28,000 → Moses'], 'its price goes to Moses');
  same([r.day.itemAsks.length, r.day.waiting.some((w) => w.kind === 'item' && w.price === 28000)], [0, true], 'and waits with Moses');
  same(await j("select json_build_array(status, candidates -> 0 -> 'tiers' -> 0 -> 'price', candidates -> 1 ->> 'supplierId') from sourcing_leads where id = 'SRC-1'"), ['priced', 28000, 'S2'], 'on the search’s own row, the other supplier’s left alone');

  /* ---- 11:30: Denis does not take the ridge caps ---- */
  at('10-17', '11:30');
  const drop = (o) => sql(DENIS, `update saved_quotes set payload = jsonb_set(payload, '{items}', (select jsonb_agg(i) from jsonb_array_elements(payload -> 'items') i where i ->> 'productId' <> 'P2')) where id = ${o}`);
  await drop(88551); await drop(88550);
  await pushed(['supplier.ask.changed | Not needed · 4 of 10 Ridge cap 3 m → S1', 'supplier.ask.changed | Not needed · Ridge cap 3 m → S1'], 'what is not needed is said, and never more than is true');
  d = await day();
  same([d.ask.lines.length, d.ask.answered.lines.map((l) => l.have), d.notices[0].kind, d.notices[0].item.name], [1, [60], 'not_needed', 'Ridge cap 3 m'], 'the rest stays answered');

  /* ---- 11:45: set off. Then an answer is too late ---- */
  at('10-17', '11:45');
  const lines = [[88550, 40], [88551, 20]].map(([orderId, qty]) => ({ orderId, lineId: 1, productId: 'P1', variantIdx: 0, productName: 'Iron sheet', unit: 'pc', clientName: 'Kato Construction', qty, expectedPrice: 38000 }));
  await sql(DENIS, `insert into collection_trips (id, shop_id, supplier_id, status, assigned_worker_id, cash_given, assigned_at, accepted_at, lines) values ('TRIP-A-1', '${S}', '${NAM}', 'collecting', 'W5', 2300000, now(), now(), ${lit(JSON.stringify(lines))})`);
  await pushed(['supplier.pickup | Denis is coming · Iron sheet G28 60 → S1 [ready: Ready · 60]'], 'Denis is coming');
  same((await say(answer(60, 24000, d.ask.ref))), { code: 'moved', error: 'Denis has set off' }, 'after that an answer is refused in plain words');
  d = await day();
  same([d.ask, d.pickup.pays, d.pickup.lines.map((l) => [l.asked, l.ready]), !!d.pickup.steps.coming, d.pickup.steps.ready], [null, 'cash', [[60, null]], true, undefined], 'the day is a pickup now');

  /* ---- 12:05 Ready 56 · 13:40 collected and paid · 14:55 checked in ---- */
  at('10-17', '12:05');
  r = await say({ kind: 'ready', pickupId: 'TRIP-A-1', lines: [{ itemId: G28, qty: 56 }] });
  await pushed(['supplier.ready | Namanve Sheets · Ready · 56 of 60 → Denis'], 'Ready goes to the one who rides');
  same(r.day.pickup.lines[0].ready, 56, 'and stays on the pickup');
  at('10-17', '13:40');
  await sql(DENIS, `update collection_trips set status = 'collected', collected_at = now(), pay = '{"amount": 2128000}', lines = (select jsonb_agg(l || jsonb_build_object('gotQty', case when l ->> 'orderId' = '88550' then 40 else 16 end, 'gotPrice', 38000)) from jsonb_array_elements(lines) l) where id = 'TRIP-A-1'`);
  await pushed(['supplier.collected | Collected 56 · Paid 2,128,000 · Cash → S1'], 'collected and paid');
  same((await say({ kind: 'ready', pickupId: 'TRIP-A-1', lines: [{ itemId: G28, qty: 60 }] })).code, 'gone', 'Ready is too late once collected');
  at('10-17', '14:55');
  await sql(MUSA, `select receive_trip('${S}', 'TRIP-A-1', '[{"shop": 40}, {"shop": 16}]')`);
  await pushed(['supplier.checked_in | Checked in · 56 · agrees → S1'], 'checked in');
  d = await day();
  same([d.pickup.checkedBy.name, d.pickup.lines[0].checkedIn, d.pickup.paid.amount, d.done.map((x) => [x.item.name, x.qty, x.of, x.amount, x.how])], ['Musa', 56, 2128000, [['Iron sheet G28', 56, 60, 2128000, 'Cash']]], 'done, and still shown today');
  same(d.money.paid.filter((p) => p.id === 'trip:TRIP-A-1').map((p) => [p.amount, p.how, p.by.job]), [[2128000, 'Cash', 'Buyer']], 'the stall’s cash is in their money, once');

  /* ---- Not right, at the stall and in the yard: the Buyer's ---- */
  await say({ kind: 'question', about: 'payment', id: 'trip:TRIP-A-1', why: 'how_much' });
  await say({ kind: 'question', about: 'pickup', id: 'TRIP-A-1', why: 'how_many' });
  await say({ kind: 'question', about: 'pickup', id: 'TRIP-A-1', why: 'how_many' });
  await pushed(['supplier.question | Namanve Sheets · Not right · how much · paid 2,128,000 → Denis', 'supplier.question | Namanve Sheets · Not right · how many · 56 checked in → Denis'], 'a question on goods or stall cash is Denis’, asked once');
  const q = (about) => j(`select id from supplier_questions where status = 'open' and about = '${about}' order by id desc limit 1`);
  await no(`select answer_supplier_question(${await q('pickup')}, true, 57)`, ESTHER, '42501', 'Esther cannot answer Denis’ question');
  await j(`answer_supplier_question(${await q('pickup')}, true, 57)`, DENIS);
  await pushed(['supplier.question.decided | Corrected · Pickup · 57 → S1'], 'corrected');
  d = await day();
  same([d.pickup.question.answer, d.pickup.question.now], ['corrected', 57], 'the answer stands on the pickup');

  /* ---- An extra goes back ---- */
  await root(`insert into store_asks (shop_id, kind, ref, payload, asked_by) values ('${S}', 'extra', 'TRIP-A-1', '{"tripId": "TRIP-A-1", "supplierId": "S1", "name": "Ridge cap 3 m", "qty": 2, "unit": "pcs"}', '${MUSA}')`);
  await j("answer_store_ask((select id from store_asks where kind = 'extra'), 'declined', 'Lubowa would not take them')", RUTH);
  await pushed(['supplier.goes_back | Goes back to you · 2 pcs Ridge cap 3 m · next trip → S1'], 'an extra goes back');
  same((await day()).notices[0].kind, 'goes_back', 'and is in the day');

  /* ---- Denis asks another day; a pickup put off ---- */
  at('10-18', '08:00');
  await root(`update saved_quotes set status = 'draft', payload = payload #- '{supplierConfirms}' where id = 88552`);
  await ask([88552]);
  await pushed(['supplier.ask | Denis asks · 1 item · 40,000 → S1 [yes: Yes]'], 'one item');
  at('10-18', '08:10');
  await ask([88552]);
  await pushed(['supplier.ask | Denis asks again · 1 item → S1 [yes: Yes]'], 'asked again');
  d = await day();
  same(d.ask.again, true, 'and the ask says so');
  await say({ kind: 'answer', ref: d.ask.ref, lines: [{ itemId: 'P4', have: 0, price: 8000 }] });
  await say({ kind: 'answer', ref: d.ask.ref, lines: [{ itemId: 'P4', have: 5, price: 8000 }] });
  await pushed(['supplier.answered | Namanve Sheets · Out · Roofing nails 3 in → Denis', 'supplier.answered | Namanve Sheets · Yes · 5 Roofing nails 3 in → Denis'], 'Out, then Yes: the last one stands');
  await sql(DENIS, `insert into collection_trips (id, shop_id, supplier_id, status, assigned_worker_id, lines) values ('TRIP-B-1', '${S}', '${NAM}', 'collecting', 'W5', '[{"orderId": 88552, "lineId": 1, "productId": "P4", "productName": "Roofing nails 3 in", "unit": "kg", "qty": 5, "expectedPrice": 8000}]')`);
  await sql(DENIS, "update collection_trips set voided = true where id = 'TRIP-B-1'");
  await pushed(['supplier.pickup | Denis is coming · Roofing nails 3 in 5 → S1 [ready: Ready · 5]', 'supplier.pickup | Not today · Roofing nails 3 in 5 → S1'], 'a pickup put off');
  t.check((await day()).ask !== null, 'and the ask can be answered again');
  await sql(RUTH, `update saved_quotes set status = 'cancelled', payload = payload || '{"cancelledAt": 1}' where id = 88552`);
  await pushed(['supplier.ask.changed | Not needed · Roofing nails 3 in → S1'], 'an order called off is only "Not needed"');
  same((await say({ kind: 'answer', ref: d.ask.ref, lines: [] })).code, 'gone', 'an ask that is gone is refused');

  /* ---- Mon 19 Oct: Moses checks prices ---- */
  at('10-19', '09:15');
  await root("update prices set date = '2026-09-17' where id = 305");
  await sql(MOSES, 'update prices set last_asked_at = now() where id in (302, 304, 305)');
  await pushed(['supplier.prices.ask | Moses asks · 3 prices → S1 [same: All same]'], 'three prices asked in one push');
  d = await day();
  same(await j("select ref ->> 'ref' from push_outbox where kind = 'supplier.prices.ask' order by id desc limit 1"), d.priceAsk.ref, 'and the button is for these three');
  same([d.priceAsk.overDays, d.priceAsk.lines.map((l) => [l.item.name, l.price, l.age])], [30, [['Iron sheet G30', 29000, 34], ['Valley gutter 2.4 m', 41000, 36], ['Roofing nails 3 in', 8000, 32]]], 'with how old each is');
  const share = () => j(`select count(*) from prices where supplier_id = '${NAM}' and date = ow_today() and price_source in ('confirmed', 'purchase')`);
  at('10-19', '09:23');
  await say({ kind: 'prices', ref: d.priceAsk.ref, lines: [{ priceId: 302, price: 29000 }, { priceId: 304, price: 43000 }, { priceId: 305, price: 8000 }] });
  await pushed(['supplier.priced | Namanve Sheets · New price · Valley gutter 2.4 m 43,000 (41,000) → Moses'], 'one push for the lot');
  same([await share(), (await day()).priceAsk], [2, null], 'the two that are the same count to today’s share');
  const prop = () => j("select id from supplier_proposals where status = 'pending' order by id desc limit 1");
  same((await day()).prices.find((p) => p.priceId === 304).waiting, { price: 43000 }, 'the new one waits, the old price still shown');
  same((await day()).waiting.filter((w) => w.kind === 'price').map((w) => 'from' in w), [false], 'and with no number to start from when it is for any');
  await no(`select decide_supplier_price(${await prop()}, true)`, GRACE, '42501', 'Grace cannot decide a price');
  at('10-19', '09:38');
  await j(`decide_supplier_price(${await prop()}, true)`, MOSES);
  await pushed(['supplier.price.decided | Price saved · Valley gutter 2.4 m 43,000 → S1'], 'Moses saves it');
  same(await j('select json_build_array(retail, wholesale, tiers, date, price_source, confirmed_via) from prices where id = 304'), [43000, null, [{ price: 43000, minQty: 1 }], '2026-10-19', 'confirmed', 'supplier'], 'on the list, dated today');
  same([await share(), (await day()).prices.find((p) => p.priceId === 304).saved.was], [3, 41000], 'in the share, and "was 41,000" today');
  at('10-19', '10:00');
  await sql(MOSES, 'update prices set last_asked_at = now() where id in (302, 304, 305)');
  await say({ kind: 'prices', ref: (await day()).priceAsk.ref, lines: [302, 304, 305].map((priceId) => ({ priceId, price: { 302: 29000, 304: 43000, 305: 8000 }[priceId] })) });
  await pushed(['supplier.prices.ask | Moses asks · 3 prices → S1 [same: All same]', 'supplier.priced | Namanve Sheets · All same · 3 → Moses'], 'All same');

  /* ---- Prices they say themselves ---- */
  await say({ kind: 'price', priceId: 306, price: 17500, from: 20 });
  await pushed(['supplier.priced | Namanve Sheets · New price · Flashing 2.4 m 17,500 from 20 → Moses'], 'a price for many');
  await say({ kind: 'price', priceId: 306, price: 17400, from: 20 });
  same((await day()).waiting.filter((w) => w.kind === 'price').map((w) => [w.item.name, w.price, w.from ?? null]), [['Flashing 2.4 m', 17400, 20]], 'a price from so many waits with its number');
  same(await j("select count(*) from supplier_proposals where status = 'pending' and price_id = 306"), 1, 'said again, one waits');
  await j(`decide_supplier_price(${await prop()}, true)`, MOSES);
  same(await j('select json_build_array(retail, tiers) from prices where id = 306'), [18000, [{ price: 18000, minQty: 1 }, { price: 17400, minQty: 20 }]], 'saved beside the price for one');
  same((await day()).prices.find((p) => p.priceId === 306).from, { qty: 20, price: 17400 }, 'and shown');
  seen = await j('select max(id) from push_outbox');
  await say({ kind: 'stock', priceId: 307, out: true });
  same(await j('select json_build_array(out_of_stock, out_of_stock_since) from prices where id = 307'), [true, '2026-10-19'], 'Out is written at once');
  await say({ kind: 'stock', priceId: 307, out: false });
  await pushed(['supplier.priced | Namanve Sheets · Out · Gutter 4 in → Moses', 'supplier.priced | Namanve Sheets · Have it · Gutter 4 in → Moses'], 'Out, and Have it');
  same((await say({ kind: 'price', priceId: 308, price: 1 })).code, 'gone', 'another supplier’s price is not theirs to touch');
  await say({ kind: 'offer', name: 'Flashing 3 m', price: 21000 });
  await pushed(['supplier.priced | Namanve Sheets · Offers Flashing 3 m · 21,000 → Moses'], 'an offer');
  await j(`decide_supplier_price(${await prop()}, false)`, MOSES);
  await say({ kind: 'offer', name: 'Flashing 3 m', price: 21000 });
  await j(`decide_supplier_price(${await prop()}, true)`, MOSES);
  await say({ kind: 'price', priceId: 307, price: 33000 });
  await j(`decide_supplier_price(${await prop()}, false)`, MOSES);
  await sql(MOSES, "update sourcing_leads set status = 'listed' where id = 'SRC-1'");
  await pushed(['supplier.price.decided | Not listed · Flashing 3 m → S1', 'supplier.priced | Namanve Sheets · Offers Flashing 3 m · 21,000 → Moses', 'supplier.price.decided | Listed · Flashing 3 m 21,000 → S1', 'supplier.priced | Namanve Sheets · New price · Gutter 4 in 33,000 (32,000) → Moses',
    'supplier.price.decided | Old price kept · Gutter 4 in 32,000 → S1', 'supplier.price.decided | Listed · Valley flashing 3 m 28,000 → S1', 'supplier.price.decided | Listed · Valley flashing 3 m 36,777 → S2'], 'each decision is told, each supplier its own price only');
  same((await say({ kind: 'item', ref: 'SRC-1', price: 27000 })), { code: 'decided', error: 'Moses has decided' }, 'after that a price is too late');

  /* ---- The old page still works, in the new words ---- */
  at('10-19', '11:00');
  await root(`insert into supplier_proposals (shop_id, supplier_id, kind, price_id, product_id, payload) values ('${S}', '${NAM}', 'still', 302, 'P1', '{}'), ('${S}', '${NAM}', 'still', 305, 'P4', '{}')`);
  await root(`insert into supplier_answers (shop_id, order_id, supplier_id, state, terms, changes) values ('${S}', 88551, '${NAM}', 'short', 'x', '[{"lineId": "1", "have": 12}]')`);
  await pushed(['supplier.priced | Namanve Sheets · All same · 2 → Moses', 'supplier.answered | Namanve Sheets · Short · 12 of 20 Iron sheet G28 → Denis'], 'the old page’s answers say the same words, with no order number');

  /* ---- Money ---- */
  at('10-24', '10:00');
  d = await day();
  same([d.owed, d.money.bills.filter((b) => b.balance).map((b) => [b.no, b.due, b.balance, b.lines[0].qty])], [{ total: 2660000, late: 0, next: { day: '2026-10-24', amount: 2660000 } }, [['2207', '2026-10-24', 2660000, 70]]], 'what is owed, and when');
  same(d.money.commission, [{ month: '2026-09', amount: 45000 }], 'the month’s commission');
  await say({ kind: 'question', about: 'bill', id: String(b2207), why: 'how_many' });
  await pushed(['supplier.question | Namanve Sheets · Not right · Bill 2207 · how many → Esther'], 'a question on a bill is Esther’s');
  await j(`answer_supplier_question(${await q('bill')}, true, 2736000)`, ESTHER);
  await say({ kind: 'question', about: 'bill', id: String(b2207), why: 'price' });
  await j(`answer_supplier_question(${await q('bill')}, false)`, ESTHER);
  await pushed(['supplier.question.decided | Corrected · Bill 2207 · 2,736,000 → S1', 'supplier.question | Namanve Sheets · Not right · Bill 2207 · price → Esther', 'supplier.question.decided | Kept as it was · Bill 2207 · 2,660,000 → S1'], 'and she answers it');
  at('10-24', '10:20');
  await root(`insert into cash_txns (shop_id, date, type, category, amount, account) values ('${S}', '2026-10-24', 'receipt', 'Owner Investment', 9000000, 'bank'), ('${S}', '2026-10-24', 'receipt', 'Owner Investment', 9000000, 'momo')`);
  const paid = await j(`pay_bills('${S}', '[{"kind": "supplier", "id": ${b2207}, "account": "bank"}]', 'pay-key-1')`, ESTHER);
  await root(`update cash_txns set ref = 'FT26297841' where id = ${paid.lines[0].cashTxnIds[0]}`);
  await pushed(['supplier.paid | Paid 2,660,000 · Bank · Bill 2207 → S1'], 'paid, and from which account');
  d = await day();
  const p = d.money.paid[0];
  same([p.billNo, p.amount, p.how, p.txn, p.by, d.owed.total], ['2207', 2660000, 'Bank', 'FT26297841', { job: 'Accounts', name: 'Esther' }, 0], 'with the transaction’s number and who sent it (D22)');
  same(d.money.paid.slice(1).map((x) => [x.billNo, x.amount, x.how]), [[null, 2128000, 'Cash'], ['2191', 1900000, 'Bank'], ['2184', 1140000, 'Mobile']], 'and every one before it');
  same(d.money.months.slice(-2), [{ month: '2026-09', amount: 1140000 }, { month: '2026-10', amount: 6688000 }], 'by month');
  same(await j(`select ref ->> 'id' from push_outbox where kind = 'supplier.paid' order by id desc limit 1`), p.id, 'its push opens that payment');
  await say({ kind: 'question', about: 'payment', id: p.id, why: 'not_in_bank' });
  await pushed(['supplier.question | Namanve Sheets · Not right · not in the bank → Esther'], '"not in the bank" is Esther’s');

  /* ---- Owino: taken off the next bill ---- */
  await j(`record_bill('${S}', '{"supplierId": "S3", "owesUs": true, "lines": [{"productId": "P8", "name": "PVC pipe", "unit": "pc", "qty": 1, "price": 28000}]}', 'bill-key-2')`, ESTHER);
  const b118 = (await j(`record_bill('${S}', '{"supplierId": "S3", "number": "118", "due": "2026-10-31", "lines": [{"productId": "P8", "name": "PVC pipe", "unit": "pc", "qty": 16, "price": 28000}]}', 'bill-key-3')`, ESTHER)).id;
  await pushed(['supplier.bill | 28,000 taken off your next bill · 1 PVC pipe never came → S3', 'supplier.bill | Bill 118 · 420,000 · due Sat 31 Oct → S3'], 'what is taken off, and why (D20)');
  same((await day('S3')).money.bills.map((b) => [b.total, b.takenOff]), [[420000, { why: '1 PVC pipe never came', amount: 28000 }]], 'on the bill it came off');
  await say({ kind: 'question', about: 'bill', id: String(b118), why: 'taken_off' }, 'S3');
  await pushed(['supplier.question | Owino Plumbing · Not right · taken off 28,000 → Esther'], 'and it can be asked about');
  same((await say({ kind: 'question', about: 'bill', id: String(b2207), why: 'price' }, 'S3')).code, 'gone', 'another supplier’s bill cannot');

  /* ---- Katwe: goods left with the shop ---- */
  d = await day('S4');
  same([d.money.left.items.map((i) => [i.item.name, i.came, i.sold, i.price, i.since, i.countedOn, i.countedBy.name]), d.money.left.due, d.owed.total], [[['Wheelbarrow', 10, 4, 95000, '2026-09-01', '2026-10-15', 'Musa']], 380000, 380000], 'four sold, and in what is owed (D19)');
  await say({ kind: 'question', about: 'left', id: 'left', why: 'sold' }, 'S4');
  await j(`pay_bills('${S}', '[{"kind": "consignor", "id": "S4", "account": "momo"}]', 'pay-key-2')`, ESTHER);
  await pushed(['supplier.question | Katwe Fabricators · Not right · sold 4 → Esther', 'supplier.paid | Paid 380,000 · Mobile · 4 Wheelbarrow sold → S4'], 'and paid');
  d = await day('S4');
  same([d.money.left.due, d.money.left.how, d.money.left.items[0].sold, d.money.paid[0].what, d.owed.total], [0, 'Mobile', 0, 'Wheelbarrow · 4 sold', 0], 'nothing owed after');

  /* ---- What the review of 28 Dec found: Kiseka Steel, two orders, one item at two prices ---- */
  at('10-20', '09:00');
  const KIS = 'S5';
  await root(`update suppliers set phone = '0700 000 205', terms_days = 7 where id = '${KIS}'`);
  await root(`insert into supplier_accounts (shop_id, supplier_id, phone) values ('${S}', '${KIS}', '700000205')`);
  await root(`insert into prices (id, shop_id, product_id, supplier_id, unit, retail, tiers, date, price_source, pack_qty) values (320, '${S}', 'P3', '${KIS}', 'pc', 37000, '[{"minQty": 1, "price": 37000}]', '2026-09-01', 'manual', 0)`);
  const order = (id, qty, price) => root(`insert into saved_quotes (id, shop_id, client_name, date, status, payload) overriding system value values (${id}, '${S}', 'Kato Construction', '2026-10-20', 'draft', ${lit(JSON.stringify({ customerId: 'C1', items: [{ lineId: 1, productId: 'P3', variantIdx: null, productName: 'Valley gutter 2.4 m', unit: 'pc', qty, price, sellPrice: 47111, supplierId: KIS }] }))})`);
  const askK = async (...ids) => { const k = ms(); for (const o of ids) await sql(DENIS, `update saved_quotes set payload = jsonb_set(jsonb_set(payload, '{supplierConfirms}', coalesce(payload -> 'supplierConfirms', '{}')), '{supplierConfirms,${KIS}}', '{"state": "pending", "askedAt": ${k}, "askedHow": "app"}') where id = ${o}`); };
  await order(88560, 4, 38000); await order(88561, 6, 37000);
  await askK(88560, 88561);
  await pushed(['supplier.ask | Denis asks · 2 items · 374,000 → S5 [yes: Yes · all 2]'], 'one item at two prices is two lines, with their own total');
  let k5 = (await day(KIS)).ask;
  same(k5.lines.map((l) => [l.item.name, l.qty, l.price]), [['Valley gutter 2.4 m', 4, 38000], ['Valley gutter 2.4 m', 6, 37000]], 'each shown at its own price');
  same(await j("select ref ->> 'ref' from push_outbox where kind = 'supplier.ask' order by id desc limit 1"), k5.ref, 'and the push’s button still answers it');
  const said5 = async (lines) => (await say({ kind: 'answer', ref: k5.ref, lines }, KIS)).error || 'taken';
  const [LA, LB] = k5.lines.map((l) => l.item.id), full = [{ itemId: LA, have: 4, price: 38000 }, { itemId: LB, have: 6, price: 37000 }];
  for (const [lines, want, msg] of [[[], 'How many do you have?', 'no lines at all is no yes'], [[full[0]], 'How many do you have?', 'nor is a line left out'], [[full[0], { itemId: LB, price: 37000 }], 'How many do you have?', 'nor a count left out'],
    [[full[0], { ...full[1], have: 'six' }], 'How many do you have?', 'nor one we cannot read'], [[full[0], { ...full[1], have: 'NaN' }], 'How many do you have?', 'nor NaN'], [[full[0], { ...full[1], price: '37,000/=' }], 'Type the price', 'a price sent but unreadable is refused'],
    [[full[0], { ...full[1], price: 'NaN' }], 'Type the price', 'so is NaN'], [[full[0], { ...full[1], price: 'Infinity' }], 'Type the price', 'and Infinity'], [[full[0], { ...full[1], price: 1e12 }], 'Type the price', 'and one no item costs']]) same(await said5(lines), want, msg);
  same(await said5(full), 'taken', 'a plain Yes');
  same(await j(`select json_agg(json_build_array(order_id, state, changes) order by order_id) from supplier_answers where supplier_id = '${KIS}'`), [[88560, 'confirmed', []], [88561, 'confirmed', []]], 'raises neither order');
  same([(await day(KIS)).ask.answered.lines.map((l) => [l.itemId, l.have, l.price]), await j("select json_build_array(price_source, retail) from prices where id = 320")], [[[LA, 4, 38000], [LB, 6, 37000]], ['confirmed', 37000]], 'and what is recorded is what was shown');
  await pushed(['supplier.answered | Kiseka Steel · Yes · all 2 → Denis'], 'told to the Buyer as a yes');

  /* Figures nobody can use, on every other way to say one */
  for (const bad of ['NaN', 'Infinity', '-Infinity', '1e15', '0', 'x']) {
    same([(await say({ kind: 'price', priceId: 320, price: bad }, KIS)).error, (await say({ kind: 'offer', name: 'Angle bar', price: bad }, KIS)).error], ['Type the price', 'Item and price'], `${bad} is no price`);
  }
  same((await say({ kind: 'price', priceId: 320, price: 36000, from: 'NaN' }, KIS)).error, 'From how many?', 'nor is NaN a number to start from');
  await root(`update sourcing_leads set candidates = '[{"supplierId": "${KIS}", "askedAt": 1}]', voided = false, status = 'asked' where id = 'SRC-1'`);
  seen = await j('select max(id) from push_outbox');
  same((await say({ kind: 'item', ref: 'SRC-1', price: 'NaN' }, KIS)).error, 'Type the price', 'nor for an item asked');
  await say({ kind: 'item', ref: 'SRC-1', price: 21000 }, KIS);
  seen = await j('select max(id) from push_outbox');
  await sql(MOSES, "update sourcing_leads set voided = true, dropped_reason = 'Joined SRC-2' where id = 'SRC-1'");
  await pushed([], 'a search joined into another is not "Not listed"');

  /* Two trips for one order: only the one that took it gives it back */
  const trip = (id, status = 'collecting') => `insert into collection_trips (id, shop_id, supplier_id, status, assigned_worker_id, lines) values ('${id}', '${S}', '${KIS}', '${status}', 'W5', '[{"orderId": 88560, "lineId": 1, "productId": "P3", "productName": "Valley gutter 2.4 m", "unit": "pc", "qty": 4, "expectedPrice": 38000}, {"orderId": 88561, "lineId": 1, "productId": "P3", "productName": "Valley gutter 2.4 m", "unit": "pc", "qty": 6, "expectedPrice": 37000}]')`;
  const open5 = () => j(`select count(*) from supplier_asks where supplier_id = '${KIS}' and off_at is null`);
  await sql(DENIS, trip('TRIP-K-1'));
  k5 = (await day(KIS)).pickup;
  same(k5.lines.map((l) => [l.item.id, l.asked, l.price]), [[LA, 4, 38000], [LB, 6, 37000]], 'the pickup has the same two lines');
  await sql(DENIS, trip('TRIP-K-2'));
  await sql(DENIS, "update collection_trips set voided = true where id = 'TRIP-K-2'");
  same(await open5(), 0, 'voiding a second trip does not ask again what the first has');
  await sql(DENIS, trip('TRIP-K-3'));
  await sql(DENIS, "update collection_trips set voided = true where id = 'TRIP-K-1'");
  same(await open5(), 0, 'nor voiding the first while another has it');
  await sql(DENIS, "update collection_trips set voided = true where id = 'TRIP-K-3'");
  same(await open5(), 2, 'with no trip left it is open again');

  /* An answer while the trip is being written, and a trip while Ready is */
  const db2 = D.session(conn, DB), wait = (n) => new Promise((ok) => setTimeout(ok, n));
  k5 = (await day(KIS)).ask;
  const writing = db.ask(`${trip('TRIP-K-4')}; select pg_sleep(0.5)`, DENIS);
  await wait(200);
  const late = JSON.parse(await db2.ask(`select supplier_say('${S}', '${KIS}', ${lit(JSON.stringify({ kind: 'answer', key: 'key-race-1', ref: k5.ref, lines: full }))}::jsonb)`));
  await writing;
  same(late.code, 'moved', 'an answer sent while the trip is being saved waits for it, and is told they set off');
  const holding = db2.ask(`select pg_advisory_xact_lock(hashtext('ow:sup:${S}'), hashtext('${KIS}')), pg_sleep(2)`);
  await wait(200);
  const t0 = process.hrtime.bigint();
  await sql(DENIS, "update collection_trips set voided = true where id = 'TRIP-K-4'");
  const waited = Number(process.hrtime.bigint() - t0) / 1e6;
  t.check(waited < 1900, `the shop’s own write never waits long, nor fails (${Math.round(waited)} ms)`);
  await holding; db2.end();
  same(await open5(), 2, 'and it did its work');

  /* Old records with no real dates */
  await root(`insert into purchase_invoices (id, shop_id, date, payload) overriding system value values (780, '${S}', '2026-10-19', '{"supplierId": "${KIS}", "dueDate": "2026-13-45", "amountPaid": 3000, "items": [{"productId": "P3", "productName": "Valley gutter 2.4 m", "qty": 1, "price": 37000}], "payments": [{"date": "", "amount": 1000, "account": "cash"}, {"date": "2026-02-31", "amount": 1000, "account": "cash"}, {"amount": 1000, "account": "cash", "cashTxnId": "x"}]}')`);
  await root("update saved_quotes set payload = jsonb_set(payload, '{supplierConfirms,S5,askedAt}', '\"NaN\"') where id = 88561");
  let whole5 = null;
  try { whole5 = await day(KIS); } catch (e) { whole5 = { money: { paid: [e.message] } }; }
  same(whole5.money.paid.map((x) => x.day || x), ['2026-10-19', '2026-10-19', '2026-10-19'], 'a payment or a due date with no real day does not lose them the whole day');
  same(misfit(whole5, 'SupplierDay', 'day'), [], 'and it is still the app’s shape');

  /* A payment taken out and another put in its place */
  seen = await j('select max(id) from push_outbox');
  await root(`update purchase_invoices set payload = jsonb_set(payload, '{payments,0}', '{"date": "2026-10-20", "amount": 2500, "account": "bank"}') where id = 780`);
  await pushed(['supplier.paid | Paid 2,500 · Bank · Bill 0780 → S5'], 'a payment put in the place of another is told, and the ones there already are not');

  /* Sessions: ended or run out, that phone hears nothing */
  const phone = async (tok, ends) => { const id = Number(await root(`insert into supplier_sessions (shop_id, supplier_id, token_hash, device_id, expires_at) values ('${S}', '${KIS}', '${tok}', '${tok}', ${ends}) returning id`)); await root(`insert into supplier_push_subscriptions (shop_id, supplier_id, session_id, platform, push_token) values ('${S}', '${KIS}', ${id}, 'android', 'T-${tok}')`); return id; };
  const inApp = async () => (await j(`select json_agg(x) from suppliers_in_app('${S}') x where supplier_id = '${KIS}'`, DENIS))[0].pushes;
  await phone('old', "now() - interval '1 day'");
  same(await inApp(), false, 'a session that ran out is no phone to push to');
  const live = await phone('live', "now() + interval '1 day'");
  same([await inApp(), await j(`select json_agg(push_token) from supplier_phones('${S}', '${KIS}')`)], [true, ['T-live']], 'one that stands is');
  await no(`select * from supplier_phones('${S}', '${KIS}')`, JOSEPH, '42501', 'and no login can read the phones');
  await root(`update supplier_sessions set revoked_at = now() where id = ${live}`);
  same([await inApp(), await j(`select count(*) from supplier_push_subscriptions where session_id = ${live}`)], [false, 0], 'signed out by the shop, its pushes go too');

  /* Two records of one supplier made one */
  await root(`insert into suppliers (shop_id, id, name) values ('${S}', 'S6', 'Kiseka Steel Ltd')`);
  await root("update saved_quotes set payload = payload #- '{supplierConfirms}' where id in (88560, 88561)");
  at('10-20', '11:00');
  await askK(88560, 88561);
  seen = await j('select max(id) from push_outbox');
  let merged = 'merged';
  try { await j(`merge_suppliers('${S}', 'S6', '${KIS}')`, MOSES); } catch (e) { merged = e.message; }
  same(merged, 'merged', 'into a record with no sign-in of its own, sessions, answers and all');
  same([await j("select count(*) from supplier_sessions where supplier_id = 'S6'"), await j("select status from supplier_accounts where supplier_id = 'S6'")], [2, 'active'], 'which come with it');
  same(((await day('S6')).ask || { lines: [] }).lines.map((l) => [l.qty, l.price]), [[4, 38000], [6, 37000]], 'and what was asked of them is still asked');
  await pushed([], 'with nothing "not needed"');
  if (!(await clean('Kiseka at the end', 'S6'))) leaks += 1;

  /* ---- Privacy: every supplier's day and pushes, at the end too ---- */
  same(leaks, 0, 'after every step, no customer, order number, selling price, agent or other supplier reached them');
  d = await day('S3'); delete d.owed.late; d.money.bills[0].customerName = 'x'; d.team.Buyer.job = 'Agent';
  same(misfit(d, 'SupplierDay', 'day').sort(), ['day.money.bills[0].customerName is not in Bill', 'day.owed.late is missing', 'day.team.Buyer.job: Agent'], 'the shape check sees a wrong one');
  same(shapes, 0, 'and every day was the shape the app reads (src/core/supplier/types.ts), field by field');
  const others = await Promise.all(['S3', 'S4'].map((s) => clean('at the end', s)));
  same(others, [true, true], 'nor the others');
  const s2 = JSON.stringify(await day('S2'));
  t.check(!/Namanve|Iron sheet G30|28000|555 30|47111|88550/.test(s2), 'nor does Nakawa learn of Namanve');
  await root("update supplier_accounts set status = 'suspended' where supplier_id = 'S1'");
  seen = await j('select max(id) from push_outbox');
  at('10-24', '12:00');
  await sql(MOSES, 'update prices set last_asked_at = now() where id = 302');
  await pushed([], 'one who is stopped is sent nothing');
  t.check(!!(await say({ kind: 'stock', priceId: 307, out: true })).error, 'and says nothing');

  /* ---- 0207: a supplier's own price says its size and what it is for (Kevin, 30 Dec 2026) ---- */
  await root("update supplier_accounts set status = 'active' where supplier_id = 'S1'");
  at('10-26', '09:00');
  const asked = new Date(clock).toISOString(), lead = (id) => j(`select jsonb_build_object('status', status, 'attrs', variant_attrs, 'c', candidates) from sourcing_leads where id = '${id}'`);
  await root(`insert into sourcing_leads (id, shop_id, name, status, created_at, stage_entered_at, requests, candidates, variant_attrs) values
    ('SRC-7', '${S}', 'Ridge caps', 'looking', now(), 0, '[{"qty": 10, "unit": "Pcs"}]', '[{"supplierId": "S1", "askedAt": "${asked}", "tiers": []}]', '[{"name": "Colour", "values": ["Red", "Blue"]}]'),
    ('SRC-8', '${S}', 'Gate valve', 'looking', now(), 0, '[{"qty": 2}]', '[{"supplierId": "S1", "askedAt": "${asked}", "tiers": []}]', '[]'),
    ('SRC-9', '${S}', 'Crane filler', 'looking', now(), 0, '[{"qty": 4}]', '[{"supplierId": "S1", "askedAt": "${asked}", "tiers": []}]', '[]')`);
  same((await day()).itemAsks.filter((x) => /^SRC-[789]$/.test(x.ref)).map((x) => [x.ref, x.sizes]), [['SRC-7', ['Red', 'Blue']], ['SRC-8', []], ['SRC-9', []]], 'an item asked for says the sizes it comes in');
  // Blue by the bundle, and a green nobody asked for; no red.
  r = await say({ kind: 'item', ref: 'SRC-7', price: 6000, sizeKind: 'Colour', sizes: [{ size: ' blue ', price: 9000, unit: 'Pcs', packUnit: 'Bundle', packQty: 10, forPack: true }, { size: 'Green', price: 6000, unit: 'Pcs', packUnit: '', packQty: 0 }, { size: '', price: 5 }, { size: 'Black', price: 'NaN' }] });
  let got = await lead('SRC-7');
  same([r.error || null, got.status, got.attrs], [null, 'priced', [{ name: 'Colour', values: ['Red', 'Blue', 'Green'] }]], 'sizes said join the ask, new ones last; the ask is priced');
  same([got.c[0].variantOverrides, got.c[0].packOverrides.map((x) => x && [x.unit, x.packUnit, x.packQty]), got.c[0].tiers, got.c[0].unit, got.c[0].via], [[null, [{ minQty: 10, price: 9000 }], [{ minQty: 1, price: 6000 }]], [null, ['Pcs', 'Bundle', 10], ['Pcs', '', 0]], [], 'Pcs', 'supplier'], 'each size in its place with its own packing; a size they gave none for stays empty');
  same((await day()).itemAsks.some((x) => x.ref === 'SRC-7'), false, 'a price kept size by size is an answer: it is not asked again');
  // An ask with no sizes, answered with one: the size joins it.
  r = await say({ kind: 'item', ref: 'SRC-8', price: 12000, sizes: [{ size: '1/2 in', price: 12000, unit: 'Pcs', packUnit: 'Box', packQty: 12, forPack: true }] });
  got = await lead('SRC-8');
  same([got.attrs, got.c[0].variantOverrides, got.status], [[{ name: 'Size', values: ['1/2 in'] }], [[{ minQty: 12, price: 12000 }]], 'priced'], 'a size typed by the supplier names the kind Size');
  // One kind, by the carton: one figure with what it is for.
  r = await say({ kind: 'item', ref: 'SRC-9', price: 45000, unit: 'Tin', packUnit: 'Ctn', packQty: 4, forPack: true });
  got = await lead('SRC-9');
  same([got.c[0].tiers, got.c[0].unit, got.c[0].packUnit, got.c[0].packQty, got.attrs, 'variantOverrides' in got.c[0]], [[{ minQty: 4, price: 45000 }], 'Tin', 'Ctn', 4, [], false], 'an item of one kind keeps one price and its packing');
  same((await say({ kind: 'item', ref: 'SRC-9', sizes: [] })).error, 'Type the price', 'no price and no size is still refused');

  /* ---- 0220: what they offer has a photo, sizes and what each price is for (Kevin, 1 Jan 2027) ---- */
  const PIC = `https://x.supabase.co/storage/v1/object/public/product-images/${S}/offer-1a2b-3c.jpg`;
  const offered = (name) => j(`select payload from supplier_proposals where kind = 'new' and status = 'pending' and payload ->> 'name' = '${name}'`), waits = async (name) => (await day()).waiting.find((w) => w.kind === 'offer' && w.item.name === name);
  await say({ kind: 'offer', name: 'Garden hose', price: 1500, unit: 'Metre', packUnit: 'Roll', packQty: 30, forPack: true, typed: { price: 45000, unit: 'Roll' }, photo: PIC });
  got = await waits('Garden hose');
  same([got.price, got.item.unit, got.photo, 'sizes' in got], [45000, 'Roll', PIC, false], 'an offer waits with its photo and the price as they typed it');
  got = await offered('Garden hose');
  same([got.quote.tiers, got.quote.unit, got.quote.packUnit, got.quote.packQty, got.lines[0].price, 'attrs' in got], [[{ minQty: 30, price: 1500 }], 'Metre', 'Roll', 30, 1500, false], 'kept for one unit with its pack, as the price list keeps it');
  // Offered again in sizes, with no photo this time: one offer, the photo it had.
  await say({ kind: 'offer', name: 'garden  hose', price: 25000, sizeKind: 'Size', sizes: [{ size: '30 m', price: 45000, unit: 'Roll' }, { size: '15 m', price: 25000, unit: 'Roll' }, { size: '50 m' }], typed: { price: 25000, unit: 'Roll' } });
  got = await offered('garden hose');
  same([got.attrs, got.quote.variantOverrides.map((x) => x[0].price), got.lines.map((x) => x.label), got.photo], [[{ name: 'Size', values: ['30 m', '15 m'] }], [45000, 25000], ['15 m', '30 m'], PIC], 'said again in sizes: each has its price, one with none is dropped, the photo stays');
  got = await waits('garden hose');
  same([got.price, got.sizes, (await day()).waiting.filter((w) => w.kind === 'offer' && /hose/i.test(w.item.name)).length], [25000, 2, 1], 'it waits once, from its lowest price');
  /* ---- 0223: cheaper for more (Kevin, 1 Jan 2027) ---- */
  await say({ kind: 'offer', name: 'Binding wire', price: 1500, unit: 'Kg', packUnit: 'Roll', packQty: 30, forPack: true, more: [{ qty: 1500, price: 1300 }, { qty: 300, price: 1400 }, { qty: 600, price: 1600 }, { qty: 30, price: 100 }, { qty: 'x', price: 9 }], typed: { price: 45000, unit: 'Roll', more: [{ from: 50, price: 39000 }, { from: 10, price: 42000 }, { from: 20, price: 48000 }] } });
  got = await offered('Binding wire');
  same(got.quote.tiers, [{ minQty: 30, price: 1500 }, { minQty: 300, price: 1400 }, { minQty: 1500, price: 1300 }], 'cheaper for more: further tiers in order; one not cheaper, not for more or not a number is dropped');
  same((await waits('Binding wire')).more, [{ from: 10, price: 42000 }, { from: 50, price: 39000 }], 'it waits as they typed it');
  await say({ kind: 'offer', name: 'Binding wire', price: 1500, sizes: [{ size: 'Thick', price: 1500, unit: 'Kg', more: [{ qty: 50, price: 1400 }] }, { size: 'Thin', price: 1700, unit: 'Kg' }], typed: { price: 1500, unit: 'Kg' } });
  got = await offered('Binding wire');
  same([got.quote.variantOverrides, 'more' in got.typed], [[[{ minQty: 1, price: 1500 }, { minQty: 50, price: 1400 }], [{ minQty: 1, price: 1700 }]], false], 'a size has its own');
  same(await j("select has_function_privilege('authenticated', 'ow_sup_more(jsonb,numeric,numeric)', 'execute')"), false, 'only the database calls ow_sup_more');
  /* ---- 0224: changed or taken back while it waits (Kevin, 1 Jan 2027) ---- */
  await say({ kind: 'offer', name: 'Chisel', price: 8000, unit: 'Pcs', typed: { price: 8000, unit: 'Pcs' }, photo: PIC });
  got = await waits('Chisel'); const ref = Number(got.item.id.slice(6));
  same([got.edit.tiers, got.edit.unit], [[{ minQty: 1, price: 8000 }], 'Pcs'], 'a waiting offer says what it was, to open it again');
  await say({ kind: 'offer', ref, name: 'Wood chisel', price: 7500, unit: 'Pcs', typed: { price: 7500, unit: 'Pcs' } });
  got = await offered('Wood chisel');
  same([got.quote.tiers[0].price, got.photo, await offered('Chisel'), (await waits('Wood chisel')).item.id], [7500, PIC, null, `offer:${ref}`], 'changed: the same offer, its new name and price, the photo it had');
  await root(`insert into suppliers (shop_id, id, name, phone) values ('${S}', 'S99', 'Ndeeba Tools', '0700 000 299')`);
  await root(`insert into supplier_accounts (shop_id, supplier_id, phone) values ('${S}', 'S99', '700000299')`);
  same([(await say({ kind: 'offer', ref, name: 'Mine now', price: 1 }, 'S99')).code, (await offered('Wood chisel')).quote.tiers[0].price], ['gone', 7500], 'another supplier cannot change it');
  await say({ kind: 'offer', ref, name: 'Wood chisel', price: 0, out: true });
  same(await offered('Wood chisel'), null, 'taken back: it is gone');
  got = await say({ kind: 'offer', ref, name: 'Wood chisel', price: 7000 });
  same([got.code, /answered it already/.test(got.error), await offered('Wood chisel')], ['gone', true, null], 'one that is not waiting any more is not changed, nor offered again');
  for (const bad of ['https://elsewhere.example/a.jpg', PIC.replace(S, '22222222-2222-2222-2222-222222222222'), 'javascript:alert(1)']) {
    await say({ kind: 'offer', name: 'Trowel', price: 9000, photo: bad });
    same('photo' in (await offered('Trowel')), false, `a photo that is not the shop's own is dropped (${bad.slice(0, 30)})`);
  }
  same([(await say({ kind: 'offer', name: '', price: 1 })).error, (await say({ kind: 'offer', name: 'Trowel', sizes: [] })).error], ['Item and price', 'Item and price'], 'a name and a price are still needed');
  same(await j("select json_build_array(has_function_privilege('anon', 'ow_sup_offer(uuid,text,jsonb,numeric)', 'execute'), has_function_privilege('authenticated', 'ow_sup_offer(uuid,text,jsonb,numeric)', 'execute'))"), [false, false], 'only the database calls ow_sup_offer');

  /* ---- 0228: new items are a new order (Kevin, 1 Jan 2027) ---- */
  const item = (id, n, name, qty) => ({ lineId: n, productId: id, variantIdx: null, productName: name, unit: 'pc', qty, price: 1000, sellPrice: 11119, supplierId: 'S99' });
  const put = (id, items) => root(`insert into saved_quotes (id, shop_id, client_name, client_phone, date, status, payload) overriding system value values (${id}, '${S}', 'Lubowa Builders', '0700 555 303', '2026-10-17', 'draft', ${lit(JSON.stringify({ customerId: 'C3', items }))}::jsonb) on conflict (id) do update set payload = saved_quotes.payload || excluded.payload`);
  const askS = async (ids) => { clock += 60000; for (const o of ids) await sql(DENIS, `update saved_quotes set payload = jsonb_set(jsonb_set(payload, '{supplierConfirms}', coalesce(payload -> 'supplierConfirms', '{}')), '{supplierConfirms,S99}', '{"state": "pending", "askedAt": ${clock}, "askedHow": "app"}') where id = ${o}`); const x = await j(`supplier_day('${S}', 'S99')`); return [x.ask.again, x.ask.lines.length]; };
  const told = () => j("select title || ' ' || body from push_outbox where to_supplier = 'S99' and kind = 'supplier.ask' order by id desc limit 1");
  await put(88571, [item('P2', 1, 'Ridge cap 3 m', 6)]);
  same(await askS([88571]), [false, 1], 'asked once: new');
  await put(88572, [item('P4', 1, 'Roofing nails 3 in', 3)]);
  same([await askS([88571, 88572]), /asks again/.test(await told())], [[false, 2], false], 'another order joins the one not answered: still a new order, and the push says so');
  await put(88572, [item('P4', 1, 'Roofing nails 3 in', 3), item('P2', 2, 'Ridge cap 3 m', 1)]);
  same([await askS([88571, 88572]), /asks again/.test(await told())], [[false, 2], false], 'an item added to an order already asked: new');
  same([await askS([88571, 88572]), /asks again/.test(await told())], [[true, 2], true], 'nothing new: asked again');
  await put(88572, [item('P4', 1, 'Roofing nails 3 in', 2)]);
  same(await askS([88571, 88572]), [true, 2], 'fewer than before is not new');
  same(await j("select has_function_privilege('authenticated', 'ow_sup_grew(uuid,jsonb,text,jsonb)', 'execute')"), false, 'only the database calls ow_sup_grew');

  db.end(); D.drop(conn, DB);
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); D.drop(conn, DB); process.exit(1); });
