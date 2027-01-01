#!/usr/bin/env node
'use strict';
/*
 * The Manager's real books (src/core/manager/supabase): sample rows, shaped as the tables hold them
 * (the columns of docs/spec/04-screens-manager-data.md §1), are read through a fake Supabase
 * (test/_fake-supabase.js) and become ManagerBooks with one Ask per open decision, built from where
 * its asker wrote it; each answer makes the call §2's "New app" column names, with its args; an
 * "already" is a clash, a function 0184 brings is refused MG-0184.
 *
 * Run: node test/manager-supabase.test.js
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const { FakeDB } = require('./_fake-supabase');

const t = createReporter('manager supabase');
const { readSnapshot, readLive } = require(path.join(ROOT, 'src/core/manager/supabase/read.ts'));
const { booksOf, ctxOf } = require(path.join(ROOT, 'src/core/manager/supabase/rows.ts'));
const { managerWrites } = require(path.join(ROOT, 'src/core/manager/supabase/write.ts'));

const NOW = Date.parse('2026-10-17T06:40:00Z'); // 09:40 in Kampala
const MIN = 60000, H = 3600e3;
const iso = (ms) => new Date(ms).toISOString();
const SHOP = 'shop';
const S = { userId: 'u-ruth', shopId: SHOP, shopName: 'Mukasa Hardware', role: 'manager', name: 'Ruth Nakato', email: 'ruth@x', staffId: 'ruth' };

/* The fake has no .or(): the live filter's four ORs, as PostgREST reads them. */
function withOr(db) {
  const Q = Object.getPrototypeOf(db.client('x').from('x'));
  if (Q.or) return;
  const match = Q.match;
  Q.or = function or(expr) { this.ors = String(expr).split(',').map((p) => { const [c, op, ...v] = p.split('.'); return { c, op, v: v.join('.') }; }); return this; };
  Q.match = function m(r) {
    if (!match.call(this, r)) return false;
    if (!this.ors) return true;
    return this.ors.some((o) => {
      const v = r[o.c], w = o.v === 'true' ? true : o.v === 'false' ? false : o.v;
      return o.op === 'neq' ? v !== w : o.op === 'eq' ? !!v === w : o.op === 'gte' ? v != null && String(v) >= w : false;
    });
  };
}

const q = (id, status, payload, more = {}) => ({ shop_id: SHOP, id, status, invoiced: false, voided: false, amount_paid: 0, date: '2026-10-17', client_name: payload.client ? payload.client.name : 'Kato Construction', client_phone: null, qa: false, payload: { createdAt: iso(NOW - 3 * H), takenBy: 'u-grace', ...payload }, ...more });
const line = (productId, qty, price, sellPrice, more = {}) => ({ lineId: `${productId}-${qty}`, productId, variantIdx: null, productName: { p1: 'Cement 50 kg', p2: 'Iron sheet G28', p3: 'Wall plugs' }[productId], qty, unit: 'bag', price, sellPrice, supplierId: 's1', ...more });

