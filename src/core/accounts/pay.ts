/*
 * What the shop has to pay, by the day it falls due (spec §5.7, D22): suppliers' bills, goods left with us and
 * sold, a bonus asked for, rent, wages, a loan's next payment. One list, so one figure in every place:
 *
 *   to pay      everything due by the end of the month, everything late, and bills with no day
 *   due today   due today or before: ticked already, each from its own account
 *   short       what in hand does not cover
 */
import { firstWord } from '../names.ts';
import { addDays, dayLabel, daysApart, daysLeftInMonth, monthName } from '../time.ts';
import type { Day, UGX } from '../types.ts';
import { handOn } from './hand.ts';
import type { PayKind, PayLine } from './source.ts';
import type { Account, AccountsBooks, LineKind, SupplierBill } from './types.ts';
import { wageLeft } from './wages.ts';

export interface PayItem {
  key: string;
  kind: PayKind;
  name: string;
  /** "Bill 4471" (with no number, the day it came: "Bill · Thu 17 Dec"), "Bonus asked", "Rent · October". */
  what: string;
  amount: UGX;
  /** Null: no day on the bill and no days agreed with the supplier. Never ticked by itself. */
  due: Day | null;
  /** Days from today; below 0: late. Null with no day. */
  days: number | null;
  account: Account;
  supplierId: string | null;
  /** What the slide sends for it (pay_bills): one line, or one for each person's wage. */
  lines: PayLine[];
}

export const billLeft = (x: Pick<SupplierBill, 'total' | 'paid'>): UGX => Math.max(0, x.total - x.paid);

/** The day a bill falls due: the one written on it, else the supplier's days from the day it came, else none. */
export function dueDay(b: Pick<AccountsBooks, 'suppliers'>, x: SupplierBill): Day | null {
  if (x.due) return x.due;
  const s = b.suppliers.find((y) => y.id === x.supplierId);
  return s && s.termsDays != null ? addDays(x.day, s.termsDays) : null;
}

const LINE_OF: Record<PayKind, LineKind> = { supplier: 'bill', consignor: 'consignor', bonus: 'bonus', rent: 'rent', wages: 'wages', loan: 'loanPay' };

/** The account this was last paid from; else the Bank, and Cash for an agent's bonus. */
export function payFrom(b: Pick<AccountsBooks, 'lines'>, kind: PayKind, name: string, supplierId: string | null): Account {
  const l = b.lines.filter((x) => x.kind === LINE_OF[kind] && (supplierId ? x.supplierId === supplierId : kind === 'wages' || x.who === name)).sort((x, y) => y.at - x.at)[0];
  return l ? l.account : kind === 'bonus' ? 'cash' : 'bank';
}

/** Everything open, whenever it is due, the soonest first; bills with no day last. */
export function payAll(b: AccountsBooks, today: Day): PayItem[] {
  const out: PayItem[] = [];
  const add = (kind: PayKind, id: string, name: string, what: string, amount: UGX, due: Day | null, supplierId: string | null = null, lines?: (a: Account) => PayLine[]) => {
    if (!(amount > 0)) return;
    const account = payFrom(b, kind, name, supplierId);
    out.push({ key: `${kind}:${id}`, kind, name, what, amount, due, days: due ? daysApart(today, due) : null, account, supplierId, lines: lines ? lines(account) : [{ kind, id, amount, account }] });
  };
  b.bills.filter((x) => !x.owesUs).forEach((x) => add('supplier', x.id, x.supplier, x.number ? `Bill ${x.number}` : `Bill · ${dayLabel(x.day)}`, billLeft(x), dueDay(b, x), x.supplierId));
  b.consigned.forEach((c) => add('consignor', c.supplierId, c.supplier, 'Goods left with us', c.owed, c.due, c.supplierId));
  b.bonuses.filter((x) => x.paidAt == null).forEach((x) => { const a = b.agents.find((y) => y.id === x.agentId); add('bonus', x.id, a ? a.name : 'Agent', 'Bonus asked', x.amount, today); });
  b.rents.forEach((r) => add('rent', r.id, r.landlord, `Rent · ${monthName(r.month + '-01')}`, r.amount - r.paid, r.due));
  b.loans.forEach((l) => { if (l.next) add('loan', l.id, l.lender, 'Loan', l.next.amount, l.next.day); });
  [...new Set(b.wages.map((w) => w.month))].forEach((m) => {
    const ws = b.wages.filter((w) => w.month === m && wageLeft(w) > 0);
    if (ws.length) add('wages', m, 'Wages', `${ws.length} ${ws.length === 1 ? 'person' : 'people'} · ${monthName(m + '-01')}`, ws.reduce((s, w) => s + wageLeft(w), 0), ws[0].due, null, (account) => ws.map((w) => ({ kind: 'wages', id: w.personId, month: w.month, amount: wageLeft(w), account })));
  });
  return out.sort((x, y) => (x.days ?? 9999) - (y.days ?? 9999));
}

