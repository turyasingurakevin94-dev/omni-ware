/*
 * The Money tab's own rules, pure: which bill leads, the cells to pay day, the cells of a count, what a bill was before
 * anything came off it, and what an answer changed. Figures the whole app shares are in core/supplier/rules.ts.
 */
import { dayLabel, daysApart, dayOf, monthOf } from '../../../core/time.ts';
import { hm, ms, shortDay } from '../../../core/supplier/rules.ts';
import type { Bill, Left, Payment, Question, SupplierDay } from '../../../core/supplier/types.ts';

/** Not paid yet, the first to be paid first; a bill with no pay day last. */
export const openBills = (d: SupplierDay): Bill[] => d.money.bills.filter((b) => b.balance > 0).sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || a.day.localeCompare(b.day));

/** What the top of the tab is about: the money that comes first. A bill, when they fall on one day. */
export function leads(d: SupplierDay): { bill: Bill } | { left: Left } | null {
  const bill = openBills(d)[0], left = d.money.left && d.money.left.due > 0 ? d.money.left : null;
  if (bill && left && left.day && (!bill.due || left.day < bill.due)) return { left };
  return bill ? { bill } : left ? { left } : null;
}

export const MOST_ROWS = 4;
/** This month's payments, the last few (All has the rest); before the first of the month's, the last two. */
export function paidNow(d: SupplierDay): Payment[] {
  const m = d.money.paid.filter((p) => monthOf(p.day) === monthOf(d.today));
  return m.length ? m.slice(0, MOST_ROWS) : d.money.paid.slice(0, 2);
}
/** All: a month, its payments the phone has, and what of its total they leave out (the server sends the last ones only). */
export interface PaidMonth { month: string; amount: number; paid: Payment[]; rest: number }
/** The newest first. */
export const paidMonths = (d: SupplierDay): PaidMonth[] => [...d.money.months].reverse().map((m) => {
  const paid = d.money.paid.filter((p) => monthOf(p.day) === m.month);
  return { ...m, paid, rest: Math.max(0, m.amount - paid.reduce((t, p) => t + p.amount, 0)) };
});
export const paidOn = (d: SupplierDay, b: Bill): Payment[] => d.money.paid.filter((p) => p.billId === b.id);
/** On a bill's sheet: what was paid on it, or, nothing yet, the last bill that was. */
export function paidBeside(d: SupplierDay, b: Bill): Payment[] {
  const own = paidOn(d, b);
  return own.length ? own : d.money.paid.filter((p) => p.billId != null).slice(0, 1);
}
/** Nothing owed and money came today: how much, and how. */
export function paidToday(d: SupplierDay): { amount: number; how: Payment['how'] } | null {
  const l = d.money.paid.filter((p) => p.day === d.today);
  return l.length ? { amount: l.reduce((t, p) => t + p.amount, 0), how: l[0].how } : null;
}

/** A count as it was said: "1,000", "2.5". Never rounded to a whole one, as money is. */
export const count = (n: number): string => n.toLocaleString('en-US', { maximumFractionDigits: 3 });
/** "Iron sheet G28 · 70"; of more than one, "Iron sheet G28 +2". */
export function billWhat(b: Bill): string {
  const l = b.lines[0];
  return !l ? '' : b.lines.length > 1 ? `${l.item.name} +${b.lines.length - 1}` : `${l.item.name} · ${count(l.qty)}`;
}
export const pieces = (b: Bill): number => b.lines.reduce((t, l) => t + l.qty, 0);
/** The bill before anything was taken off or paid: what the ledger starts from. */
export function ledgerOf(d: SupplierDay, b: Bill): { before: number; off: number; paid: number } {
  const off = b.takenOff ? b.takenOff.amount : 0, paid = paidOn(d, b).reduce((t, p) => t + p.amount, 0);
  return { before: b.balance + off + paid, off, paid };
}

/* ---- cells ---- */
export type DayCell = 'gone' | 'today' | 'ahead';
/** One cell a day from the bill to its pay day, then the late days. A long wait takes 2, 3 … days to a cell: never over 24. */
export function dayCells(from: string, due: string, today: string): { cells: DayCell[]; late: number; at: number | null } {
  const span = Math.max(0, daysApart(from, due)), t = daysApart(from, today), late = Math.max(0, daysApart(due, today));
  const each = Math.ceil((span + late) / 24) || 1, n = Math.ceil(span / each), now = Math.floor(t / each);
  const cells = Array.from({ length: n }, (_x, i): DayCell => (late || i < now || t >= span ? 'gone' : i === now ? 'today' : 'ahead'));
  return { cells, late: Math.ceil(late / each), at: cells.includes('today') ? (now + 0.5) / n : null };
}

export const MOST_CELLS = 100;
/** A count as cells: one a piece up to 100, then 2, 5, 10, 20 … to a cell. What is short always shows. */
export function countCells(of: number, done: number): { each: number; full: number; empty: number } {
  let each = 1;
  for (let i = 0; of / each > MOST_CELLS; i += 1) each = [2, 5, 10][i % 3] * 10 ** Math.floor(i / 3);
  const n = Math.ceil(of / each), full = done >= of ? n : Math.min(n - 1, Math.max(done > 0 ? 1 : 0, Math.floor(done / each)));
  return { each, full: Math.max(0, full), empty: n - Math.max(0, full) };
}

/** The size a figure can have and stay whole on its line: `room` px, mono, with UGX before it. */
export const fits = (words: string, size: number, room: number): number => Math.min(size, Math.floor((room - 8) / (words.length * 0.58 + 0.76)));

/* ---- a question's answer ---- */
/** When it was asked: "15:01" today, else "16 Oct". */
export const askedAt = (q: Question, today: string): string => (dayOf(ms(q.at)) === today ? hm(q.at) : shortDay(dayLabel(dayOf(ms(q.at)))));

export interface Changed { word: string; was: number; now: number }
/** What Esther put right: the count or the price when the bill has one item, then what it comes to. */
export function changed(q: Question, about: { bill?: Bill; owes: string }): Changed[] {
  if (q.answer !== 'corrected' || q.was == null || q.now == null || q.was === q.now) return [];
  const b = about.bill, l = b && b.lines.length === 1 ? b.lines[0] : null, out: Changed[] = [];
  const part = (word: string, by: number, now: number) => { const was = (q.was as number) / by; if (Number.isInteger(was) && was !== now) out.push({ word, was, now }); };
  if (l && l.qty * l.price === q.now) {
    if (q.why === 'how_many') part('How many', l.price, l.qty);
    if (q.why === 'price') part('Price', l.qty, l.price);
  }
  const word = q.why === 'taken_off' ? 'Taken off' : b && b.balance !== q.now ? `Bill ${b.no}` : about.owes;
  return [...out, { word, was: q.was, now: q.now }];
}
