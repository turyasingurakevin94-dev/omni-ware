/*
 * The rows buyer.html reads, turned into the Buyer app's books
 * (src/core/buyer/types.ts). Pure: raw rows in, BuyerBooks out, so a test
 * can hand it sample rows (test/buyer-supabase-rows.test.js).
 *
 * Choices (docs/spec/04-screens-buyer-data.md):
 *   - a line is named by items[].lineId (made 'L<order>-<index>' when missing, §0);
 *   - lines on our shelf ('__stock__') are not the Buyer's: nothing to ask, nothing to buy. They are left out;
 *   - a removed line comes from payload.droppedLines (it has no lineId: its key is 'dropped:<n>', read only);
 *   - a "yes" whose terms no longer match (stale, buyer.html "again") reads To ask;
 *   - a round is the trips of one runner sharing an id stem (§7 #4); "done here" and what was
 *     paid come from the phone's keep until the hand-in (keep.ts).
 */
import { phoneOrderId, RESTOCK } from './shelf.ts';
import type { Row } from '../../supabase/client.ts';
import { membersOf } from '../../supabase/rows.ts';
import { dayOf } from '../../time.ts';
import type { Member, Ms, Session } from '../../types.ts';
import type { AskWay, BLine, BOrder, BStatus, BuyerBooks, CheckLine, Confirm, ListPrice, OutOf, Question, ShelfAsk, Stop, StopCheck, Supplier, Trip, YardWhy } from '../types.ts';
import { gotOf, linePaid, locParts, offNow, priceRowOf, rankedAtQty, roundOrder, runsToGo, soldPerMonth, stem, tripPlanned, tripsCovering, type PriceRow, type Run } from './buy.ts';
import type { Keep } from './keep.ts';
import { newPriceOf } from './short.ts';
import { readyOf } from './ready.ts';
import { agedOff, buyable, confirmState, createdMs, hasSaid, priceWaits, quoteOf, received, SHELF, type Q } from './order.ts';
import { checkDiffers, checkStep } from '../rules.ts';

export interface Raw {
  session: Session;
  members: Row[]; staff: Row[]; agents: Row[];
  suppliers: Row[]; products: Row[]; prices: Row[];
  quotes: Row[]; trips: Row[]; handoffs: Row[]; restock: Row[];
  /** A supplier phone the Buyer saved on this phone (ow-buyer-phones:<shop>). */
  phones: Record<string, string>;
  keep: Keep;
  now: Ms;
  /** Orders with an open ask to cancel (cancel_asks, X-1): held. */
  cancelAsked?: number[];
  /** The cancel asks answered (cancel_asks accepted / declined: quote_id, status, decided_at, decided_by), B-5. */
  cancelAnswers?: Row[];
  /** Who is in the supplier app (suppliers_in_app), and their open questions for the Buyer (supplier_questions); 0199. */
  inApp?: Row[];
  questions?: Row[];
  /** store_asks, kind restock, still sent. */
  storeAsks?: Row[];
}

const ms = (v: unknown): Ms | null => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v;
  const n = Date.parse(String(v));
  return isNaN(n) ? (Number(v) || null) : n;
};
const LIVE: BStatus[] = ['draft', 'awaiting_goods', 'preparing', 'pending_delivery'];
const HOW: Record<string, AskWay> = { app: 'app', wa: 'whatsapp', phone2: 'whatsapp', call: 'call', person: 'visit' };

/** The Buyer's staff row (buyer.html:894 myStaff): the runner id on a trip. */
export const myStaffOf = (raw: Pick<Raw, 'staff' | 'session'>): Row | null => raw.staff.find((s) => s.user_id && String(s.user_id) === raw.session.userId) || null;

/** "Name — 4 inch / flat" (buyer.html:906 productVariantLabel). */
export function itemName(products: Row[], pid: unknown, vi: unknown, fallback: string): string {
  const p = products.find((x) => String(x.id) === String(pid));
  if (!p) return fallback;
  const v = vi == null || vi === '' || !Array.isArray(p.variants) ? null : p.variants[Number(vi)];
  return v && v.combo ? `${p.name} — ${Object.values(v.combo).join(' / ')}` : String(p.name || fallback);
}

