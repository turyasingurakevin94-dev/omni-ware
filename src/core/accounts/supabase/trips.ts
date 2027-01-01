/*
 * The Buyer's cash and the goods the yard counted in, from their rows: buyer_handoffs (trip_cash, own_money,
 * paper_bill) with collection_trips, and store_asks (goods that were extra). accounts.html:1441 accLooseCash,
 * 2640 ownStops, 6365 latestTripLines, 6374 tripLineGot, 6631 tripsToCount.
 */
import { whole } from '../../money.ts';
import type { Row } from '../../supabase/client.ts';
import type { Ms, UGX } from '../../types.ts';
import type { BillLine, Delivery, TripCash } from '../types.ts';
import type { Raw } from './read.ts';

const num = (v: unknown): number => Number(v) || 0;
const str = (v: unknown): string => (v == null ? '' : String(v));
const ms = (v: unknown): Ms | null => { const n = Date.parse(str(v)); return Number.isNaN(n) ? null : n; };

/** A round's id: its stops share a stem (accounts.html:2636 tripRoundOf). */
export const stem = (id: string): string => (/^(TRIP-[A-Za-z0-9]+)-[0-9]+$/.exec(id) || [])[1] || id;

const yardOf = (l: Row): number => num(l.yardQty != null ? l.yardQty : l.gotQty);
const gotOf = (l: Row): number | null => { const n = Number(l.gotQty); return l.gotQty != null && Number.isFinite(n) && n >= 0 ? n : null; };
const linePaid = (l: Row): number => (gotOf(l) || 0) * num(l.gotPrice != null ? l.gotPrice : l.expectedPrice);
const linesOf = (t: Row): Row[] => (Array.isArray(t.lines) ? t.lines : []);
/** What was paid at a stop: the sum the Buyer typed, else its lines (accounts.html:2638 tripStopPaid). */
const stopPaid = (t: Row): UGX => { const a = t.pay && Number(t.pay.amount); return Math.round(a > 0 ? a : linesOf(t).reduce((s, l) => s + linePaid(l), 0)); };
const isBack = (t: Row): boolean => t.status === 'collected' || t.status === 'confirmed';
const isOwn = (t: Row): boolean => !!(t.pay && t.pay.own);

/** Whose trip it was, by round: the Buyer who went, not who counted the cash. */
export function buyersOf(raw: Raw): Map<string, string> {
  const user = new Map(raw.staff.filter((s) => s.user_id).map((s) => [str(s.id), str(s.user_id)]));
  return new Map(raw.trips.flatMap((t): [string, string][] => { const u = user.get(str(t.assigned_worker_id)); return u ? [[stem(str(t.id)), u]] : []; }));
}

/** Cash given and no trip on it for this long: it is asked back. */
const UNUSED_AFTER = 3600e3;

