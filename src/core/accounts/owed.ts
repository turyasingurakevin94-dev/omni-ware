/*
 * Who owes us (spec §5.5). What a customer owes and their open bills are the shared rule (src/core/owing.ts, the
 * server's ow_customer_balance), never worked out again here. This file adds what the treasurer's Owed tab needs:
 * the order (oldest first), the bands by oldest bill, the ageing by the 21-day hold (D23), a payment's effect.
 */
import { orderOwes, promiseState, splitPayment, HOLD_DAYS } from '../money.ts';
import { orderNo } from '../names.ts';
import { DEBT, outOwed, owingOf, type OpenBill, type Owing } from '../owing.ts';
import { dayLabel, dayOf } from '../time.ts';
import type { Customer, Day, Ms, PayPromise, UGX } from '../types.ts';
import type { Account, AccountsBooks, BookLine } from './types.ts';

type OwedBooks = Pick<AccountsBooks, 'customers' | 'orders' | 'paymentAsks' | 'settings' | 'lines' | 'promises'>;

/**
 * A bill as the treasurer names it: its order number while it is new (two days), then the day it was billed
 * ("Mon 14 Sep"), which is how a customer says it. The opening balance says so (GLOSSARY).
 */
export function billName(x: Pick<OpenBill, 'orderId' | 'day' | 'age'>): string {
  if (x.orderId == null) return x.age < 0 ? 'Opening balance' : `Opening balance · ${dayLabel(x.day).split(' ').slice(1).join(' ')}`;
  return x.age <= 2 ? orderNo(x.orderId) : dayLabel(x.day);
}

/** An opening balance with no date (owing.ts undated) has this age here: "No date", never late and never new. */
export const NO_DATE = -1;

/** good: under 8 days · plain: to 21 · late: past the hold · bad: past 30. One tone for the ring and the words. */
export type AgeTone = 'good' | 'plain' | 'late' | 'bad' | 'none';
export function ageTone(age: number, hold: number = HOLD_DAYS): AgeTone {
  if (age < 0) return 'none';
  return age > 30 ? 'bad' : age > hold ? 'late' : age > 7 ? 'plain' : 'good';
}
/** "today", "1 day", "16 days". */
export const ageWord = (age: number): string => (age < 0 ? 'No date' : age === 0 ? 'today' : `${age} day${age === 1 ? '' : 's'}`);

/** A receipt from a customer that is on no bill and no balance yet ("being checked"). */
export function noBill(b: Pick<AccountsBooks, 'orders' | 'customers'>, l: BookLine): boolean {
  if (l.kind !== 'cust' || l.orderId != null) return false;
  if (b.orders.some((o) => o.payments.some((p) => p.paymentId === l.id))) return false;
  return !b.customers.some((c) => c.debtLog.some((e) => e.paymentId === l.id));
}

export interface Ower extends Owing {
  c: Customer;
  /** Money of theirs that waits on Esther: receipts with no bill, and bills Sales says are paid. */
  checking: UGX;
  /** Their open promise. */
  promise: PayPromise | null;
  /** The share of their limit, percent; null: no limit. */
  limitPct: number | null;
}

export function owerOf(b: OwedBooks, c: Customer, now: Ms): Ower {
  const today = dayOf(now), o = owingOf(b, c, today);
  const w = { ...o, age: o.undated ? NO_DATE : o.age, bills: o.bills.map((x) => (x.undated ? { ...x, age: NO_DATE } : x)) };
  const loose = b.lines.filter((l) => l.customerId === c.id && noBill(b, l)).reduce((s, l) => s + l.amount, 0);
  const said = b.paymentAsks.filter((a) => a.customerId === c.id && a.status === 'sent' && a.what === 'bill' && a.paymentId == null)
    .reduce((s, a) => s + (w.bills.find((x) => x.orderId === a.orderId)?.left || 0), 0);
  const open = promisesOf(b, c, today).filter((p) => p.state === 'open').map((p) => p.p);
  return { c, ...w, checking: loose + said, promise: open[0] || null, limitPct: c.creditLimit ? Math.round((w.owes / c.creditLimit) * 100) : null };
}

export function promisesOf(b: Pick<AccountsBooks, 'promises'>, c: Customer, today: Day): { p: PayPromise; state: 'kept' | 'broken' | 'open' }[] {
  return b.promises.filter((p) => p.customerId === c.id).sort((x, y) => (x.on < y.on ? -1 : 1)).map((p) => ({ p, state: promiseState(p, c, today) }));
}

/** Everyone who owes, the oldest bill first (then the most money). */
export function owers(b: OwedBooks, now: Ms): Ower[] {
  return b.customers.filter((c) => !c.qa).map((c) => owerOf(b, c, now)).filter((w) => w.owes > 0)
    .sort((x, y) => y.age - x.age || y.owes - x.owes);
}
export const owedTotal = (ws: Pick<Ower, 'owes'>[]): UGX => ws.reduce((s, w) => s + w.owes, 0);

export type OwedFilter = 'all' | 'late' | 'promised';
export const filterOwers = (ws: Ower[], f: OwedFilter): Ower[] => (f === 'late' ? ws.filter((w) => w.pastHold) : f === 'promised' ? ws.filter((w) => w.promise) : ws);

