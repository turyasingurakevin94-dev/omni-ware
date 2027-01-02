'use strict';
/* LINEUP E-4-15, E-4-16: a second return on the same order is seen, and only what is left can come back. */
const path = require('path');
const { createReporter } = require('./_extract');
const src = (p) => import('file://' + path.resolve(__dirname, '../src/core', p));
(async () => {
  const t = createReporter('a second return');
  const R = await src('store/returns.ts'), A = await src('store/arrivals.ts');
  const ret = (id, by, status, at, x = {}) => ({ id, orderId: 7, by, byName: by, status, createdAt: at, decidedAt: null, reason: 'Not needed', note: '', lines: [{ idx: 0, name: 'Nuts', unit: 'Dozen', qty: 1, shown: '1 dozen', condition: 'good' }], ...x });
  const books = (returns) => ({ me: { id: 'p1', userId: 'jeff', role: 'store' }, people: [{ id: 'p1', userId: 'jeff', role: 'store' }, { id: 'p2', userId: 'scovia', role: 'sales' }], trips: [], returns,
    orders: [{ id: 7, lines: [{ idx: 0, name: 'Nuts', unit: 'Dozen', qty: 2, pickedQty: null, dropped: false }], takenBack: [{ askId: 'r1', voided: false, lines: [{ idx: 0, qty: 1 }] }] }] });
  const first = ret('r1', 'jeff', 'accepted', 100), again = ret('r2', 'scovia', 'sent', 200, { reason: 'Damaged' });
  let b = books([first, again]);
  t.check(R.returnsAtGate(b).length === 1 && A.arrivals(b, 300).filter((x) => x.kind === 'return').length === 1, 'Today and Coming in both show it');
  let r = R.returnAt(b, 7);
  t.check(!!r.asked && r.mine === null && r.lines[0].left === 1, `his page opens on the new one, 1 left of 2 (${r.mine && r.mine.id}, ${r.lines[0].left})`);
  t.check(R.startDraft(r).condition[0] === 'damaged', 'she said Damaged: it starts there');
  b = books([first, { ...again, status: 'withdrawn' }, ret('r3', 'jeff', 'sent', 250)]); r = R.returnAt(b, 7);
  t.check(R.returnsAtGate(b).length === 0 && r.mine && r.mine.id === 'r3', 'checked: gone from the list, his own shows');
  b = books([first, again, ret('r3', 'jeff', 'withdrawn', 250)]);
  t.check(R.returnsAtGate(b).length === 1, 'he took his check back: it is to check again');
  const { notePhoto } = await src('note-photo.ts');
  t.check(JSON.stringify([notePhoto('Nuts ×1 · photo: a/returns/x.jpg'), notePhoto('photo: a/b.jpg'), notePhoto('Hello')]) === JSON.stringify([['Nuts ×1', 'a/returns/x.jpg'], ['', 'a/b.jpg'], ['Hello', null]]), "the yard's photo is a picture, never its path read out (E-4-18)");
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
