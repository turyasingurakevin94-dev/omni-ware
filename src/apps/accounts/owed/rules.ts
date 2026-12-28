/*
 * The Owed area's own rules, over src/core/accounts/owed.ts. Pure: a node test can run it.
 *
 *   sellerOf(b, customerId, orderIds)   who sold it, else who sells to them: the name after the bell
 *   nextDays(today)                     the six working days a promise can be for
 *   track(age, hold)                    the day cells in the customer's head, and where its words sit
 *   answersOf(b, c, now)                what Ruth answered today about this customer
 *   voidAsk · returnAsk                 one bill's ask to Ruth (source.ts AskBillIn)
 *   statementText(b, c, today)          the WhatsApp statement, bill by bill
 */
import { billName } from '../../../core/accounts/owed.ts';
import type { AskBillIn } from '../../../core/accounts/source.ts';
import type { AccountsBooks } from '../../../core/accounts/types.ts';
import { linePriced, money, orderOwes, orderTotal } from '../../../core/money.ts';
import { firstWord, orderNo } from '../../../core/names.ts';
import { DEBT, owingOf } from '../../../core/owing.ts';
import { addDays, dayLabel, dayOf, weekday } from '../../../core/time.ts';
import type { Customer, Day, Ms, Order, UGX } from '../../../core/types.ts';

/** First name of who took the first of these orders, else of their latest order; '' when nobody is known. */
export function sellerOf(b: Pick<AccountsBooks, 'orders' | 'members'>, customerId: string, orderIds: number[] = []): string {
  const name = (o: Order | undefined): string => { const m = o && b.members.find((x) => x.id === o.placedBy); return m ? firstWord(m.name) : ''; };
  for (const id of orderIds) { const n = name(b.orders.find((o) => o.id === id)); if (n) return n; }
  return name(b.orders.filter((o) => o.customerId === customerId && !o.qa).sort((x, y) => y.placedAt - x.placedAt)[0]);
}

/** Who decides limits, voids and returns: "Ruth". */
export function managerOf(b: Pick<AccountsBooks, 'members'>): string {
  const m = b.members.find((x) => x.role === 'manager');
  return m ? firstWord(m.name) : 'The manager';
}

/** The next six days, Sundays left out (the shop is shut). */
export function nextDays(today: Day): Day[] {
  const out: Day[] = [];
  for (let i = 1; out.length < 6; i += 1) { const d = addDays(today, i); if (weekday(d) !== 'Sun') out.push(d); }
  return out;
}

/** "14 Sep". */
export const shortDay = (d: Day): string => dayLabel(d).split(' ').slice(1).join(' ');

/** The most cells the track draws; an older bill's cell stands for more than a day. */
const CELLS = 42;
export interface TrackView {
  cells: ('gone' | 'late' | 'ahead')[];
  /** The hold line is drawn before this cell; past the last one, it is at the end. */
  holdAt: number;
  /** Where the hold and today are, percent. */
  hold: number;
  today: number;
  /** The first day's word and today's have room beside the hold's. */
  showFirst: boolean;
  showToday: boolean;
}
export function track(age: number, hold: number): TrackView {
  const days = Math.max(age, hold, 1), step = Math.ceil(days / CELLS), n = Math.ceil(days / step), holdAt = Math.round(hold / step);
  const cells = Array.from({ length: n }, (_x, i): 'gone' | 'late' | 'ahead' => (i * step >= age ? 'ahead' : i >= holdAt ? 'late' : 'gone'));
  const holdPct = Math.min(100, (hold / days) * 100), todayPct = Math.min(100, (age / days) * 100);
  return { cells, holdAt, hold: holdPct, today: todayPct, showFirst: age > hold ? holdPct >= 26 : todayPct >= 24, showToday: age > hold ? holdPct <= 78 : todayPct <= 76 };
}

