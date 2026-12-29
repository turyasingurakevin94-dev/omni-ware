/*
 * What one page of the Log says that no other tab does: pure, so Node reads it as it is (test/owner-log.test.js).
 * The figures and the words of a decision are src/core/owner's; here is only which of them a page shows, and how.
 */
import { money, orderOwes, orderTotal } from '../../../core/money.ts';
import { firstWord, initials, tintFor, unitA } from '../../../core/names.ts';
import { owingOf } from '../../../core/owing.ts';
import { numberIn, numberNow, personOf, priceAt, shortTitle, valueFor } from '../../../core/owner/rules.ts';
import type { Act, Json, OwnerBooks, Person } from '../../../core/owner/types.ts';
import { days as daysWord, holdersOf, isLimit, markupSide, pct } from '../../../core/owner/words.ts';
import type { PickItem } from '../parts/step.tsx';
import { addDays, dayLabel, dayOf, daysApart, monthOf } from '../../../core/time.ts';
import type { Day, Ms, Tint, UGX } from '../../../core/types.ts';

/* ---- who ---- */
/** Who decided: their face and what a line calls them. face null: the shop's own run. */
export interface Who { person: Person | null; face: { initials: string; tint: Tint } | null; name: string }
export function whoOf(b: Pick<OwnerBooks, 'people'>, a: Pick<Act, 'who'>): Who {
  if (a.who.role === 'auto') return { person: null, face: null, name: 'By itself' };
  const p = personOf(b, a.who.id), name = a.who.name || 'Someone';
  return p ? { person: p, face: p, name: p.first } : { person: null, face: { initials: initials(name), tint: tintFor(name) }, name: firstWord(name) };
}
/** Whom to call about it: who decided, or for a bill that made itself, who can undo one. Never the owner's own number. */
export function callFor(b: OwnerBooks, a: Act): Person | null {
  const p = whoOf(b, a).person || holdersOf(b, a.kind === 13 ? 'invoice.void' : a.task)[0] || null;
  return p && p.id !== b.me ? p : null;
}

/* ---- days ---- */
export const weekStart = (d: Day): Day => addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7));
export const firstOf = (d: Day): Day => monthOf(d) + '-01';
export const lastOf = (d: Day): Day => addDays(addDays(firstOf(d), 32).slice(0, 8) + '01', -1);
export const monthStep = (first: Day, n: 1 | -1): Day => firstOf(addDays(first, n > 0 ? 32 : -1));
/** A month as weeks from Monday: null before its first day. */
export function monthCells(first: Day): (Day | null)[] {
  const lead = daysApart(weekStart(first), first), n = daysApart(first, lastOf(first)) + 1;
  return [...Array.from({ length: lead }, () => null), ...Array.from({ length: n }, (_, i) => addDays(first, i))];
}
/** The day over a list: "Sat 17 Oct", or "Sun 11 to Sat 17 Oct". */
export const spanWord = (from: Day, to: Day): string => (from === to ? dayLabel(to) : `${monthOf(from) === monthOf(to) ? dayLabel(from).split(' ').slice(0, 2).join(' ') : dayLabel(from)} to ${dayLabel(to)}`);

/* ---- a thing's short name ---- */
/** "Cement 50 kg" → "Cement", "Iron sheet G28" → "Iron sheet": an item without its size. */
export function plainName(a: Act): string {
  if (!a.ref.product) return shortTitle(a);
  const w = a.title.split(' '), cut = w.findIndex((x, i) => i > 0 && /\d/.test(x));
  return (cut < 0 ? w : w.slice(0, cut)).join(' ');
}

/* ---- the price a markup makes ---- */
const isFixed = (v: Json | null, other: Json | null = null): boolean => !!v && v[markupSide(v, other) + 'Type'] === 'fixed';
export function priceWith(cost: UGX, v: Json | null, other: Json | null = null): UGX | null {
  const n = numberIn(2, v, other);
  return n == null ? null : isFixed(v, other) ? cost + n : priceAt(cost, n);
}
export interface Priced { cost: UGX; unit: string; was: UGX | null; now: UGX | null }
export function priced(b: Pick<OwnerBooks, 'items'>, a: Act): Priced | null {
  const item = a.kind === 2 ? b.items.find((x) => x.id === a.ref.product) : null;
  return item && item.cost ? { cost: item.cost, unit: unitA(item.unit), was: priceWith(item.cost, a.before, a.after), now: priceWith(item.cost, a.after, a.before) } : null;
}

