/*
 * The Buyer demo: the sample shop in memory behind BuyerSource. Every read
 * hands out a copy; every write changes the shop as the server function it
 * stands in for would, after a short wait so "Sending…" is seen.
 *
 *   ?demo                 09:00, every line to ask
 *   &state=midday|notfound|cash|trip|empty|in|taken|carton (&carton=waiting|ok|no)|cancelled|kept|noprice|answers|notright (&shut=counted|money)
 *   &alone=1             no line has a supplier yet
 *   &app=1                every supplier is in the supplier app: Ask goes there, WhatsApp stays shut
 *   &offline=1            no signal: writes are refused as offline (the outbox keeps them)
 */
import { dataError } from '../../datasource.ts';
import type { Session, UGX } from '../../types.ts';
import { readyForBuying, tripPlan, withStopDone } from '../rules.ts';
import type { BuyerSource, PriceAnswer, StopCount } from '../source.ts';
import type { AskWay, BLine, BOrder, BuyerBooks, Confirm } from '../types.ts';
import { seed, SUP, type BuyerDemoState, type CartonDemo, type ShutDemo } from './seed.ts';

const WRITE_MS = 250;
const copy = <T>(x: T): T => structuredClone(x);

export interface BuyerDemo extends BuyerSource {
  /** The shop itself, for tests. */
  readonly shop: BuyerBooks;
}

export function readState(search: string): { state: BuyerDemoState | null; offline: boolean; carton: CartonDemo; shut: ShutDemo; app: boolean; shelf: boolean; alone: boolean } {
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const s = q.get('state');
  return { state: s === 'midday' || s === 'notfound' || s === 'cash' || s === 'trip' || s === 'empty' || s === 'morning' || s === 'in' || s === 'taken' || s === 'carton' || s === 'cancelled' || s === 'kept' || s === 'noprice' || s === 'answers' || s === 'notright' ? s : null,
    shut: q.get('shut') === 'counted' || q.get('shut') === 'money' ? q.get('shut') as ShutDemo : null, offline: q.get('offline') === '1', app: q.get('app') === '1', shelf: q.get('shelf') === '1', alone: q.get('alone') === '1',
    carton: q.get('carton') === 'waiting' || q.get('carton') === 'ok' || q.get('carton') === 'no' ? q.get('carton') as CartonDemo : null };
}