function seed() {
  const rpcLog = [];
  const db = new FakeDB({ rpcs: {} });
  withOr(db);
  const tables = {
    staff: [
      { id: 'ruth', name: 'Ruth Nakato', user_id: 'u-ruth', role: 'manager' }, { id: 'grace', name: 'Grace Akello', user_id: 'u-grace', role: 'sales' },
      { id: 'musa', name: 'Musa Kiggundu', user_id: 'u-musa', role: 'store' }, { id: 'denis', name: 'Denis Okello', user_id: 'u-denis', role: 'buyer' },
      { id: 'ssali', name: 'Ssali', user_id: null, role: 'driver' }, { id: 'hassan', name: 'Hassan', user_id: null, role: 'driver', unavailable: true },
    ],
    shop_members: [
      { user_id: 'u-ruth', role: 'manager', display_name: 'Ruth Nakato' }, { user_id: 'u-grace', role: 'sales', display_name: 'Grace Akello' },
      { user_id: 'u-musa', role: 'store', display_name: 'Musa Kiggundu' }, { user_id: 'u-denis', role: 'buyer', display_name: 'Denis Okello' },
      { user_id: 'u-esther', role: 'accounts', display_name: 'Esther Auma' },
    ],
    products: [
      { id: 'p1', name: 'Cement 50 kg', wholesale_markup_type: 'percent', wholesale_markup_value: 25, variants: [] },
      { id: 'p2', name: 'Iron sheet G28', variants: [] }, { id: 'p3', name: 'Wall plugs', variants: [] },
    ],
    prices: [
      { id: 1, product_id: 'p1', variant_idx: null, supplier_id: 's1', wholesale: 34000, retail: null, unit: 'bag' },
      { id: 2, product_id: 'p2', variant_idx: null, supplier_id: 's1', wholesale: 38000, retail: 39000, unit: 'sht' },
      { id: 3, product_id: 'p3', variant_idx: null, supplier_id: 's1', wholesale: 1500, retail: 1600, unit: 'pack' },
    ],
    stock: [{ key: 'p1', qty: 26 }, { key: 'p3', qty: 10 }],
    stock_lots: [{ id: 1, key: 'p1', qty: 26, cost: 34000 }, { id: 2, key: 'p3', qty: 10, cost: 1500 }],
    app_settings: [{ presets: { defaultMarkup: { wholesaleType: 'percent', wholesaleValue: 20 }, creditHold: { days: 21 }, orderStageLimits: { draft: 120, preparing: 90 } } }],
    suppliers: [{ id: 's1', name: 'Owino' }],
    customers: [
      { id: 'kato', name: 'Kato Construction', phone: '0772418220', location: 'Ntinda', debt: 438000, credit_limit: 3000000, terms_days: 14 },
      { id: 'lubowa', name: 'Lubowa Builders', phone: '0701225640', debt: 662000, credit_limit: 1500000, terms_days: 21 },
      { id: 'ggaba', name: 'Ggaba Stores', phone: '0772418330', debt: 0, credit_limit: null, terms_days: null },
      { id: 'gaba', name: 'Gaba Stores', phone: '+256 772 418 330', debt: 0, credit_limit: null, terms_days: null },
    ],
    customer_debt_log: [
      { id: 1, customer_id: 'lubowa', date: '2026-09-01', type: 'charge', amount: 662000, quote_id: null, cash_txn_id: null, note: 'Opening' },
    ],
    saved_quotes: [
      q(538, 'completed', { customerId: 'kato', items: [line('p1', 10, 34000, 43800)] }, { invoiced: true, invoiced_at: '2026-10-13', invoiced_ts: iso(NOW - 4 * 24 * H) }),
      // D-3: the cost went up under a typed price (now under cost).
      q(552, 'draft', { customerId: 'kato', items: [line('p1', 1, 34000, 42500), line('p2', 10, 38000, 30000, { priceWas: 24000 })] }),
      // D-1: Grace's price under the shop's, tagged.
      q(555, 'draft', { client: { name: 'Lubowa Builders' }, customerId: 'lubowa', items: [line('p1', 1, 34000, 40000, { priceBy: 'u-grace', priceNote: 'under', priceAt: iso(NOW - 65 * MIN) })] }),
      // D-2: no cost, no price, untagged: the app spots it.
      q(562, 'draft', { client: { name: 'Walk-in' }, items: [line('p3', 5, 0, null)] }),
      // D-4: a counter sale, the customer at the counter.
      q(570, 'draft', { client: { name: 'Walk-in' }, counter: true, items: [line('p1', 2, 34000, 40000, { priceBy: 'u-grace', priceNote: 'under', priceAt: iso(NOW - 3 * MIN) })] }),
      // D-5: Kato would owe more than the limit.
      q(553, 'draft', { customerId: 'kato', items: [line('p1', 100, 34000, 42500)] }),
      // A credit hold already answered: no ask.
      q(557, 'draft', { customerId: 'kato', items: [line('p1', 100, 34000, 42500)], creditCheck: { decision: 'release', by: 'u-ruth', at: NOW - H } }),
      // D-7: the Store asks, Ssali's truck waiting.
      q(554, 'preparing', { client: { name: 'Ggaba Stores' }, customerId: 'ggaba', items: [line('p1', 10, 34000, 43000)], creditAsk: { at: iso(NOW - 25 * MIN), by: 'u-musa', byName: 'Musa', carrier: { name: 'Ssali' } } }),
      // D-12: packed short.
      q(550, 'preparing', { items: [line('p2', 40, 38000, 47500, { pickStatus: 'short', pickedQty: 36 })], pickingStatus: 'done', pickingDoneAt: NOW - 40 * MIN, assignedWorkerId: 'musa' }),
      // D-9: billed itself? under 1,000: held.
      q(561, 'completed', { items: [line('p3', 1, 0, 567)], deliveredAt: iso(NOW - 30 * H) }),
      // D-10: a line at 0 with no why.
      q(563, 'completed', { items: [line('p3', 2, 1500, 0)], deliveredAt: iso(NOW - 2 * H) }),
      // D-22: Peter asks for fewer.
      q(560, 'awaiting_goods', { client: { name: 'Mukono Roofing' }, originAgentName: 'Peter Sserwadda', items: [line('p1', 20, 34000, 42500)], agentChange: { at: iso(NOW - 35 * MIN), state: 'asked', lines: [{ productId: 'p1', variantIdx: null, to: 12 }] } }, { agent_id: 'ag1', amount_paid: 300000 }),
      q(547, 'completed', { client: { name: 'Lubowa Builders' }, customerId: 'lubowa', items: [line('p1', 20, 34000, 42500)] }, { invoiced: true, invoiced_ts: iso(NOW - 25 * 24 * H) }),
      q(545, 'completed', { customerId: 'kato', items: [line('p1', 8, 34000, 40000)], dupOkWith: [544] }, { invoiced: true, invoiced_ts: iso(NOW - 20 * H), amount_paid: 50000 }),
      q(556, 'draft', { client: { name: 'Nansana Hardware' }, items: [line('p1', 3, 34000, 42500)] }),
      // A test order: in no figure.
      q(900, 'draft', { items: [line('p1', 1, 34000, 1000)] }, { qa: true }),
    ],
    collection_trips: [
      { id: 'trip-1009', supplier_id: 's1', status: 'confirmed', assigned_worker_id: 'denis', voided: false, yard_checked_at: iso(NOW - 30 * MIN), yard_checked_by: 'u-musa', difference_accepted_at: null,
        lines: [{ productId: 'p1', productName: 'Cement 50 kg', qty: 20, gotQty: 20, yardQty: 20, expectedPrice: 34000, unit: 'bag' }, { productId: 'p2', productName: 'PVC pipe 4 in', qty: 12, gotQty: 12, yardQty: 11, expectedPrice: 28000, unit: 'pcs' }] },
      { id: 'trip-1008', supplier_id: 's1', status: 'confirmed', voided: false, yard_checked_at: iso(NOW - 3 * H), difference_accepted_at: iso(NOW - 2 * H), lines: [{ productId: 'p1', qty: 5, gotQty: 5, yardQty: 4 }] },
    ],
    buyer_handoffs: [{ id: 'bh-12', kind: 'yard_note', for_role: 'manager', status: 'open', ref: 'trip-1009', payload: { tripId: 'trip-1009', words: '12 went on the truck at Owino.' }, created_by: 'u-denis', created_at: iso(NOW - 29 * MIN) }],
    store_asks: [{ id: 'sa-9', kind: 'extra', status: 'sent', ref: 'trip-1009', asked_by: 'u-musa', asked_by_name: 'Musa', created_at: iso(NOW - 20 * MIN), payload: { tripId: 'trip-1009', supplierId: 's1', key: 'p1', productId: 'p1', variantIdx: null, name: 'Cement 50 kg', qty: 2, unit: 'bags', why: 'Extra on the truck' } },
      { id: 'sa-10', kind: 'extra', status: 'sent', ref: 'trip-1009', asked_by: 'u-musa', created_at: iso(NOW - 19 * MIN), payload: { tripId: 'trip-1009', supplierId: 's1', key: 'p3', productId: 'p3', variantIdx: null, name: 'Wall plugs', qty: 4, unit: 'pack', why: 'Extra on the truck' } }],
    stock_reports: [
      { id: 'sr-31', key: 'p1', product_id: 'p1', variant_idx: null, name: 'Cement 50 kg', qty: 3, why: 'damaged', note: 'Broken', reported_by: 'u-musa', status: 'sent', created_at: '2026-10-17T05:10:12Z', photo_path: 'p/31.jpg' },
      { id: 'sr-32', key: 'p3', product_id: 'p3', variant_idx: null, name: 'Wall plugs', qty: 1, why: 'lost', note: '', reported_by: 'u-musa', status: 'sent', created_at: '2026-10-17T05:10:40Z' },
      { id: 'sr-33', key: 'p3', product_id: 'p3', variant_idx: null, name: 'Wall plugs', qty: 2, why: 'stolen', note: '', reported_by: 'u-musa', status: 'sent', created_at: '2026-10-17T06:00:00Z' },
    ],
    stock_counts: [
      { id: 'sc-14', aisle: 'Aisle B', counted_by: 'u-musa', counted_by_name: 'Musa', status: 'sent', created_at: iso(NOW - 10 * MIN), lines: [{ productId: 'p1', name: 'Cement 50 kg', system: 30, counted: 28 }] },
      { id: 'sc-13', aisle: 'Aisle A', counted_by: 'u-musa', status: 'accepted', created_at: iso(NOW - 24 * H), lines: [] },
    ],
    invoice_asks: [
      { id: 'ia-547', quote_id: 547, customer_id: 'lubowa', kind: 'credit', lines: [{ idx: 0, qty: 5 }], amount: 212500, reason: 'Something else', note: '5 too many', asked_by: 'u-grace', status: 'sent', created_at: iso(NOW - 3 * H) },
      { id: 'ia-545', quote_id: 545, customer_id: 'kato', kind: 'void', lines: [], amount: 320000, reason: 'Entered twice', note: '', asked_by: 'u-esther', status: 'sent', created_at: iso(NOW - 2 * H) },
      { id: 'ia-999', quote_id: 9999, kind: 'void', status: 'sent', created_at: iso(NOW) },
    ],
    // D-32: Esther asks a limit for Ggaba (0184 §12); an answered one and one for a customer not in the books are not asks.
    customer_asks: [
      { id: 'cq-4', customer_id: 'ggaba', kind: 'limit', amount: 3000000, days: 14, why: 'Pays every 2 weeks', asked_by: 'u-esther', asked_by_name: 'Esther Auma', status: 'sent', created_at: iso(NOW - 70 * MIN) },
      { id: 'cq-5', customer_id: 'kato', kind: 'limit', amount: 4000000, days: null, why: '', asked_by: 'u-grace', status: 'sent', created_at: iso(NOW - 60 * MIN) },
      { id: 'cq-3', customer_id: 'lubowa', kind: 'limit', amount: 2000000, days: 21, asked_by: 'u-grace', status: 'accepted', created_at: iso(NOW - 24 * H) },
      { id: 'cq-9', customer_id: 'nobody', kind: 'limit', amount: 1000000, days: 7, asked_by: 'u-grace', status: 'sent', created_at: iso(NOW - H) },
    ],
    cancel_asks: [{ id: 'ca-556', quote_id: 556, why: 'Changed their mind', note: 'changed their mind', amount: 127500, asked_by: 'u-grace', status: 'sent', created_at: iso(NOW - 50 * MIN) }],
    restock_buys: [
      { id: 'rb-77', product_id: 'p3', variant_idx: null, qty: 199, unit: 'pack', price: 1500, status: 'held', for_line: '563:p3-2', held_by: null, created_by: 'u-denis', created_at: iso(NOW - 15 * MIN) },
      { id: 'rb-80', product_id: 'p1', variant_idx: null, qty: 40, unit: 'bag', price: 34000, status: 'planned', created_by: 'u-denis', created_at: iso(NOW - H) },
      { id: 'rb-82', product_id: 'p2', variant_idx: null, qty: 30, unit: 'pcs', price: 27000, status: 'held', held_by: 'u-ruth', created_by: 'u-denis', created_at: iso(NOW - H) },
    ],
    payment_asks: [],
    payment_promises: [{ id: 4, customer_id: 'lubowa', promised_on: '2026-10-19', made_on: '2026-10-15', amount: 662000 }],
    manager_notes: [{ id: 'g-grace', kind: 'target', status: 'open', date: '2026-10-01', body: { who: 'u-grace', metric: 'sales', aim: 35000000, from: '2026-10-01', to: '2026-10-31' } }],
    fresh_starts: [{ old_debts: { ggaba: 290000 }, confirmed: {}, made_at: '2026-10-01T08:00:00Z' }],
    decision_log: [
      { id: 1, task: 'customer.edit', ref: { apart: ['lubowa', 'zzz'] }, at: iso(NOW - 40 * 24 * H) },
      { id: 2, task: 'invoice.make', what: 'Invoiced INV-0546 for Kato, 24 hours after delivery', amount: 24000, by: null, role: 'auto', ref: { table: 'saved_quotes', id: 546 }, at: iso(NOW - 70 * MIN) },
    ],
    cash_txns: [
      { id: 1, date: '2026-10-17', type: 'receipt', account: 'cash', amount: 100000 },
      { id: 2, date: '2026-10-17', type: 'receipt', account: 'momo', amount: 50000 },
      { id: 3, date: '2026-10-17', type: 'receipt', account: 'cash', amount: 999999, qa: true },
    ],
  };
  Object.entries(tables).forEach(([k, rows]) => db.seed(k, rows.map((r) => ('shop_id' in r ? r : { shop_id: SHOP, ...r }))));
  // ow_patch_order (0165:463): the keys merged, p_drop dropped, the status set; the row back.
  db.rpcs.ow_patch_order = (a) => {
    const r = db.tables.saved_quotes.find((x) => Number(x.id) === Number(a.p_id));
    r.payload = { ...r.payload, ...a.p_patch };
    (a.p_drop || []).forEach((k) => { delete r.payload[k]; });
    if (a.p_status) r.status = a.p_status;
    return JSON.parse(JSON.stringify(r));
  };
  const rec = (name, data = { ok: true }) => { db.rpcs[name] = (a) => { rpcLog.push({ name, args: a }); return typeof data === 'function' ? data(a) : data; }; };
  ['set_product_markup', 'invoice_order', 'accept_trip_difference', 'answer_store_ask', 'write_off_stock', 'dismiss_stock_report', 'accept_stock_count', 'ask_recount',
    'hold_restock_buy', 'refuse_restock_buy', 'raise_credit_note', 'decide_invoice_ask', 'void_invoice', 'answer_cancel_ask', 'cancel_order', 'merge_customers',
    'set_opening_balance', 'set_person_goal', 'set_shop_preset', 'tell_customer_change'].forEach((n) => rec(n));
  rec('next_row_id_blocks', (a) => ({ [a.p_kinds[0]]: 5 }));
  return { db, rpcLog, sb: db.client('ruth'), rec };
}

