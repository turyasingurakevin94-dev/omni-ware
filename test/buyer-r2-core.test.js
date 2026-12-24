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

  process.exit(t.done() ? 1 : 0);
})();
