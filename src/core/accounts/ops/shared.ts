/*
 * What every write does to the books in memory (ops/): one place for ids, the closed-day guard and a customer's
 * balance. The demo's writes and a tap's preview (preview.ts) both run these, so what a tap shows at once is what
 * the demo books. The real books are changed by the server (supabase/write.ts), never by these.
 */
import { dataError } from '../../datasource.ts';
import { DEBT, owingOf } from '../../owing.ts';
import { dayLabel, dayOf } from '../../time.ts';
import type { Day, DebtEntry, Ms, UGX } from '../../types.ts';
import { isClosed } from '../hand.ts';
import type { AccountsBooks, AccountsOrder, AccountsAsk, BookLine } from '../types.ts';

export const refuse = (words: string, code = 'P0001'): never => { throw dataError('refused', words, code); };

/** Money moves on an open day only, whoever makes it (§1). */
export function openDayOnly(b: AccountsBooks, day: Day): void {
  if (isClosed(b, day)) refuse(`${dayLabel(day)} is closed. Open it again first.`, 'OWCLS');
}

export const above0 = (n: UGX): UGX => { const v = Math.round(Number(n) || 0); if (!(v > 0)) refuse('Type the amount', '22023'); return v; };

const maxId = (xs: { id: number }[]): number => xs.reduce((m, x) => Math.max(m, x.id), 0);

const LINE: Omit<BookLine, 'id' | 'day' | 'at' | 'account' | 'amount' | 'kind' | 'who'> = {
  customerId: null, supplierId: null, orderId: null, by: null, note: '', ref: '', moveId: null, tripId: null, category: '', count: 1,
};

/** One line in the cash book, on the day of `at` unless `day` says another. */
export function putLine(b: AccountsBooks, at: Ms, x: Pick<BookLine, 'account' | 'amount' | 'kind' | 'who'> & Partial<BookLine>): BookLine {
  const day = x.day || dayOf(at);
  openDayOnly(b, day);
  const l: BookLine = { ...LINE, by: b.me.id, ...x, id: maxId(b.lines) + 1, day, at };
  b.lines.push(l);
  return l;
}

export const orderOf = (b: AccountsBooks, id: number | null | undefined): AccountsOrder => b.orders.find((o) => o.id === id) || refuse('That bill is gone', 'P0002');
export const customerOf = (b: AccountsBooks, id: string | null | undefined) => b.customers.find((c) => c.id === id) || refuse('That customer is gone', 'P0002');

export function logDebt(b: AccountsBooks, customerId: string, e: Omit<DebtEntry, 'id' | 'note'> & { note?: string }): void {
  const c = customerOf(b, customerId), ids = b.customers.flatMap((x) => x.debtLog);
  c.debtLog.push({ note: '', ...e, id: maxId(ids) + 1 });
}

/** Money of a receipt onto a bill, or (DEBT) their opening balance. */
export function putOnBill(b: AccountsBooks, line: BookLine, billId: number, amount: UGX): void {
  if (billId !== DEBT) {
    const o = orderOf(b, billId);
    o.payments.push({ id: maxId(b.orders.flatMap((x) => x.payments)) + 1, day: line.day, amount, method: line.account, paymentId: line.id });
    o.paid += amount;
    if (line.customerId && o.invoiced) logDebt(b, line.customerId, { day: line.day, type: 'payment', amount, orderId: billId, paymentId: line.id });
  } else if (line.customerId) logDebt(b, line.customerId, { day: line.day, type: 'payment', amount, orderId: null, paymentId: line.id, note: 'Opening balance' });
}

/** A receipt off every bill it is on. */
export function takeOffBills(b: AccountsBooks, line: BookLine): void {
  b.orders.forEach((o) => {
    const on = o.payments.filter((p) => p.paymentId === line.id);
    if (on.length) { o.payments = o.payments.filter((p) => p.paymentId !== line.id); o.paid -= on.reduce((s, p) => s + p.amount, 0); }
  });
  b.customers.forEach((c) => { c.debtLog = c.debtLog.filter((e) => e.paymentId !== line.id); });
}

/** Every customer's balance as the bills say it (the server's saved_quotes_sync_debt). */
export function balances(b: AccountsBooks, now: Ms): void {
  b.customers.forEach((c) => { c.owes = owingOf(b, c, dayOf(now)).owes; });
}

export function closeAsk(b: AccountsBooks, now: Ms, askId: string | null | undefined, status: 'done' | 'declined'): AccountsAsk | null {
  if (!askId) return null;
  const a = b.paymentAsks.find((x) => x.id === askId) || refuse('That ask is gone', 'P0002');
  if (a.status !== 'sent') refuse('Someone answered this already', 'OWCLASH');
  a.status = status; a.decidedAt = now; a.decidedBy = b.me.id;
  return a;
}

