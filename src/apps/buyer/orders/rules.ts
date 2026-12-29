/*
 * The Orders tab's own pure rules (books in, words and figures out). The
 * line states themselves are src/core/buyer/rules.ts (lineState, WORD); this
 * file only says how the Orders screens group and show them.
 *
 *   checking(b)              the orders still in Checking (draft, not every line found)
 *   buying(b)                orders that just left Checking for Buying
 *   orderView(o, b, now)     one order: Client pays and Cost, its lines' states, the word that matters most, the act on its row
 *   holdOf(o)                the order is on hold (a cancel asked, X-1): the banner, the filters and the sees word read it
 *   answerOf(o)              Ruth answered the cancel today: Cancelled (stop buying) or Kept (B-5)
 *   priceComing(l)           the line has no selling price yet: the Manager prices it, its cost never sends it to her
 *   nextSupplier(b, line)    the next best supplier for a line from the price list
 *   switchOptions(b, l, q)   the price list rows a line can switch to
 */
import { otherSize, sameItem } from '../../../core/buyer/noprice.ts';
import { LATE_MS, lineState, readyForBuying, WORD } from '../../../core/buyer/rules.ts';
import { outBy } from '../../../core/buyer/said.ts';
import type { BLine, BOrder, BuyerBooks, LineState, ListPrice, Supplier } from '../../../core/buyer/types.ts';
import { clock } from '../../../core/time.ts';
import type { Member, Ms, UGX } from '../../../core/types.ts';

/** "09:31": the shared words write times with two hour digits (BRIEF "Asked · 09:05"). */
export const hm = (ms: Ms): string => clock(ms).padStart(5, '0');

/** A line's colour in a strip, on light and on navy. */
export const STRIP: Record<LineState, string> = {
  toask: '#C9C4BA', asked: '#95530C', newprice: '#95530C', found: '#0F6B43', notfound: '#8E2A22', priceup: '#3A3F9B', nosupplier: '#F5B26B',
  clientwaits: '#7A4A02', removed: '#E6E3DD', ontrip: '#16203C', short: '#95530C', in: '#0F6B43',
};
export const STRIP_NAVY: Record<LineState, string> = {
  toask: 'rgba(255,255,255,.22)', asked: '#F5B26B', newprice: '#F5B26B', found: '#6FDCB0', notfound: '#F7A196', priceup: '#E4E6FA', nosupplier: '#F5B26B',
  clientwaits: '#F5B26B', removed: 'rgba(255,255,255,.12)', ontrip: '#B3BCD2', short: '#F5B26B', in: '#6FDCB0',
};
/** A state word's soft pill: background, ink. */
export const PILL: Record<LineState, [string, string]> = {
  toask: ['#F1EEE8', '#5F6980'], asked: ['#FDEEE1', '#7A4A02'], newprice: ['#FDEEE1', '#7A4A02'], found: ['#E4F4EA', '#0F6B43'], notfound: ['#FBE5E2', '#8E2A22'],
  priceup: ['#FDEEE1', '#7A4A02'], nosupplier: ['#FDEEE1', '#7A4A02'], clientwaits: ['#FDEEE1', '#7A4A02'], removed: ['#F1EEE8', '#5F6980'],
  ontrip: ['#E8EBF0', '#16203C'], short: ['#FDEEE1', '#7A4A02'], in: ['#E4F4EA', '#0F6B43'],
};
/** The ink a state word is written in on white (the list row's word, "Grace sees"). */
export const INK: Record<LineState, string> = {
  toask: '#7A4A02', asked: '#95530C', newprice: '#7A4A02', found: '#0F6B43', notfound: '#8E2A22', priceup: '#7A4A02', nosupplier: '#7A4A02',
  clientwaits: '#7A4A02', removed: '#5F6980', ontrip: '#16203C', short: '#95530C', in: '#0F6B43',
};

/** Which word an order's row shows: the one that needs someone most. */
const RANK: LineState[] = ['notfound', 'nosupplier', 'newprice', 'priceup', 'toask', 'asked', 'clientwaits', 'short', 'ontrip', 'found', 'in', 'removed'];

export type Filter = 'all' | 'toask' | 'asked' | 'notfound' | 'needs' | 'ruth' | 'hold';
export const FILTERS: { id: Filter; word: string; state: LineState | null; dot: string | null }[] = [
  { id: 'all', word: 'All', state: null, dot: null },
  { id: 'toask', word: 'To ask', state: 'toask', dot: null },
  { id: 'asked', word: 'Asked', state: 'asked', dot: '#95530C' },
  { id: 'notfound', word: 'Not found', state: 'notfound', dot: '#8E2A22' },
  { id: 'needs', word: 'Needs a supplier', state: 'nosupplier', dot: '#F5B26B' },
  { id: 'ruth', word: 'decides', state: 'priceup', dot: null },
  // X-1: Sales asked the Manager to cancel; nothing is asked or bought for it until the answer.
  { id: 'hold', word: 'On hold', state: null, dot: null },
];