export interface Band { word: string; from: number; to: number | null; tone: AgeTone; amount: UGX }
/** All that is owed, by each customer's oldest bill: 0–7, 8–21, 22–30, 30+ (the Manager's Money tab draws the same). */
export function bands(ws: Pick<Ower, 'owes' | 'age'>[], hold: number = HOLD_DAYS): Band[] {
  const b: Band[] = [
    { word: '0–7 d', from: 0, to: 7, tone: 'good', amount: 0 }, { word: `8–${hold} d`, from: 8, to: hold, tone: 'plain', amount: 0 },
    { word: `${hold + 1}–30 d`, from: hold + 1, to: 30, tone: 'late', amount: 0 }, { word: '30+ d', from: 31, to: null, tone: 'bad', amount: 0 },
  ];
  // What has no date is in no band of days: its own, last, only when there is some.
  if (ws.some((w) => w.age < 0)) b.push({ word: 'No date', from: NO_DATE, to: NO_DATE, tone: 'none', amount: 0 });
  ws.forEach((w) => { const t = ageTone(w.age, hold); (b.find((x) => x.tone === t) as Band).amount += w.owes; });
  return b;
}

/** Their last payment: its day, and all they paid that day. */
export function lastPaid(c: Customer): { day: Day; amount: UGX } | null {
  const ps = c.debtLog.filter((e) => e.type === 'payment' && e.amount > 0).sort((x, y) => (x.day < y.day ? 1 : -1));
  return ps.length ? { day: ps[0].day, amount: ps.filter((e) => e.day === ps[0].day).reduce((s, e) => s + e.amount, 0) } : null;
}

export interface TakePlan {
  /** Bill by bill: what this money leaves on each. */
  bills: { bill: OpenBill; pays: UGX; left: UGX }[];
  before: UGX;
  after: UGX;
  /** More than the bills it pays. */
  over: UGX;
}

/** The bills a payment walks: the picked ones; else oldest first, the opening balance last. */
export const payOrder = (bills: { id: number }[], picks: number[] | null | undefined): number[] => picks || [...bills.filter((x) => !isDebt(x.id)), ...bills.filter((x) => isDebt(x.id))].map((x) => x.id);

/**
 * What a payment does before it is slid: on the picked bills in order; with none picked, the bills oldest first and
 * what is left on the opening balance, as receive_payment does (docs/spec/02-money.md, Take a customer's payment).
 */
export function takePlan(w: Pick<Owing, 'bills' | 'owes'>, amount: UGX, picks: number[] | null): TakePlan {
  const on = new Map(splitPayment(w.bills, amount, payOrder(w.bills, picks)).map((x) => [x.id, x.applied]));
  const bills = w.bills.map((bill) => { const pays = on.get(bill.id) || 0; return { bill, pays, left: bill.left - pays }; });
  const paid = bills.reduce((s, x) => s + x.pays, 0);
  return { bills, before: w.owes, after: Math.max(0, w.owes - paid), over: Math.max(0, amount - paid) };
}

export interface LimitPlan {
  owes: UGX;
  /** The order that waits on the limit, or null. */
  order: { id: number; amount: UGX } | null;
  would: UGX;
  limit: UGX;
  /** Three limits to ask for, the middle one picked. */
  choices: UGX[];
  picked: UGX;
}
/** Days to pay Esther can ask for. */
export const LIMIT_DAYS = [7, 14, 30];

/**
 * Ask Ruth for a limit (Owed p4): what they would owe with the order that waits, and three round limits that
 * cover it: the next 500,000, the next whole million, a million more.
 */
export function limitPlan(b: OwedBooks, c: Customer, now: Ms): LimitPlan {
  const o = b.orders.filter((x) => x.customerId === c.id && x.credit && !x.invoiced && !x.voided && !x.cancelled && !x.qa).sort((x, y) => y.placedAt - x.placedAt)[0];
  // Goods that left and are not billed yet count to the limit (0226).
  const owes = owingOf(b, c, dayOf(now)).owes + outOwed(b.orders, c.id, o?.id), order = o ? { id: o.id, amount: orderOwes(o) } : null, would = owes + (order ? order.amount : 0);
  const a = Math.max(500000, Math.ceil(would / 500000) * 500000), m = (Math.floor(a / 1000000) + 1) * 1000000;
  return { owes, order, would, limit: c.creditLimit || 0, choices: [a, m, m + 1000000], picked: m };
}

/** Days a customer has been past the hold ("17 days late"); 0 when not. */
export const daysLate = (w: Pick<Owing, 'age'>, hold: number = HOLD_DAYS): number => Math.max(0, w.age - hold);
export const isDebt = (id: number): boolean => id === DEBT;

/** More than a customer's bills: a deposit when they owe nothing, else Esther says which (Owed's Take and the + alike). */
export function overOf(owes: UGX, over: UGX, picked: 'change' | 'deposit' | null): { ask: boolean; how: 'change' | 'deposit' | null } {
  if (over <= 0) return { ask: false, how: null };
  return owes <= 0 ? { ask: false, how: 'deposit' } : { ask: true, how: picked };
}
/** Mobile money names its transaction ID, as at the counter (docs/spec/04-screens-sales.md Q6); a bank slip may have none. */
export const needsRef = (a: Account): boolean => a === 'momo';
