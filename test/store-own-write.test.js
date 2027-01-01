/* The Store's own last write is never taken for someone else's (LINEUP St-24). */
const assert = require('assert'), os = require('os'), path = require('path');
const out = path.join(os.tmpdir(), 'ow-store-order.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core/store/supabase/order.ts')], bundle: true, platform: 'node', outfile: out });
const { orderWrites, seenOf } = require(out);
(async () => {
  let row = { id: 5, status: 'preparing', payload: { items: [{ productName: 'hose', qty: 1 }] } };
  const sb = { rpc: async (name, a) => {
    if (name === 'store_order') return { data: JSON.parse(JSON.stringify(row)), error: null };
    row = { ...row, status: a.p_status || row.status, payload: { ...row.payload, ...a.p_patch, items: row.payload.items.map((x, i) => ({ ...x, ...a.p_items[i] })) } };
    return { data: JSON.parse(JSON.stringify(row)), error: null };
  } };
  const stale = seenOf(row), W = orderWrites(sb, { shopId: 's', staffId: '9', name: 'Yard' }, () => stale, () => null);
  await W.claim(5);
  await W.pick(5, [{ idx: 0, status: 'done', qty: 1 }], 1);
  await W.finishPack(5, 1);
  await W.finishPack(5, 1); // the same tap sent twice
  assert.strictEqual(row.payload.pickingStatus, 'done');
  row = { ...row, payload: { ...row.payload, pickingStatus: 'in_progress', pickingDoneAt: null, assignedWorkerId: '7' } };
  await assert.rejects(() => W.finishPack(5, 1), /Someone else just did this/);
  console.log('store-own-write: ok');
})().catch((e) => { console.error(e); process.exit(1); });
