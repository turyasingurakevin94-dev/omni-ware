'use strict';
/* LINEUP E1-4: an ask whose answer was lost is sent again with the same words; the books keep one. */
const path = require('path');
const { createReporter } = require('./_extract');
const src = (p) => import('file://' + path.resolve(__dirname, '../src/core', p));
/** A tiny books: tables with a unique id, the calls these writes make. */
function books(t = {}) {
  const rows = (n) => (t[n] = t[n] || []);
  const q = (n) => {
    const f = []; let patch = null, add = null, one = false, lim = null;
    const run = async () => {
      if (add) { if (add.id != null && rows(n).some((r) => r.id === add.id)) return { data: null, error: { code: '23505', message: 'duplicate key' } }; const r = { id: 'made-' + rows(n).length, ...add }; rows(n).push(r); return { data: r, error: null }; }
      let hit = rows(n).filter((r) => f.every((g) => g(r)));
      if (patch) hit.forEach((r) => Object.assign(r, patch));
      if (lim) hit = hit.slice(0, lim);
      return { data: one ? hit[0] || null : hit, error: null };
    };
    const o = { insert: (r) => { add = r; return o; }, update: (p) => { patch = p; return o; }, select: () => o, eq: (k, v) => { f.push((r) => String(r[k]) === String(v)); return o; }, in: (k, v) => { f.push((r) => v.includes(r[k])); return o; },
      limit: (x) => { lim = x; return o; }, order: () => o, maybeSingle: () => { one = true; return o; }, then: (a, b) => run().then(a, b), catch: (b) => run().catch(b) };
    return o;
  };
  let seq = 0;
  return { t, from: q, rpc: async (fn, a) => ({ data: fn === 'next_row_id_blocks' ? { [a.p_kinds[0]]: ++seq } : { ok: true }, error: null }) };
}
(async () => {
  const t = createReporter('asked once');
  const W = await src('supabase/write.ts'), B = await src('buyer/supabase/write.ts'), { named } = await src('key.ts');
  const s = { shopId: 'S', userId: 'U', name: 'Grace', role: 'sales' };
  const [a] = named({ askSourcing: 0 }, 'askSourcing', [{ name: 'Paint roller', qty: 2, customerId: null, chatId: null }]);
  t.check(/^[0-9a-f-]{36}$/.test(a.id) && named({ askSourcing: 0 }, 'askSourcing', [a])[0] === a && named({}, 'handOver', [7])[0] === 7, 'named at the tap, once; other writes are left alone');
  let b = books(); await W.askSourcing(b, s, a, null, 1000); await W.askSourcing(b, s, a, null, 99000);
  t.check(b.t.sourcing_leads.length === 1, 'a new item asked for, sent twice: one lead');
  const id = b.t.sourcing_leads[0].id; await W.askSourcing(b, s, a, id, 99000);
  t.check(b.t.sourcing_leads[0].requests.length === 1, 'and sent again once the lead is known: still asked for once');
  await W.askSourcing(b, s, { ...a, id: 'another' }, id, 99000);
  t.check(b.t.sourcing_leads[0].requests.length === 2, 'another customer asking for it counts');
  b = books(); const fix = { paymentId: 5, what: 'amount', want: { amount: 1 }, note: '', amount: 2, customerId: 'C', orderId: null, id: a.id };
  await W.askPaymentFix(b, s, fix); await W.askPaymentFix(b, s, fix);
  t.check(b.t.payment_asks.length === 1, 'a payment to correct, sent twice: one ask');
  b = books(); const p = { customerId: 'C', on: '2027-01-04', amount: 500 };
  await W.recordPromise(b, s, p, 0, '2027-01-02').catch(() => undefined); const n1 = (b.t.payment_promises || []).length; await W.recordPromise(b, s, p, 0, '2027-01-02').catch(() => undefined);
  t.check(n1 === 1 && b.t.payment_promises.length === 1, `a promise, sent twice: one promise (${n1})`);
  b = books();
  const raw = { storeAsks: [{ id: 'ask-1', payload: { productId: 'P1', variantIdx: null, unit: 'pc' } }], prices: [{ id: 1, product_id: 'P1', variant_idx: null, supplier_id: 'S1', wholesale: 100, retail: 120, unit: 'pc' }] };
  await B.shelfBuy(b, s, raw, 'ask-1', 20); await B.shelfBuy(b, s, raw, 'ask-1', 20); await B.shelfBuy(b, s, { ...raw, storeAsks: [] }, 'ask-1', 20);
  t.check(b.t.restock_buys.length === 1, '"We need more", yes sent three times: 20 are bought, not 60');
  const sent = [], db = (knows) => ({ rpc: async (_f, x) => { sent.push(x); return 'p_id' in x && !knows ? { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } } : { data: { id: x.p_id || 'old' }, error: null }; } });
  t.check((await W.returnAsk(db(true), { p_order: 1 }, 'me')).data.id === 'me' && sent.length === 1, 'a return goes under its own id');
  t.check((await W.returnAsk(db(false), { p_order: 1 }, 'me')).data.id === 'old' && sent.length === 3, 'a database without 0242 takes it the old way');
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
