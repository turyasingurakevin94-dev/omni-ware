/*
 * What needs Esther, and what she has done (spec §5.9). Today draws these; the count on "Needs you" is their number.
 *
 * The order: a day left open · cash the Buyer asks for · cash back to count · what a supplier says is not right · a refund ·
 * a payment with no bill, then the asks (oldest first) · an agent's cash · a bill to record · bills and statements to send. What is to pay today has its
 * own row and is not counted: Bills holds it.
 */
import { orderTotal } from '../money.ts';
import { firstWord, orderNo } from '../names.ts';
import { owingOf } from '../owing.ts';
import { addDays, dayOf } from '../time.ts';
import type { Day, Ms, UGX } from '../types.ts';
import { gapWord } from './count.ts';
import { linesOn, notClosed } from './hand.ts';
import { matchFor, fixOf } from './match.ts';
import { noBill } from './owed.ts';
import { askedAmount } from './question.ts';
import { ACCOUNTS, type AccountsBooks, type BookLine, type TripCash } from './types.ts';

export interface ToSend { kind: 'bill' | 'statement'; id: string; customerId: string | null; orderId: number | null; amount: UGX; at: Ms }

/** A statement goes again after this many days. */
export const STATEMENT_DAYS = 30;
/** How far back an unsent bill is still a job (older ones were sent by hand, before the one record of sending). */
export const SEND_DAYS = 14;

/**
 * Every bill not sent that still owes (D24; Ac-10), the newest first, then a statement to everyone who owes and had none in
 * 30 days (accounts.html:1780). A counter sale's customer has their paper: nothing to send.
 */
export function toSend(b: AccountsBooks, now: Ms): ToSend[] {
  const today = dayOf(now), from = addDays(today, -SEND_DAYS), sent = new Set(b.sent.map((s) => `${s.kind}:${s.id}`));
  const bills = b.orders
    .filter((o) => o.invoiced && !o.voided && !o.counter && !o.qa && o.customerId && o.invoicedAt != null && dayOf(o.invoicedAt) >= from && !sent.has(`bill:${o.id}`)
      // A bill is sent to be paid: one already paid in full (its receipt went with the payment) or emptied by a
      // credit note is nobody's job (Kevin, 1 Jan 2027: less bureaucracy; LINEUP Ac-10).
      && orderTotal(o) - o.paid > 0)
    .sort((x, y) => (y.invoicedAt as number) - (x.invoicedAt as number))
    .map((o): ToSend => ({ kind: 'bill', id: String(o.id), customerId: o.customerId, orderId: o.id, amount: orderTotal(o), at: o.invoicedAt as number }));
  const since = addDays(today, -STATEMENT_DAYS);
  const statements = b.customers.filter((c) => !c.qa).map((c) => ({ c, w: owingOf(b, c, today) }))
    .filter(({ c, w }) => w.owes > 0 && !b.sent.some((s) => s.kind === 'statement' && s.id === c.id && dayOf(s.at) > since))
    .sort((x, y) => y.w.age - x.w.age)
    .map(({ c, w }): ToSend => ({ kind: 'statement', id: c.id, customerId: c.id, orderId: null, amount: w.owes, at: now }));
  return [...bills, ...statements];
}

/** An agent's order whose cash is coming to the counter. */
export interface AgentCash { agentId: string; orderIds: number[]; amount: UGX; at: Ms }
export function agentCash(b: Pick<AccountsBooks, 'orders'>): AgentCash[] {
  const by = new Map<string, AgentCash>();
  b.orders.forEach((o) => {
    const left = Math.max(0, orderTotal(o) - o.paid);
    if (!o.agentId || o.cashComingAt == null || o.voided || o.cancelled || o.qa || !(left > 0)) return;
    const a = by.get(o.agentId) || { agentId: o.agentId, orderIds: [], amount: 0, at: o.cashComingAt };
    a.orderIds.push(o.id); a.amount += left; a.at = Math.min(a.at, o.cashComingAt);
    by.set(o.agentId, a);
  });
  return [...by.values()].sort((x, y) => x.at - y.at);
}