export function tripsOf(raw: Raw): TripCash[] {
  const names = new Map(raw.suppliers.map((s) => [str(s.id), str(s.name)]));
  const userOfStaff = new Map(raw.staff.map((s) => [str(s.id), s.user_id ? str(s.user_id) : 'staff:' + s.id]));
  const rounds = new Map<string, Row[]>();
  raw.trips.filter((t) => !t.voided && str(t.assigned_worker_id) !== '__supplier__').forEach((t) => { const k = stem(str(t.id)); rounds.set(k, [...(rounds.get(k) || []), t]); });
  const stop = (t: Row) => ({ supplierId: t.supplier_id ? str(t.supplier_id) : null, supplier: names.get(str(t.supplier_id)) || 'Supplier', amount: stopPaid(t), orders: [...new Set(linesOf(t).filter((l) => l.orderId != null).map((l) => num(l.orderId)))] });
  const last = (ts: Row[], key: string): Ms | null => ts.reduce<Ms | null>((m, t) => Math.max(m || 0, ms(t[key]) || 0) || null, null);

  /** One cash: given, the stops it paid, back once every stop is in. */
  const cash = (id: string, who: string, h: Row | null, ts: Row[]): TripCash => {
    const p: Row = (h && h.payload) || {}, onTrip = ts.reduce((s, t) => s + num(t.cash_given), 0), given = onTrip > 0 ? onTrip : num(p.amount);
    const done = !h || h.status === 'done', counted = ts.length > 0 && ts.every((t) => t.cash_count);
    // One count is written on every stop it covers (cash_count.group): it is one sum of money.
    const counts = new Map(ts.filter((t) => t.cash_count).map((t) => [Array.isArray(t.cash_count.group) ? t.cash_count.group.join() : str(t.id), t.cash_count as Row]));
    const sum = [...counts.values()].reduce((s, x) => s + num(x.counted ?? x.amount), 0);
    return {
      id, who, askedAt: ms(h ? h.created_at : ts[0] && ts[0].created_at) || 0, asked: whole(p.asked ?? p.amount ?? given), withdrawn: false,
      givenAt: done ? ms(h ? h.done_at || h.created_at : ts[0] && ts[0].created_at) : null, given: done ? whole(given) : 0, from: 'cash',
      tripIds: ts.map((t) => str(t.id)), stops: ts.map(stop), handedInAt: ts.length && ts.every(isBack) ? last(ts, 'collected_at') : null,
      countedAt: h && h.cash_back ? ms(h.cash_back.at) || ms(h.done_at) : counted ? ms(ts[0].cash_count.at) || last(ts, 'collected_at') : null,
      counted: h && h.cash_back ? whole(h.cash_back.counted ?? h.cash_back.amount) : counted ? whole(sum) : null,
    };
  };

  const out: TripCash[] = [], seen = new Set<string>();
  const named = new Set(raw.handoffs.map((h) => (h.payload && h.payload.round ? str(h.payload.round) : '')));
  /**
   * Cash just given, read between the trip's start and the round written on its hand-off: the trip that carries it,
   * by the same Buyer, started after, for the same sum. Without this one 47,000 showed as two (LINEUP Ac-24).
   */
  const justStarted = (h: Row): string => {
    const p: Row = h.payload || {}, at = ms(h.done_at) || 0;
    if (h.status !== 'done' || !at || p.roundOf) return '';
    return [...rounds.entries()].find(([k, ts]) => !named.has(k) && !seen.has(k) && ts.every((t) => !isOwn(t) && (ms(t.created_at) || 0) >= at && userOfStaff.get(str(t.assigned_worker_id)) === str(h.created_by))
      && ts.reduce((n, t) => n + num(t.cash_given), 0) === num(p.amount))?.[0] || '';
  };
  raw.handoffs.filter((h) => h.kind === 'trip_cash').forEach((h) => {
    const p: Row = h.payload || {}, round = p.round ? str(p.round) : justStarted(h);
    const ts = (round && rounds.get(round) ? (rounds.get(round) as Row[]) : []).filter((t) => !isOwn(t) && t.cash_given != null);
    if (round) seen.add(round);
    // Asked for on the road, and given: its trip carries it (0197 give_trip_cash). A round that is gone took its cash with it.
    if (h.status === 'done' && (p.roundOf || (round && !ts.some((t) => num(t.cash_given) > 0)))) return;
    const t = cash(str(h.id), str(h.created_by), h, ts);
    // Given, and no round used it (from the hand-off's second version on): it comes back as it went.
    // Not in the first hour: the trip starts when the Buyer's phone hears of the cash, and "Take back" stood there while he was buying (LINEUP Ac-23).
    if (!round && h.status === 'done' && num(p.v) >= 2) { if (t.givenAt != null && raw.now - t.givenAt > UNUSED_AFTER) t.handedInAt = t.givenAt; }
    // Older cash with no round named was settled on its trips: not out any more.
    else if (!round && h.status === 'done') return;
    out.push(t);
  });
  // A stop paid from the Buyer's own pocket: nothing was given, so all of it is paid back.
  raw.handoffs.filter((h) => h.kind === 'own_money' && h.status === 'open').forEach((h) => {
    const p: Row = h.payload || {}, named: Row[] = Array.isArray(p.stops) ? p.stops : [];
    const ts = named.length ? raw.trips.filter((t) => named.some((x) => str(x.tripId) === str(t.id)) && !t.voided) : (rounds.get(str(p.round)) || []).filter(isOwn);
    const stops = ts.length ? ts.map(stop) : named.map((x) => ({ supplierId: null, supplier: str(x.supplier) || 'Supplier', amount: whole(x.amount), orders: [] }));
    const at = ms(h.created_at) || 0;
    out.push({ id: str(h.id), who: str(h.created_by), askedAt: at, asked: 0, withdrawn: false, givenAt: at, given: 0, from: 'cash', tripIds: ts.map((t) => str(t.id)), stops, handedInAt: at, countedAt: null, counted: null });
  });
  // Counted, and what the Buyer paid over is still owed to them (cash_count.owes, 0197): the whole of it is paid back.
  const owed = new Set<string>();
  raw.trips.filter((t) => !t.voided && t.cash_count && num(t.cash_count.owes) > 0 && !t.cash_count.owesPaid).forEach((t) => {
    const ids = Array.isArray(t.cash_count.group) ? t.cash_count.group.map(str) : [str(t.id)], at = ms(t.cash_count.at) || 0;
    if (owed.has(ids[0])) return;
    owed.add(ids[0]);
    out.push({ id: 'owed:' + ids[0], who: userOfStaff.get(str(t.assigned_worker_id)) || '', askedAt: at, asked: 0, withdrawn: false, givenAt: at, given: 0, from: 'cash', tripIds: ids, stops: [{ supplierId: null, supplier: 'Paid over', amount: whole(t.cash_count.owes), orders: [] }], handedInAt: at, countedAt: null, counted: null });
  });
  // Cash on a trip with no hand-off (before 0125, or the owner's app started it).
  rounds.forEach((all, k) => {
    const ts = all.filter((t) => !isOwn(t) && t.cash_given != null);
    if (seen.has(k) || !ts.length || ts.every((t) => t.cash_count)) return;
    out.push(cash('round:' + k, userOfStaff.get(str(ts[0].assigned_worker_id)) || '', null, ts));
  });
  return out.sort((a, b) => a.askedAt - b.askedAt);
}

