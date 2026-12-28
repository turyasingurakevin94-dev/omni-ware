/*
 * The Cash book's rows (spec §5.4): the day's lines newest first, as a person reads them. A move is one row, not
 * two; a trip is one row of its stops; counter sales are one row for each seller and account. Every row keeps the
 * ids of the lines behind it, so the rows always add up to the day.
 */
import { firstWord, orderNo } from '../names.ts';
import { clock } from '../time.ts';
import type { Day, Ms, UGX } from '../types.ts';
import { linesOn } from './hand.ts';
import type { Account, AccountsBooks, BookLine, LineKind } from './types.ts';

export interface BookRowView {
  key: string;
  at: Ms;
  kind: LineKind;
  account: Account;
  /** A move's other account. */
  to: Account | null;
  /** Signed; a move is its size, unsigned. */
  amount: UGX;
  who: string;
  /** Under the name after the time: "#0545", "Refund given", "9 sales". */
  sub: string;
  by: string | null;
  lines: BookLine[];
}

const nameOf = (b: Pick<AccountsBooks, 'members'>, id: string | null): string => { const m = b.members.find((x) => x.id === id); return m ? firstWord(m.name) : 'The buyer'; };

function sub(l: BookLine, count: number): string {
  if (l.kind === 'sale') return count > 1 ? `${count} sales` : l.note;
  if (l.kind === 'bonus') return 'Bonus paid';
  if (l.kind === 'refund') return 'Refund given';
  if (l.orderId != null && l.kind === 'agent') return orderNo(l.orderId);
  return l.kind === 'cost' || l.kind === 'other' ? l.note : '';
}

/** What two lines must share to be one row, or null when a line stands alone. */
function groupKey(l: BookLine): string | null {
  if (l.kind === 'move' && l.moveId) return 'move:' + l.moveId;
  if (l.kind === 'trip' && l.tripId) return 'trip:' + l.tripId;
  if (l.kind === 'sale') return `sale:${l.by}:${l.account}`;
  return null;
}

export function bookRows(b: Pick<AccountsBooks, 'lines' | 'members'>, day: Day, account: Account | null = null): BookRowView[] {
  const groups = new Map<string, BookLine[]>();
  linesOn(b, day).forEach((l) => { const k = groupKey(l) || 'line:' + l.id; groups.set(k, [...(groups.get(k) || []), l]); });
  const out: BookRowView[] = [];
  groups.forEach((ls, key) => {
    if (account && !ls.some((l) => l.account === account)) return;
    const last = ls.reduce((a, l) => (l.at >= a.at ? l : a)), total = ls.reduce((s, l) => s + l.amount, 0);
    const row: BookRowView = { key, at: last.at, kind: last.kind, account: last.account, to: null, amount: total, who: last.who, sub: sub(last, ls.reduce((n, l) => n + l.count, 0)), by: last.by, lines: ls };
    if (last.kind === 'move') {
      const from = ls.find((l) => l.amount < 0) || last, to = ls.find((l) => l.amount > 0);
      row.account = from.account; row.to = to ? to.account : null; row.amount = Math.abs(from.amount);
    }
    if (last.kind === 'trip') row.who = `${nameOf(b, last.by)}’s trip`;
    out.push(row);
  });
  return out.sort((x, y) => y.at - x.at || Math.max(...y.lines.map((l) => l.id)) - Math.max(...x.lines.map((l) => l.id)));
}

/** "Earlier 14 · +4,696,000 −5,902,000": the rows folded away and what they come to (a move adds to neither). */
export function rowsSum(rows: BookRowView[]): { in: UGX; out: UGX } {
  const s = { in: 0, out: 0 };
  rows.forEach((r) => { if (r.kind === 'move') return; if (r.amount > 0) s.in += r.amount; else s.out -= r.amount; });
  return s;
}

/** A transaction ID books once: the line that has it already ("Already in: Ggaba, 08:55"), or null. */
export function refUsed(b: Pick<AccountsBooks, 'lines'>, account: Account, ref: string, not: number | null = null): BookLine | null {
  const clean = (s: string) => s.replace(/\s/g, '').toUpperCase(), r = clean(ref || '');
  return r ? b.lines.find((l) => l.id !== not && l.account === account && clean(l.ref) === r) || null : null;
}
export const alreadyIn = (l: BookLine): string => `Already in: ${firstWord(l.who)}, ${clock(l.at).padStart(5, '0')}`;

/** How this customer last paid: Take payment opens on it. Cash when they never have. */
export function lastWay(b: Pick<AccountsBooks, 'lines'>, customerId: string): Account {
  const l = b.lines.filter((x) => x.customerId === customerId && x.kind === 'cust').sort((x, y) => y.at - x.at)[0];
  return l ? l.account : 'cash';
}

/** The cost last booked: the + opens on it, with its note ("Fuel · Ssali’s truck") and account. */
export function lastCost(b: Pick<AccountsBooks, 'lines'>): { category: string; note: string; account: Account } | null {
  const l = b.lines.filter((x) => x.kind === 'cost').sort((x, y) => y.at - x.at || y.id - x.id)[0];
  return l ? { category: l.category || l.who, note: l.note, account: l.account } : null;
}