/* ---- another value ---- */
/** How a kind's other value is picked and typed. */
export interface Choice { head: string; per: string; now: number; was: number | null; picks: PickItem[]; show: (n: number) => string; button: (n: number) => string; key: '.' | '000' | ''; max: number; bad: (n: number) => string | null }

const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500];
/** Eight values in even steps that hold what it was and what it is now. */
export function around(now: number, was: number | null, low: number, high: number): number[] {
  const lo = Math.min(now, was ?? now), hi = Math.max(now, was ?? now), start = was == null || lo === hi ? Math.max(low, Math.floor(lo) - 3) : lo;
  const step = STEPS.find((s) => (hi - start) / s <= 7) || Math.ceil((hi - start) / 7);
  const even = Array.from({ length: 8 }, (_, i) => start + i * step).filter((v) => v <= high), must = [...new Set([now, ...(was == null ? [] : [was])])];
  const free = even.filter((v) => !must.includes(v)).slice(0, 8 - must.length);
  return [...free, ...must].sort((x, y) => x - y);
}
const stepOf = (n: UGX): UGX => (n >= 20e6 ? 5e6 : n >= 5e6 ? 1e6 : n >= 1e6 ? 5e5 : n >= 2e5 ? 1e5 : 5e4);
/** A limit or a goal: one step under and over what it is now, what it was, and what they owe on it. */
export function sums(now: UGX, was: UGX | null, used: UGX | null): UGX[] {
  const s = stepOf(now), base = Math.round(now / s) * s, out = new Set([now, ...(was ? [was] : []), ...(used ? [used] : [])]);
  for (const v of [base - s, base + s, base + 2 * s, base - 2 * s]) if (out.size < 4 && v > 0) out.add(v);
  if (out.size > 4) for (const v of [base - s, base + s, base + 2 * s, base + 3 * s]) if (out.size < 8 && v > 0) out.add(v);
  return [...out].sort((x, y) => x - y);
}
export const inMillions = (n: UGX): string => (n >= 1e6 ? `${Math.round(n / 1e4) / 100}M` : money(n));

/** null: this kind takes no other value (Put back, or a call, is all there is). */
export function choiceOf(b: OwnerBooks, a: Act): Choice | null {
  const now = numberNow(a), was = numberIn(a.kind, a.before, a.after);
  if (a.step !== 'set' || now == null || valueFor(a, 1) == null || isFixed(a.after, a.before) || isFixed(a.before, a.after)) return null;
  const tag = (v: number, used?: UGX | null) => (v === now ? 'Now' : v === was ? 'Was' : used && v === used ? 'Used' : undefined), free = () => null;
  if (a.kind === 2 || a.kind === 3) {
    const p = priced(b, a), price = (n: number) => (p ? ` · ${money(priceAt(p.cost, n))}` : '');
    return {
      head: 'Markup', per: p ? `Price a ${p.unit}` : '', now, was, key: '.', max: 5, show: (n) => pct(n) + price(n), button: pct, bad: (n) => (n > 500 ? 'Up to 500%' : null),
      picks: around(now, was, 0, 500).map((v) => ({ value: v, big: pct(v), small: p ? money(priceAt(p.cost, v)) : undefined, tag: tag(v) })),
    };
  }
  if (a.kind === 5) return { head: 'Hold credit after', per: '', now, was, key: '', max: 3, show: daysWord, button: daysWord, bad: (n) => (n < 1 || n > 365 ? '1 to 365 days' : null), picks: around(now, was, 1, 365).map((v) => ({ value: v, big: String(v), small: v === 1 ? 'day' : 'days', tag: tag(v) })) };
  if (a.kind === 32) return { head: 'Prices a day', per: '', now, was, key: '', max: 3, show: String, button: String, bad: (n) => (n < 1 || n > 200 ? '1 to 200' : null), picks: around(now, was, 1, 200).map((v) => ({ value: v, big: String(v), tag: tag(v) })) };
  const limit = isLimit(a.kind), use = limit ? limitUse(b, a, now) : null, terms = limit ? termsOf(a) : null;
  return {
    head: limit ? 'Limit' : 'Goal', per: '', now, was, key: '000', max: 10, bad: limit ? free : (n) => (n > 0 ? null : 'Above 0'),
    show: (n) => (limit && n <= 0 ? 'Cash only' : money(n) + (terms ? ` · ${terms} d` : '')), button: (n) => (limit && n <= 0 ? 'cash only' : money(n)),
    picks: sums(now, was, use && use.used).map((v) => ({ value: v, big: inMillions(v), small: v >= 1e6 && v < 1e8 ? money(v) : undefined, tag: tag(v, use && use.used) })),
  };
}