function confirmOf(q: Q, sid: string): Confirm | null {
  const rec = (q.supplierConfirms || {})[sid];
  if (!rec) return null;
  const c = confirmState(q, sid), how = c.askedHow ? HOW[c.askedHow] || 'whatsapp' : 'whatsapp';
  if (c.state === 'stale') return { state: 'asked', askedAt: null, answeredAt: null, how: null };
  // A new price waits on the Buyer (short.ts): they have the goods, and only the lines at a new price are held (newPriceOf).
  if (c.state === 'confirmed' || c.state === 'problem' || hasSaid(rec)) {
    return { state: c.state === 'problem' ? 'notfound' : 'found', askedAt: c.askedAt || c.at, answeredAt: c.at, how: c.askedAt ? how : null, app: rec.by === 'supplier' };
  }
  return { state: 'asked', askedAt: c.askedAt, answeredAt: null, how: c.askedAt ? how : null };
}

/** What came for a line: the yard's count once received, else the newest answer on a trip still standing. */
function gotFor(q: Q, it: Row, trips: Row[]): number | null {
  if (received(it)) return Number(it.receivedQty);
  const on = trips.filter((t) => !t.voided).filter((t) => tripsCovering([{ ...t, status: 'open' }], q, q.id, it.lineId).length)
    .sort((a, b) => (ms(b.created_at) || 0) - (ms(a.created_at) || 0));
  for (const t of on) {
    const l = (t.lines || []).find((x: Row) => String(x.orderId) === String(q.id) && String(x.lineId) === String(it.lineId));
    if (l && gotOf(l) != null) return gotOf(l);
  }
  return null;
}

function lineOf(q: Q, it: Row, idx: number, products: Row[], trips: Row[]): BLine {
  const oo: Row | null = !it.supplierId && it.outOf && it.outOf.supplierId ? it.outOf : null;
  const outOf: OutOf | null = oo && { supplierId: String(oo.supplierId), at: ms(oo.at) || 0, have: Number(oo.have) || 0, asked: Number(oo.asked) || 0 };
  const cw = it.clientWaits && typeof it.clientWaits === 'object' ? it.clientWaits : it.clientWaits ? {} : null;
  return {
    idx, key: String(it.lineId), name: itemName(products, it.productId, it.variantIdx, String(it.productName || 'Item')),
    productId: it.productId != null ? String(it.productId) : null, variantIdx: it.variantIdx == null || it.variantIdx === '' ? null : Number(it.variantIdx), qty: Number(it.qty) || 0, unit: String(it.unit || ''),
    cost: Math.round(Number(it.price) || 0), sell: Math.round(Number(it.sellPrice) || 0),
    supplierId: it.supplierId ? String(it.supplierId) : null, newPrice: it.supplierId && confirmState(q, String(it.supplierId)).state !== 'stale' ? newPriceOf(q, it) : null, outOf,
    priceWas: Number(it.priceWas) > 0 ? Math.round(Number(it.priceWas)) : null, repricedAt: ms(it.repricedAt),
    ruthDecides: priceWaits(it), priceComing: !!it.priceAsk, clientWaits: cw ? { at: ms(cw.at) || 0, via: cw.via === 'sourcing' ? 'sourcing' : null } : null,
    removed: null, switchedFrom: it.switchedFrom && it.switchedFrom.name ? String(it.switchedFrom.name) : null,
    got: gotFor(q, it, trips),
  };
}

