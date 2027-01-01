#!/usr/bin/env node
'use strict';
/*
 * Adding an item: one tap on a tile, priced from the shop's live book.
 *
 * A tap used to wait for the shop's live price before anything showed: seven
 * seconds on bad signal, with a second tap thrown away (the line-up, Ag-3,
 * 1 Jan 2027). The line now goes in at once at the price in the list on the
 * phone, and the item's volume ladder comes in behind it (ensureLineTiers).
 *
 * And the price the line starts at: what this client paid last time if
 * there is one, else the shop's own suggested price, and never below what
 * the shop charges the agent unless the agent types it.
 *
 * Run: node test/agent-add-panel-loading.test.js   (or: npm test)
 */
const { read, extractFunction, compileScope, createReporter } = require('./_extract');

const t = createReporter('agent add item');
const src = read('agent.html');

const cart = [];
const seen = { renders: 0, toasts: [], saved: 0, busyDuringFetch: null };
let reply = null, lastRate = 0;
const env = {
  cart, chosenClient: { id: 7, name: 'Kato' }, currentView: 'find',
  feedItemKey: (p, v) => `${p}::${v == null ? '' : v}`,
  isNetworkError: (e) => /fetch/.test(String(e && e.message)),
  toast: (m) => seen.toasts.push(String(m)),
  lastRateFor: () => lastRate,
  cartLineMargin: (sell, floor) => (sell > floor ? { level: 'ok' } : { level: 'none', detail: 'you keep nothing on this line' }),
  updateCartBadge: () => {}, saveQuoteDraft: () => { seen.saved++; },
  renderFind: () => { seen.renders++; },
  callAgentFn: () => reply,
};
let api = null, err = null;
try {
  api = compileScope(['const document = { activeElement: null };', extractFunction(src, 'lineUsesPack', 'agent.html'), extractFunction(src, 'lineMult', 'agent.html'), extractFunction(src, 'setLineQty', 'agent.html'), extractFunction(src, 'ensureLineTiers', 'agent.html'),
    extractFunction(src, 'tierForQty', 'agent.html'), extractFunction(src, 'startPrice', 'agent.html'), extractFunction(src, 'addCatalogLine', 'agent.html')],
    env, ['addCatalogLine']);
} catch (e) { err = e; }
t.check(!!api, `addCatalogLine compiles${err ? ` (${err.message})` : ''}`);

const item = { productId: 'n1', variantIdx: null, name: 'Wire nails 4"', unit: 'kg', packUnit: 'ctn', packQty: 25, floorPrice: 3700, ourPrice: 4100 };
const priced = { available: true, unit: 'kg', packUnit: 'ctn', packQty: 25, ourPrice: 4100,
  tiers: [{ minQty: 100, unitPrice: 3550, tier: 'wholesale' }, { minQty: 1, unitPrice: 3700, tier: 'retail' }] };

(async () => {
if (api) {
  /* ---------- 1. a tap answers at once -------------------------------- */
  const settle = () => new Promise((r) => setTimeout(r, 0));
  let release;
  reply = new Promise((r) => { release = () => r(priced); });
  const line = api.addCatalogLine(item, { unit: 'pack', displayQty: 1 });
  t.check(cart.length === 1 && cart[0] === line && seen.renders === 1 && line.agentSellPrice === 4100 && line.floorPrice === 3700,
    'the line is in and drawn before the shop answers, at the price on the phone');
  release(); await settle();
  t.check(cart.length === 1 && seen.renders === 2, 'the live price comes in behind it and draws it again: one tap, one line');

  /* ---------- 2. priced from the ladder, in the unit tapped ------------ */
  t.check(line.qty === 25 && line.displayQty === 1 && line.displayUnit === 'ctn',
    'one carton is 25 kg underneath, and shown as the carton it was added as');
  t.check(line.floorPrice === 3700 && line.tier === 'retail',
    'priced at the rung 25 kg earns, from the ladder sorted low to high whatever order it arrived in');
  t.check(Array.isArray(line.tiers) && line.tiers[0].minQty === 1,
    'and the line keeps the whole ladder, so every later quantity is priced without another fetch');
  t.check(line.agentSellPrice === 4100, 'with no history, it starts at the shop\'s own suggested price');
  t.check(seen.saved >= 1, 'and the basket is kept, so a reload does not lose it');

  /* ---------- 3. their last price comes first -------------------------- */
  lastRate = 3900;
  reply = Promise.resolve(priced);
  const again = api.addCatalogLine(Object.assign({}, item, { productId: 'n2' }), { unit: 'unit', displayQty: 4 }); await settle();
  t.check(again.agentSellPrice === 3900, 'a client who paid 3,900 last time is quoted 3,900 again');
  lastRate = 0;
  reply = Promise.resolve(Object.assign({}, priced, { ourPrice: 3000 }));
  const under = api.addCatalogLine(Object.assign({}, item, { productId: 'n3' }), { unit: 'unit', displayQty: 1 }); await settle();
  t.check(under.agentSellPrice === 3700,
    'and a suggested price under what the shop charges is never used -- the line starts at cost, not at a loss');
  t.check(!seen.toasts.some((m) => /keep nothing/.test(m)),
    'and no message pops up about it -- the line and its card show +0 in amber instead');

  /* ---------- 4. the live price moved ---------------------------------- */
  const dearer = Object.assign({}, priced, { ourPrice: 4500, tiers: [{ minQty: 1, unitPrice: 4200, tier: 'retail' }] });
  reply = Promise.resolve(dearer);
  const moved = api.addCatalogLine(Object.assign({}, item, { productId: 'n5' }), { unit: 'unit', displayQty: 1 }); await settle();
  t.check(moved.floorPrice === 4200 && moved.agentSellPrice === 4500, 'a line nobody touched starts again from the live price');
  reply = Promise.resolve(dearer);
  const typed = api.addCatalogLine(Object.assign({}, item, { productId: 'n6' }), { unit: 'unit', displayQty: 1 }); typed.agentSellPrice = 5000; await settle();
  t.check(typed.floorPrice === 4200 && typed.agentSellPrice === 5000, 'a price the agent typed meanwhile stays theirs');

  /* ---------- 5. no signal ------------------------------------------- */
  reply = Promise.reject(new Error('Failed to fetch'));
  const offline = api.addCatalogLine(Object.assign({}, item, { productId: 'n4' }), { unit: 'unit', displayQty: 2 }); await settle();
  t.check(offline && offline.floorPrice === 3700 && !offline.tiers && cart.includes(offline),
    'offline, the line stays at the last price on the phone; the ladder is asked for again when the line is opened');
}

process.exit(t.done() ? 1 : 0);
})();
