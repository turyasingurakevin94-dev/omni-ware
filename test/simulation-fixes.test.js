#!/usr/bin/env node
'use strict';
/*
 * What a day of real orders through every app found (28 Dec 2026), so none of it comes back:
 *
 *   1. Signing out, or a login typed in the wrong app, signs out this device only.
 *   2. A Buyer with no staff row is refused before the shop's cash is asked for, not at the first supplier.
 *   3. A pickup is saved as a pickup, and the Store never sends it to the customer's address (0196).
 *   5. A new customer's order never takes a stranger's WhatsApp chat, and carries their name, not Walk-in.
 *   6. An order whose last answer is the Manager's price still leaves Checking: the Buyer sends the move, the server holds it.
 *   4. A new Sales build takes over once it is on the phone; a page left on the old one reloads itself.
 *
 * Run: node test/simulation-fixes.test.js
 *      OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/simulation-fixes.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const esbuild = require('esbuild');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('the order simulation of 28 Dec 2026');
t.eq = (got, want, say) => t.check(got === want, got === want ? say : `${say} · got ${JSON.stringify(got)}`);
const load = (code) => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ow-sim-')), 'm.cjs');
  esbuild.buildSync({ stdin: { contents: code, resolveDir: ROOT, loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', outfile: out, logLevel: 'silent' });
  return require(out);
};
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));

async function main() {
  /* ---- 1. sign out here only ---- */
  const calls = walk(path.join(ROOT, 'src')).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*\*/.test(l)).flatMap((l) => (l.match(/\.auth\.signOut\([^)]*\)|\bsignOutHere\(sb\(\)[^)]*\)/g) || []).map((c) => [path.relative(ROOT, f), c])));
  t.check(calls.length >= 6, `the apps' sign-outs were found (${calls.length})`);
  t.check(calls.every(([, c]) => /scope: 'local'|^signOutHere/.test(c)), `every one is this device's only${calls.filter(([, c]) => !/scope: 'local'|^signOutHere/.test(c)).map(([f]) => ' · not ' + f).join('')}`);

  /* ---- 2. no cash for a Buyer who cannot record a stop ---- */
  const T = load("export { askCash } from './src/core/buyer/supabase/trip.ts';");
  const raw = (staff) => ({ session: { userId: 'u-b' }, staff, trips: [], quotes: [], prices: [], restock: [], suppliers: [], handoffs: [], cancelAsked: new Set(), now: Date.now(), keep: { off: [], pay: {} } });
  const sb = new Proxy({}, { get() { throw new Error('a write was made'); } });
  const ask = (staff) => T.askCash(sb, { userId: 'u-b', shopId: 's', name: 'B' }, raw(staff)).then(() => 'sent', (e) => e.code || e.message);
  t.eq(await ask([]), 'nostaff', 'a login with no staff row cannot ask Accounts for cash, and nothing is written');
  t.eq(await ask([{ id: 'ST1', user_id: 'someone-else' }]), 'nostaff', 'somebody else\'s staff row does not count');
  t.eq(await ask([{ id: 'ST1', user_id: 'u-b' }]), 'nostops', 'with a staff row the ask goes on to the stops');
  const storeWrites = read('src/core/store/supabase/order.ts');
  t.check(/not on the team yet: the owner adds you/.test(storeWrites) && !/Ask Ruth/.test(storeWrites), 'the Store says it in the same words, and names nobody from the demo shop');

  /* ---- 3. a pickup is a pickup ---- */
  const O = load("export { orderPayload } from './src/core/orders.ts'; export { destinationOf, isPickup } from './src/core/store/yard.ts';");
  const draft = (deliverTo) => ({ customerId: 'C1', client: { name: 'Akello', phone: '' }, lines: [], charges: [], credit: null, deliverTo, chatId: null });
  const pay = (d) => O.orderPayload(draft(d), 'checking', 'u', Date.now()).deliverTo;
  t.eq(pay(null), '', 'Sales says a pickup is one');
  t.eq(pay('Ntinda'), 'Ntinda', 'and a delivery still says where');
  const customers = [{ id: 'C1', name: 'Akello', location: 'Industrial Area' }];
  const order = (deliverTo) => ({ customerId: 'C1', client: { name: 'Akello' }, deliverTo, deliveryMode: null, assignedDeliveryId: null, originAgentId: null, deliveryAddress: null });
  t.eq(O.isPickup(order(''), customers), true, 'the Store lets them collect, whatever address the customer has');
  t.eq(O.destinationOf(order('Ntinda'), customers), 'Ntinda', 'a delivery goes where Sales said');
  t.eq(O.destinationOf(order(null), customers), 'Industrial Area', 'an old order that says nothing keeps its old rule');
  t.check(/\| 0196 \| /.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0196');

  /* ---- 4. the newest build ---- */
  const sw = read('src/apps/sales/sw.ts');
  t.check(/Promise\.all\(__OW_FILES__\.map\(whole\)\)[\s\S]{0,200}await Promise\.all\(got[\s\S]{0,100}await sw\.skipWaiting\(\)/.test(sw), 'the worker takes over only after all its files are on the phone');
  const store = {}; let reloads = 0;
  global.window = { owSalesBuild: 'aaa' }; global.location = { pathname: '/sales.html', reload() { reloads += 1; } };
  global.sessionStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  const C = load("export { reloadOnce } from './src/core/chunks.ts';");
  const other = new Error('The orders file is from another build');
  C.reloadOnce('sales', other); C.reloadOnce('sales', other);
  t.eq(reloads, 1, 'a page on an old build reloads once, never in a loop');
  global.window.owSalesBuild = 'bbb'; C.reloadOnce('sales', other);
  t.eq(reloads, 2, 'and again when the next build comes the same day');
  C.reloadOnce('sales', new Error('The orders file did not load'));
  t.eq(reloads, 2, 'no signal is not another build');

  /* ---- 5. a new customer's order ---- */
  const D = load("export { theirChat } from './src/apps/sales/customers/data.ts';");
  const stranger = { id: 4, phone: '0750 000 001' }, theirs = { id: 5, phone: '+256 704 000 002' };
  t.eq(D.theirChat(null, stranger, '704000002'), null, 'the chat offered to fill from is not theirs when the number is another');
  t.eq(D.theirChat(null, theirs, '704000002'), theirs, 'it is theirs when the number is the chat\'s');
  t.eq(D.theirChat(stranger, stranger, '704000002'), stranger, 'opened from a chat, the order belongs to that chat');
  t.eq(D.theirChat(null, null, '704000002'), null, 'no chat, none');
  t.check(/theirChat\(fromChat, chat, phone\)/.test(read('src/apps/sales/customers/New.tsx')) && !/\.\.\.\(chat \?/.test(read('src/apps/sales/customers/New.tsx')), 'New customer hands over only that chat');
  t.check(/name: name\.trim\(\), phone:/.test(read('src/apps/sales/customers/New.tsx')) && /client: just/.test(read('src/apps/sales/sell/Order.tsx')), 'and their name, for the order made before the books come back');

  /* ---- 6. the Manager's price comes after the supplier's yes ---- */
  const B = load("export { setConfirm } from './src/core/buyer/supabase/order.ts';");
  const yes = (more, over = {}) => {
    const q = { id: 1, status: 'draft', supplierConfirms: { s1: { state: 'pending', askedAt: 1 } }, items: [{ lineId: 1, productId: 'p', variantIdx: null, qty: 20, price: 11000, supplierId: 's1', ...more }], ...over };
    B.setConfirm(q, 's1', 'confirmed', '', {}, { uid: 'u', now: 5, agents: [] });
    return q.status;
  };
  t.eq(yes({ priceBy: 'g', priceNote: 'nocost', sellPrice: null }), 'awaiting_goods', 'the supplier said yes, the price is still to come: the move is sent, for the server to hold');
  t.eq(yes({ sellPrice: 12500 }), 'awaiting_goods', 'nothing open: it moves, as before');
  t.eq(yes({ priceNote: 'nocost', sellPrice: null }), 'draft', 'a price open that the server does not judge stays held on the phone');
  t.eq(yes({ priceBy: 'g', sellPrice: 12500 }, { creditCheck: { decision: 'hold' } }), 'draft', 'the Manager\'s hold on credit still stops it');

  /* ---- 3 on a real database ---- */
  const conn = process.env.OW_PG;
  if (!conn) { console.log('skip   - OW_PG is not set, so 0196 is not run on a database'); return; }
  const db = 'ow_pickup_test';
  const run = (c, args, input) => spawnSync('psql', [c, '-qAt', '-v', 'ON_ERROR_STOP=1', ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
  run(conn, ['-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
  const on = (args, input) => run(`${conn} dbname=${db}`, args, input);
  t.eq(on([], read('test/fixtures/supabase-shim.sql')).status, 0, 'the Supabase stand-in applied');
  const files = fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /\.sql$/.test(f)).sort();
  const bad = files.find((f) => on(['-f', path.join(ROOT, 'supabase/migrations', f)]).status !== 0);
  t.check(!bad, `every migration applied${bad ? ' · failed ' + bad : ''}`);
  t.eq(on(['-f', path.join(ROOT, 'supabase/migrations/0196_a_pickup_says_so.sql')]).status, 0, '0196 runs twice');
  const r = on([], read('test/fixtures/place-order-scenario.sql'));
  t.eq(r.status, 0, `0180's own scenario still runs${(r.stderr || '').split('\n').filter((l) => /ERROR/.test(l)).join(' ').slice(0, 200)}`);
  const place = (extra) => {
    const x = on([], `set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
      create temp table _p as select (place_order('11111111-1111-1111-1111-111111111111', _row('${extra}')) ->> 'id')::bigint id;
      select coalesce('[' || (q.payload ->> 'deliverTo') || ']', 'nothing') from saved_quotes q join _p on _p.id = q.id;`);
    return x.stdout.trim() || x.stderr.trim();
  };
  t.eq(place('{"deliverTo":""}'), '[]', 'a pickup is saved saying so');
  t.eq(place('{"deliverTo":" Ntinda "}'), '[Ntinda]', 'a delivery is saved as before');
  t.eq(place('{}'), 'nothing', 'an app not updated yet is saved as before');
}

main().then(() => process.exit(t.done() ? 1 : 0), (e) => { console.error(e); process.exit(1); });