export interface LineView {
  line: BLine;
  state: LineState;
  /** "09:31": when the supplier answered (or was asked); null when nobody was asked. */
  at: string | null;
  supplier: Supplier | null;
  /** What the line costs us: qty × cost (items[].price). */
  total: UGX;
}

/**
 * Price coming (BUY-08, GLOSSARY): placed with no selling price (items[].priceAsk), or none on the line.
 * The Manager prices it; the line never reads "sells 0" and its cost never sends it to "{Manager} decides".
 */
export function priceComing(l: BLine): boolean {
  return !!l.priceComing || !(l.sell > 0);
}

/** A cost over what the client pays: the Manager decides (never for a line whose price is coming). */
export function overSell(l: BLine, cost: UGX): boolean {
  return !priceComing(l) && cost > l.sell;
}

export interface Hold { word: 'On hold'; why: 'Cancel asked' }

/** The one hold rule (BUY-05): Sales asked the Manager to cancel; nothing is asked or bought until she answers. Answered, it is held no more (B-5). */
export function holdOf(o: BOrder): Hold | null {
  return o.hold === 'cancel' && !o.cancelled ? { word: 'On hold', why: 'Cancel asked' } : null;
}

/** Ruth's answer to a cancel, today (B-5): Cancelled (stop buying: off To ask and the trip) or Kept (back at its stage). */
export interface CancelAnswer { word: 'Cancelled' | 'Kept'; by: string | null; at: Ms }
export function answerOf(o: BOrder): CancelAnswer | null {
  if (o.cancelled) return { word: 'Cancelled', ...o.cancelled };
  return o.kept && !holdOf(o) ? { word: 'Kept', ...o.kept } : null;
}

export interface OrderView {
  order: BOrder;
  seller: Member | null;
  lines: LineView[];
  /** The lines still on the bill. */
  live: LineView[];
  /** Client pays (BUY-02): Σ qty × sellPrice of the lines on the bill. Only Sales or the Manager change it. */
  pays: UGX;
  /** Cost: Σ qty × cost of the lines on the bill (what the shop pays the suppliers). */
  cost: UGX;
  /** Lines on the bill with no selling price yet (Price coming): Client pays adds "+ N price coming". */
  coming: number;
  found: number;
  /** The word that matters most and the line it is about. */
  top: LineView | null;
  /** Asked over 30 minutes ago with no answer: the row's act is Ask again. */
  late: boolean;
}

function lineAt(o: BOrder, l: BLine, st: LineState): string | null {
  if (st === 'priceup' && l.repricedAt) return hm(l.repricedAt);
  const c = l.supplierId ? o.confirms[l.supplierId] : null;
  if (!l.supplierId && l.outOf && st === 'notfound') return hm(l.outOf.at);
  if (!c) return null;
  if (st === 'asked') return c.askedAt ? hm(c.askedAt) : null;
  if (c.answeredAt) return hm(c.answeredAt);
  return c.askedAt ? hm(c.askedAt) : null;
}

export function orderView(o: BOrder, b: BuyerBooks, now: Ms): OrderView {
  const lines = o.lines.map((line): LineView => {
    const state = lineState(o, line, b.trip);
    return { line, state, at: lineAt(o, line, state), supplier: b.suppliers.find((s) => s.id === (line.supplierId || outBy(line))) || null, total: line.cost * line.qty };
  });
  const live = lines.filter((x) => x.state !== 'removed');
  const top = [...live].sort((x, y) => RANK.indexOf(x.state) - RANK.indexOf(y.state))[0] || null;
  const late = live.some((x) => {
    const c = x.state === 'asked' && x.line.supplierId ? o.confirms[x.line.supplierId] : null;
    return !!c && !!c.askedAt && now - c.askedAt > LATE_MS;
  });
  return {
    order: o, seller: b.team.find((m) => m.id === o.sellerId) || null, lines, live,
    pays: live.reduce((t, x) => t + (priceComing(x.line) ? 0 : x.line.sell * x.line.qty), 0),
    cost: live.reduce((t, x) => t + x.total, 0), coming: live.filter((x) => priceComing(x.line)).length, found: live.filter((x) => x.state === 'found').length, top, late,
  };
}

export { checking } from '../../../core/buyer/rules.ts';

/** Left Checking: every line found (the server moves it to Buying), not yet on a trip. */
export function buying(b: BuyerBooks): BOrder[] {
  return b.orders.filter((o) => readyForBuying(o) || (o.status === 'awaiting_goods' && o.lines.every((l) => l.got == null)));
}

/** Rows by what needs someone most (Not found, then Ruth decides, then Asked …), then the oldest order. */
export function byNeed(vs: OrderView[]): OrderView[] {
  const r = (v: OrderView) => (v.top ? RANK.indexOf(v.top.state) : RANK.length);
  return [...vs].sort((x, y) => r(x) - r(y) || x.order.placedAt - y.order.placedAt);
}