export function orderOf(q: Q, products: Row[], trips: Row[]): BOrder {
  const items: Row[] = (q.items || []).filter(Boolean);
  const lines = items.map((it, i) => (it.supplierId === SHELF ? null : lineOf(q, it, i, products, trips))).filter((l): l is BLine => !!l);
  (Array.isArray(q.droppedLines) ? q.droppedLines : []).forEach((d: Row, i: number) => lines.push({
    idx: items.length + i, key: 'dropped:' + i, name: itemName(products, d.productId, d.variantIdx, String(d.productName || 'Item')),
    productId: d.productId != null ? String(d.productId) : null, qty: Number(d.qty) || 0, unit: String(d.unit || ''), cost: 0, sell: Math.round(Number(d.sellPrice) || 0),
    supplierId: null, priceWas: null, repricedAt: null, ruthDecides: false, clientWaits: null,
    removed: { at: ms(d.droppedAt) || 0, reason: String(d.reason || '') }, switchedFrom: null, got: null,
  }));
  const confirms: Record<string, Confirm> = {};
  Object.keys(q.supplierConfirms || {}).forEach((sid) => { const c = confirmOf(q, sid); if (c) confirms[sid] = c; });
  return {
    id: phoneOrderId(q.id) as number, client: String((q.client && q.client.name) || 'Unnamed client'), customerId: q.customerId ? String(q.customerId) : null,
    // An agent's order is the agent's: the Buyer reads "Nuwa sees", not "Sales sees" (LINEUP B1-1).
    sellerId: q.originAgentId ? AGENT + String(q.originAgentId) : String(q.takenBy || q.user_id || ''), status: (q.cancelledAt ? 'cancelled' : q.status) as BStatus,
    placedAt: createdMs(q), lines, confirms,
  };
}

/**
 * A supplier's record from the asks: asked, found (said yes), and the median minutes to answer — over the last
 * 30 days on orders not voided (BUY-2). A yes, or a no, always counts as asked (a supplier-app answer carries no
 * askedAt), so found is never more than asked ("31 of 3" before).
 */
const RECORD_DAYS = 30;
function supplierOf(s: Row, quotes: Q[], phones: Record<string, string>, now: Ms, inApp: Row[] = []): Supplier {
  const id = String(s.id), from = now - RECORD_DAYS * 864e5;
  const recs = quotes.filter((q) => !q.voided && !q.cancelledAt).map((q) => (q.supplierConfirms || {})[id])
    .filter((r: Row | undefined) => !!r && Math.max(ms(r.askedAt) || 0, ms(r.at) || 0) >= from) as Row[];
  const mins = recs.filter((r) => r.askedAt && r.at && r.at > r.askedAt && r.state !== 'pending').map((r) => (r.at - r.askedAt) / 60000).sort((a, b) => a - b);
  const phone = String(s.phone || s.phone2 || phones[id] || '');
  const parts = locParts(s.location);
  return {
    id, name: String(s.name || ''), place: parts[parts.length - 1] || '', phone, whatsapp: !!phone, inApp: inApp.some((a) => String(a.supplier_id) === id && a.pushes === true),
    found: recs.filter((r) => r.state === 'confirmed').length, asked: recs.filter((r) => r.askedAt || r.state === 'confirmed' || r.state === 'problem').length,
    replyMins: mins.length ? Math.round(mins[Math.floor(mins.length / 2)]) : null,
  };
}

function listPriceOf(r: PriceRow, products: Row[]): ListPrice | null {
  const price = r.wholesale != null ? r.wholesale : r.retail;
  if (price == null) return null;
  return { item: itemName(products, r.productId, r.variantIdx, 'Item'), productId: r.productId != null ? String(r.productId) : null, supplierId: String(r.supplierId), price: Math.round(price), unit: r.unit, variantIdx: r.variantIdx, packUnit: r.packUnit, packQty: r.packQty, at: ms(r.date) || 0 };
}