export interface ToPay {
  /** The last day counted: the end of this month. */
  until: Day;
  items: PayItem[];
  total: UGX;
  inHand: UGX;
  short: UGX;
  /** Due today or before, ticked. */
  due: PayItem[];
  dueTotal: UGX;
  /** The part of it that is late. */
  late: UGX;
  /** After today, without wages: the Later fold. Next month's too, or a loan just taken could not be found or paid early (LINEUP Ac-14); the month's total does not count them. */
  later: PayItem[];
  wages: PayItem | null;
  /** The next day something falls due after today. */
  next: { day: Day; items: PayItem[]; total: UGX } | null;
}
const sum = (xs: PayItem[]): UGX => xs.reduce((s, x) => s + x.amount, 0);

export function toPay(b: AccountsBooks, today: Day): ToPay {
  const until = addDays(today, daysLeftInMonth(today));
  const all = payAll(b, today), items = all.filter((x) => x.due == null || x.due <= until);
  const due = items.filter((x) => x.days != null && x.days <= 0), rest = items.filter((x) => !due.includes(x));
  const total = sum(items), inHand = handOn(b, today).total, first = rest.find((x) => x.due != null);
  const nextItems = first ? rest.filter((x) => x.due === first.due) : [];
  return {
    until, items, total, inHand, short: Math.max(0, total - inHand), due, dueTotal: sum(due), late: sum(due.filter((x) => (x.days as number) < 0)),
    later: all.filter((x) => !due.includes(x) && x.kind !== 'wages'), wages: rest.find((x) => x.kind === 'wages') || null,
    next: first ? { day: first.due as Day, items: nextItems, total: sum(nextItems) } : null,
  };
}

export interface DueCut { day: Day | null; days: number; amount: UGX; /** How much of it the money in hand covers, earliest first. */ covered: UGX }
/** The strip in Bills' head: what is due each day, and where the money in hand runs out. */
export function dueStrip(p: Pick<ToPay, 'items' | 'inHand'>): DueCut[] {
  const by = new Map<number, DueCut>();
  p.items.forEach((x) => { const d = x.days == null ? 9999 : Math.max(0, x.days), c = by.get(d) || { day: d === 0 ? null : x.due, days: d, amount: 0, covered: 0 }; c.amount += x.amount; by.set(d, c); });
  let have = Math.max(0, p.inHand);
  return [...by.values()].sort((x, y) => x.days - y.days).map((c) => { const covered = Math.min(have, c.amount); have -= covered; return { ...c, covered }; });
}

/** What the ticked bills take from each account, each from its own (or the account Esther changed it to). */
export function payPlan(items: PayItem[], accounts: Record<string, Account> = {}): { lines: PayLine[]; total: UGX; out: Record<Account, UGX> } {
  const out: Record<Account, UGX> = { cash: 0, momo: 0, bank: 0 };
  const lines = items.flatMap((x) => { const a = accounts[x.key] || x.account; out[a] += x.amount; return x.lines.map((l) => ({ ...l, account: a })); });
  return { lines, total: sum(items), out };
}

/** One supplier: what we owe them, what they owe us, the bills to record. */
export function supplierView(b: AccountsBooks, supplierId: string, today: Day) {
  const mine = b.bills.filter((x) => x.supplierId === supplierId);
  return {
    supplier: b.suppliers.find((s) => s.id === supplierId) || null,
    owe: payAll(b, today).filter((x) => x.supplierId === supplierId),
    weOwe: mine.filter((x) => !x.owesUs).reduce((s, x) => s + billLeft(x), 0) + b.consigned.filter((c) => c.supplierId === supplierId).reduce((s, c) => s + c.owed, 0),
    owesUs: mine.filter((x) => x.owesUs).reduce((s, x) => s + billLeft(x), 0),
    paid: mine.filter((x) => !x.owesUs && billLeft(x) === 0).sort((x, y) => (x.day < y.day ? 1 : -1)),
    toRecord: b.deliveries.filter((d) => d.supplierId === supplierId),
  };
}

/** The bill a delivery makes: the yard's count at the price each was last billed; the total is null while a price is not known. */
export function billFrom(b: Pick<AccountsBooks, 'bills' | 'suppliers' | 'deliveries'>, deliveryId: string, today: Day) {
  const d = b.deliveries.find((x) => x.id === deliveryId);
  if (!d) return null;
  const s = b.suppliers.find((x) => x.id === d.supplierId) || null;
  const last = (name: string, id: string | null) => b.bills.filter((x) => x.supplierId === d.supplierId && !x.owesUs).sort((x, y) => (x.day < y.day ? 1 : -1))
    .flatMap((x) => x.lines).find((l) => (id ? l.productId === id : l.name === name) && l.price != null)?.price ?? null;
  const lines = d.lines.map((l) => ({ ...l, price: l.price ?? last(l.name, l.productId) }));
  return {
    delivery: d, supplier: s, lines, owesUs: d.owesUs,
    total: lines.some((l) => l.price == null) ? null : Math.round(lines.reduce((t, l) => t + l.qty * (l.price as number), 0)),
    due: s && s.termsDays != null ? addDays(today, s.termsDays) : null,
  };
}

export const payee = (x: Pick<PayItem, 'name' | 'kind'>): string => (x.kind === 'wages' || x.kind === 'loan' ? x.name : firstWord(x.name));