/** The part of an order's bill that is paid already, or null when none is. */
export const partPaid = (o: Order): { paid: UGX; total: UGX } | null => (o.paid > 0 ? { paid: o.paid, total: orderTotal(o) } : null);

export const VOID_WHY = 'Entered twice';
export const RETURN_WHY = ['Returned', 'Damaged', 'Wrong price'];

export const voidAsk = (o: Order): AskBillIn => ({ orderId: o.id, kind: 'void', amount: orderTotal(o), reason: VOID_WHY, note: '' });

/** A return names every line whole; Ruth sets how many came back, against the yard's count (flow.md). */
export function returnAsk(o: Order, why: string): AskBillIn {
  const lines = o.lines.map((l, idx) => ({ l, idx })).filter(({ l }) => l.qty > 0 && l.state !== 'dropped' && linePriced(l)).map(({ l, idx }) => ({ idx, qty: l.qty }));
  return { orderId: o.id, kind: 'credit', amount: orderTotal(o), reason: why, note: '', lines };
}

export interface Answer { key: string; good: boolean; icon: 'check' | 'cash' | 'receipt'; title: string; sub: string; was?: UGX; now?: UGX }

/**
 * What Ruth answered today. A bill's ask keeps no time of its answer, so a void is dated by the order and the
 * others by the ask. What a void took off is said as it was then: later bills and payments are taken back out.
 */
export function answersOf(b: AccountsBooks, c: Customer, now: Ms): Answer[] {
  const today = dayOf(now), out: Answer[] = [], on = (ms: Ms | null) => ms != null && dayOf(ms) === today;
  b.limitAsks.filter((a) => a.customerId === c.id && on(a.decidedAt)).forEach((a) => {
    const yes = a.status === 'accepted', who = firstWord(c.name);
    if (yes || a.status === 'declined') out.push({ key: a.id, good: yes, icon: yes ? 'check' : 'cash', title: yes ? `Limit ${money(a.amount)}` : 'Cash only', sub: yes && a.days ? `${a.days} days · ${who}` : who });
  });
  b.billAsks.filter((a) => a.customerId === c.id && a.kind !== 'cancel').forEach((a) => {
    const yes = a.status === 'accepted', o = b.orders.find((x) => x.id === a.orderId);
    if (!o || (!yes && a.status !== 'declined') || !on(yes && o.voidedAt ? o.voidedAt : a.at)) return;
    const no = orderNo(a.orderId), key = a.id;
    if (a.kind === 'credit') { out.push({ key, good: yes, icon: yes ? 'check' : 'receipt', title: `${yes ? 'Credit note raised' : 'Kept as sold'} · ${no}`, sub: a.reason }); return; }
    if (!yes || o.voidedAt == null) { out.push({ key, good: yes, icon: yes ? 'check' : 'receipt', title: yes ? `Voided · ${no}` : `Kept as billed · ${no}`, sub: a.reason }); return; }
    const at = o.voidedAt, billed = b.orders.filter((x) => x.customerId === c.id && x.invoiced && !x.voided && (x.invoicedAt || 0) > at).reduce((s, x) => s + orderTotal(x), 0);
    const paid = b.lines.filter((l) => l.customerId === c.id && l.kind === 'cust' && l.at > at).reduce((s, l) => s + l.amount, 0);
    const after = Math.max(0, owingOf(b, c, today).owes - billed + paid);
    out.push({ key, good: true, icon: 'check', title: `Voided · ${no}`, sub: '', was: after + orderOwes(o), now: after });
  });
  return out;
}

export function statementText(b: AccountsBooks, c: Customer, today: Day): string {
  const w = owingOf(b, c, today);
  const bills = w.bills.map((x) => (x.id === DEBT ? `${billName(x)} · ${money(x.left)}` : `${orderNo(x.id)} · ${dayLabel(x.day)} · ${money(x.left)}`));
  return [`${b.shop.name} · statement for ${c.name}`, ...bills, `You owe ${money(w.owes)}`].join('\n');
}
