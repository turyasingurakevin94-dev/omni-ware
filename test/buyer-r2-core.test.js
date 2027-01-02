#!/usr/bin/env node
'use strict';
/*
 * Ruth's answers (docs/audit/buyer/MANAGER-HANDOVER.md, board docs/canvas/buyer/R2Answers), the core:
 *
 *   B-2  a handed-in stop's check-in: the lines the yard counted otherwise, the note, Ruth took it (rows.checkOf, rules.checkStep)
 *   B-3  the carton ask (rules.cartonOf): ask → waiting → Shelf part OK (the stop adds the shelf part) / Order only
 *   B-4  the yard note (yardNote): the three reasons, one hand-off to Ruth
 *   B-5  cancelled by Ruth (rows: saved_quotes voided + cancel_asks yes): Cancelled · Ruth, off To ask and the trip
 *
 * Run: node test/buyer-r2-core.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');

const t = createReporter('buyer r2 core');
const R = require(path.join(ROOT, 'src/core/buyer/rules.ts'));
const Rows = require(path.join(ROOT, 'src/core/buyer/supabase/rows.ts'));
const { buyerDemo } = require(path.join(ROOT, 'src/core/buyer/demo/index.ts'));

(async () => {
  /* ---- B-2 · the check-in on the handed-in trip ---- */
  {
    const trip = { id: 'TRIP-X-2', status: 'collected', yard_checked_at: '2026-10-17T12:05:00Z', yard_checked_by: 'u-musa', difference_accepted_at: null,
      lines: [
        { orderId: 553, lineId: 'L1', productId: 'p', productName: 'PVC pipe 4 in', qty: 12, gotQty: 12, yardQty: 11, expectedPrice: 45000, gotPrice: 45000 },
        { orderId: 553, lineId: 'L2', productId: 'q', productName: 'Wall plugs', qty: 1, gotQty: 1, yardQty: 1, expectedPrice: 1500 },
        { orderId: 'restock', lineId: 'r1', qty: 5, gotQty: 5, yardQty: 4 },
      ] };
    const raw = { handoffs: [], products: [] };
    let c = Rows.checkOf(trip, raw);
    t.check(c && c.lines.length === 1 && c.lines[0].you === 12 && c.lines[0].yard === 11 && c.lines[0].cost === 45000, 'checkOf: only the line the yard counted otherwise (12 ≠ 11), at cost');
    t.check(c.by === 'u-musa' && R.checkStep(c) === 'differs', 'checked by Musa, nothing said yet: differs');
    raw.handoffs.push({ kind: 'yard_note', status: 'open', ref: 'TRIP-X-2', payload: { why: 'gave' }, created_at: '2026-10-17T12:10:00Z' });
    c = Rows.checkOf(trip, raw);
    t.check(c.note && c.note.why === 'gave' && R.checkStep(c) === 'sent', 'the yard note read back: Sent · Ruth decides');
    c = Rows.checkOf({ ...trip, difference_accepted_at: '2026-10-17T12:20:00Z' }, raw);
    t.check(R.checkStep(c) === 'taken' && c.taken === Date.parse('2026-10-17T12:20:00Z'), 'difference_accepted_at set: Ruth took Musa’s check-in');
    t.check(Rows.checkOf({ ...trip, yard_checked_at: null, lines: trip.lines.map((l) => ({ ...l, yardQty: null })) }, raw) === null, 'not checked in yet: no check');
  }
  {
    const d = buyerDemo('?demo&state=in', { instant: true }), b = await d.books();
    const h = R.handedInTrip(b), diffs = R.checkDiffers(h);
    t.check(h && h.state === 'in' && diffs.length === 1 && diffs[0].supplierId === 's-owino', 'demo in: handed in, Owino’s check-in differs');
    const d2 = buyerDemo('?demo&state=taken', { instant: true }), b2 = await d2.books();
    t.check(R.checkStep(R.checkDiffers(R.handedInTrip(b2))[0].check) === 'taken', 'demo taken: Ruth took it');
    t.check(R.yardWords('gave', 'Owino', 11) === 'Owino loaded 11 · I counted wrong' && R.yardWords('road', 'Owino', 11) === 'It fell off or broke on the road' && R.yardWords('dunno', 'x', 1) === 'I don’t know', 'the three reasons, in the board’s words');
  }

  /* ---- B-3 · the carton ask: one rule (rules.cartonOf), read by the books and the demo ---- */
  {
    const out = { units: 200, rate: 1500, forcedPack: true };
    t.check(R.cartonOf(1, out, null).state === 'ask' && R.cartonOf(1, out, null).shelf === 199, 'cartonOf: 199 for the shelf over 10 × the order of 1: ask');
    t.check(R.cartonOf(20, out, null) === null && R.cartonOf(1, { ...out, forcedPack: false }, null) === null, 'cartonOf: a shelf part under 10 × the order, or a supplier selling singles: nothing to ask');
    t.check(R.cartonOf(1, out, { status: 'held', at: 1 }).state === 'waiting' && R.cartonOf(1, out, { status: 'planned', at: 1 }).state === 'ok'
      && R.cartonOf(1, out, { status: 'on_trip', at: 1 }).state === 'ok' && R.cartonOf(1, out, { status: 'cancelled', at: 1 }).state === 'no', 'held → waiting · planned / on the trip → ok · cancelled → no');
    t.check(R.cartonOf(1, out, null, { per: 200, unit: 'carton', perMonth: 199 / 14 }).months === 14, '~14 months of selling');
    t.check(R.cartonAdds(R.cartonOf(1, out, { status: 'planned', at: 1 })) === 298500 && R.cartonAdds(R.cartonOf(1, out, null)) === 0, 'only Shelf part OK adds 298,500 to the stop');
  }
  {
    const NOW = Date.parse('2026-10-17T08:15:00Z'), iso = (ms) => new Date(ms).toISOString();
    const raw = (restock) => ({
      session: { userId: 'u-buyer', shopId: 'shop', shopName: 'Mukasa', role: 'buyer', name: 'Denis' },
      members: [{ user_id: 'u-buyer', role: 'buyer', display_name: 'Denis' }, { user_id: 'u-ruth', role: 'manager', display_name: 'Ruth' }],
      staff: [{ id: 'ST001', name: 'Denis', user_id: 'u-buyer', role: 'buyer' }], agents: [],
      suppliers: [{ id: 's-ow', name: 'Owino Plumbing', phone: '0772000001', location: 'Owino' }],
      products: [{ id: 'pw', name: 'Wall plugs', variants: [] }, { id: 'pp', name: 'PVC pipe 4 in', variants: [] }],
      prices: [
        { id: 1, product_id: 'pw', variant_idx: null, supplier_id: 's-ow', wholesale: 1500, retail: null, pack_qty: 200, pack_unit: 'carton', date: '2026-10-16', unit: 'box' },
        { id: 2, product_id: 'pp', variant_idx: null, supplier_id: 's-ow', wholesale: 45000, retail: 45000, pack_qty: 0, date: '2026-10-16', unit: 'pcs' },
      ],
      quotes: [{ id: 553, status: 'awaiting_goods', client_name: 'Ggaba Stores', voided: false, payload: { createdAt: iso(NOW - 60 * 60000), items: [
        { lineId: 'p', productId: 'pp', productName: 'PVC pipe 4 in', qty: 12, unit: 'pcs', price: 45000, sellPrice: 56000, supplierId: 's-ow' },
        { lineId: 'w', productId: 'pw', productName: 'Wall plugs', qty: 1, unit: 'box', price: 1500, sellPrice: 2000, supplierId: 's-ow' },
      ] } }],
      trips: [], handoffs: [], restock, phones: {}, keep: { pay: {}, off: [] }, now: NOW,
    });
    let b = Rows.booksOf(raw([]));
    const wl = (x) => x.orders[0].lines.find((l) => l.key === 'w');
    t.check(wl(b).carton && wl(b).carton.state === 'ask' && wl(b).carton.shelf === 199 && wl(b).carton.per === 200 && wl(b).carton.packUnit === 'carton', 'the books: the wall plugs ask Ruth (only cartons of 200, 199 for the shelf)');
    t.check(b.trip.stops[0].planned === 541500, `ask / waiting: the stop is the order's part only, 541,500 (got ${b.trip.stops[0].planned})`);
    b = Rows.booksOf(raw([{ id: 'rb1', for_line: '553:w', status: 'held', created_at: iso(NOW) }]));
    t.check(wl(b).carton.state === 'waiting' && wl(b).carton.askedAt === NOW && b.trip.stops[0].planned === 541500, 'held: Waiting · Ruth, the stop unchanged');
    b = Rows.booksOf(raw([{ id: 'rb1', for_line: '553:w', status: 'planned', created_at: iso(NOW) }]));
    t.check(wl(b).carton.state === 'ok' && b.trip.stops[0].planned === 840000 && b.trip.stops[0].lines.length === 2, 'Shelf part OK: the carton joins the stop, 541,500 → 840,000');
    b = Rows.booksOf(raw([{ id: 'rb1', for_line: '553:w', status: 'cancelled', created_at: iso(NOW) }]));
    t.check(wl(b).carton.state === 'no' && b.trip.stops[0].planned === 541500, 'Order only: only the order’s part');

    // The write: one restock_buys row, as 0151 reads it.
    const TR = require(path.join(ROOT, 'src/core/buyer/supabase/trip.ts'));
    const ins = [];
    const sb = { from: (tbl) => ({ select: () => { const o = { eq: () => o, in: () => o, limit: async () => ({ data: [], error: null }) }; return o; }, insert: (row) => { ins.push([tbl, row]); return Promise.resolve({ data: null, error: null }); } }) };
    await TR.askCarton(sb, raw([]).session, raw([]), 553, 'w');
    const [tbl, row] = ins[0] || [];
    t.check(tbl === 'restock_buys' && row.status === 'held' && row.for_line === '553:w' && row.qty === 199 && row.unit === 'box' && row.supplier_id === 's-ow'
      && row.price === 1500 && row.product_id === 'pw' && row.variant_idx === null && row.created_by === 'u-buyer' && row.shop_id === 'shop', 'askCarton: restock_buys {held, for_line 553:w, qty 199, unit, supplier, price 1,500, product, created_by}');
    try { await TR.askCarton(sb, raw([]).session, raw([{ id: 'rb1', for_line: '553:w', status: 'held' }]), 553, 'w'); t.check(false, 'asked twice should refuse'); }
    catch (e) { t.check(e.kind === 'refused' && ins.length === 1, 'asked already: refused, nothing written'); }
  }
  {
    const d = buyerDemo('?demo&state=carton', { instant: true });
    let b = await d.books();
    const plugs = (x) => x.orders.find((o) => o.id === 553).lines.find((l) => l.name === 'Wall plugs');
    t.check(plugs(b).carton.state === 'ask' && R.tripPlan(b).stops.find((s) => s.supplierId === 's-owino').planned === 541500, 'demo carton: Ask Ruth, Owino 541,500');
    await d.askCarton(553, plugs(b).key);
    b = await d.books();
    t.check(plugs(b).carton.state === 'waiting', 'demo: asked → Waiting · Ruth');
    const ok = await buyerDemo('?demo&state=carton&carton=ok', { instant: true }).books();
    t.check(R.tripPlan(ok).stops.find((s) => s.supplierId === 's-owino').planned === 840000, 'demo carton=ok: Owino 840,000');
    // Hand in: the order carries only its own part; the shelf part is apart, and both add up to what was paid.
    const dh = buyerDemo('?demo&state=carton&carton=ok', { instant: true });
    await dh.askCash();
    let bh = await dh.books();
    for (const st of bh.trip.stops.filter((x) => !x.off)) {
      const counts = st.lines.map((l) => ({ orderId: l.orderId, key: l.key, got: bh.orders.find((o) => o.id === l.orderId).lines.find((x) => x.key === l.key).qty }));
      await dh.stopDone(st.supplierId, counts, st.planned);
    }
    bh = await dh.books();
    const hh = R.handIn(bh.trip, bh);
    const g553 = hh.byOrder.find((o) => o.order.id === 553);
    t.check(g553 && g553.came === 541500, `hand in: #0553 carries its own 541,500, not the carton (got ${g553 && g553.came})`);
    t.check(hh.shelf.length === 1 && hh.shelf[0].came === 298500, `hand in: For the shelf 298,500 (got ${hh.shelf[0] && hh.shelf[0].came})`);
    t.check(hh.byOrder.reduce((x, o) => x + o.came, 0) + hh.shelf.reduce((x, o) => x + o.came, 0) === hh.paid, 'hand in: the orders and the shelf add up to what was paid');
  }

  /* ---- B-4 · the yard note: one hand-off to Ruth ---- */
  {
    const W = require(path.join(ROOT, 'src/core/buyer/supabase/write.ts'));
    const ins = [];
    const sb = { from: (tbl) => ({ insert: (row) => { ins.push([tbl, row]); return Promise.resolve({ data: null, error: null }); } }) };
    const trip = { id: 'TRIP-X-2', supplier_id: 's-ow', status: 'collected', yard_checked_at: '2026-10-17T12:05:00Z', yard_checked_by: 'u-musa',
      lines: [{ orderId: 553, lineId: 'L1', productId: 'pp', productName: 'PVC pipe 4 in', qty: 12, gotQty: 12, yardQty: 11, expectedPrice: 45000 }] };
    const raw = { trips: [trip], handoffs: [], products: [], suppliers: [{ id: 's-ow', name: 'Owino Plumbing' }] };
    const sess = { userId: 'u-buyer', shopId: 'shop', name: 'Denis', role: 'buyer' };
    await W.yardNote(sb, sess, raw, 'TRIP-X-2', 'gave');
    const [tbl, row] = ins[0] || [];
    t.check(tbl === 'buyer_handoffs' && row.kind === 'yard_note' && row.for_role === 'manager' && row.ref === 'TRIP-X-2' && row.created_by === 'u-buyer', 'yardNote: passOn(yard_note, manager, the trip row)');
    const pl = row.payload;
    t.check(pl.tripId === 'TRIP-X-2' && pl.supplierId === 's-ow' && pl.why === 'gave' && pl.words === 'Owino loaded 11 · I counted wrong'
      && pl.lines.length === 1 && pl.lines[0].lineId === 'L1' && pl.lines[0].orderId === 553 && pl.lines[0].productId === 'pp' && pl.lines[0].name === 'PVC pipe 4 in' && pl.lines[0].you === 12 && pl.lines[0].yard === 11,
      'its payload: {tripId, supplierId, why, words, lines:[{lineId, orderId, productId, name, you, yard}]} as buyer.html sent it');
    raw.handoffs.push({ kind: 'yard_note', status: 'open', ref: 'TRIP-X-2', payload: { why: 'gave' } });
    try { await W.yardNote(sb, sess, raw, 'TRIP-X-2', 'road'); t.check(false, 'twice should refuse'); }
    catch (e) { t.check(e.kind === 'refused' && ins.length === 1, 'sent already: refused, nothing written'); }
    const d = buyerDemo('?demo&state=in', { instant: true });
    await d.yardNote('TRIP-1017-2', 'road');
    const c = R.checkDiffers(R.handedInTrip(await d.books()))[0].check;
    t.check(R.checkStep(c) === 'sent' && c.note.why === 'road', 'demo: the note sent → Sent · Ruth decides');
  }

  /* ---- B-5 · Ruth answered the cancel ---- */
  {
    const O = require(path.join(ROOT, 'src/apps/buyer/orders/rules.ts'));
    const NOW = Date.parse('2026-10-17T09:06:00Z'), iso = (ms) => new Date(ms).toISOString();
    const q = (extra) => ({ id: 554, status: 'draft', client_name: 'Lubowa Builders', voided: false, payload: { createdAt: iso(NOW - 3600000), takenBy: 'u-brian',
      items: [{ lineId: 't', productId: 'pt', productName: 'Timber 2×4', qty: 50, unit: 'pcs', price: 9000, sellPrice: 11500, supplierId: 's1' }],
      supplierConfirms: { s1: { state: 'pending', askedAt: NOW - 30 * 60000, askedHow: 'wa' } }, ...(extra || {}) } });
    const raw = (quote, more) => ({
      session: { userId: 'u-buyer', shopId: 'shop', shopName: 'M', role: 'buyer', name: 'Denis' },
      members: [{ user_id: 'u-buyer', role: 'buyer', display_name: 'Denis' }, { user_id: 'u-ruth', role: 'manager', display_name: 'Ruth' }],
      staff: [], agents: [], suppliers: [{ id: 's1', name: 'Ndeeba Timber Works', location: 'Ndeeba' }], products: [], prices: [],
      quotes: [quote], trips: [], handoffs: [], restock: [], phones: {}, keep: { pay: {}, off: [] }, now: NOW, ...(more || {}),
    });
    let b = Rows.booksOf(raw(q(), { cancelAsked: [554] }));
    t.check(O.holdOf(b.orders[0]) && !O.answerOf(b.orders[0]), 'asked: On hold · Cancel asked');
    const gone = { ...q({ cancelledAt: NOW - 60000, cancelledBy: 'u-ruth' }), status: 'cancelled', voided: true };
    b = Rows.booksOf(raw(gone, { cancelAnswers: [{ quote_id: 554, status: 'accepted', decided_at: iso(NOW - 60000), decided_by: 'u-ruth' }] }));
    const o = b.orders.find((x) => x.id === 554);
    t.check(o && o.status === 'cancelled' && o.cancelled.by === 'u-ruth' && o.cancelled.at === NOW - 60000, 'cancelled today: read, with who and when');
    t.check(!O.holdOf(o) && O.answerOf(o).word === 'Cancelled' && O.lineSees(o, 'asked') === 'Cancelled', 'it leaves On hold: Cancelled · Ruth; Brian sees: Cancelled');
    t.check(R.askGroups(b, NOW).length === 0 && R.lineRefs(b).length === 0 && R.tripPlan(b).stops.length === 0, 'off To ask and the trip');
    const old = { ...gone, payload: { ...gone.payload, cancelledAt: NOW - 3 * 864e5 } };
    t.check(Rows.booksOf(raw(old)).orders.length === 0, 'cancelled another day: not read');
    b = Rows.booksOf(raw(q(), { cancelAsked: [], cancelAnswers: [{ quote_id: 554, status: 'declined', decided_at: iso(NOW - 60000), decided_by: 'u-ruth' }] }));
    t.check(!O.holdOf(b.orders[0]) && O.answerOf(b.orders[0]).word === 'Kept' && R.lineRefs(b).length === 1, 'kept: Kept · Ruth, back on To ask');
    b = Rows.booksOf(raw(q(), { cancelAsked: [554], cancelAnswers: [{ quote_id: 554, status: 'declined', decided_at: iso(NOW - 60000) }] }));
    t.check(O.holdOf(b.orders[0]) && !O.answerOf(b.orders[0]), 'kept, then asked again: On hold again');
    const dc = await buyerDemo('?demo&state=cancelled', { instant: true }).books();
    t.check(R.lineRefs(dc).every((r) => r.order.id !== 554) && O.answerOf(dc.orders.find((x) => x.id === 554)).word === 'Cancelled', 'demo cancelled: #0554 off To ask, Cancelled · Ruth');
  }

  process.exit(t.done() ? 1 : 0);
})();