/** buyer.html:3841 roundCashAsk: today's open cash ask no round took yet, for these suppliers (any, when none given). */
export function pendingCashAsk(raw: Raw, sids: string[] | null): Row | null {
  const key = (xs: unknown[]) => xs.map(String).sort().join(','), today = dayOf(raw.now);
  return raw.handoffs.filter((h) => h.kind === 'trip_cash' && h.status !== 'withdrawn' && String(h.ref || '').startsWith('round:') && !(h.payload || {}).round && h.cash_back == null
    && dayOf(ms(h.created_at) || 0) === today && (sids == null || key((h.payload || {}).supplierIds || []) === key(sids))
    && !raw.trips.some((t) => !t.voided && ((h.payload || {}).supplierIds || []).map(String).includes(String(t.supplier_id)) && (ms(t.created_at) || 0) > (ms(h.created_at) || 0)))
    .sort((a, b) => (ms(a.created_at) || 0) - (ms(b.created_at) || 0)).slice(-1)[0] || null;
}

/** My rounds by stem, each in creation order (buyer.html:4049 roundStops). Supplier deliveries are no round. */
export function myRounds(raw: Raw): Row[][] {
  const me = myStaffOf(raw);
  if (!me) return [];
  const by = new Map<string, Row[]>();
  raw.trips.filter((t) => String(t.assigned_worker_id) === String(me.id)).forEach((t) => { const k = stem(t.id); by.set(k, [...(by.get(k) || []), t]); });
  return [...by.values()].map((r) => r.sort((a, b) => (ms(a.created_at) || 0) - (ms(b.created_at) || 0)))
    .sort((a, b) => (ms(b[0].created_at) || 0) - (ms(a[0].created_at) || 0));
}
export const liveRound = (raw: Raw): Row[] | null => myRounds(raw).find((r) => r.some((t) => !t.voided && t.status === 'collecting')) || null;

const WHY: YardWhy[] = ['gave', 'road', 'dunno'];
const num = (v: unknown): number | null => (v == null || v === '' || !isFinite(Number(v)) ? null : Number(v));

/** A customer's order line. A count the yard differs on, or a supplier disputes, is explained for these only: a shelf line's difference is the Store's and the Manager's (trip.difference). */
const isOrderLine = (l: Row): boolean => l.orderId !== RESTOCK && phoneOrderId(l.orderId) != null;

/**
 * The Store's check-in of one stop (buyer.html:4567 tripYardDiffs): the lines whose yardQty is not what the Buyer
 * said came (gotQty); the Buyer's yard note on it (buyer_handoffs yard_note, ref = the trip row); when the Manager
 * took it (difference_accepted_at, 0122). Null until the Store checked it in.
 */
export function checkOf(t: Row, raw: Pick<Raw, 'handoffs' | 'products'>): StopCheck | null {
  const ls: Row[] = Array.isArray(t.lines) ? t.lines : [];
  if (!t.yard_checked_at && !ls.some((l) => num(l.yardQty) != null)) return null;
  const lines: CheckLine[] = ls.filter((l) => isOrderLine(l)).map((l) => ({ l, you: gotOf(l), yard: num(l.yardQty) }))
    .filter((x) => x.you != null && x.yard != null && x.you !== x.yard)
    .map(({ l, you, yard }) => ({
      orderId: phoneOrderId(l.orderId) as number, key: String(l.lineId), name: itemName(raw.products, l.productId, l.variantIdx, String(l.productName || 'Item')),
      you: you as number, yard: yard as number, cost: Math.round(Number(l.gotPrice != null ? l.gotPrice : l.expectedPrice) || 0),
    }));
  const h = raw.handoffs.filter((x) => x.kind === 'yard_note' && x.status !== 'withdrawn' && String(x.ref || '') === String(t.id))
    .sort((a, b) => (ms(a.created_at) || 0) - (ms(b.created_at) || 0)).slice(-1)[0];
  const why = h ? String((h.payload || {}).why || '') as YardWhy : null;
  return {
    tripId: String(t.id), by: t.yard_checked_by ? String(t.yard_checked_by) : null, at: ms(t.yard_checked_at), lines,
    note: h ? { why: why && WHY.includes(why) ? why : 'dunno', at: ms(h.created_at) } : null,
    taken: ms(t.difference_accepted_at),
  };
}