export function buyerDemo(search: string = '?demo', opts: { instant?: boolean } = {}): BuyerDemo {
  const f = readState(search);
  const { books: b, now } = seed(f.state, f.carton, f.shut);
  if (f.app) b.suppliers.forEach((s) => { s.inApp = true; });
  // &alone=1: nobody sells any line yet, so each line's best supplier is named and asked (Needs a supplier).
  if (f.alone) b.orders.forEach((o) => { o.confirms = {}; o.lines.forEach((l) => { l.supplierId = null; }); });
  // &shelf=1: the Store asks for more Ridge caps (W21a), so the ask and its answer can be seen.
  if (f.shelf) {
    const musa = b.team.find((m) => m.role === 'store');
    b.shelfAsks = [{ id: 'ask-ridge', productId: 'ridge', variantIdx: null, name: 'Ridge cap 3 m', qty: 20, unit: 'pcs', out: true, by: musa ? musa.name : 'Musa', at: now - 20 * 60000, best: { supplierId: SUP.namanve, each: 24000 } }];
  }
  const session: Session = { userId: b.me.id, shopId: 'shop-mukasa', shopName: 'Mukasa Hardware', role: 'buyer', name: b.me.name };
  const clock = () => now;
  /** Lines given their size's first price (No price yet), for the Undo. */
  const fresh = new Set<BLine>();

  const later = (fn: () => void): Promise<void> => new Promise((resolve, reject) => {
    if (f.offline) { reject(dataError('offline', 'No signal')); return; }
    const run = () => { try { fn(); b.savedAt = clock(); resolve(); } catch (e) { reject(e); } };
    if (opts.instant) run(); else setTimeout(run, WRITE_MS);
  });
  const order = (id: number): BOrder => {
    const o = b.orders.find((x) => x.id === id);
    if (!o) throw dataError('missing', `No order ${id}`);
    return o;
  };
  const lineOf = (o: BOrder, key: string): BLine => {
    const l = o.lines.find((x) => x.key === key);
    if (!l) throw dataError('missing', `No line ${key} on #0${o.id}`);
    return l;
  };
  /** The live orders holding lines of this supplier. */
  const withSupplier = (sid: string) => b.orders.filter((o) => (o.status === 'draft' || o.status === 'awaiting_goods') && o.lines.some((l) => l.supplierId === sid && !l.removed));
  /** orderLeaveDraft: every line found, the order moves to Buying. */
  const settle = () => b.orders.forEach((o) => { if (readyForBuying(o)) o.status = 'awaiting_goods'; });
  const answer = (sid: string, state: Confirm['state']) => withSupplier(sid).forEach((o) => {
    const c = o.confirms[sid];
    if (c && c.state === 'asked' && c.askedAt) o.confirms[sid] = { ...c, state, answeredAt: clock() };
  });

  return {
    kind: 'demo',
    get shop() { return b; },
    now: clock,
    online: () => !f.offline,
    session: async () => session,
    signIn: async () => session,
    signOut: async () => undefined,
    books: async () => copy(b),

    ask: (sid: string, way: AskWay) => later(() => {
      withSupplier(sid).forEach((o) => {
        const c = o.confirms[sid];
        if (!c || c.state !== 'found') o.confirms[sid] = { state: 'asked', askedAt: clock(), answeredAt: null, how: way };
      });
    }),
    answerYes: (sid) => later(() => { answer(sid, 'found'); settle(); }),
    answerPrice: (sid, ps: PriceAnswer[]) => later(() => {
      ps.forEach((p) => {
        const l = lineOf(order(p.orderId), p.key);
        if (p.size) {
          fresh.add(l); l.cost = p.cost; l.repricedAt = clock(); if (!l.unit) l.unit = p.size.unit;
          b.prices = b.prices.filter((x) => !(x.supplierId === sid && x.item === l.name)).concat([{ item: l.name, productId: l.productId, variantIdx: l.variantIdx, supplierId: sid, price: p.cost, at: clock(), ...p.size }]);
        } else if (p.cost !== l.cost) { l.priceWas = l.cost; l.cost = p.cost; l.repricedAt = clock(); l.ruthDecides = p.cost > l.sell; }
      });
      answer(sid, 'found'); settle();
    }),
    takePrice: (sid, ps: PriceAnswer[]) => later(() => {
      const ls = ps.map((p) => ({ l: lineOf(order(p.orderId), p.key), cost: p.cost }));
      if (ls.some((x) => x.l.supplierId !== sid || x.l.newPrice !== x.cost)) throw dataError('refused', `${(b.suppliers.find((s) => s.id === sid)?.name || 'They').split(' ')[0]} changed it. Look again`, 'changed');
      ls.forEach(({ l, cost }) => { l.priceWas = l.cost; l.cost = cost; l.newPrice = null; l.repricedAt = clock(); l.ruthDecides = !l.priceComing && cost > l.sell; });
      settle();
    }),
    answerNo: (sid) => later(() => answer(sid, 'notfound')),
    undoAnswer: (sid) => later(() => withSupplier(sid).forEach((o) => {
      const c = o.confirms[sid];
      if (c && c.answeredAt) o.confirms[sid] = { ...c, state: 'asked', answeredAt: null };
      o.lines.forEach((l) => { if (l.supplierId === sid && fresh.delete(l)) { l.cost = 0; l.repricedAt = null; } });
      o.lines.forEach((l) => { if (l.supplierId === sid && l.priceWas != null) { l.cost = l.priceWas; l.priceWas = null; l.repricedAt = null; l.ruthDecides = false; } });
      if (o.status === 'awaiting_goods' && o.lines.some((l) => l.supplierId === sid)) o.status = 'draft';
    })),

    otherSupplier: (id, key, sid, cost: UGX) => later(() => {
      const o = order(id), l = lineOf(o, key);
      l.supplierId = sid; l.cost = cost; l.priceWas = null; l.ruthDecides = !l.priceComing && cost > l.sell;
    }),
    putBack: (id, key) => later(() => {
      const l = lineOf(order(id), key);
      if (!l.outOf || !l.supplierId) throw dataError('refused', 'That line has already changed');
      l.supplierId = null;
    }),
    clientWaits: (id, key) => later(() => {
      const l = lineOf(order(id), key);
      l.clientWaits = { at: clock(), via: 'sourcing' }; l.supplierId = null;
    }),
    removeLine: (id, key, reason) => later(() => { lineOf(order(id), key).removed = { at: clock(), reason }; settle(); }),
    // W21a: the shelf's own order (id 0, "Shelf") gains a line, found at the list's price; the ask is answered.
    shelfBuy: (askId, qty) => later(() => {
      const a = (b.shelfAsks || []).find((x) => x.id === askId);
      if (!a || !a.best) throw dataError('refused', 'That ask has been answered');
      let o = b.orders.find((x) => x.id === 0);
      if (!o) { o = { id: 0, client: 'Shelf', customerId: null, sellerId: '', status: 'awaiting_goods', placedAt: clock(), lines: [], confirms: {} }; b.orders.push(o); }
      o.lines.push({ idx: o.lines.length, key: 'shelf-' + askId, name: a.name, productId: a.productId, variantIdx: a.variantIdx, qty, unit: a.unit, cost: a.best.each, sell: 0,
        supplierId: a.best.supplierId, priceWas: null, repricedAt: null, ruthDecides: false, clientWaits: null, removed: null, switchedFrom: null, got: null });
      o.confirms[a.best.supplierId] = { state: 'found', askedAt: clock(), answeredAt: clock(), how: null };
      b.shelfAsks = (b.shelfAsks || []).filter((x) => x.id !== askId);
    }),
    shelfNo: (askId) => later(() => { b.shelfAsks = (b.shelfAsks || []).filter((x) => x.id !== askId); }),
    switchItem: (id, key, to) => later(() => {
      const l = lineOf(order(id), key);
      l.switchedFrom = l.name; l.name = to.name; l.productId = to.productId; l.supplierId = to.supplierId; l.cost = to.cost;
      l.priceWas = null; l.ruthDecides = to.cost > l.sell;
    }),

    setStopOff: (sid, off) => later(() => {
      if (!b.trip || b.trip.state !== 'planned') { const p = tripPlan(b); b.trip = { id: 'trip-1017', state: 'planned', stops: p.stops, cash: { amount: p.cash, askedAt: null, givenAt: null, by: null }, handedInAt: null }; }
      const s = b.trip.stops.find((x) => x.supplierId === sid);
      if (s) s.off = off;
      b.trip.cash.amount = b.trip.stops.filter((x) => !x.off).reduce((t, x) => t + x.planned, 0);
    }),
    askCash: () => later(() => {
      if (!b.trip || b.trip.state !== 'planned') { const p = tripPlan(b); b.trip = { id: 'trip-1017', state: 'planned', stops: p.stops, cash: { amount: p.cash, askedAt: null, givenAt: null, by: null }, handedInAt: null }; }
      if (!b.trip.stops.some((s) => !s.off)) throw dataError('refused', 'Put a stop back to send');
      b.trip.state = 'cash'; b.trip.cash.askedAt = clock();
      // Esther gives it at once in the demo, so the trip can go on.
      b.trip.cash.givenAt = clock(); b.trip.cash.by = b.team.find((m) => m.role === 'accounts')?.id || null; b.trip.state = 'on';
    }),
    takeBackCash: () => later(() => {
      const t = b.trip, esther = b.team.find((m) => m.role === 'accounts');
      if (!t || t.state !== 'cash') throw dataError('refused', `${esther ? esther.name.split(' ')[0] : 'Accounts'} has given it`, 'given');
      t.state = 'planned'; t.cash = { ...t.cash, askedAt: null, givenAt: null, by: null };
    }),
    setOff: () => later(() => undefined),
    stopDone: (sid, counts: StopCount[], paid: UGX) => later(() => {
      const s = b.trip?.stops.find((x) => x.supplierId === sid);
      if (!b.trip || !s) throw dataError('missing', 'No such stop');
      counts.forEach((c) => lineOf(order(c.orderId), c.key));
      const n = withStopDone(b, sid, counts, paid, clock());
      b.orders = n.orders; b.trip = n.trip;
    }),
    undoStop: (sid) => later(() => {
      const s = b.trip?.stops.find((x) => x.supplierId === sid);
      if (!b.trip || !s) throw dataError('missing', 'No such stop');
      if (b.trip.state === 'in') throw dataError('refused', 'Already handed in');
      s.paid = null; s.done = false; s.doneAt = null;
    }),
    askCarton: (id, key) => later(() => {
      const c = lineOf(order(id), key).carton;
      if (!c) throw dataError('refused', 'That line has changed');
      if (c.state !== 'ask') throw dataError('refused', 'Asked already', 'asked');
      c.state = 'waiting'; c.askedAt = clock(); c.askId = 'rb-' + id + '-' + key;
    }),
    yardNote: (tripId, why) => later(() => {
      const t = b.trip && b.trip.state === 'in' ? b.trip : b.handedIn;
      const c = t ? t.stops.map((x) => x.check).find((x) => x && x.tripId === tripId) : null;
      if (!c || !c.lines.length) throw dataError('refused', 'The check-in matches');
      if (c.note) throw dataError('refused', 'Sent already', 'sent');
      c.note = { why, at: clock() };
    }),
    handIn: () => later(() => {
      if (!b.trip) throw dataError('missing', 'No trip');
      b.trip.state = 'in'; b.trip.handedInAt = clock();
    }),

    leaveQuestion: (id) => later(() => { b.questions = (b.questions || []).filter((q) => q.id !== id); }),
    correctPickup: (id, _tripId, lines: StopCount[]) => later(() => {
      const q = (b.questions || []).find((x) => x.id === id);
      if (!q || q.shut) throw dataError('refused', 'The Store has counted it in. Its count stands.');
      lines.forEach((x) => { lineOf(order(x.orderId), x.key).got = x.got; });
      b.questions = (b.questions || []).filter((x) => x.id !== id);
    }),

    confirmPrice: (sid, productId, item, price) => later(() => {
      if (!(price > 0)) throw dataError('refused', 'Type their price first', 'noprice');
      const p = b.prices.find((x) => x.supplierId === sid && x.item === item);
      if (p) { p.price = price; p.at = clock(); } else b.prices.push({ item, productId, supplierId: sid, price, unit: 'pcs', at: clock() });
    }),
    suggestPhone: () => later(() => undefined),
    askSourcing: () => later(() => undefined),
  };
}
