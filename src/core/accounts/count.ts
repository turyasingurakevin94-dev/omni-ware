/*
 * The count and the close (spec §5.3; accounts.html:1712 closeDay, 1722 bookVariance), and what to take to the bank.
 *
 * The count is of the drawer: shop cash with the Buyer is never "short". Every account needs its count before a
 * day closes. The gap is booked by the same slide.
 */
import { money, whole } from '../money.ts';
import type { Day, UGX } from '../types.ts';
import { dayMoney, handOn, openingOf } from './hand.ts';
import { ACCOUNTS, type Account, type AccountsBooks, type Split } from './types.ts';

/** Kevin, Q8: leave 200,000 in the drawer, take whole 100,000s. */
export const LEAVE = 200000;
export const BANK_STEP = 100000;

/** How much of the drawer to take to the bank. */
export function toBank(drawer: UGX): UGX {
  return Math.max(0, Math.floor((drawer - LEAVE) / BANK_STEP) * BANK_STEP);
}

/** "Agrees" · "5,000 short" · "3,000 over". One wording for a trip's count, a close and a closed day. */
export function gapWord(gap: UGX): string {
  const g = whole(gap);
  return g === 0 ? 'Agrees' : `${money(Math.abs(g))} ${g < 0 ? 'short' : 'over'}`;
}

export type Typed = Partial<Record<Account, UGX | null>>;

export interface CountRow { account: Account; /** What should be there: the drawer for Cash. */ book: UGX; count: UGX | null; gap: UGX }
export interface Count {
  rows: CountRow[];
  /** How many of the three are counted. */
  done: number;
  ready: boolean;
  /** Counted so far. */
  total: UGX;
  gap: UGX;
  /** The slide's word: "Agrees", "5,000 short"; when two accounts are off and cancel out, "10,000 apart". */
  word: string;
  /** Shop cash still with the Buyer, shown on the Cash card. */
  out: UGX;
}

export function countOf(b: Pick<AccountsBooks, 'lines' | 'days' | 'trips'>, day: Day, typed: Typed): Count {
  const h = handOn(b, day);
  const rows = ACCOUNTS.map((a): CountRow => {
    const c = typed[a] == null ? null : whole(typed[a] as number);
    return { account: a, book: h.split[a], count: c, gap: c == null ? 0 : c - h.split[a] };
  });
  const counted = rows.filter((r) => r.count != null), gap = counted.reduce((s, r) => s + r.gap, 0), apart = counted.reduce((s, r) => s + Math.abs(r.gap), 0);
  return {
    rows, done: counted.length, ready: counted.length === rows.length,
    total: counted.reduce((s, r) => s + (r.count as number), 0), gap,
    word: apart > 0 && gap === 0 ? `${money(apart)} apart` : gapWord(gap), out: h.out,
  };
}

/**
 * What may be behind a gap (the Cash card's "Behind the gap"): a line of the day, a refund not booked, or a
 * payment being checked for exactly that much. Empty: "None found".
 */
export function behind(b: Pick<AccountsBooks, 'lines' | 'refunds' | 'paymentAsks'>, day: Day, gap: UGX): { what: 'line' | 'refund' | 'ask'; id: string; amount: UGX }[] {
  const g = Math.abs(whole(gap));
  if (!g) return [];
  return [
    ...b.refunds.filter((r) => r.paidAt == null && r.amount === g).map((r) => ({ what: 'refund' as const, id: r.id, amount: r.amount })),
    ...b.paymentAsks.filter((a) => a.status === 'sent' && a.amount === g).map((a) => ({ what: 'ask' as const, id: a.id, amount: a.amount })),
    ...b.lines.filter((l) => l.day === day && l.kind !== 'gap' && l.account === 'cash' && Math.abs(l.amount) === g).map((l) => ({ what: 'line' as const, id: String(l.id), amount: l.amount })),
  ];
}

export interface SumRow { word: string; v: Split }

/** The proof ("The sums"): one column for each account; every column ends on its count. Other money in only when there is some. */
export function sumsOf(b: Pick<AccountsBooks, 'lines' | 'days' | 'trips'>, day: Day): { rows: SumRow[]; end: Split; opening: Split } {
  const m = dayMoney(b, day), neg = (s: Split): Split => ({ cash: 0 - s.cash, momo: 0 - s.momo, bank: 0 - s.bank });
  const any = (s: Split) => ACCOUNTS.some((a) => s[a] !== 0), g = m.gap.cash + m.gap.momo + m.gap.bank;
  const rows: SumRow[] = [{ word: 'Opening', v: m.opening }, { word: 'In', v: m.in }];
  if (any(m.other)) rows.push({ word: 'Other in', v: m.other });
  rows.push({ word: 'Out', v: neg(m.out) }, { word: 'Moved', v: m.moved });
  if (any(m.gap)) rows.push({ word: g > 0 ? 'Over' : 'Short', v: m.gap });
  return { rows, end: m.book, opening: openingOf(b, day) };
}
