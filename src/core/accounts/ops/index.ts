/* Every write by its name, run on books in memory: the demo's writes, and a tap's new state before it is sent. */
import type { Ms } from '../../types.ts';
import type { WriteName } from '../source.ts';
import type { AccountsBooks } from '../types.ts';
import * as B from './bills.ts';
import * as D from './day.ts';
import * as M from './money.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Op = (b: AccountsBooks, now: Ms, ...args: any[]) => unknown;

/** WriteName → the op; its arguments are the source's own, without the key. */
export const OPS: Record<WriteName, Op> = {
  takePayment: (b, now, a) => M.takePayment(b, now, a),
  correct: M.correct, keepAsk: M.keepAsk, settleOver: M.settleOver, billSent: M.billSent, giveRefund: M.giveRefund,
  giveCash: M.giveCash, countTrip: M.countTrip, settleAgent: M.settleAgent,
  recordBill: B.recordBill, payBills: B.payBills, book: B.book, dayOff: B.dayOff,
  askLimit: B.askLimit, askBill: B.askBill, promise: B.promise,
  closeDay: D.closeDay, openDay: D.openDay, openingBalance: D.openingBalance,
};

/**
 * The books with a tap in front of them: its new state shown at once, before it is sent (the 10 s Undo).
 * Null when the write would be refused: then the old state stays and the server says why.
 */
export function ahead(b: AccountsBooks, now: Ms, kind: WriteName, args: unknown[]): AccountsBooks | null {
  const next = structuredClone(b);
  try { OPS[kind](next, now, ...args); return next; } catch (_e) { return null; }
}