/* ---- a limit ---- */
const termsOf = (a: Act): number | null => { const t = Number((a.after || {}).terms); return t > 0 ? t : null; };
/** What they have on credit against a limit: what they owe, and the order this put on credit while it has no bill yet. */
export interface Use { limit: UGX; used: UGX; left: UGX; days: number | null; from: Day; due: Day | null }
export function limitUse(b: Pick<OwnerBooks, 'money'>, a: Act, limit: UGX | null = numberNow(a)): Use | null {
  if (!isLimit(a.kind) || !limit || limit <= 0) return null;
  const c = b.money.customers.find((x) => x.id === a.ref.customer), o = a.ref.order == null ? null : b.money.orders.find((x) => x.id === a.ref.order);
  const waits = a.kind === 6 && a.amount && !(o && (o.invoiced || o.voided || o.cancelled)) ? a.amount : 0;
  if (!c && !waits) return null;
  const used = (c ? owingOf(b.money, c, dayOf(b.money.at)).owes : 0) + waits, days = termsOf(a);
  return { limit, used, left: limit - used, days, from: addDays(a.day, 1), due: days ? addDays(a.day, days) : null };
}

/* ---- a void, a cancel ---- */
/** The bill that went: what was paid on it and where that money is; what they owed before and after, when it was today. */
export interface Gone { total: UGX; paid: UGX; paidWord: string; never: UGX; owed: { was: UGX; now: UGX } | null }
export function goneOf(b: Pick<OwnerBooks, 'money'>, a: Act): Gone | null {
  if (![9, 10].includes(a.kind) || !['Voided', 'Cancelled'].includes(a.word) || !a.amount) return null;
  const said = a.why && a.why.code === 'money_back' ? /^([\d,]+) (.+)$/.exec(a.why.words) : null, r = b.money.refunds.find((x) => x.orderId === a.ref.order);
  const paid = Math.min(a.amount, said ? Number(said[1].replace(/,/g, '')) : r ? r.amount : 0), how = said ? said[2] : r && r.paidAt ? 'refunded' : 'to refund';
  const c = b.money.customers.find((x) => x.id === a.ref.customer);
  let owed = null;
  if (a.kind === 9 && c && a.day === dayOf(b.money.at)) { const now = owedAt(b, c.id, a.at); if (now != null) owed = { was: now + a.amount - paid, now }; }
  return { total: a.amount, paid, paidWord: `Paid, ${how.replace(/^kept as a deposit$/, 'kept')}`, never: a.amount - paid, owed };
}
/** What a customer owed at a moment of today: what they owe now, less the bills made since, and what was paid or voided since put back. */
export function owedAt(b: Pick<OwnerBooks, 'money'>, customer: string, t: Ms): UGX | null {
  const m = b.money, c = m.customers.find((x) => x.id === customer);
  if (!c) return null;
  const mine = m.orders.filter((o) => o.customerId === customer && o.invoiced && !o.qa), at = (o: (typeof mine)[0]) => o.invoicedAt || o.placedAt;
  const billed = mine.filter((o) => at(o) > t && !o.voided).reduce((s, o) => s + orderTotal(o), 0), gone = mine.filter((o) => o.voided && (o.voidedAt || 0) > t && at(o) <= t).reduce((s, o) => s + orderOwes(o), 0);
  const taken = m.lines.filter((l) => l.customerId === customer && l.at > t && (l.kind === 'cust' || l.kind === 'agent')).reduce((s, l) => s + l.amount, 0);
  const then = owingOf(m, c, dayOf(m.at)).owes - billed + gone + taken;
  return then >= 0 ? then : null;
}