/** Cash back from a trip: what should come back, or what the Buyer paid over from their own pocket. */
export function tripBack(t: TripCash): { paid: UGX; back: UGX; over: UGX } {
  const paid = t.stops.reduce((s, x) => s + x.amount, 0);
  return { paid, back: Math.max(0, t.given - paid), over: Math.max(0, paid - t.given) };
}

export type NeedKind = 'day' | 'supplier' | 'cashAsk' | 'cashBack' | 'refund' | 'match' | 'ask' | 'agentCash' | 'record' | 'send';
export interface Need { kind: NeedKind; id: string; at: Ms; amount: UGX; customerId: string | null; by: string | null }

export function needsYou(b: AccountsBooks, now: Ms): Need[] {
  const today = dayOf(now), out: Need[] = [];
  const put = (kind: NeedKind, id: string, at: Ms, amount: UGX, customerId: string | null = null, by: string | null = null) => out.push({ kind, id, at, amount, customerId, by });
  notClosed(b, today).forEach((d) => put('day', d, 0, 0));
  b.trips.filter((t) => t.givenAt == null && !t.withdrawn).forEach((t) => put('cashAsk', t.id, t.askedAt, t.asked, null, t.who));
  b.trips.filter((t) => t.givenAt != null && t.handedInAt != null && t.countedAt == null).forEach((t) => put('cashBack', t.id, t.handedInAt as number, tripBack(t).back, null, t.who));
  b.questions.filter((q) => q.status === 'open').sort((x, y) => x.at - y.at).forEach((q) => put('supplier', String(q.id), q.at, askedAmount(b, q)));
  b.refunds.filter((r) => r.paidAt == null).forEach((r) => put('refund', r.id, r.dueAt, r.amount, r.customerId));
  const asks = b.paymentAsks.filter((a) => a.status === 'sent');
  const check: Need[] = asks.map((a) => {
    const f = fixOf(b, a);
    return { kind: f.what === 'match' ? 'match' as const : 'ask' as const, id: a.id, at: f.line ? f.line.at : a.at, amount: a.amount, customerId: a.customerId, by: a.by };
  });
  // A customer's receipt on no bill that nobody asked about: matched here all the same.
  const from = addDays(today, -SEND_DAYS);
  b.lines.filter((l) => l.day >= from && l.customerId && !asks.some((a) => a.paymentId === l.id) && noBill(b, l))
    .forEach((l) => check.push({ kind: 'match', id: 'line:' + l.id, at: l.at, amount: l.amount, customerId: l.customerId, by: l.by }));
  out.push(...check.sort((x, y) => (x.kind === y.kind ? x.at - y.at : x.kind === 'match' ? -1 : 1)));
  agentCash(b).forEach((a) => put('agentCash', a.agentId, a.at, a.amount));
  b.deliveries.forEach((d) => put('record', d.id, d.at, 0, null, d.by));
  toSend(b, now).forEach((s) => put('send', `${s.kind}:${s.id}`, s.at, s.amount, s.customerId));
  return out;
}

/** The ask and the receipt behind a 'match' or 'ask' row. */
export function checking(b: AccountsBooks, id: string, now: Ms) {
  const ask = b.paymentAsks.find((a) => a.id === id) || null;
  const line = ask ? b.lines.find((l) => l.id === ask.paymentId) || null : b.lines.find((l) => 'line:' + l.id === id) || null;
  return { ask, line, fix: ask ? fixOf(b, ask) : null, match: line && noBill(b, line) ? matchFor(b, line, ask, now) : null };
}

export interface Done {
  at: Ms;
  /** "Paid 3", "Refund given", "Corrected". */
  word: string;
  /** Signed; null when no money moved. */
  amount: UGX | null;
  /** Between our own accounts: drawn as a move, not as in or out. */
  move: boolean;
  /** Who was told, first names: "Grace, Ruth". */
  told: string;
}