const stopOfTrip = (t: Row, keep: Keep, raw: Pick<Raw, 'handoffs' | 'products'>): Stop => {
  const k = keep.pay[t.id] || {}, collected = t.status === 'collected' || t.status === 'confirmed';
  const lines = (Array.isArray(t.lines) ? t.lines : []).filter((l: Row) => phoneOrderId(l.orderId) != null)
    .map((l: Row) => ({ orderId: phoneOrderId(l.orderId) as number, key: String(l.lineId) }));
  const fromLines = (t.lines || []).reduce((s: number, l: Row) => s + linePaid(l), 0);
  const paid = collected ? Math.round(t.pay && t.pay.amount != null ? Number(t.pay.amount) : fromLines) : k.done ? Math.round(Number(k.amount) || 0) : null;
  return { supplierId: String(t.supplier_id), lines, planned: Math.round(tripPlanned(t)), paid, done: collected || !!k.done, doneAt: k.done ? ms(k.done) : collected ? ms(t.collected_at) : null, off: !!t.voided, ready: readyOf(t), check: collected ? checkOf(t, raw) : null };
};
const stopOfRun = (r: Run, off: boolean): Stop => ({
  supplierId: r.supplierId, lines: r.lines.map((l) => ({ orderId: phoneOrderId(l.q.id) as number, key: String(l.it.lineId) })), planned: Math.round(r.total), paid: null, done: false, off,
});

/** The one trip the app shows: my round on the road, else the cash ask, else the plan, else today's round handed in. */
function roundTrip(raw: Raw, r: Row[], state: Trip['state']): Trip {
  const id = stem(r[0].id);
  const h = raw.handoffs.filter((x) => x.kind === 'trip_cash' && x.status !== 'withdrawn' && String((x.payload || {}).round || '') === id).slice(-1)[0] || null;
  return {
    id, state, stops: r.map((t) => stopOfTrip(t, raw.keep, raw)),
    cash: {
      amount: h ? Math.round(Number(h.payload.amount) || 0) : r.reduce((s, t) => s + (Number(t.cash_given) || 0), 0),
      askedAt: h ? ms(h.created_at) : null, givenAt: h && h.status === 'done' ? ms(h.done_at || h.created_at) : null, by: null,
    },
    handedInAt: state === 'in' ? Math.max(...r.map((t) => ms(t.collected_at) || 0)) : null,
  };
}

export function tripOf(raw: Raw, runs: Run[]): Trip | null {
  const live = liveRound(raw);
  if (live) return roundTrip(raw, live, 'on');
  const ordered = roundOrder(runs, raw.suppliers);
  const ask = pendingCashAsk(raw, null);
  if (ask) {
    const sids = ((ask.payload || {}).supplierIds || []).map(String);
    return {
      id: 'plan', state: ask.status === 'done' ? 'on' : 'cash', stops: ordered.map((r) => stopOfRun(r, !sids.includes(r.supplierId))),
      cash: { amount: Math.round(Number((ask.payload || {}).amount) || 0), askedAt: ms(ask.created_at), givenAt: ask.status === 'done' ? ms(ask.done_at || ask.created_at) : null, by: null },
      handedInAt: null,
    };
  }
  if (ordered.length) {
    const off = offNow(ordered, raw.keep, raw.now), stops = ordered.map((r) => stopOfRun(r, off.includes(r.supplierId)));
    return { id: 'plan', state: 'planned', stops, cash: { amount: stops.filter((s) => !s.off).reduce((t, s) => t + s.planned, 0), askedAt: null, givenAt: null, by: null }, handedInAt: null };
  }
  return handedInOf(raw);
}

/** Today's round handed in, the newest (its check-in and Ruth's answer stay seen). */
export function handedInOf(raw: Raw): Trip | null {
  const today = dayOf(raw.now);
  const back = myRounds(raw).find((r) => r.some((t) => !t.voided) && r.every((t) => t.voided || t.status === 'collected' || t.status === 'confirmed')
    && r.some((t) => t.collected_at && dayOf(ms(t.collected_at) || 0) === today));
  return back ? roundTrip(raw, back, 'in') : null;
}