(async () => {
  const { db, rpcLog, sb, rec } = seed();
  const raw = await readSnapshot(sb, S, NOW);
  const b = booksOf(raw, S, NOW);
  const ask = (key) => b.asks.find((a) => a.key === key);
  const keys = b.asks.map((a) => a.key).sort();

  /* ---- reads ---- */
  t.check(raw.quotes.length === 16 && raw.storeAsks.length === 2 && raw.invoiceAsks.length === 3, 'one snapshot reads the orders, the queues and R30 store_asks');
  t.check(raw.cash.length === 3 && b.inToday.cash === 100000 && b.inToday.momo === 50000 && b.inToday.bank === 0, 'money in today, by account, the test row left out');
  t.check(raw.counts.length === 2 && raw.reports.length === 3 && raw.restock.length === 3, 'counts (newest 40), reports sent, restock planned or held');

  /* ---- each ask, from where its asker wrote it ---- */
  const up = ask('price:552:1');
  t.check(up && up.mode === 'up' && up.costWas === 24000 && up.asked === 30000 && up.askerId === null, 'D-3: a cost gone up under a typed price → price up, the cost it had');
  t.check(!ask('price:552:0'), 'a line at its typed price above cost waits on nobody');
  const under = ask('price:555:0');
  t.check(under && under.mode === 'under' && under.asked === 40000 && under.askerId === 'grace' && under.at === NOW - 65 * MIN, 'D-1: Grace\'s tagged price under the shop\'s → under, asked by Grace');
  const coming = ask('price:562:0');
  t.check(coming && coming.mode === 'coming' && coming.askerId === null, 'D-2: no cost, no price, untagged → coming, the app spotted it');
  {
    // Sales sent it with no price (no cost was known); the Buyer has brought the cost since, and the shop has a markup.
    const x = seed(), o = x.db.tables.saved_quotes.find((r) => r.id === 555);
    Object.assign(o.payload.items[0], { sellPrice: null, priceNote: 'nocost', priceAsk: true });
    const a = booksOf(await readSnapshot(x.sb, S, NOW), S, NOW).asks.find((r) => r.key === 'price:555:0');
    t.check(a && a.mode === 'coming' && a.asked === null && a.askerId === 'grace', 'D-2: a price nobody typed is still coming once the cost is in, never "under the shop\'s price" asked by Grace');
  }
  const counter = ask('counter:570:0');
  t.check(counter && counter.kind === 'counter' && counter.standing && counter.asked === 40000 && !ask('price:570:0'), 'D-4: a counter sale is a counter ask, standing');
  const cr = ask('credit:553');
  t.check(cr && cr.why === 'limit' && cr.askerId === 'grace', 'D-5: over the limit → credit, why limit, asked by the seller');
  t.check(!ask('credit:557'), 'a hold Ruth already released waits no more');
  const sc = ask('storecredit:554');
  t.check(sc && sc.standing && sc.carrier === 'Ssali' && sc.askerId === 'musa' && !ask('credit:554'), 'D-7: the Store\'s creditAsk → storecredit, standing, Ssali\'s truck, Musa');
  const sh = ask('short:550');
  t.check(sh && sh.askerId === 'musa' && sh.orderId === 550, 'D-12: packed short, not settled → short, Musa');
  { const o = b.orders.find((x) => x.id === 550); t.check(o && o.wentTotal === 36 * 47500 && o.total === 40 * 47500, 'D-12: Bill what went is the books\' total with the short line at what went (36 × 47,500)', o && `${o.wentTotal} of ${o.total}`); }
  const bill = ask('bill:561');
  t.check(bill && bill.code === 'OWSML' && b.orders.find((o) => o.id === 561).heldCode === 'OWSML', 'D-9: delivered 30 h ago under 1,000 → the bill held OWSML (worked out: the row does not say)');
  const given = ask('given:563');
  t.check(given && given.idxs.join() === '0' && b.orders.find((o) => o.id === 563).lines[0].price === 0, 'D-10: a line at 0 with no why → given; its price is 0, not the shop\'s');
  const ag = ask('agent:560');
  t.check(ag && !ag.cancel && ag.lines.length === 1 && ag.lines[0].from === 20 && ag.lines[0].to === 12 && ag.askerId === 'agent:ag1', 'D-22: the agent\'s fewer → agent, 20 → 12, asked by the agent');
  const ci = ask('checkin:trip-1009');
  t.check(ci && ci.runnerId === 'denis' && ci.askerId === 'musa' && ci.lines.length === 2 && ci.lines[1].brought === 12 && ci.lines[1].counted === 11 && ci.lines[1].place === 'Owino', 'D-13: the yard counted 11 of 12 → checkin, Musa checked, Denis ran it');
  t.check(ci && ci.note && ci.note.handoffId === 'bh-12' && /12 went/.test(ci.note.text), 'D-14: the Buyer\'s open yard note rides on the check-in');
  t.check(!ask('checkin:trip-1008'), 'a difference accepted already waits no more');
  const ex = ask('extra:sa-9');
  t.check(ex && ex.tripId === 'trip-1009' && ex.qty === 2 && ex.onList === 20 && ex.cost === 34000 && ex.from === 'Owino' && ex.askerId === 'musa', 'D-15: store_asks extra → extra, 2 on 20 listed, at the trip\'s cost');
  const lim = ask('limit:cq-4'), lim5 = ask('limit:cq-5');
  t.check(raw.customerAsks.length === 3 && lim && lim.kind === 'limit' && lim.askId === 'cq-4' && lim.customerId === 'ggaba' && lim.amount === 3000000 && lim.days === 14
    && lim.why === 'Pays every 2 weeks' && lim.askerId === 'user:u-esther' && lim.orderId === null && lim.at === NOW - 70 * MIN, 'D-32: customer_asks sent → limit, Esther asks 3,000,000 · 14 days for Ggaba');
  t.check(lim5 && lim5.days === 14 && lim5.askerId === 'grace' && !ask('limit:cq-3') && !ask('limit:cq-9'), 'no days asked → the customer\'s terms; an answered ask and a customer not in the books are not asks');
  {
    const raw0 = JSON.parse(JSON.stringify(raw)); raw0.customerAsks = [];
    t.check(!booksOf(raw0, S, NOW).asks.some((a) => a.kind === 'limit'), 'books before 0184 (no customer_asks) load, with no limit ask');
    const db0 = seed().db; delete db0.tables.customer_asks;
    const r0 = await readSnapshot(db0.client('ruth'), S, NOW).catch((e) => e);
    t.check(r0 && Array.isArray(r0.customerAsks) && r0.customerAsks.length === 0 && r0.quotes.length === 16, 'a database without customer_asks still reads (an optional table)');
  }
  const ex10 = ask('extra:sa-10');
  t.check(ex10 && ex10.cost === 1600 && ex10.onList === 0, 'D-15: not on the trip\'s list → the supplier\'s list price at the qty (4 packs: retail 1,600), what Keep it books (0184 §13)', ex10 && ex10.cost);
  const losses = b.asks.filter((a) => a.kind === 'loss');
  t.check(losses.length === 2 && losses.find((a) => a.key === 'loss:sr-31').reports.length === 2, 'D-16: reports grouped per reporter and minute (sr-31 + sr-32; sr-33 apart)');
  const r31 = losses.find((a) => a.key === 'loss:sr-31').reports[0];
  t.check(r31.cost === 34000 && r31.shelf === 26 && r31.unit === 'bag' && r31.photo === 'p/31.jpg' && r31.why === 'damaged', 'a loss line: shelf cost (FIFO), on the shelf, its unit and photo');
  const cnt = ask('count:sc-14');
  t.check(cnt && cnt.aisle === 'Aisle B' && cnt.lines[0].system === 30 && cnt.lines[0].counted === 28 && cnt.lines[0].cost === 34000 && !ask('count:sc-13'), 'D-17: a count sent → count; an accepted one is not');
  const ret = ask('return:ia-547'), vd = ask('void:ia-545');
  t.check(ret && ret.lines[0].qty === 5 && ret.amount === 212500 && ret.askerId === 'grace' && vd && vd.amount === 320000 && vd.reason === 'Entered twice', 'D-18, D-19: invoice_asks → return and void');
  {
    // A bill on credit at 2%: the return's amount is what the books will take off (Kevin, 24 Dec 2026; 0184 §15).
    const r2 = structuredClone(raw), q547 = r2.quotes.find((r) => Number(r.id) === 547);
    (q547.payload || q547).credit = { pct: 2, days: 14 };
    const b2 = booksOf(r2, S, NOW), ret2 = b2.asks.find((a) => a.key === 'return:ia-547');
    t.check(ret2 && ret2.amount === 216750 && b2.orders.find((o) => o.id === 547).creditPct === 2, 'D-18 on a bill on credit: 212,500 + 2% → the ask reads 216,750, as raise_credit_note takes off');
  }
  t.check(!b.asks.some((a) => a.key === 'void:ia-999'), 'an ask on an order not in the books is left out');
  const cx = ask('cancel:ca-556');
  t.check(cx && cx.why === 'Changed their mind' && cx.askerId === 'grace' && cx.orderId === 556, 'D-20: cancel_asks → cancel');
  const ct = ask('carton:rb-77');
  t.check(ct && ct.forOrder === 2 && ct.forShelf === 199 && ct.cost === 1500 && ct.orderId === 563 && ct.askerId === 'denis', 'D-24: a held restock line for an order line → carton');
  t.check(b.restock.length === 2 && b.restock.find((r) => r.id === 'rb-82').held && !b.restock.some((r) => r.id === 'rb-77'), 'D-23: the restock list, less the carton that waits');
  t.check(!keys.some((k) => /:900/.test(k)) && !b.orders.some((o) => o.id === 900), 'a test order is in no ask and no list');
  t.check(b.asks.every((a) => /^[a-z]+:/.test(a.key) && typeof a.at === 'number'), 'every key is <kind>:<id>, every ask has its moment');

  /* ---- the orders, the customers, the team, the shop ---- */
  const o552 = b.orders.find((o) => o.id === 552);
  t.check(o552.sellerId === 'grace' && o552.lines[1].buying === 'up' && o552.lines[0].markup === 0.25 && o552.lines[0].shopPrice === 42500 && o552.total === 342500, 'an order: the seller\'s staff id, the line\'s markup and shop price, the total');
  t.check(b.orders.find((o) => o.id === 550).holderId === 'musa' && b.orders.find((o) => o.id === 550).lines[0].packed === 36, 'the packer holds it; packed 36');
  t.check(b.orders.find((o) => o.id === 545).twinOk.join() === '544' && b.orders.find((o) => o.id === 545).invoiceNo === 'INV-0545', 'Both are real (dupOkWith), the invoice number');
  const kato = b.customers.find((c) => c.id === 'kato'), ggaba = b.customers.find((c) => c.id === 'ggaba'), lub = b.customers.find((c) => c.id === 'lubowa');
  t.check(kato.limit === 3000000 && kato.owes === 438000 && kato.bills.some((x) => x.orderId === 538) && kato.sellers[0] === 'grace', 'a customer: limit, owes, bills from the invoices, who sells to them');
  t.check(lub.bills.some((x) => x.orderId === 0 && x.left === 662000) && lub.promises[0].state === 'open', 'the opening balance is bill 0; a promise and its state');
  t.check(ggaba.limit === null && ggaba.lookAlike && ggaba.lookAlike.id === 'gaba' && ggaba.lookAlike.why === 'phone' && ggaba.oldBooks.amount === 290000, 'no limit = null; a look-alike by phone; the old books after a fresh start');
  const grace = b.team.find((p) => p.id === 'grace'), me = b.me, ssali = b.team.find((p) => p.id === 'ssali'), hassan = b.team.find((p) => p.id === 'hassan');
  {
    // Kevin, 24 Dec 2026: Sales invoiced is net of credit notes raised this month.
    const raw2 = JSON.parse(JSON.stringify(raw));
    const q = raw2.quotes.find((r) => r.invoiced && !r.voided && r.payload && r.payload.takenBy === 'u-grace');
    if (q) {
      q.payload.creditNotes = [{ id: 1, no: 1, date: '2026-10-17', amount: 100000, lines: [] }, { id: 2, no: 2, date: '2026-09-02', amount: 5000, lines: [] }];
      const g2 = booksOf(raw2, S, NOW).team.find((p) => p.id === 'grace');
      t.check(grace.sold - g2.sold === 100000, 'Sales invoiced is net of this month\'s credit notes (an older note is not)', `${grace.sold} → ${g2.sold}`);
    } else t.check(false, 'a billed order of Grace\'s to put a credit note on');
  }
  {
    // Ma-14: live, 1 Jan 2027, seven counter sales were in the seller's row and the counter's: 855,200 for 521,300; an agent's bills were in neither.
    const { invoicedMonth } = require(require('path').join(__dirname, '..', 'src/core/manager/today.ts'));
    const sum = (fn) => { const r = JSON.parse(JSON.stringify(raw)); fn(r.quotes.find((x) => x.invoiced && !x.voided && x.payload && x.payload.takenBy === 'u-grace').payload); return booksOf(r, S, NOW); };
    const all = invoicedMonth(b), counter = sum((p) => { p.counterSale = true; }), agents = sum((p) => { p.takenBy = null; p.originAgentId = 'ag1'; });
    t.check(all > 0 && invoicedMonth(counter) === all && counter.team.find((p) => p.id === 'grace').sold === grace.sold, 'a counter sale with a salesperson is theirs, and once in the shop\'s figure', `${all} → ${invoicedMonth(counter)}`);
    t.check(invoicedMonth(agents) === all && agents.shop.counterSold - b.shop.counterSold === grace.sold - agents.team.find((p) => p.id === 'grace').sold, 'an agent\'s bill is in the counter and agents row, and in the shop\'s figure', `${all} → ${invoicedMonth(agents)}`);
  }
  t.check(me.id === 'ruth' && me.tint === 'me' && grace.goal === 35000000 && grace.goalNoteId === 'g-grace' && grace.role === 'sales', 'me, and Grace with her goal');
  t.check(ssali.role === 'driver' && ssali.userId === null && hassan.off && hassan.holds === 'Off', 'a driver with no login; one off today');
  t.check(b.team.some((p) => p.id === 'user:u-esther' && p.role === 'accounts') && b.team.some((p) => p.id === 'agent:ag1' && p.role === 'agent'), 'a member with no staff card; the agent who asks');
  t.check(b.shop.holdDays === 21 && b.shop.stageLimits.draft === 120 && b.shop.stageLimits.preparing === 90 && b.shop.defaultMarkup === 0.2 && b.shop.goal === 35000000, 'the shop: hold days, stage limits, default markup, goal');
  t.check(b.done.length === 1 && b.done[0].auto && b.done[0].order === 546 && b.done[0].fig === 24000 && b.done[0].word === 'Billed itself', `today's answers from the log; the run's is auto (${JSON.stringify(b.done)})`);

  /* ---- live: the orders that can change and every queue, over the last ---- */
  db.tables.stock_reports.push({ shop_id: SHOP, id: 'sr-50', key: 'p1', product_id: 'p1', name: 'Cement 50 kg', qty: 1, why: 'damaged', reported_by: 'u-musa', status: 'sent', created_at: iso(NOW) });
  db.tables.invoice_asks.find((a) => a.id === 'ia-545').status = 'accepted';
  db.tables.saved_quotes.find((r) => r.id === 555).payload.items[0].priceReview = { state: 'approved', price: 40000, qty: 1 };
  const live = await readLive(sb, S, raw, NOW + MIN);
  const lb = booksOf(live, S, NOW + MIN);
  t.check(lb.asks.some((a) => a.key === 'loss:sr-50') && !lb.asks.some((a) => a.key === 'void:ia-545') && !lb.asks.some((a) => a.key === 'price:555:0'), 'live re-reads every queue and the orders that change (§1d\'s gap closed)');
  t.check(live.quotes.length === raw.quotes.length && live.quotes.some((r) => r.id === 538), 'an invoiced order out of the live filter is kept from the last read');

  /* ---- writes ---- */
  const ctx = ctxOf(raw, S, NOW);
  const W = managerWrites({ sb, s: S, ctx: () => ctx });
  const last = () => rpcLog[rpcLog.length - 1];
  const patches = () => db.log.filter((x) => x.kind === 'rpc' && x.name === 'ow_patch_order');
  const lastPatch = () => patches()[patches().length - 1].args;
  const kind = async (p) => { try { await p; return 'ok'; } catch (e) { return e.kind + (e.code ? ':' + e.code : ''); } };

  await W.price(552, 1, 39000, 'set');
  let p = lastPatch(), it = p.p_patch.items[1];
  t.check(Object.keys(p.p_patch).join() === 'items' && it.sellPrice === 39000 && it.priceReview.state === 'changed' && it.priceReview.was === 30000 && it.priceReview.by === 'u-ruth', 'W1 price: only items, sellPrice and priceReview, by the login');
  t.check(db.tables.decision_log.some((l) => l.task === 'price.approve' && l.by === 'u-ruth'), 'W44: the price is logged from the phone (no function logs it)');
  t.check(await kind(W.price(552, 1, 39000, 'set')) === 'clash', 'the same price answered again → clash "Someone else just did this"');
  t.check(await kind(W.price(570, 0, 30000, 'set')) === 'refused:OWCST', 'under cost → refused OWCST');
  t.check(await kind(W.price(555, 0, 41000, 'set')) === 'clash', 'a price another phone answered (live above) → clash');
  await W.price(570, 0, 0, 'approved');
  it = lastPatch().p_patch.items[0];
  t.check(it.sellPrice === 40000 && it.priceReview.state === 'approved' && it.priceReview.price === 40000, 'W6 the counter yes approves the asked price');
  await W.costAndPrice(562, 0, 1500, 2000);
  it = lastPatch().p_patch.items[0];
  t.check(it.price === 1500 && it.costBy.source === 'manager' && it.sellPrice === 2000 && it.priceReview.price === 2000, 'W4 the cost first, then the price');
  await W.markup('p1', 0.3);
  t.check(last().name === 'set_product_markup' && last().args.p_fields.wholesaleMarkupValue === 30 && last().args.p_fields.wholesaleMarkupType === 'percent', 'W40 set_product_markup, 30%');

  await W.credit(553, true, { limit: 5000000, days: 14 });
  const cust = db.tables.customers.find((c) => c.id === 'kato');
  p = lastPatch();
  t.check(cust.credit_limit === 5000000 && cust.terms_days === 14 && p.p_patch.creditCheck.decision === 'release' && !('creditAsk' in p.p_patch), 'W8 the limit, then creditCheck release (no creditAsk sent for a hold)');
  t.check(await kind(W.credit(557, false, null)) === 'clash', 'a hold answered already → clash');
  await W.storeCredit(554, false, null);
  p = lastPatch();
  t.check(p.p_patch.creditAsk.answer.decision === 'cash' && p.p_patch.creditCheck.ask === true && p.p_patch.creditCheck.decision === 'cash', 'W9 the Store\'s ask: Cash first on creditAsk.answer and creditCheck');
  t.check(await kind(W.limitAsk('cq-4', true, null)) === 'refused:MG-0184', 'D-32 limitAsk: no answer_credit_limit before 0184 → refused MG-0184');
  rec('answer_credit_limit');
  await W.limitAsk('cq-4', true, { limit: 2500000, days: 7 });
  t.check(last().name === 'answer_credit_limit' && JSON.stringify(last().args) === JSON.stringify({ p_id: 'cq-4', p_yes: true, p_amount: 2500000, p_days: 7, p_note: null }), 'D-32 Limit: answer_credit_limit(p_id, p_yes, p_amount, p_days, p_note), the SQL\'s own name and args');
  await W.limitAsk('cq-4', true, null);
  t.check(last().args.p_yes === true && last().args.p_amount === null && last().args.p_days === null, 'yes with no limit picked → the asked amount and days (nulls)');
  await W.limitAsk('cq-5', false, { limit: 9, days: 9 });
  t.check(last().args.p_yes === false && last().args.p_amount === null && last().args.p_days === null, 'Cash only → p_yes false, no amount');
  rec('answer_credit_limit', () => { throw Object.assign(new Error('That ask is accepted already.'), { code: '22023' }); });
  t.check(await kind(W.limitAsk('cq-4', true, null)) === 'clash', '"That ask is accepted already." → clash');
  t.check(await kind(W.nudge('grace', 552, 'Call Kato')) === 'refused:MG-0184', 'nudge: no nudge_person before 0184 → refused MG-0184');
  rec('nudge_person');
  await W.nudge('grace', 552, 'Call Kato');
  t.check(last().name === 'nudge_person' && last().args.p_to === 'u-grace' && last().args.p_order === 552, 'nudge_person, to Grace\'s login, once it exists');

  await W.invoiceNow(561);
  t.check(last().name === 'invoice_order' && last().args.p_quote_id === 561 && last().args.p_shop_id === SHOP, 'W11 invoice_order');
  await W.givenAway(563, [0], 'Sample');
  t.check(lastPatch().p_patch.items[0].givenAway.why === 'Sample' && last().name === 'invoice_order' && last().args.p_quote_id === 563, 'W13 given away, then invoiced');
  await W.settlePick(550, false);
  p = lastPatch();
  t.check(p.p_patch.items[0].qty === 36 && p.p_patch.pickSettle.pick === 'went' && !('pickShortfallAckAt' in p.p_patch), 'W14 bill what went: the qty to 36, pickSettle');
  t.check(await kind(W.settlePick(550, true)) === 'clash', 'settled already → clash');

  await W.takeCheckin('trip-1009', 'bh-12');
  t.check(rpcLog.some((x) => x.name === 'accept_trip_difference' && x.args.p_trip_id === 'trip-1009') && db.tables.buyer_handoffs[0].status === 'done', 'W15 + W16: the difference taken, the note seen');
  rec('accept_trip_difference', { ok: true, already: true });
  t.check(await kind(W.takeCheckin('trip-1009', null)) === 'clash', '{already: true} → clash');
  await W.extra('sa-9', true);
  t.check(last().name === 'answer_store_ask' && last().args.p_status === 'accepted' && last().args.p_note === null, 'W17 answer_store_ask accepted');
  await W.writeOff(['sr-31'], ['sr-32']);
  const wo = rpcLog.find((x) => x.name === 'write_off_stock');
  t.check(wo && wo.args.p_report_ids.join() === 'sr-31' && wo.args.p_lines[0].delta === -3 && wo.args.p_lines[0].cost === 34000 && wo.args.p_lines[0].report === 'sr-31' && last().name === 'dismiss_stock_report' && last().args.p_id === 'sr-32', 'W18 write_off_stock the ticked, W19 dismiss_stock_report the kept');
  await W.countTaken('sc-14');
  t.check(last().name === 'accept_stock_count' && last().args.p_id === 'sc-14', 'W20 accept_stock_count');
  t.check(await kind(W.countAgain('sc-13')) === 'clash', 'W21 a count decided already: re-read, clash (ask_recount says nothing)');
  await W.countAgain('sc-14');
  t.check(last().name === 'ask_recount', 'W21 ask_recount');
  await W.carton('rb-77', false);
  t.check(last().name === 'refuse_restock_buy' && last().args.p_id === 'rb-77', 'W30 Order only: refuse_restock_buy');
  await W.carton('rb-77', true);
  t.check(last().name === 'hold_restock_buy' && last().args.p_hold === false, 'W30 Shelf part OK: hold_restock_buy(false)');
  db.rpcs.hold_restock_buy = () => { throw new Error('x'); };
  db.hook((op) => (op.kind === 'rpc' && op.name === 'hold_restock_buy' ? { error: { code: 'OWRST', message: 'OWRST: That line is cancelled already' } } : undefined));
  t.check(await kind(W.restock('rb-80', true)) === 'clash', 'OWRST (the line moved on) → clash');

  await W.creditNote('ia-547', 547, [{ idx: 0, qty: 5, back: true }], false);
  t.check(last().name === 'raise_credit_note' && last().args.p_lines[0].restock === true && last().args.p_ask === 'ia-547' && last().args.p_reason === 'Something else' && last().args.p_cash_back === false, 'W22 raise_credit_note, one write (0176)');
  await W.voidBill('ia-545', 545, 'Entered twice', { how: 'refund', account: 'momo' });
  t.check(last().name === 'void_invoice' && last().args.p_restock === true && last().args.p_choice === 'refund' && last().args.p_account === 'momo' && last().args.p_ask === 'ia-545', 'W24 void_invoice, one write, the money refunded');
  await W.voidBill('ia-545', 545, 'Wrong customer', { how: 'deposit' });
  t.check(last().args.p_restock === false && last().args.p_choice === 'deposit', 'a wrong customer keeps the goods out; money kept as a deposit');
  await W.keepBilled('ia-545');
  t.check(last().name === 'decide_invoice_ask' && last().args.p_status === 'declined', 'W23 decide_invoice_ask declined');
  await W.cancel('ca-556', 556, null);
  t.check(last().name === 'answer_cancel_ask' && last().args.p_yes === true && last().args.p_choice === null, 'W25 answer_cancel_ask yes');
  await W.keepOrder('ca-556', 'They still want it');
  t.check(last().args.p_yes === false && last().args.p_note === 'They still want it', 'W25 no, with her words (§5 Q9)');
  db.hook((op) => (op.kind === 'rpc' && op.name === 'answer_cancel_ask' ? { error: { code: '22023', message: 'That ask is accepted already.' } } : undefined));
  t.check(await kind(W.cancel('ca-556', 556, null)) === 'clash', '"That ask is accepted already." → clash');
  await W.cancelTwin(545, 544);
  t.check(last().name === 'cancel_order' && last().args.p_order === 545 && last().args.p_why === 'Entered twice', 'W27 Taken twice: cancel_order (0177), not the phone\'s void');
  await W.bothReal(556, 553);
  t.check(lastPatch().p_id === 556 && lastPatch().p_patch.dupOkWith.join() === '553', 'W26 Both are real: dupOkWith on the newer');
  await W.agent(560, [0], false);
  p = lastPatch();
  t.check(p.p_patch.items[0].qty === 12 && p.p_patch.agentChange.state === 'agreed' && p.p_patch.agentChange.lines[0].decision === 'agreed', 'W28 the agent\'s fewer agreed: the qty to 12');
  t.check(await kind(W.agent(560, [0], false)) === 'clash', 'answered already → clash');

  await W.merge('ggaba', 'gaba');
  t.check(last().name === 'merge_customers' && last().args.p_keep === 'ggaba', 'W32 merge_customers');
  await W.notSame('ggaba', 'gaba');
  t.check(db.tables.decision_log.some((l) => l.task === 'customer.edit' && l.ref && l.ref.apart && l.ref.apart.join() === 'gaba,ggaba'), 'W32 Not the same: a customer.edit line, ref.apart');
  await W.opening('ggaba', 290000, '2026-10-01');
  t.check(last().name === 'set_opening_balance' && last().args.p_amount === 290000, 'W34 set_opening_balance');
  await W.promise('kato', '2026-10-20', 400000);
  t.check(db.tables.payment_promises.some((r) => r.customer_id === 'kato' && r.promised_on === '2026-10-20' && r.amount === 400000), 'W35 a promise, through Sales\' recordPromise');
  await W.goals('this', [{ staffId: 'grace', amount: 40000000 }]);
  t.check(last().name === 'set_person_goal' && last().args.p_who === 'u-grace' && last().args.p_from === '2026-10-01' && last().args.p_to === '2026-10-31', 'W38 set_person_goal, Grace\'s login, this month');
  await W.goals('next', [{ staffId: 'grace', amount: 40000000 }]);
  t.check(last().args.p_from === '2026-11-01' && last().args.p_to === '2026-11-30', 'next month');
  await W.stageLimits({ awaiting_goods: 1440 });
  t.check(last().name === 'set_shop_preset' && last().args.p_key === 'orderStageLimits' && last().args.p_value.draft === 120 && last().args.p_value.awaiting_goods === 1440, 'W39 stage limits, over the ones set');
  await W.holdDays(30);
  t.check(last().args.p_key === 'creditHold' && last().args.p_value.days === 30, 'W39 hold days');
  t.check(await kind(W.giveTo(554, 'joy-missing')) === 'refused:MG-NOSTAFF', 'give to someone not on the staff list → refused');
  db.tables.saved_quotes.find((r) => r.id === 554).payload.pickingStatus = 'in_progress';
  await W.giveTo(554, 'musa');
  p = lastPatch();
  t.check(p.p_patch.assignedWorkerId === 'musa' && p.p_patch.pickingStatus === 'awaiting_accept' && !('carrier' in p.p_patch), 'W41 give to a packer: the pick starts again; no driver keys sent');
  db.tables.saved_quotes.find((r) => r.id === 550).status = 'pending_delivery';
  await W.giveTo(550, 'ssali');
  p = lastPatch();
  t.check(Object.keys(p.p_patch).sort().join() === 'assignedDeliveryId,carrier' && p.p_patch.carrier.name === 'Ssali', 'W41 give to a driver: only the driver\'s keys');

  /* ---- the five kept jobs (Added3, W46–W49; W34 for another amount or day) ---- */
  {
    const { jobWrites } = require(path.join(ROOT, 'src/core/manager/supabase/jobs.ts'));
    db.seed('collection_trips', [
      { shop_id: SHOP, id: 'TRIP-9-1', supplier_id: 's1', status: 'assigned', assigned_worker_id: 'denis', voided: false, created_at: iso(NOW - H), assigned_at: iso(NOW - 50 * MIN), lines: [{ orderId: 552, productId: 'p2', qty: 10 }] },
      { shop_id: SHOP, id: 'TRIP-9-2', supplier_id: 's1', status: 'assigned', assigned_worker_id: 'denis', voided: false, created_at: iso(NOW - H), assigned_at: iso(NOW - 50 * MIN), lines: [{ orderId: 553, productId: 'p1', qty: 100 }] },
      { shop_id: SHOP, id: 'TRIP-8-1', supplier_id: 's1', status: 'collecting', assigned_worker_id: 'denis', voided: false, created_at: iso(NOW - 3 * H), lines: [] },
    ].concat(db.tables.collection_trips));
    db.tables.saved_quotes.find((r) => r.id === 556).payload.items[0].supplierConfirms = undefined;
    db.tables.saved_quotes.find((r) => r.id === 556).payload.supplierConfirms = { s1: { state: 'pending', askedAt: NOW - 2 * H } };
    const raw2 = await readSnapshot(sb, S, NOW), jb = booksOf(raw2, S, NOW), jx = ctxOf(raw2, S, NOW);
    const J = jobWrites({ sb, s: S, ctx: () => jx });
    t.check(jb.trips.length === 1 && jb.trips[0].id === 'TRIP-9' && jb.trips[0].ids.join() === 'TRIP-9-1,TRIP-9-2' && jb.trips[0].runnerId === 'denis' && jb.trips[0].orderIds.join() === '552,553' && jb.trips[0].suppliers.join() === 'Owino,Owino',
      'R15: a round not out yet (two stops, Denis); a round already collecting and a confirmed trip are not');
    const cem = jb.items.find((i) => i.id === 'p1'), iron = jb.items.find((i) => i.id === 'p2');
    t.check(jb.items.length === 3 && cem.cost === 34000 && cem.markup === 0.25 && iron.markup === null, 'R8/R9: the items with a cost; Cement\'s own 25%, Iron sheet on the shop\'s');
    t.check(!jb.customers.find((c) => c.id === 'ggaba').traded && jb.customers.find((c) => c.id === 'lubowa').traded, 'traded: Lubowa has a debt line besides an opening balance; Ggaba has none (0148 may open)');
    t.check(jb.orders.find((o) => o.id === 556).lines[0].askedAt === NOW - 2 * H, 'a supplier\'s ask time on the line (supplierConfirms askedAt)');

    await J.defaultMarkup(0.3);
    t.check(last().name === 'set_shop_preset' && last().args.p_key === 'defaultMarkup' && last().args.p_value.wholesaleType === 'percent' && last().args.p_value.wholesaleValue === 30, 'W47 set_shop_preset defaultMarkup 30%');

    rpcLog.length = 0;
    await J.editCustomer('kato', { phone: '0701 266 914', place: 'Ntinda' });
    const kato = db.tables.customers.find((c) => c.id === 'kato');
    t.check(kato.phone === '0701 266 914' && kato.location === 'Ntinda', 'W46 a customers update: the new phone (the area unchanged is not sent)');
    const dl = db.tables.decision_log[db.tables.decision_log.length - 1];
    t.check(dl.task === 'customer.edit' && /phone 0772418220 → 0701 266 914/.test(dl.what) && !('location' in dl.after), 'W46 a customer.edit log line, before and after');
    const tell = rpcLog.find((x) => x.name === 'tell_customer_change');
    t.check(tell && tell.args.p_customer_id === 'kato' && tell.args.p_to === 'u-grace' && tell.args.p_what === 'New phone 0701 266 914', 'W33 Grace is told: "New phone 0701 266 914" (the push "Kato Construction changed")');
    t.check(await kind(J.editCustomer('kato', { place: 'Ntinda' })) === 'refused:22023', 'nothing changed → refused, nothing sent');

    await J.moveOn(560, 'awaiting_goods');
    p = lastPatch();
    t.check(p.p_id === 560 && p.p_status === 'preparing' && p.p_patch.stageLog.slice(-1)[0].status === 'preparing' && p.p_patch.stageLog.slice(-1)[0].by === 'manager' && p.p_patch.stageEnteredAt > 0, 'W48 move it on: ow_patch_order with p_status, the stage log marked by the Manager');
    t.check(db.tables.decision_log.some((l) => l.task === 'order.move' && /#0560 from Buying to Packing/.test(l.what)), 'W48 an order.move log line');
    t.check(await kind(J.moveOn(560, 'awaiting_goods')) === 'clash', 'moved on already → clash');
    const patch = db.rpcs.ow_patch_order;
    db.rpcs.ow_patch_order = (a) => { const r = patch(a); if (r.id === 556) { const row = db.tables.saved_quotes.find((x) => x.id === 556); row.status = 'draft'; row.payload.gateHeldMove = { to: a.p_status, why: 'suppliers' }; return JSON.parse(JSON.stringify(row)); } return r; };
    t.check(await kind(J.moveOn(556, 'draft')) === 'refused:MG-GATE', 'W48 the Checking gate keeps it (the row back in Checking, gateHeldMove) → refused MG-GATE "Kept in Checking"');
    db.rpcs.ow_patch_order = patch;
    await J.moveOn(554, 'preparing');
    p = lastPatch();
    t.check(p.p_status === 'pending_delivery' && p.p_patch.pickingStatus === 'done', 'leaving Packing marks the pick done (the shared stage move)');

    await J.giveTrip(['TRIP-9-1', 'TRIP-9-2'], 'musa');
    const t1 = db.tables.collection_trips.find((r) => r.id === 'TRIP-9-1'), t2 = db.tables.collection_trips.find((r) => r.id === 'TRIP-9-2');
    t.check(t1.assigned_worker_id === 'musa' && t2.assigned_worker_id === 'musa' && t1.status === 'assigned' && t1.accepted_at === null, 'W49 every stop of the round to the rider, assigned, not accepted yet');
    t.check(await kind(J.giveTrip(['TRIP-8-1'], 'musa')) === 'clash', 'a stop out already → clash');
    t.check(await kind(J.giveTrip(['TRIP-9-1'], 'nobody')) === 'refused:MG-NOSTAFF', 'a rider not on the staff list → refused');

    await managerWrites({ sb, s: S, ctx: () => jx }).opening('ggaba', 150000, '2026-10-14');
    t.check(last().name === 'set_opening_balance' && last().args.p_amount === 150000 && last().args.p_since === '2026-10-14', 'W34 another amount and another day: set_opening_balance as it is');
  }

  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
