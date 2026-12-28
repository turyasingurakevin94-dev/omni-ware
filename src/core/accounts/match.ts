/*
 * A payment to its bill (spec §5.6). Two jobs on Today, one tap each:
 *
 *   matchFor   a receipt with no bill: the bill the ask names; else the one open bill that is exactly this much;
 *              else the bills it could pay, and Esther picks (never the app)
 *   fixOf      what an ask to Accounts wants changed, whichever app wrote it: before → after
 *
 * The server matches by itself when the payer's phone is the customer's and exactly one bill fits; what reaches
 * Today is the rest.
 */
import { owingOf, type OpenBill } from '../owing.ts';
import { dayOf } from '../time.ts';
import type { Customer, Day, Ms, UGX } from '../types.ts';
import { noBill } from './owed.ts';
import type { Account, AccountsAsk, AccountsBooks, BookLine } from './types.ts';

type MatchBooks = Pick<AccountsBooks, 'customers' | 'orders' | 'paymentAsks' | 'settings' | 'lines'>;
const ACCS = ['cash', 'momo', 'bank'];
const num = (v: unknown): number | null => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);

/** The bill an ask means: Sales writes `orderId`, the Manager and the old app `quoteId` (D1). */
export const wantBill = (a: Pick<AccountsAsk, 'want'>): number | null => num(a.want.orderId ?? a.want.quoteId ?? a.want.to);
/** The account it means: `method` or `account` (D7). */
export const wantAccount = (a: Pick<AccountsAsk, 'want'>): Account | null => { const v = String(a.want.method ?? a.want.account ?? ''); return ACCS.includes(v) ? (v as Account) : null; };

export interface Match {
  line: BookLine;
  customer: Customer | null;
  /** The bill it goes to; null: Esther picks one of `fits`. */
  bill: OpenBill | null;
  fits: OpenBill[];
}

export function matchFor(b: MatchBooks, line: BookLine, ask: AccountsAsk | null, now: Ms): Match {
  const customer = b.customers.find((c) => c.id === (line.customerId || (ask && ask.customerId))) || null;
  const bills = customer ? owingOf(b, customer, dayOf(now)).bills : [];
  const named = ask ? bills.find((x) => x.orderId === (wantBill(ask) ?? ask.orderId) && x.left >= line.amount) : null;
  if (named) return { line, customer, bill: named, fits: [named] };
  const exact = bills.filter((x) => x.left === line.amount), fits = bills.filter((x) => x.left >= line.amount);
  if (exact.length === 1) return { line, customer, bill: exact[0], fits };
  return { line, customer, bill: fits.length === 1 ? fits[0] : null, fits: exact.length > 1 ? exact : fits };
}

export interface Fix {
  what: 'match' | 'bill' | 'account' | 'amount' | 'day' | 'paid' | 'over' | 'balance';
  line: BookLine | null;
  /** The bill it is on, and the bill it goes to: what is left on each, before and after. */
  from: { orderId: number; day: Day; left: UGX; after: UGX } | null;
  to: { orderId: number; day: Day; left: UGX; after: UGX } | null;
  /** The account it goes to. */
  account: Account | null;
  ref: string;
  amount: UGX | null;
  day: Day | null;
  /** Paid over: what Sales asks for. */
  how: 'change' | 'deposit' | null;
}

/** What an ask wants, read once for every screen. */
export function fixOf(b: MatchBooks, a: AccountsAsk): Fix {
  const line = a.paymentId == null ? null : b.lines.find((l) => l.id === a.paymentId) || null;
  const f: Fix = { what: a.what === 'method' ? 'account' : a.what, line, from: null, to: null, account: null, ref: String(a.want.ref ?? ''), amount: null, day: null, how: null };
  const bill = (id: number | null, change: UGX) => {
    const o = id == null ? null : b.orders.find((x) => x.id === id);
    if (!o) return null;
    const c = b.customers.find((x) => x.id === o.customerId), day = dayOf(o.invoicedAt || o.placedAt);
    const left = c ? owingOf(b, c, day).bills.find((x) => x.orderId === o.id)?.left || 0 : 0;
    return { orderId: o.id, day, left, after: Math.max(0, left + change) };
  };
  if (a.what === 'method') f.account = wantAccount(a);
  if (a.what === 'amount') f.amount = num(a.want.amount);
  if (a.what === 'day') f.day = String(a.want.day ?? a.want.date ?? '') || null;
  if (a.what === 'over') f.how = a.want.how === 'deposit' ? 'deposit' : 'change';
  if (a.what === 'bill') {
    if (!line) { f.what = 'paid'; f.from = bill(a.orderId, 0); return f; }
    if (noBill(b, line)) f.what = 'match'; else f.from = bill(a.orderId ?? line.orderId, a.amount);
    f.to = bill(wantBill(a), -a.amount);
  }
  return f;
}