/** Every line, grouped by state so the strip reads as a count: Asked, Found, Not found, Ruth decides, the rest. */
const STRIP_ORDER: LineState[] = ['toask', 'nosupplier', 'asked', 'newprice', 'found', 'notfound', 'priceup', 'clientwaits', 'ontrip', 'short', 'in', 'removed'];
export function byState(states: LineState[]): LineState[] {
  return [...states].sort((x, y) => STRIP_ORDER.indexOf(x) - STRIP_ORDER.indexOf(y));
}

export function matches(v: OrderView, f: Filter): boolean {
  if (f === 'all') return true;
  const held = !!holdOf(v.order);
  if (f === 'hold') return held;
  // A held order waits on the Manager: it is counted in "{Manager} decides" too (BUY-05).
  if (f === 'ruth' && held) return true;
  if (held) return false;
  const st = FILTERS.find((x) => x.id === f)?.state;
  return !st || v.live.some((x) => x.state === st);
}

/** What the salesperson sees for one line (BUY-04): the shared line word, or On hold while the order is held. */
export function lineSees(o: BOrder, state: LineState): string {
  if (o.cancelled) return 'Cancelled';
  const h = holdOf(o);
  // A new price the Buyer has not taken is his to settle: Sales sees Asked, as its own order page does.
  return h ? h.word : WORD[state === 'newprice' ? 'asked' : state];
}

const same = sameItem;
/** Whose line it is, or whose it was until they said they are out of it: never offered it again. */
const whose = (l: BLine): string | null => l.supplierId || outBy(l);

/** The list price a line's own supplier has for it (the "list 41,000 · 34 days" under a price). */
export function listPrice(b: BuyerBooks, l: BLine, supplierId: string): ListPrice | null {
  return b.prices.find((p) => p.supplierId === supplierId && same(p, l)) || null;
}

const often = (s: Supplier): number => s.found / Math.max(1, s.asked);

/** price null: they sell the item, but this size has no price on the list (No price yet). */
export interface Alt { price: ListPrice | null; supplier: Supplier; days: number }

/**
 * The next best supplier for a line: the same item on the price list from another supplier, the cheapest
 * first, then the one that finds things more often. With this size on nobody's list: who sells its other sizes,
 * with no price (R3NoPrice: another size's price is never shown as this one's). null when nobody sells the item.
 */
export function nextSupplier(b: BuyerBooks, l: BLine, now: Ms): Alt | null {
  const rows = b.prices.filter((p) => same(p, l) && p.supplierId !== whose(l))
    .map((price) => ({ price, supplier: b.suppliers.find((s) => s.id === price.supplierId) as Supplier, days: Math.max(0, Math.floor((now - price.at) / 86400000)) }))
    .filter((x) => !!x.supplier)
    .sort((x, y) => x.price.price - y.price.price || often(y.supplier) - often(x.supplier));
  if (rows.length) return rows[0];
  const kin = b.prices.filter((p) => otherSize(p, l) && p.supplierId !== whose(l)).map((p) => b.suppliers.find((s) => s.id === p.supplierId)).filter((s): s is Supplier => !!s)
    .sort((x, y) => often(y) - often(x));
  return kin.length ? { price: null, supplier: kin[0], days: 0 } : null;
}

export interface SwitchRow { price: ListPrice; supplier: Supplier; same: boolean; diff: UGX; ruth: boolean; total: UGX }

/** The price list rows a line can switch to: matching the words typed, the same item first, without the one not found. */
export function switchOptions(b: BuyerBooks, l: BLine, q: string): SwitchRow[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return b.prices
    .filter((p) => !(same(p, l) && p.supplierId === whose(l)))
    .filter((p) => words.every((w) => p.item.toLowerCase().includes(w)))
    .map((price) => ({ price, supplier: b.suppliers.find((s) => s.id === price.supplierId) as Supplier }))
    .filter((x) => !!x.supplier)
    .map((x) => ({ ...x, same: same(x.price, l), diff: x.price.price - l.cost, ruth: overSell(l, x.price.price), total: x.price.price * l.qty }))
    .sort((x, y) => Number(y.same) - Number(x.same) || Number(x.ruth) - Number(y.ruth) || x.price.price - y.price.price);
}

/** The word to search first: the item's kind ("Y12 rebar 12 m" → "rebar"), the longest plain word. */
export function firstQuery(name: string): string {
  const w = name.split(/\s+/).filter((x) => /^[a-z]+$/i.test(x) && x.length > 2);
  return (w.sort((x, y) => y.length - x.length)[0] || name).toLowerCase();
}

/** A person by role (Ruth the Manager, Moses in Sourcing), by display name. */
export function byRole(b: BuyerBooks, role: Member['role']): Member | null {
  return b.team.find((m) => m.role === role) || null;
}

/** The ink of On hold: the Manager's lavender. */
export const HOLD_INK = '#3A3F9B';

/** The ink a sees word is written in: its line state's ("Price up · Ruth decides" takes Price up's), On hold lavender, else navy. */
export function wordInk(word: string): string | undefined {
  const w = word.split(' · ')[0];
  if (w === 'On hold') return HOLD_INK;
  const st = (Object.keys(WORD) as LineState[]).find((k) => WORD[k] === w);
  return st ? INK[st] : undefined;
}
