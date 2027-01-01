/*
 * The Cash book's own pure rules, over core/accounts (hand.ts, count.ts, owed.ts): nothing here works a book out
 * again. Node runs this file as it is.
 */
import { behind, sumsOf, type SumRow } from '../../../core/accounts/count.ts';
import { dayMoney, dayRow, handOn, heldBy, isClosed, linesOn, zero } from '../../../core/accounts/hand.ts';
import type { BookRowView } from '../../../core/accounts/book.ts';
import type { Account, AccountsBooks, BookLine, Split } from '../../../core/accounts/types.ts';
import { firstWord } from '../../../core/names.ts';
import { clock } from '../../../core/time.ts';
import type { Day, Member, Ms, UGX } from '../../../core/types.ts';
import { pad } from '../parts/when.ts';

/** From this hour the Cash book tab opens on the count (flow.md; BUILD.md). */
export const COUNT_FROM = 18;
export const hourOf = (ms: Ms): number => Number(clock(ms).split(':')[0]);

/** No line, no opening, no close: a new shop, whose first day opens by hand. */
export function newShop(b: Pick<AccountsBooks, 'lines' | 'days'>): boolean {
  return !b.lines.length && !b.days.some((d) => d.opening || d.closedAt != null);
}

export interface FallBar { word: string; from: UGX; to: UGX; value: UGX; tone: 'open' | 'in' | 'out' | 'move' | 'gap' | 'book' }

/** How the drawer got to its book (Cash p2 "Cash today"): each bar starts where the last ended, and ends on the count's book. */
export function fallOf(b: Pick<AccountsBooks, 'lines' | 'days' | 'trips' | 'members'>, day: Day): FallBar[] {
  const m = dayMoney(b, day), h = handOn(b, day), out: FallBar[] = [{ word: 'Opening', from: 0, to: m.opening.cash, value: m.opening.cash, tone: 'open' }];
  let at = m.opening.cash;
  const step = (word: string, v: UGX, tone: FallBar['tone'], always = false) => { if (!v && !always) return; out.push({ word, from: at, to: at + v, value: v, tone }); at += v; };
  step('In', m.in.cash, 'in', true);
  step('Other in', m.other.cash, 'in');
  step('Out', 0 - m.out.cash, 'out', true);
  const to: Account = m.moved.bank === 0 && m.moved.momo !== 0 ? 'momo' : 'bank';
  step(`${m.moved.cash < 0 ? 'To' : 'From'} ${to === 'bank' ? 'Bank' : 'Mobile'}`, m.moved.cash, 'move');
  step(m.gap.cash < 0 ? 'Short' : 'Over', m.gap.cash, 'gap');
  step(withWord(b, h.trips), 0 - h.out, 'gap');
  out.push({ word: 'Book', from: 0, to: h.split.cash, value: h.split.cash, tone: 'book' });
  return out;
}

/** "With Denis"; two people out, or one not known: "With the Buyer". */
export function withWord(b: Pick<AccountsBooks, 'members'>, trips: { who: string }[]): string {
  const ids = [...new Set(trips.map((t) => t.who))], m = ids.length === 1 ? b.members.find((x) => x.id === ids[0]) : null;
  return `With ${m ? firstWord(m.name) : 'the Buyer'}`;
}

/** "Behind the gap": the one thing that fits it, named; "2 fit" when several do; "None found". */
export function behindWord(b: AccountsBooks, day: Day, gap: UGX): string {
  const found = behind(b, day, gap), x = found[0];
  if (!x) return 'None found';
  if (found.length > 1) return `${found.length} fit`;
  const cust = (id: string | null) => { const c = b.customers.find((y) => y.id === id); return c ? ` · ${firstWord(c.name)}` : ''; };
  if (x.what === 'refund') return `Refund${cust(b.refunds.find((r) => r.id === x.id)?.customerId || null)}`;
  if (x.what === 'ask') return `Being checked${cust(b.paymentAsks.find((a) => a.id === x.id)?.customerId || null)}`;
  const l = b.lines.find((y) => String(y.id) === x.id);
  return l ? `${l.who}, ${pad(l.at)}` : 'None found';
}

/** The gap the close booked for an account: never a trip's own gap. A day opened again and closed nets out. */
export const closeGap = (b: Pick<AccountsBooks, 'lines'>, day: Day, a: Account): UGX =>
  linesOn(b, day).filter((l) => l.kind === 'gap' && l.tripId == null && l.account === a).reduce((s, l) => s + l.amount, 0);

export interface ClosedDay { day: Day; counted: Split; total: UGX; at: Ms; gap: Split; gapAll: UGX; apart: UGX }
/** A closed day as it was counted, or null while it is open. */
export function closedDay(b: Pick<AccountsBooks, 'lines' | 'days'>, day: Day): ClosedDay | null {
  const r = dayRow(b, day);
  if (!r || r.closedAt == null) return null;
  const c = r.counted || zero(), gap: Split = { cash: closeGap(b, day, 'cash'), momo: closeGap(b, day, 'momo'), bank: closeGap(b, day, 'bank') };
  return { day, counted: c, total: c.cash + c.momo + c.bank, at: r.closedAt, gap, gapAll: gap.cash + gap.momo + gap.bank, apart: Math.abs(gap.cash) + Math.abs(gap.momo) + Math.abs(gap.bank) };
}

/** The last closed day before this one (You: the last close). */
export function closedBefore(b: Pick<AccountsBooks, 'lines' | 'days'>, day: Day): ClosedDay | null {
  const d = b.days.map((x) => x.day).filter((x) => x < day && isClosed(b, x)).sort().pop();
  return d ? closedDay(b, d) : null;
}

/** Shop cash that was with someone when the day was counted: a row each, beside the three counts (ACC-016). None when
 * the count kept no such figure (before 0197). */
export function outAtCount(b: Pick<AccountsBooks, 'lines' | 'days' | 'trips' | 'members'>, day: Day): { word: string; given: UGX; m: Member | null }[] {
  const out = dayRow(b, day)?.out || 0, held = heldBy(handOn(b, day).trips);
  if (!out) return [];
  if (held.reduce((s, h) => s + h.given, 0) !== out) return [{ word: 'With the Buyer', given: out, m: null }];
  return held.map((h) => ({ word: withWord(b, h.trips), given: h.given, m: b.members.find((x) => x.id === h.who) || null }));
}

/** The sums down to what was counted: cash still out at the count has its own row, so each column ends on its count. */
export function proof(b: Pick<AccountsBooks, 'lines' | 'days' | 'trips' | 'members'>, c: ClosedDay): { rows: SumRow[]; opening: UGX } {
  const s = sumsOf(b, c.day), out = dayRow(b, c.day)?.out || 0, rows = [...s.rows];
  if (out) rows.push({ word: withWord(b, handOn(b, c.day).trips), v: { cash: 0 - out, momo: 0, bank: 0 } });
  return { rows, opening: s.opening.cash + s.opening.momo + s.opening.bank };
}

/** The payment a row stands for, when it can be put right: one receipt from a customer (correct() takes no other line). */
export function paymentOf(r: BookRowView): BookLine | null {
  return r.lines.length === 1 && r.lines[0].kind === 'cust' && r.lines[0].id > 0 ? r.lines[0] : null;
}
