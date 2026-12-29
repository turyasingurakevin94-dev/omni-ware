/* Every write by its name, run on books in memory: the demo's writes, and a tap's new state before it is sent. */
import type { Ms } from '../../types.ts';
import type { WriteName } from '../source.ts';
import type { AccountsBooks } from '../types.ts';
import * as B from './bills.ts';
import * as D from './day.ts';
import * as M from './money.ts';
import * as Q from './question.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Op = (b: AccountsBooks, now: Ms, ...args: any[]) => unknown;

/** WriteName → the op; its arguments are the source's own, without the key. */
export const OPS: Record<WriteName, Op> = {
  takePayment: (b, now, a) => M.takePayment(b, now, a),
  correct: M.correct, keepAsk: M.keepAsk, settleOver: M.settleOver, billSent: M.billSent, giveRefund: M.giveRefund,
  giveCash: M.giveCash, countTrip: M.countTrip, settleAgent: M.settleAgent,
  recordBill: B.recordBill, payBills: B.payBills, book: B.book, dayOff: B.dayOff,
  askLimit: B.askLimit, askBill: B.askBill, promise: B.promise,
  correctBill: Q.correctBill, keepQuestion: Q.keepQuestion,
  closeDay: D.closeDay, openDay: D.openDay, openingBalance: D.openingBalance,
};

/*
 * What a preview makes has no real id yet: the server gives it one, and the next read brings it. Until then its id
 * is one no row can have (a line -7), never the next number, which may be someone else's by now.
 */
let made = 0;
/** Starts with a character nobody can type, so a note is never taken for one. */
const NEW = '\u0001new:';
/** Whether any of a write's arguments is something still being saved: it has no id the server knows. */
export function unsaved(x: unknown): boolean {
  if (typeof x === 'string') return x.startsWith(NEW);
  if (!x || typeof x !== 'object') return false;
  return Object.entries(x).some(([k, v]) => (k === 'paymentId' && typeof v === 'number' && v < 0) || unsaved(v));
}
function markNew(was: AccountsBooks, b: AccountsBooks): void {
  const num = (old: { id: number }[], xs: { id: number }[]): Map<number, number> => {
    const had = new Set(old.map((x) => x.id)), to = new Map<number, number>();
    xs.forEach((x) => { if (!had.has(x.id)) { made += 1; to.set(x.id, -made); x.id = -made; } });
    return to;
  };
  const words = (old: { id: string }[], xs: { id: string }[]) => { const had = new Set(old.map((x) => x.id)); xs.forEach((x) => { if (!had.has(x.id)) { made += 1; x.id = NEW + made; } }); };
  const lines = num(was.lines, b.lines);
  num(was.orders.flatMap((o) => o.payments), b.orders.flatMap((o) => o.payments));
  num(was.customers.flatMap((c) => c.debtLog), b.customers.flatMap((c) => c.debtLog));
  const link = (x: { paymentId?: number | null }) => { const to = x.paymentId != null && lines.get(x.paymentId); if (to) x.paymentId = to; };
  if (lines.size) { b.orders.forEach((o) => o.payments.forEach(link)); b.customers.forEach((c) => c.debtLog.forEach(link)); b.paymentAsks.forEach(link); }
  words(was.bills, b.bills); words(was.assets, b.assets); words(was.loans, b.loans);
}

/**
 * The books with a write in front of them: its new state shown at once, before it is sent (a tap's 10 s Undo) or
 * before the books are read again (a slide). Null when the write would be refused: then the old state stays and the server says why.
 */
export function ahead(b: AccountsBooks, now: Ms, kind: WriteName, args: unknown[]): AccountsBooks | null {
  const next = structuredClone(b);
  try { OPS[kind](next, now, ...args); markNew(b, next); return next; } catch (_e) { return null; }
}