/** The counts still to explain (rules.toExplain), of the rounds handed in today or yesterday: the Store may count in the morning. */
function differsOf(raw: Raw): NonNullable<BuyerBooks['differs']> {
  const from = raw.now - 2 * 864e5;
  return myRounds(raw).filter((r) => r.some((t) => !t.voided && t.status === 'confirmed' && (ms(t.collected_at) || 0) > from))
    .map((r) => roundTrip(raw, r, 'in'))
    .flatMap((t) => checkDiffers(t).filter((s) => checkStep(s.check) === 'differs').map((stop) => ({ stop, backAt: t.handedInAt })));
}

/** B-5 · cancelled today (0177 cancel_order: voided, cancelledAt, cancelledBy): the Buyer stops buying; it reads "Cancelled · Ruth". */
const cancelledToday = (q: Q, now: Ms): boolean => (!!q.voided || q.status === 'cancelled') && q.cancelledAt != null && dayOf(ms(q.cancelledAt) || 0) === dayOf(now);
/** B-5 · Ruth kept it today (cancel_asks declined, no ask open since): it is back at its stage, "Kept · Ruth". */
function keptOf(raw: Raw, q: Q): { by: string | null; at: Ms } | null {
  if ((raw.cancelAsked || []).includes(Number(q.id))) return null;
  const a = (raw.cancelAnswers || []).filter((x) => String(x.quote_id) === String(q.id) && x.status === 'declined' && x.decided_at && dayOf(ms(x.decided_at) || 0) === dayOf(raw.now))
    .sort((x, y) => (ms(x.decided_at) || 0) - (ms(y.decided_at) || 0)).slice(-1)[0];
  return a ? { by: a.decided_by ? String(a.decided_by) : null, at: ms(a.decided_at) as Ms } : null;
}

/**
 * "Not right" from a supplier (0199 supplier_questions, task supplier.confirm), oldest first, with the lines he took.
 * The count can be put right (0202) only on a pickup handed in that the Store has not counted in.
 */
export function questionsOf(raw: Pick<Raw, 'questions' | 'trips' | 'products'>): Question[] {
  return (raw.questions || []).map((x) => {
    const id = String(x.ref || '').replace(/^trip:/, ''), t = raw.trips.find((r) => String(r.id) === id);
    const shut: Question['shut'] = x.about !== 'pickup' || x.why !== 'how_many' ? 'money' : !t || t.status === 'confirmed' || t.yard_checked_at ? 'counted' : t.status !== 'collected' ? 'road' : null;
    return {
      id: Number(x.id), supplierId: String(x.supplier_id), why: String(x.why || ''), at: ms(x.at) || 0, tripId: t ? id : '', shut,
      lines: (t && Array.isArray(t.lines) ? t.lines : []).filter((l: Row) => isOrderLine(l)).map((l: Row) => ({
        orderId: phoneOrderId(l.orderId) as number, key: String(l.lineId), name: itemName(raw.products, l.productId, l.variantIdx, String(l.productName || 'Item')), unit: String(l.unit || ''),
        got: gotOf(l) ?? 0, qty: Number(l.qty) || 0,
      })),
    };
  });
}

/** The cheapest on the list for that many of an item (the row runsToGo will buy from), or null. */
export function cheapestFor(prices: PriceRow[], productId: unknown, variantIdx: unknown, qty: number): { supplierId: string; each: number; unit: string } | null {
  const r = rankedAtQty(prices, String(productId), variantIdx, qty).find((x) => x.purchasePrice != null);
  return r && r.purchasePrice != null ? { supplierId: String(r.supplierId), each: Math.round(r.purchasePrice), unit: String(r.unit || '') } : null;
}