/* ---- the figure of a decision with no before ---- */
const LABEL: Record<number, string> = { 1: 'In all', 5: 'Hold', 7: 'Opening balance', 11: 'Taken off', 14: 'In all', 15: 'Worth', 16: 'Worth', 17: 'Worth', 18: 'In all', 19: 'Goal', 22: 'The count', 24: 'Payment', 25: 'Given back', 28: 'Paid', 30: 'Counted', 31: 'Cost', 35: 'Cost', 36: 'Sold for', 37: 'Promised' };
const WORD: Record<string, string> = { 'Money in': 'In', 'Money out': 'Out', Moved: 'Moved', Gave: 'Given', 'Paid back': 'Paid back', 'Bill recorded': 'To pay', 'Bill paid': 'Paid', 'Goods left with us, paid': 'Paid', Loan: 'Loan', 'Asset bought': 'Paid', 'Asset sold': 'Sold for' };
/** What its amount is, in a word or two. */
export const amountWord = (a: Act): string => WORD[a.word] || LABEL[a.kind] || 'Amount';
const holdsIt = (s: string | null, n: UGX): boolean => !!s && s.includes(money(n));
/** The amount beside what it was set to: null when it says nothing more (the limit's own sum, a day's gap). */
export const amountBeside = (a: Act): UGX | null => (a.amount && !isLimit(a.kind) && ![2, 3, 5, 19, 22, 32].includes(a.kind) && !holdsIt(a.now, a.amount) ? a.amount : null);
export const billOr = (a: Act): string => ([9, 11, 13, 25, 36].includes(a.kind) ? 'Bill' : 'Order');
const SET: Record<number, string> = { 1: 'Price', 5: 'Hold', 7: 'Opening balance', 12: 'Billed', 14: 'How many', 15: 'Left', 16: 'The count', 17: 'How many', 19: 'Goal', 22: 'The count', 30: 'The count', 31: 'Cost', 35: 'Cost', 37: 'By' };
/** The word over its one figure. An order's or a bill's own amount goes by its number; what it was set to by what it is. */
export function figureHead(a: Act): string {
  if (a.now) return SET[a.kind] || (isLimit(a.kind) ? 'Limit' : a.word);
  if (a.ref.orderNo && [9, 10, 13, 14, 36].includes(a.kind)) return `${billOr(a)} ${a.ref.orderNo}`;
  return /^Kept|^Not /.test(a.word) ? 'Amount' : amountWord(a);
}

/* ---- its story ---- */
/** A void and the refund that followed it, oldest first: one story. Empty when it stands alone. */
export function trail(b: Pick<OwnerBooks, 'log'>, a: Act): Act[] {
  if (a.ref.order == null || ![9, 10, 25].includes(a.kind)) return [];
  const l = b.log.acts.filter((x) => x.ref.order === a.ref.order && [9, 10, 25].includes(x.kind) && x.word !== 'Kept').sort((x, y) => x.at - y.at);
  return l.length > 1 && l.some((x) => x.id === a.id) ? l : [];
}

/* ---- search ---- */
/** What every hit is about, when it is one customer, item or supplier. */
export function oneThing(acts: Act[]): string | null {
  const t = [...new Set(acts.map((a) => a.title))];
  return acts.length > 1 && t.length === 1 ? t[0] : null;
}
/** Where each stands on the line: a day by its hours (whole hours round them), or some days by their dates. 0 to 1. */
export function lineOf(acts: Act[]): { from: string; to: string; at: number[] } {
  const ats = acts.map((a) => a.at), lo = Math.min(...ats), hi = Math.max(...ats), H = 36e5;
  if (dayOf(lo) === dayOf(hi)) {
    const a = Math.floor(lo / H) * H, b = Math.max(a + H, (Math.floor(hi / H) + 1) * H), hour = (t: Ms) => `${String(new Date(t + 3 * H).getUTCHours()).padStart(2, '0')}:00`;
    return { from: hour(a), to: hour(b), at: ats.map((t) => (t - a) / (b - a)) };
  }
  const from = Date.parse(dayOf(lo) + 'T00:00:00+03:00'), to = Date.parse(addDays(dayOf(hi), 1) + 'T00:00:00+03:00');
  return { from: dayLabel(lo), to: dayLabel(hi), at: ats.map((t) => (t - from) / (to - from)) };
}
