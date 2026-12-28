/*
 * The day's events (BRIEF "Round 2 · The day, in order" and "Round 3 · The five asks"), each at its
 * time, through the demo's own ops. `dayUpTo('13:10')` is the shop at 13:10: every event up to then.
 */
import * as O from './ops.ts';
import { ASK, ITEM, SUP, base, tb } from './seed.ts';
import type { SourcingBooks } from '../types.ts';

type Ev = [string, (b: SourcingBooks, t: number) => void];

const EVENTS: Ev[] = [
  // Namanve's prices asked before the day's first ask came in.
  ['9:02', (b, t) => O.ask(b, t, SUP.namanve, [])],
  ['9:05', (b, t) => {
    const den = b.team.find((m) => m.role === 'buyer');
    b.asks.push({
      id: ASK.valley, name: 'Valley flashing 3 m', qty: 15, unit: 'pcs', status: 'asked', createdAt: t, stageAt: t, listedAt: null, dropped: null, productId: null, image: null,
      askers: [{ kind: 'buyer', by: den ? den.id : null, name: den ? den.name : 'Denis Okello', initials: 'DO', tint: 't4', client: 'Mukono Roofing', customerId: 'c-mukono', orderId: 556, qty: 15, at: t }],
      quotes: [], like: [SUP.namanve], clientWaits: { by: den ? den.id : null, orderId: 556, client: 'Mukono Roofing', at: t }, rival: null, seen: false, hold: null, idea: null, aisle: 'Roofing', agentAsk: null,
    });
  }],
  ['9:10', (b, t) => { O.ask(b, t, SUP.owino, [ASK.crane]); O.ask(b, t, SUP.katwe, [ASK.crane]); }],
  ['9:12', (b, t) => O.ask(b, t, SUP.kiseka, [ASK.hinge])],
  ['9:15', (b, t) => O.pricesSame(b, t, SUP.namanve)],
  ['9:35', (b) => O.missSame(b, ['rawl plug 6', 'rawl plug 6mm', 'rawlplug 6', 'rawl plugs 6'], ITEM.wallplug6)],
  ['9:40', (b, t) => { O.pricesIn(b, t, SUP.owino, [{ askId: ASK.crane, price: 45000, unit: 'tin', packUnit: 'carton', packQty: 4 }]); O.pricesSame(b, t, SUP.owino); }],
  ['9:50', (b, t) => O.ask(b, t, SUP.namanve, [ASK.valley])],
  ['10:06', (b, t) => {
    const due = b.prices.filter((r) => r.supplierId === SUP.kiseka && (r.item === 'Y12 rebar 12 m' || r.item === 'Y10 rebar 12 m'));
    O.pricesChecked(b, t, SUP.kiseka, due.map((r) => ({ priceId: r.id, price: r.item === 'Y12 rebar 12 m' ? 43500 : null })));
  }],
  ['10:25', (b, t) => O.pricesIn(b, t, SUP.namanve, [{ askId: ASK.valley, price: 28000, unit: 'piece' }])],
  ['10:38', (b, t) => O.ask(b, t, SUP.nakawa, [])],
  ['10:40', (b, t) => O.pricesSame(b, t, SUP.nakawa)],
  ['10:45', (b) => O.merge(b, SUP.kiseka, SUP.kiseka2)],
  ['10:47', (b) => O.sameItem(b, ITEM.cement, ITEM.tororo, 'h-twin')],
  ['10:48', (b) => O.applyFix(b, 'h-owino')],
  ['10:49', (b) => O.moveAisle(b, ITEM.wallplug6, 'Fixings')],
  ['11:42', (b, t) => O.list(b, t, ASK.closer, { name: 'Door closer medium', aisle: 'Doors & locks', hold: 'client', idea: null })],
  ['14:20', (b, t) => O.list(b, t, ASK.crane, { name: 'Crane filler 20 L', aisle: 'Paint & fillers', hold: 'stock', idea: null })],
  ['16:00', (b, t) => O.drop(b, t, ASK.cutter, 'Nobody asked for it')],
  ['17:36', (b, t) => { b.misses.push({ id: 'm8', words: 'pvc glue', norm: 'pvc glue', source: 'web', by: null, client: null, at: t }); }],
  ['17:40', (b, t) => { O.missAskFor(b, t, 'PVC glue', ['pvc glue']); }],
];

/** "0930" or "9:30" → "9:30". */
export function readTime(s: string | null): string | null {
  if (!s) return null;
  const m = /^(\d{1,2}):?(\d{2})$/.exec(s.trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${Number(m[1])}:${m[2]}`;
}

/** The shop at `hm` (09:30 by default): the books before 09:00 and every event up to then. */
export function dayUpTo(hm: string = '9:30'): { books: SourcingBooks; now: number } {
  const now = tb(hm);
  const b = base(now);
  EVENTS.forEach(([at, fn]) => { const t = tb(at); if (t <= now) fn(b, t); });
  b.savedAt = now;
  return { books: b, now };
}

/** Nothing on the move, nothing to confirm: the empty state. */
export function emptyDay(): { books: SourcingBooks; now: number } {
  const { books, now } = dayUpTo('17:45');
  books.asks = books.asks.filter((a) => a.status === 'listed');
  books.misses = [];
  return { books, now };
}
