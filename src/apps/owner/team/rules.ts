/*
 * What only Team & rules works out: a number's usual values, the goal's month and steps, what a newcomer is paid, the
 * sale the receipt shows, and why something can't be deleted. Everything the other tabs say too is in src/core/owner.
 */
import { money } from '../../../core/money.ts';
import { phone9 } from '../../../core/names.ts';
import { goalOf, MIN_FIND, staffOf } from '../../../core/owner/rules.ts';
import type { DeleteCheck, DeleteKind, HireRole, NumberKey, OwnerBooks, Person, Say } from '../../../core/owner/types.ts';
import { days, hour, markupWord, pct } from '../../../core/owner/words.ts';
import { addDays, dayLabel, dayOf, monthOf } from '../../../core/time.ts';
import type { Day, Ms, UGX } from '../../../core/types.ts';

/** The team's cards in rows: four a row at most, six faces at most, so a face stays a 44 px tap. */
export function cardRows<T extends { people: unknown[] }>(cards: T[]): T[][] {
  const out: T[][] = [];
  let faces = 0;
  cards.forEach((c) => {
    const row = out[out.length - 1], n = Math.min(6, c.people.length);
    if (row && row.length < 4 && faces + n <= 6) { row.push(c); faces += n; } else { out.push([c]); faces = n; }
  });
  return out;
}

/* ---- the numbers ---- */
export interface Num { key: Exclude<NumberKey, 'goal'>; name: string; word: string; at: number | null; opts: { id: number; word: string }[]; say: (v: number) => Say; wordOf: (v: number) => string; /** The most one typed can be; null: only the hours shown. */ most: number | null }
/** Why a typed number can't be it; null: it can. */
export const numberBad = (n: Num, v: number): string | null => (n.most == null || (Number.isInteger(v) && v >= 1 && v <= n.most) ? null : `1 to ${n.most}`);
const MOST: Record<Num['key'], number | null> = { prices: 200, markup: 200, hold: 365, summary: null };
/** The usual values, with the one it is at now in its place. */
const around = (l: number[], now: number | null): number[] => (now == null || l.includes(now) ? l : [...l, now].sort((x, y) => x - y));
/** A hold that is off. */
const OFF = 0;
/** No markup of the shop's own: each item's stands. */
const NONE = 0;
export function numbersOf(b: OwnerBooks): Num[] {
  const n = b.numbers, m = n.markup, percent = m ? (m.wholesaleType === 'percent' ? m.wholesaleValue : null) : 0;
  const num = (key: Num['key'], name: string, word: string, at: number | null, l: number[], short: (v: number) => string, wordOf: (v: number) => string, say: Num['say']): Num => ({ key, name, word, at, opts: around(l, at).map((id) => ({ id, word: short(id) })), say, wordOf, most: MOST[key] });
  return [
    num('prices', 'Prices a day', String(n.prices), n.prices, [4, 6, 8, 10], String, String, (v) => ({ do: 'setNumber', set: 'priceReview', value: { perDay: v } })),
    // The retail markup stays as it is: the shop's one number is what Sales sells at.
    num('markup', 'Shop’s markup', markupWord(m), percent, [NONE, 20, 25, 27, 30], (v) => (v ? pct(v) : 'None'), (v) => (v ? pct(v) : 'None'), (v) => ({ do: 'setMarkup', value: { retailType: 'percent', retailValue: 0, ...(m || {}), wholesaleType: 'percent', wholesaleValue: v } })),
    num('hold', 'Hold credit after', n.hold.on ? days(n.hold.days) : 'Off', n.hold.on ? n.hold.days : OFF, [14, 21, 30, OFF], (v) => (v === OFF ? 'Off' : String(v)), (v) => (v === OFF ? 'Off' : days(v)), (v) => ({ do: 'setHold', value: v === OFF ? { days: n.hold.days, on: false } : { days: v, on: true } })),
    num('summary', 'Evening summary', hour(n.summary), n.summary, [18, 19, 20, 21], hour, hour, (v) => ({ do: 'setNumber', set: 'digestHour', value: v })),
  ].map((x) => (x.key === 'hold' ? { ...x, opts: [...x.opts.filter((o) => o.id !== OFF), ...x.opts.filter((o) => o.id === OFF)] } : x));
}

