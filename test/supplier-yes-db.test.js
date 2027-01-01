#!/usr/bin/env node
'use strict';
/*
 * A supplier's plain yes moves the order on by itself (0219; Kevin, 1 Jan 2027), on a real database, and what it
 * writes is what the Buyer's own rule writes (src/core/buyer/supabase/order.ts): each order is worked both ways.
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/supplier-yes-db.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { read, createReporter } = require('./_extract');
const t = createReporter('A supplier\'s yes moves the order (0219)');
t.check(/\| 0219 \| /.test(read('docs/decision-rights.md')), 'docs/decision-rights.md reserves 0219');
const conn = process.env.OW_PG;
if (!conn) { console.log('skip   - OW_PG is not set'); process.exit(t.done() ? 1 : 0); }
const out = path.join(os.tmpdir(), 'ow-buyer-order.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core/buyer/supabase/order.ts')], bundle: true, platform: 'node', outfile: out });
const B = require(out);
const db = 'ow_supplier_yes_test', S = '11111111-1111-1111-1111-111111111111';
const psql = (args, input) => spawnSync('psql', [conn, ...args], { input, encoding: 'utf8' });
const onDb = (args, input) => spawnSync('psql', [`${conn} dbname=${db}`, ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
psql(['-qAt', '-c', `drop database if exists ${db}`, '-c', `create database ${db}`]);
onDb(['-qAt'], fs.readFileSync(path.join(__dirname, 'fixtures/supabase-shim.sql'), 'utf8'));
const dir = path.join(__dirname, '../supabase/migrations'), failed = [];
fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().concat('0219_a_suppliers_yes_moves_the_order.sql').forEach((f) => { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1', '-f', path.join(dir, f)]); if (r.status) failed.push(f + ' ' + r.stderr.split('\n')[0]); });
t.check(!failed.length, 'every migration applied, 0219 twice ' + failed.join('; '));
const lit = (x) => `'${(typeof x === 'string' ? x : JSON.stringify(x)).replace(/'/g, "''")}'`;
const run = (sql) => { const r = onDb(['-qAt', '-v', 'ON_ERROR_STOP=1'], sql); if (r.stderr && /ERROR/.test(r.stderr)) throw new Error(r.stderr.slice(0, 400)); return r.stdout.trim(); };
const AGENTS = [{ id: 'A1', payment_term: 'prepay' }, { id: 'A2', payment_term: 'pay_on_delivery' }];
run(`set session_replication_role = replica;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a','owner@x'),('00000000-0000-0000-0000-00000000000d','grace@x');
insert into shops(id, name, created_by) values ('${S}','Shop','00000000-0000-0000-0000-00000000000a');
insert into shop_members(shop_id,user_id,role,display_name) values ('${S}','00000000-0000-0000-0000-00000000000a','owner','Owner'),('${S}','00000000-0000-0000-0000-00000000000d','sales','Grace');
insert into app_settings(shop_id, presets) values ('${S}','{}') on conflict (shop_id) do update set presets = '{}';
insert into agents(id, shop_id, name, payment_term) values ('A1','${S}','Agent one','prepay'),('A2','${S}','Agent two','pay_on_delivery');
insert into suppliers(id, shop_id, name) values ('S1','${S}','One'),('S2','${S}','Two');
insert into supplier_accounts(shop_id, supplier_id, phone, status) values ('${S}','S1','700000001','active'),('${S}','S2','700000002','active');`);
const L = (x) => ({ lineId: 1, productId: 'P1', productName: 'Cement', qty: 2, price: 30000, sellPrice: 35000, supplierId: 'S1', ...x });
const both = [L(), L({ lineId: 2, productId: 'P2', supplierId: 'S2' })];
const yes2 = { supplierConfirms: { S2: { state: 'confirmed', at: 5, terms: 'P2::2:30000', by: 'u' } } };
// [what, payload, the answer, the stage it should be at]
const CASES = [
  ['one supplier, yes', { items: [L()] }, {}, 'awaiting_goods'],
  ['with a shelf line beside it', { items: [L(), L({ lineId: 2, productId: 'P2', supplierId: '__stock__' })] }, {}, 'awaiting_goods'],
  ['the other supplier has not answered', { items: both }, {}, 'draft'],
  ['the other supplier said yes before', { items: both, ...yes2 }, {}, 'awaiting_goods'],
  ['the other said yes to other lines', { items: [both[0], { ...both[1], qty: 9 }], ...yes2 }, {}, 'draft'],
  ['a line nobody is buying', { items: [L(), L({ lineId: 2, productId: 'P2', supplierId: '' })] }, {}, 'draft'],
  ['a line the customer waits for', { items: [L(), L({ lineId: 2, productId: 'P2', supplierId: '', clientWaits: true })] }, {}, 'awaiting_goods'],
  ['an agent who pays first', { items: [L()], originAgentId: 'A1' }, {}, 'draft'],
  ['an agent who has paid', { items: [L()], originAgentId: 'A1', agentPaymentStatus: 'paid' }, {}, 'awaiting_goods'],
  ['an agent who pays later', { items: [L()], originAgentId: 'A2' }, {}, 'awaiting_goods'],
  ['an agent who paid and asked to cancel', { items: [L()], originAgentId: 'A2', agentPaymentStatus: 'paid', agentCancel: { at: 1 } }, {}, 'draft'],
  ['an agent who asked for fewer', { items: [L()], originAgentId: 'A2', agentChange: { state: 'asked', lines: [{ lineId: 1, to: 1 }] } }, {}, 'draft'],
  ['a price that does not say who set it', { items: [L({ priceNote: 'under' })] }, {}, 'draft'],
  ['a fraction of a thing', { items: [L({ qty: 2.5, sellPrice: 35000.5 })], originAgentId: 'A2' }, {}, 'awaiting_goods'],
  ['an answer to older lines', { items: [L({ qty: 3 })] }, { terms: 'P1::2:30000' }, 'same'],
  ['short', { items: [L()] }, { state: 'short' }, 'same'],
  ['none', { items: [L()] }, { state: 'none' }, 'same'],
  ['the Buyer heard something newer', { items: [L()], supplierConfirms: { S1: { state: 'problem', at: 9e14 } } }, {}, 'same'],
];
const clean = (q) => JSON.stringify({ confirms: q.supplierConfirms, signed: q.shopConfirmedTerms || null, signedAt: !!q.shopConfirmedAt, log: (q.stageLog || []).map((x) => [x.status, !!x.auto]) },
  (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((x) => [x, v[x]])) : v));
CASES.forEach(([what, extra, ans, want], i) => {
  const id = 900 + i, payload = { takenBy: '00000000-0000-0000-0000-00000000000d', stageLog: [{ status: 'draft', at: 1 }], ...extra };
  const row = { id, status: 'draft', amount_paid: 0, payload };
  const terms = ans.terms || B.supplierTerms(B.quoteOf(row), 'S1'), state = ans.state || 'confirmed';
  run(`set session_replication_role = replica; insert into saved_quotes(id, shop_id, client_name, date, status, payload) overriding system value values (${id}, '${S}', 'Test', ow_today(), 'draft', ${lit(payload)});`);
  run(`insert into supplier_answers(shop_id, order_id, supplier_id, state, terms) values ('${S}', ${id}, 'S1', '${state}', ${lit(terms)});`);
  const got = JSON.parse(run(`select jsonb_build_object('status', status, 'p', payload, 'at', (select floor(extract(epoch from a.at) * 1000) from supplier_answers a where a.order_id = q.id)) from saved_quotes q where id = ${id}`));
  if (want === 'same') { t.check(got.status === 'draft' && clean(got.p) === clean(payload), `${what}: nothing moves, the Buyer decides`); return; }
  // The Buyer's own hand on the same order.
  const q = B.quoteOf(JSON.parse(JSON.stringify(row)));
  B.setConfirm(q, 'S1', 'confirmed', 'Said have all', { by: 'supplier', at: got.at, short: null }, { uid: 'u', now: Date.now(), agents: AGENTS });
  t.check(got.status === want && q.status === want, `${what}: ${want === 'draft' ? 'stays in Checking' : 'on to ' + want} (database ${got.status}, the Buyer's app ${q.status})`);
  t.check(clean(got.p) === clean(q), `${what}: the same order either way${clean(got.p) === clean(q) ? '' : `\n   db  ${clean(got.p)}\n   app ${clean(q)}`}`);
});
// A price the Manager decides: kept, with the move waiting for the answer.
run(`set session_replication_role = replica; insert into saved_quotes(id, shop_id, client_name, date, status, payload) overriding system value values (990, '${S}', 'Test', ow_today(), 'draft', ${lit({ takenBy: 'x', items: [L({ sellPrice: 30500, priceNote: 'under', priceBy: '00000000-0000-0000-0000-00000000000d' })] })});`);
run(`insert into supplier_answers(shop_id, order_id, supplier_id, state, terms) values ('${S}', 990, 'S1', 'confirmed', 'P1::2:30000');`);
t.check(run(`select status, payload -> 'gateHeldMove' ->> 'to', payload -> 'gateHeldMove' ->> 'why', payload -> 'gateHeldMove' ->> 'terms' = ow_gate_terms(payload) from saved_quotes where id = 990`) === 'draft|awaiting_goods|price|t', 'a price the Manager decides: the yes is kept and the move waits for the Manager');
// Once billed, voided or moved on, an old answer touches nothing.
run(`insert into supplier_answers(shop_id, order_id, supplier_id, state, terms) values ('${S}', 900, 'S1', 'confirmed', 'P1::2:30000');`);
t.check(run(`select status, jsonb_array_length(payload -> 'stageLog') from saved_quotes where id = 900`) === 'awaiting_goods|2', 'said again after it moved: nothing is written twice');
psql(['-qAt', '-c', `drop database if exists ${db}`]);
process.exit(t.done() ? 1 : 0);
