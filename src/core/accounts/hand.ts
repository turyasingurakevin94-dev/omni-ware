/*
 * What is in hand: each account's book, the drawer, and the shop cash that is with the Buyer (spec §5.1, §5.2).
 *
 *   the book     the day's opening + every line of the day
 *   With Denis   shop cash given and not counted back. A place, not a cost: it stays in the Cash book, not in the drawer
 *   the drawer   Cash less what is with Denis: what a count of the notes should find
 *   in hand      the three books together
 *   In           customers' money only (D20): counter sales, bills paid, agents' cash
 *   Out          everything that left the shop; never a move between our accounts, never a gap (its own row)
 */
import { addDays, clock, dayOf } from '../time.ts';
import type { Day, Ms, UGX } from '../types.ts';
import { ACCOUNTS, type Account, type AccountsBooks, type BookLine, type CashDay, type LineKind, type Split, type TripCash } from './types.ts';

export const CUSTOMER_IN: ReadonlySet<LineKind> = new Set<LineKind>(['sale', 'cust', 'agent']);
export const OTHER_IN: ReadonlySet<LineKind> = new Set<LineKind>(['loan', 'assetSold', 'other', 'ownerIn']);

type Lines = Pick<AccountsBooks, 'lines' | 'days'>;
type Trips = Pick<AccountsBooks, 'trips'>;

export const zero = (): Split => ({ cash: 0, momo: 0, bank: 0 });
export const each = (fn: (a: Account) => UGX): Split => ({ cash: fn('cash'), momo: fn('momo'), bank: fn('bank') });
export const sumOf = (s: Split): UGX => s.cash + s.momo + s.bank;

export const linesOn = (b: Pick<AccountsBooks, 'lines'>, day: Day): BookLine[] => b.lines.filter((l) => l.day === day);
export const dayRow = (b: Pick<AccountsBooks, 'days'>, day: Day): CashDay | null => b.days.find((d) => d.day === day) || null;
export const isClosed = (b: Pick<AccountsBooks, 'days'>, day: Day): boolean => { const d = dayRow(b, day); return !!d && d.closedAt != null; };

const add = (from: Split, lines: BookLine[]): Split => { const s = { ...from }; lines.forEach((l) => { s[l.account] += l.amount; }); return s; };

/**
 * Whose shop cash is still out at the end of a day: given, not counted back. A count from before 0197 kept the drawer
 * alone, so cash given up to that day is in no figure after it (0197 ow_cash_position's withFrom).
 */
export function tripsOut(b: Trips & Pick<AccountsBooks, 'days'>, day: Day): TripCash[] {
  const last = b.days.filter((d) => d.day < day && d.counted).sort((x, y) => (x.day < y.day ? 1 : -1))[0], from = last && last.out == null ? last.day : '';
  return b.trips.filter((t) => t.givenAt != null && dayOf(t.givenAt) <= day && dayOf(t.givenAt) > from && (t.countedAt == null || dayOf(t.countedAt) > day));
}
export const outOn = (b: Trips & Pick<AccountsBooks, 'days'>, day: Day): UGX => tripsOut(b, day).reduce((s, t) => s + t.given, 0);

/**
 * What a day opened with (accounts.html:1620 previousCashDate, carriedOpening): set by hand on the first day,
 * else the day before: its count (with the cash still out with the Buyer when it was counted), else its book
 * (also when that day was opened again and not closed since).
 */
export function openingOf(b: Lines & Trips, day: Day): Split {
  // Walk back to the last day whose figures are certain (set by hand, or counted), then come forward.
  const known = [...new Set([...b.days.map((d) => d.day), ...b.lines.map((l) => l.day)])].filter((d) => d <= day).sort();
  let s = zero();
  let from = 0;
  const mine = dayRow(b, day);
  if (mine && mine.opening) return { ...mine.opening };
  for (let i = known.length - 1; i >= 0; i -= 1) {
    const d = known[i], r = dayRow(b, d);
    // A day opened again and not closed since is not counted: its old count misses what moved after it, so the
    // next day opens on its book (Kevin, 1 Jan 2027: the less bureaucratic way; LINEUP Ac-6).
    if (d < day && r && r.counted && !r.again) { s = { ...r.counted, cash: r.counted.cash + (r.out || 0) }; from = i + 1; break; }
    if (r && r.opening) { s = { ...r.opening }; from = i; break; }
  }
  for (let i = from; i < known.length && known[i] < day; i += 1) s = add(s, linesOn(b, known[i]));
  return s;
}

/** Each account's book at the end of the day's lines so far. */
export const bookOf = (b: Lines & Trips, day: Day): Split => add(openingOf(b, day), linesOn(b, day));

/** Shop cash in someone's hands now: given, not counted back. */
export const withBuyer = (b: Trips): TripCash[] => b.trips.filter((t) => t.givenAt != null && t.countedAt == null);

/** Shop cash by person: one entry each, however many trips. `open` is the trip a tap opens: the first handed in and not counted, else the first. */
export interface Held { who: string; given: UGX; trips: TripCash[]; open: TripCash }
export function heldBy(trips: TripCash[]): Held[] {
  const by = new Map<string, TripCash[]>();
  trips.filter((t) => t.given > 0).forEach((t) => by.set(t.who, [...(by.get(t.who) || []), t]));
  return [...by].map(([who, ts]) => ({ who, given: ts.reduce((s, t) => s + t.given, 0), trips: ts, open: ts.find(backNow) || ts[0] }));
}
/** Handed in, waiting to be counted. */
export const backNow = (t: TripCash): boolean => t.handedInAt != null && t.countedAt == null;

