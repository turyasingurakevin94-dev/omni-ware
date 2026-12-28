/* The day: closed, opened again, or opened for the first time, in memory (ops/shared.ts says why). */
import { dayLabel } from '../../time.ts';
import type { Day, Ms } from '../../types.ts';
import { countOf } from '../count.ts';
import { dayRow, isClosed, linesOn } from '../hand.ts';
import { ACCOUNTS, type AccountsBooks, type Split } from '../types.ts';
import { putLine, refuse } from './shared.ts';

/** close_day: the three counts, any gap, and the close, together. Cash is compared with the drawer. */
export function closeDay(b: AccountsBooks, now: Ms, day: Day, counts: Split): void {
  if (isClosed(b, day)) refuse(`${dayLabel(day)} is closed already`, 'OWCLASH');
  const c = countOf(b, day, counts);
  if (!c.ready) refuse('Count all three first', '22023');
  c.rows.filter((r) => r.gap !== 0).forEach((r) => putLine(b, now, {
    day, account: r.account, amount: r.gap, kind: 'gap', who: r.gap < 0 ? 'Cash short' : 'Cash over', category: r.gap < 0 ? 'Cash Shortage' : 'Cash Overage', note: 'Booked at the close',
  }));
  const row = dayRow(b, day), closed = { counted: { ...counts }, out: c.out, closedAt: now, closedBy: b.me.id, again: false };
  if (row) Object.assign(row, closed); else b.days.push({ day, opening: null, ...closed });
}

/** open_day_again: the close undone, and the gap it booked reversed by a line the other way. */
export function openDay(b: AccountsBooks, now: Ms, day: Day): void {
  const row = dayRow(b, day);
  if (!row || row.closedAt == null) { refuse(`${dayLabel(day)} is not closed`, 'OWCLASH'); return; }
  row.closedAt = null; row.closedBy = null; row.again = true;
  ACCOUNTS.forEach((account) => {
    const gap = linesOn(b, day).filter((l) => l.kind === 'gap' && l.tripId == null && l.account === account).reduce((s, l) => s + l.amount, 0);
    if (gap) putLine(b, now, { day, account, amount: -gap, kind: 'gap', who: gap < 0 ? 'Short, reversed' : 'Over, reversed', category: gap < 0 ? 'Cash Overage' : 'Cash Shortage', note: 'The day was opened again' });
  });
}

/** set_opening_money: the first day only, before any line exists. */
export function openingBalance(b: AccountsBooks, _now: Ms, day: Day, counts: Split): void {
  if (b.lines.length || b.days.some((d) => d.closedAt != null)) refuse('The books have started already', 'OWCLASH');
  if (ACCOUNTS.some((a) => counts[a] < 0)) refuse('Type what is there', '22023');
  const row = dayRow(b, day);
  if (row) row.opening = { ...counts }; else b.days.push({ day, opening: { ...counts }, counted: null, out: null, closedAt: null, closedBy: null });
}
