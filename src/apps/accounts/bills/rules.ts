/*
 * The bills area's own pure rules, over src/core/accounts (pay.ts, wages.ts, hand.ts): the last payment as the
 * Paid card tells it, which bills wait on this phone, the days a day off can be put on, and the words on a bill.
 */
import { handOn } from '../../../core/accounts/hand.ts';
import type { PayItem } from '../../../core/accounts/pay.ts';
import type { PayLine } from '../../../core/accounts/source.ts';
import { ACCOUNTS, type Account, type AccountsBooks, type BillLine, type BookLine, type LineKind, type Split, type SupplierBill } from '../../../core/accounts/types.ts';
import type { Kept } from '../../../core/outbox.ts';
import { firstWord, plural } from '../../../core/names.ts';
import { addDays, dayLabel, dayOf, daysApart, monthName, monthOf } from '../../../core/time.ts';
import type { Day, Ms, UGX } from '../../../core/types.ts';
import { pad } from '../parts/when.ts';

/** "31 Oct": a day in a line that has said the weekday, or has no room for it. */
export const shortDay = (day: Day): string => dayLabel(day).split(' ').slice(1).join(' ');
/** "Sat 31". */
export const dayNo = (day: Day): string => dayLabel(day).split(' ').slice(0, 2).join(' ');
/** "Sep". */
export const monthShort = (month: string): string => dayLabel(`${month}-01`).split(' ')[2];

/** "19–28", "20": the days a fold covers; '' when none has a day. */
export function daySpan(items: Pick<PayItem, 'due'>[]): string {
  const ds = items.map((x) => x.due).filter((d): d is Day => d != null).sort();
  if (!ds.length) return '';
  const a = ds[0], z = ds[ds.length - 1];
  return a === z ? shortDay(a) : a.slice(0, 7) === z.slice(0, 7) ? `${Number(a.slice(8))}–${shortDay(z)}` : `${shortDay(a)}–${shortDay(z)}`;
}

/** "3 days late", "Due today", "Due 31 Oct", "No due day". */
export function dueWord(due: Day | null, today: Day): string {
  if (!due) return 'No due day';
  const n = daysApart(due, today);
  return n > 0 ? `${n} ${plural(n, 'day')} late` : n === 0 ? 'Due today' : `Due ${shortDay(due)}`;
}

export const countOf = (l: Pick<BillLine, 'qty' | 'unit'>): string => `${l.qty.toLocaleString('en-US')} ${l.unit ? plural(l.qty, l.unit) : ''}`.trim();
/** "Cement 50 kg, 20 bags"; "+2" when there are more lines. */
export function goodsWord(lines: BillLine[]): string {
  if (!lines.length) return '';
  return `${lines[0].name}, ${countOf(lines[0])}${lines.length > 1 ? ` +${lines.length - 1}` : ''}`;
}

/** "30 bags · Cement 50 kg": under a bill's own name, where the count must not be cut. */
export const goodsLine = (lines: BillLine[]): string => (lines.length ? [countOf(lines[0]), lines[0].name].join(' · ') + (lines.length > 1 ? ` +${lines.length - 1}` : '') : '');

/** That number of theirs is in the books already (record_bill refuses it: said before it is sent). */
export function numberIn(b: Pick<AccountsBooks, 'bills'>, supplierId: string, number: string): boolean {
  const n = number.trim().toLowerCase();
  return !!n && b.bills.some((x) => x.supplierId === supplierId && !x.owesUs && x.number.trim().toLowerCase() === n);
}

/* ---- the last payment today ---- */

const PAID: ReadonlySet<LineKind> = new Set<LineKind>(['bill', 'consignor', 'bonus', 'rent', 'wages', 'loanPay']);

export interface PaidRow { key: string; name: string; what: string; amount: UGX; account: Account; hears: 'push' | 'app' | null }
export interface Paid { at: Ms; total: UGX; rows: PaidRow[]; accounts: { account: Account; was: UGX; now: UGX }[] }

/** In each account just after a moment: hand.ts handOn on the books as they stood then. */
export function splitAt(b: AccountsBooks, at: Ms): Split {
  const day = dayOf(at);
  return handOn({
    days: b.days, lines: b.lines.filter((l) => l.at <= at),
    trips: b.trips.filter((t) => t.givenAt != null && t.givenAt <= at).map((t) => (t.countedAt != null && t.countedAt > at ? { ...t, countedAt: null } : t)),
  }, day).split;
}