/** The Store's open asks for more (W21a), less any already answered by a shelf buy still to make. */
export function shelfAsksOf(raw: Pick<Raw, 'storeAsks' | 'products'>, prices: PriceRow[]): ShelfAsk[] {
  return (raw.storeAsks || []).filter((a) => a.status === 'sent').map((a): ShelfAsk => {
    const p: Row = a.payload || {}, qty = Math.max(1, Math.round(Number(p.qty) || 1));
    const vi = p.variantIdx == null || p.variantIdx === '' ? null : Number(p.variantIdx);
    const best = cheapestFor(prices, p.productId, vi, qty);
    return {
      id: String(a.id), productId: String(p.productId || a.ref || ''), variantIdx: vi, name: itemName(raw.products, p.productId, vi, String(p.name || 'Item')),
      qty, unit: String(p.unit || ''), out: p.when === 'out', by: String(a.asked_by_name || ''), at: ms(a.created_at) || 0,
      best: best && { supplierId: best.supplierId, each: best.each },
    };
  }).sort((x, y) => x.at - y.at);
}

/** The shop's agents as people an order can come from (id 'agent:<id>'): named, never a login. */
const AGENT = 'agent:';
function agentMembers(agents: Row[]): Member[] {
  return (agents || []).filter((a) => a && a.id != null && a.name).map((a): Member => {
    const name = String(a.name).trim(), w = name.split(/\s+/);
    return { id: AGENT + String(a.id), name, initials: ((w[0] || '')[0] || '').toUpperCase() + ((w[1] || w[0] || '')[w[1] ? 0 : 1] || '').toUpperCase(), role: 'staff', tint: 't3' as Member['tint'], presence: null, presenceSince: null, inChat: null, typingIn: null };
  });
}

/** The books, from the rows. */
export function booksOf(raw: Raw): BuyerBooks {
  const s = raw.session, quotes = raw.quotes.map(quoteOf);
  const team = [...membersOf(raw.members, raw.staff, [], s.userId), ...agentMembers(raw.agents)];
  const me: Member = team.find((m) => m.id === s.userId) || { id: s.userId, name: s.name, initials: s.name.slice(0, 2).toUpperCase(), role: s.role, tint: 'me', presence: null, presenceSince: null, inChat: null, typingIn: null };
  const prices = raw.prices.map(priceRowOf);
  const runs = runsToGo(quotes.filter(buyable(raw.cancelAsked)), raw.trips, prices, raw.restock, raw.now, soldPerMonth(quotes, raw.now));
  const held = raw.cancelAsked || [];
  const orders: BOrder[] = quotes.filter((q) => !q.voided && !q.cancelledAt && !agedOff(q, raw.now) && LIVE.includes(q.status))
    .map((q): BOrder => ({ ...orderOf(q, raw.products, raw.trips), hold: held.includes(Number(q.id)) ? 'cancel' as const : null, kept: keptOf(raw, q), test: !!q.qa }))
    .concat(quotes.filter((q) => cancelledToday(q, raw.now)).map((q): BOrder => ({ ...orderOf(q, raw.products, raw.trips), status: 'cancelled' as const, cancelled: { by: q.cancelledBy ? String(q.cancelledBy) : null, at: ms(q.cancelledAt) as Ms } }))
      .filter((o) => o.lines.some((l) => !l.removed)));
  // A carton far bigger than the order (rules.cartonOf), on the line it is for.
  runs.forEach((r) => r.lines.forEach((l) => {
    if (!l.carton) return;
    const line = orders.find((o) => o.id === phoneOrderId(l.q.id))?.lines.find((x) => x.key === String(l.it.lineId));
    if (line) line.carton = l.carton;
  }));
  const trip = tripOf(raw, runs);
  return {
    me, team, orders,
    suppliers: raw.suppliers.map((x) => supplierOf(x, quotes, raw.phones, raw.now, raw.inApp)),
    prices: prices.map((r) => listPriceOf(r, raw.products)).filter((p): p is ListPrice => !!p),
    trip, handedIn: trip && trip.state === 'in' ? null : handedInOf(raw), differs: differsOf(raw),
    questions: questionsOf(raw),
    shelfAsks: shelfAsksOf(raw, prices),
    savedAt: raw.now,
  };
}