/** Done today, newest first: each thing Esther did, once, from the books themselves (nothing is kept apart for it). */
export function doneToday(b: AccountsBooks, now: Ms): Done[] {
  const today = dayOf(now), me = b.me.id, out: Done[] = [];
  const on = (ms: Ms | null) => ms != null && dayOf(ms) === today;
  const first = (id: string | null) => { const m = b.members.find((x) => x.id === id); return m ? firstWord(m.name) : ''; };
  const manager = first((b.members.find((m) => m.role === 'manager') || { id: null }).id);
  const seller = (orderId: number | null) => first((b.orders.find((o) => o.id === orderId) || { placedBy: null }).placedBy);
  const put = (at: Ms, word: string, amount: UGX | null = null, told = '', move = false) => out.push({ at, word, amount, move, told });

  b.sent.filter((s) => on(s.at) && s.by === me).forEach((s) => put(s.at, s.kind === 'bill' ? 'Bill sent' : 'Statement sent'));
  b.paymentAsks.filter((a) => on(a.decidedAt) && a.decidedBy === me).forEach((a) => put(a.decidedAt as number, a.status === 'done' ? 'Corrected' : 'Kept as it was', null, first(a.by)));
  b.questions.filter((q) => on(q.answeredAt) && q.answeredBy === me).forEach((q) => put(q.answeredAt as number, q.status === 'corrected' ? 'Corrected' : 'Kept as it was', null, firstWord((b.suppliers.find((s) => s.id === q.supplierId) || { name: '' }).name)));
  b.trips.forEach((t) => {
    if (on(t.givenAt)) put(t.givenAt as number, 'Gave', t.given, first(t.who), true);
    if (on(t.countedAt)) { const x = tripBack(t); put(t.countedAt as number, `Counted · ${gapWord((t.counted || 0) - x.back).replace('Agrees', 'agrees')}`, -x.paid, first(t.who)); }
  });
  b.bills.filter((x) => on(x.recordedAt) && x.recordedBy === me).forEach((x) => put(x.recordedAt as number, 'Bill recorded', null, first((b.members.find((m) => m.role === 'buyer') || { id: null }).id)));

  const PAID = new Set(['bill', 'consignor', 'bonus', 'rent', 'wages', 'loanPay']);
  const mine = linesOn(b, today).filter((l) => l.by === me), slides = new Map<string, BookLine[]>();
  mine.forEach((l) => {
    if (l.kind === 'trip' || l.kind === 'gap') return;
    const k = PAID.has(l.kind) ? 'paid:' + l.at : l.kind === 'move' ? 'move:' + l.moveId : 'line:' + l.id;
    slides.set(k, [...(slides.get(k) || []), l]);
  });
  slides.forEach((ls) => {
    const l = ls[0], total = ls.reduce((s, x) => s + x.amount, 0);
    if (PAID.has(l.kind)) put(l.at, `Paid ${ls.length}`, total, ls.filter((x) => x.kind === 'bonus').map((x) => firstWord(x.who)).join(', '));
    else if (l.kind === 'move') put(l.at, l.who, Math.abs(l.amount), '', true);
    else if (l.kind === 'refund') put(l.at, 'Refund given', total, [seller(l.orderId), manager].filter(Boolean).join(', '));
    else if (l.kind === 'agent') put(l.at, l.orderId != null ? `Paid · ${orderNo(l.orderId)}` : 'Paid', total, firstWord(l.who));
    else if (l.kind === 'cust') put(l.at, `${firstWord(l.who)} paid`, total, seller(l.orderId));
    else put(l.at, l.who, total);
  });
  return out.sort((x, y) => y.at - x.at);
}

/** The last day anything was counted and closed, for "Every day is closed · Fri 16 Oct". */
export function lastClosed(b: Pick<AccountsBooks, 'days'>): { day: Day; at: Ms; total: UGX } | null {
  const d = b.days.filter((x) => x.closedAt != null && x.counted).sort((x, y) => (x.day < y.day ? 1 : -1))[0];
  return d ? { day: d.day, at: d.closedAt as number, total: ACCOUNTS.reduce((s, a) => s + (d.counted as Record<string, number>)[a], 0) } : null;
}