/** The last slide of today: its lines carry one time. Wages are one row. Null when nothing was paid today. */
export function lastPaid(b: AccountsBooks, today: Day): Paid | null {
  const all = b.lines.filter((l) => l.day === today && PAID.has(l.kind) && l.amount < 0);
  if (!all.length) return null;
  const at = Math.max(...all.map((l) => l.at)), ls = all.filter((l) => l.at === at).sort((x, y) => x.id - y.id);
  const rows: PaidRow[] = [];
  ls.forEach((l) => {
    const had = l.kind === 'wages' ? rows.find((r) => r.key === 'wages' + l.account) : undefined;
    if (had) { had.amount -= l.amount; had.what = `${parseInt(had.what, 10) + 1} people`; return; }
    rows.push({
      key: l.kind === 'wages' ? 'wages' + l.account : String(l.id), name: l.kind === 'wages' ? 'Wages' : l.who, what: whatPaid(b, l), amount: -l.amount, account: l.account,
      hears: l.kind === 'bonus' ? 'push' : l.kind === 'bill' || l.kind === 'consignor' ? 'app' : null,
    });
  });
  const now = splitAt(b, at), used = ACCOUNTS.filter((a) => ls.some((l) => l.account === a));
  return {
    at, rows, total: rows.reduce((s, r) => s + r.amount, 0),
    accounts: bankFirst(used).map((account) => ({ account, now: now[account], was: now[account] - ls.filter((l) => l.account === account).reduce((s, l) => s + l.amount, 0) })),
  };
}

function whatPaid(b: AccountsBooks, l: BookLine): string {
  if (l.kind === 'bill') {
    const x = b.bills.find((y) => y.supplierId === l.supplierId && y.payments.some((p) => p.day === l.day && p.amount === -l.amount && (p.account == null || p.account === l.account)));
    return x && x.number ? `Bill ${x.number}` : 'Bill';
  }
  if (l.kind === 'bonus') {
    const x = b.bonuses.find((y) => y.paidAt != null && dayOf(y.paidAt) === l.day && y.amount === -l.amount && b.agents.some((a) => a.id === y.agentId && a.name === l.who));
    return x ? monthName(`${x.month}-01`) : 'Bonus';
  }
  return l.kind === 'consignor' ? 'Goods left with us' : l.kind === 'rent' ? 'Rent' : l.kind === 'wages' ? '1 person' : 'Loan';
}

/** Bank, Mobile, Cash: the board's order in a Pay dock. */
export const bankFirst = (as: Account[]): Account[] => (['bank', 'momo', 'cash'] as Account[]).filter((a) => as.includes(a));

/* ---- on this phone ---- */

const same = (a: PayLine, l: PayLine) => a.kind === l.kind && a.id === l.id && (a.month || '') === (l.month || '');
/** A payment made with no signal and not sent yet holds this bill: it is not offered twice. */
export function onPhone(kept: Kept[], x: PayItem): boolean {
  return kept.some((k) => k.kind === 'payBills' && k.state !== 'refused' && Array.isArray(k.args) && Array.isArray(k.args[0]) && (k.args[0] as PayLine[]).some((l) => x.lines.some((y) => same(l, y))));
}

/* ---- a supplier ---- */

/** Bills made from a delivery and recorded today: "Bill recorded" where the delivery was. */
export const recordedToday = (b: Pick<AccountsBooks, 'bills'>, supplierId: string, today: Day): SupplierBill[] =>
  b.bills.filter((x) => x.supplierId === supplierId && x.deliveryId != null && x.recordedAt != null && dayOf(x.recordedAt) === today).sort((x, y) => (y.recordedAt as number) - (x.recordedAt as number));

/** "Paid 10:20 · Bank", "Paid 6 Oct · Bank". */
export function paidWord(x: SupplierBill, today: Day, word: Record<Account, string>): string {
  const p = x.payments[x.payments.length - 1];
  if (!p) return 'Paid';
  return `Paid ${p.at != null && p.day === today ? pad(p.at) : shortDay(p.day)}${p.account ? ` · ${word[p.account]}` : ''}`;
}

/* ---- days off ---- */

/** The six working days up to today, or up to the month's end for a month gone by; only that month's own. */
export function offDays(month: string, today: Day): Day[] {
  const next = monthOf(addDays(`${month}-28`, 4)), last = monthOf(today) === month ? today : addDays(`${next}-01`, -1), out: Day[] = [];
  for (let d = last; out.length < 6 && monthOf(d) === month; d = addDays(d, -1)) if (new Date(`${d}T00:00:00Z`).getUTCDay() !== 0) out.unshift(d);
  return out;
}
/** "Hassan · off Sat 17". */
export const offWord = (name: string, day: Day): string => `${firstWord(name)} · off ${dayNo(day)}`;