export interface Hand {
  /** The three books together. */
  total: UGX;
  /** Cash is the drawer; the rest of the Cash book is `out`. */
  split: Split;
  out: UGX;
  trips: TripCash[];
  book: Split;
}

/** In hand on a day (today, or a day looked back at): the split Today's hero and the Cash book draw. */
export function handOn(b: Lines & Trips, day: Day): Hand {
  const book = bookOf(b, day), trips = tripsOut(b, day), out = trips.reduce((s, t) => s + t.given, 0);
  return {
    total: sumOf(book), split: { ...book, cash: book.cash - out }, out, book, trips,
  };
}

export interface DayMoney {
  opening: Split;
  /** Customers' money. */
  in: Split;
  /** Loans, assets sold, other income, the owner's money: its own row, never inside In. */
  other: Split;
  /** Above 0. */
  out: Split;
  moved: Split;
  gap: Split;
  /** opening + in + other − out + moved + gap. */
  book: Split;
}

/** The day's sums: what the hero says, and the proof under "The sums". They always add up. */
export function dayMoney(b: Lines & Trips, day: Day): DayMoney {
  const m: DayMoney = { opening: openingOf(b, day), in: zero(), other: zero(), out: zero(), moved: zero(), gap: zero(), book: zero() };
  linesOn(b, day).forEach((l) => {
    if (l.kind === 'move') m.moved[l.account] += l.amount;
    else if (l.kind === 'gap') m.gap[l.account] += l.amount;
    else if (CUSTOMER_IN.has(l.kind)) m.in[l.account] += l.amount;
    else if (OTHER_IN.has(l.kind)) m.other[l.account] += l.amount;
    else m.out[l.account] -= l.amount;
  });
  m.book = each((a) => m.opening[a] + m.in[a] + m.other[a] - m.out[a] + m.moved[a] + m.gap[a]);
  return m;
}

/** All money in: customers' and the rest. What a screen says beside "out" and In hand, so the three agree (LINEUP G2-1). */
export const allIn = (m: Pick<DayMoney, 'in' | 'other'>): Split => each((a) => m.in[a] + m.other[a]);

export interface HourBar { hour: number; in: UGX; out: UGX }

/** Money in and out by hour, 8 to 18 and wider when a line falls outside. Moves and gaps draw no bar. */
export function hours(b: Pick<AccountsBooks, 'lines'>, day: Day): HourBar[] {
  const at = (ms: Ms) => Number(clock(ms).split(':')[0]);
  const ls = linesOn(b, day).filter((l) => l.kind !== 'move' && l.kind !== 'gap');
  const hs = ls.map((l) => at(l.at)), lo = Math.min(8, ...hs), hi = Math.max(18, ...hs);
  const out: HourBar[] = [];
  for (let h = lo; h <= hi; h += 1) out.push({ hour: h, in: 0, out: 0 });
  ls.forEach((l) => { const x = out[at(l.at) - lo]; if (CUSTOMER_IN.has(l.kind) || OTHER_IN.has(l.kind)) x.in += l.amount; else x.out -= l.amount; });
  return out;
}

export type DayMark = 'closed' | 'open' | 'now' | 'none';

const markOf = (b: Lines, d: Day, today: Day): DayMark => (isClosed(b, d) ? 'closed' : d === today ? 'now' : d > today ? 'none' : dayRow(b, d) || b.lines.some((l) => l.day === d) ? 'open' : 'none');

/** The last working days up to one, that one last: Sundays only when they have lines, so a Monday still shows the week before. */
export function lastDays(b: Lines, end: Day, n = 6, today: Day = end): { day: Day; mark: DayMark }[] {
  const out: { day: Day; mark: DayMark }[] = [];
  for (let d = end; out.length < n; d = addDays(d, -1)) {
    const sunday = new Date(d + 'T00:00:00Z').getUTCDay() === 0, mark = markOf(b, d, today);
    if (d === today || !sunday || mark !== 'none') out.unshift({ day: d, mark });
  }
  return out;
}

export interface DayPage { days: { day: Day; mark: DayMark }[]; /** The book has days before these. */ earlier: boolean }
/** The Cash book's strip, a page at a time (ACC-005): page 0 is the six days up to today, each one before it five days
 * ending on the last day used before that (two arrows take the sixth's room), so no page is empty. */
export function dayPage(b: Lines, today: Day, page: number): DayPage {
  const used = [...new Set([...b.lines.map((l) => l.day), ...b.days.map((d) => d.day)])].sort(), before = (d: Day) => used.filter((x) => x < d).pop();
  let days = lastDays(b, today), last = before(days[0].day);
  for (let i = 0; i < page && last; i += 1) { days = lastDays(b, last, 5, today); last = before(days[0].day); }
  return { days, earlier: !!last };
}
/** The page a day is on. */
export function pageOf(b: Lines, today: Day, day: Day): number {
  let i = 0;
  for (let p = dayPage(b, today, 0); day < p.days[0].day && p.earlier; p = dayPage(b, today, i)) i += 1;
  return i;
}

/** Earlier days left open, oldest first: those after the last close, and any day opened again
 * (CashDay.again), however old. With no day ever closed, only the latest. */
export function notClosed(b: Lines, today: Day): Day[] {
  const used = [...new Set([...b.days.map((d) => d.day), ...b.lines.map((l) => l.day)])].filter((d) => d < today).sort();
  const last = used.filter((d) => isClosed(b, d)).pop();
  const again = (d: Day) => { const r = dayRow(b, d); return !!r && !!r.again && r.closedAt == null; };
  return last ? used.filter((d) => d > last || again(d)) : used.filter((d, i) => i === used.length - 1 || again(d));
}

/** A split that is nothing at all. */
export const nothing = (s: Split): boolean => ACCOUNTS.every((a) => s[a] === 0);