/* ---- the goal ---- */
/** The month the goal page sets: this one while it has no goal, else the next. */
export function goalMonth(b: OwnerBooks, now: Ms): Day {
  const first = monthOf(dayOf(now)) + '-01';
  return goalOf(b) ? addDays(first, 32).slice(0, 8) + '01' : first;
}
const nice = (n: number): number => { const p = 10 ** Math.floor(Math.log10(n)), m = n / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
/** Same, a step up, two steps up; with no goal to start from, three round ones. */
export function goalPicks(last: UGX | null): { word: string; value: UGX }[] {
  if (!last) return [20, 50, 100].map((m) => ({ word: 'Try', value: m * 1e6 }));
  const step = nice(last * 0.05);
  return [{ word: 'Same', value: last }, { word: `+${mil(step)}`, value: last + step }, { word: `+${mil(2 * step)}`, value: last + 2 * step }];
}
/** "105M", "61.6M", "600k": only where the exact figure stands beside it, or on a dial. */
export const mil = (v: UGX): string => (v >= 1e6 ? `${Math.round(v / 1e5) / 10}M` : `${Math.round(v / 1e3)}k`);
/** The end of the dial: room above the biggest thing on it. */
export function dialTop(...l: (UGX | null)[]): UGX {
  const most = Math.max(1e6, ...l.map((x) => x || 0)), unit = 10 ** Math.floor(Math.log10(most)) / 2;
  return Math.ceil((most * 1.25) / unit) * unit;
}

/* ---- hiring ---- */
/** Those in the role now and their pay, the lowest first: what a newcomer starts at. */
export const sameAs = (b: OwnerBooks, role: HireRole): Person[] => staffOf(b).filter((p) => p.pay && p.per === 'monthly' && (p.role === role || (role === 'store' && p.role === 'worker'))).sort((x, y) => (x.pay as number) - (y.pay as number)).slice(0, 2);
export interface HireForm { name: string; phone: string; role: HireRole | null; pay: UGX }
export const inTeam = (b: OwnerBooks, phone: string, but?: string): Person | null => { const n = phone9(phone); return (n && b.people.find((p) => p.id !== but && phone9(p.phone) === n)) || null; };
/** Why a phone can't be theirs; null: it can. */
export function phoneBad(b: OwnerBooks, phone: string, id: string): string | null {
  if (!phone9(phone)) return 'That phone number does not look right';
  const p = inTeam(b, phone, id);
  return p && `${p.first} has that phone`;
}
/** What the button says is missing; null: it can go. */
export function missing(b: OwnerBooks, f: HireForm): string | null {
  if (!f.name.trim()) return 'Add a name';
  if (!phone9(f.phone)) return 'Add a phone';
  const p = inTeam(b, f.phone);
  if (p) return `${p.first} has that phone`;
  return f.role ? null : 'Pick a role';
}

/* ---- the receipt ---- */
export interface Sample { at: Ms; by: string; what: string; qty: number; price: UGX; total: UGX }
/** A real sale of the shop's, never a customer's name: the last counter sale whose price was asked for, else the last counter order. */
export function sampleSale(b: OwnerBooks): Sample | null {
  const who = (id: string | null): string => b.people.find((p) => id && (p.id === id || p.userId === id))?.first || '';
  const single = b.money.lines.filter((l) => l.kind === 'sale' && l.count === 1).sort((x, y) => y.at - x.at);
  for (const l of single) {
    const a = b.log.acts.find((x) => x.kind === 1 && x.day === l.day && x.amount === l.amount && !x.ref.customer), price = a && Number((a.now || '').replace(/,/g, ''));
    if (a && price && l.amount % price === 0) return { at: l.at, by: who(l.by), what: a.title, qty: l.amount / price, price, total: l.amount };
  }
  const o = b.money.orders.filter((x) => x.counter && x.invoiced && !x.voided && x.lines.some((l) => l.price)).sort((x, y) => (y.invoicedAt || 0) - (x.invoicedAt || 0))[0];
  const l = o && o.lines.find((x) => x.price);
  return o && l && l.price ? { at: o.invoicedAt || o.placedAt, by: who(o.placedBy), what: l.name, qty: l.qty, price: l.price, total: l.qty * l.price } : null;
}
/** The items filed under an aisle, by its name as they carry it. */
export const inAisle = (b: OwnerBooks, name: string): number => b.items.filter((i) => i.aisle.trim().toLowerCase() === name.trim().toLowerCase()).length;
/** An aisle's new name, or why not. */
export function aisleBad(b: OwnerBooks, name: string, was: string | null): string | null {
  const n = name.trim().toLowerCase();
  return !n || name.trim() === was ? '' : b.setup.categories.some((c) => c.name !== was && c.name.trim().toLowerCase() === n) ? 'There is one already' : null;
}

/* ---- delete ---- */
export const KIND_WORD: Record<DeleteKind, string> = { product: 'Item', customer: 'Customer', supplier: 'Supplier' };
export interface Thing { id: string; name: string; sub: string }
export const thingsOf = (b: OwnerBooks, kind: DeleteKind): Thing[] => (kind === 'product' ? b.items.map((x) => ({ id: x.id, name: x.name, sub: x.aisle })) : (kind === 'customer' ? b.money.customers : b.money.suppliers).map((x) => ({ id: x.id, name: x.name, sub: x.phone })));
/** By the start of any word of its name, or its phone. */
export function search(l: Thing[], q: string): Thing[] {
  const w = q.trim().toLowerCase(), d = w.replace(/\D/g, '');
  if (w.length < MIN_FIND) return [];
  return l.filter((x) => (' ' + x.name.toLowerCase()).includes(' ' + w) || (d.length >= 4 && x.sub.replace(/\D/g, '').includes(d))).sort((x, y) => x.name.localeCompare(y.name)).slice(0, 30);
}
/** A refusal, before the slide: what stands in the way, the grey slide's words, and who can clear it (Accounts, for money). */
export function refusal(b: OwnerBooks, c: DeleteCheck): { bad: { words: string; sub: string | null }[]; lock: string; call: Person | null; does: string } | null {
  if (c.ok) return null;
  const checks = c.checks.filter((x) => !x.ok), bad = checks.length ? checks.map((x) => ({ words: x.words, sub: x.sub })) : [{ words: c.why || 'It can’t be deleted', sub: c.owes ? money(c.owes) : null }];
  if (!c.owes) return { bad, lock: bad[0].words, call: null, does: '' };
  const theirs = /^(still owes|they owe us)$/i.test(bad[0].words);
  return { bad, lock: 'Paid first, then delete', call: b.people.find((p) => p.role === 'accounts') || null, does: theirs ? 'Collects it' : 'Pays it' };
}

/* ---- the copy ---- */
/** "09:40" for today's, else its day. */
export const copyWord = (at: Ms, now: Ms, hm: (at: Ms) => string): string => (dayOf(at) === dayOf(now) ? hm(at) : dayLabel(at));