/** How long a delivery with no bill stays a job. */
const RECORD_DAYS = 30;

/** What still needs its bill: a supplier's own delivery checked in, an extra Ruth kept, a paper the Buyer passed on; and what was paid for and never came (they owe us). */
export function deliveriesOf(raw: Raw): Delivery[] {
  const from = raw.now - RECORD_DAYS * 864e5, billed = new Set<string>(), taken = new Set<string>();
  raw.bills.forEach((b) => { const p: Row = b.payload || {}; if (p.voided) return; if (p.owesUs) taken.add(str(p.differenceId)); else [p.deliveryId, p.tripId].forEach((x) => { if (x) billed.add(str(x)); }); });
  const out: Delivery[] = [];
  raw.trips.filter((t) => !t.voided && t.status === 'confirmed' && str(t.assigned_worker_id) === '__supplier__' && !billed.has(str(t.id)) && (ms(t.confirmed_at) || 0) >= from).forEach((t) => {
    // A line bought for an order is billed with that order (accounts.html:6371): only the rest is a bill here.
    const lines = linesOf(t).filter((l) => !l.orderId && yardOf(l) > 0).map((l): BillLine => {
      const price = num(l.gotPrice != null ? l.gotPrice : l.expectedPrice);
      return { productId: l.productId ? str(l.productId) : null, name: str(l.productName), qty: yardOf(l), unit: str(l.unit), price: price > 0 ? price : null };
    });
    if (lines.length) out.push({ id: str(t.id), supplierId: str(t.supplier_id), at: ms(t.confirmed_at) || 0, by: t.yard_checked_by ? str(t.yard_checked_by) : null, lines, owesUs: false, differenceId: null });
  });
  // 0197 trip.difference.decided: Ruth decided what was short; what was paid for it comes off their next bill.
  raw.trips.filter((t) => !t.voided && t.difference_accepted_at && !taken.has(str(t.id)) && (ms(t.difference_accepted_at) || 0) >= from).forEach((t) => {
    const lines = linesOf(t).filter((l) => l.yardQty != null && num(l.yardQty) < (gotOf(l) || 0) && num(l.gotPrice != null ? l.gotPrice : l.expectedPrice) > 0)
      .map((l): BillLine => ({ productId: l.productId ? str(l.productId) : null, name: str(l.productName), qty: (gotOf(l) || 0) - num(l.yardQty), unit: str(l.unit), price: num(l.gotPrice != null ? l.gotPrice : l.expectedPrice) }));
    if (lines.length) out.push({ id: OWES + t.id, supplierId: str(t.supplier_id), at: ms(t.difference_accepted_at) || 0, by: t.difference_accepted_by ? str(t.difference_accepted_by) : null, lines, owesUs: true, differenceId: str(t.id) });
  });
  const supplierOfTrip = new Map(raw.trips.map((t) => [str(t.id), str(t.supplier_id)]));
  raw.storeAsks.filter((a) => !billed.has(str(a.id)) && a.payload).forEach((a) => {
    const p: Row = a.payload, supplierId = str(p.supplierId) || supplierOfTrip.get(str(p.tripId ?? a.ref)) || '';
    if (!supplierId) return;
    out.push({ id: str(a.id), supplierId, at: ms(a.decided_at) || ms(a.created_at) || 0, by: a.asked_by ? str(a.asked_by) : null, owesUs: false, differenceId: null, lines: [{ productId: p.productId ? str(p.productId) : null, name: str(p.name), qty: num(p.qty), unit: str(p.unit), price: num(p.cost) || null }] });
  });
  raw.handoffs.filter((h) => h.kind === 'paper_bill' && h.status === 'open' && h.payload && h.payload.supplierId).forEach((h) => {
    const p: Row = h.payload, total = num(p.total ?? p.amount);
    out.push({ id: PAPER + h.id, supplierId: str(p.supplierId), at: ms(h.created_at) || 0, by: h.created_by ? str(h.created_by) : null, owesUs: false, differenceId: null, lines: [{ productId: null, name: p.number || p.billNo ? `Bill ${p.number || p.billNo}` : 'Paper bill', qty: 1, unit: '', price: total || null }] });
  });
  return out.sort((a, b) => a.at - b.at);
}
/** A paper the Buyer passed on is recorded by its hand-off, not a delivery. */
export const PAPER = 'paper:';
/** What was paid for and never came: recorded by its difference (the trip's id), not a delivery. */
export const OWES = 'owes:';
