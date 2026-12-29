/*
 * What suppliers say in their app, as the Buyer reads it (docs/spec/04-screens-buyer-data.md §6b; board
 * docs/canvas/supplier-shop-side, Buyer). Pure: books in, words and figures out.
 *
 *   shortOf(b, line)     "Namanve has 40 of 60": what they have of all we asked of that item
 *   priceJobs(b)         a row per item at a new price: every order's lines of it taken in one tap
 *   answeredCards(b)     Replies' Answered: per supplier, each item and what they said to it
 *   questionWord(q)      "how many", "how much": what is not right
 */
import type { Ms, UGX } from '../types.ts';
import type { PriceAnswer } from './source.ts';
import { lineRefs, type LineRef } from './rules.ts';
import type { BLine, BOrder, BuyerBooks, Question, Supplier } from './types.ts';

const itemKey = (l: BLine): string => (l.productId ? `${l.productId}|${l.variantIdx ?? ''}` : `n|${l.name}`);
/** They have it, or said they do: the goods count, whatever the price still waits on. */
const HAVE = new Set(['found', 'newprice', 'priceup', 'ontrip', 'in', 'short']);

/** Who said they are out, or short, of a line nobody else buys yet. */
export const outBy = (l: BLine): string | null => (!l.supplierId && l.outOf ? l.outOf.supplierId : null);

/** Of all we asked that supplier for of this item, over every order: what they have. Null: the line is not one of these. */
export function shortOf(b: BuyerBooks, l: BLine): { have: number; asked: number } | null {
  const sid = outBy(l), k = itemKey(l);
  if (!sid) return null;
  const refs = lineRefs(b).filter((r) => itemKey(r.line) === k && r.state !== 'removed');
  const have = refs.filter((r) => r.line.supplierId === sid && HAVE.has(r.state)).reduce((t, r) => t + r.line.qty, 0);
  return { have, asked: have + refs.filter((r) => outBy(r.line) === sid).reduce((t, r) => t + r.line.qty, 0) };
}

export interface PriceJob { key: string; supplier: Supplier; name: string; was: UGX; now: UGX; at: Ms | null; refs: LineRef[]; prices: PriceAnswer[] }

/** New prices waiting for "Take it": one per supplier, item and price, whatever orders it is on. */
export function priceJobs(b: BuyerBooks): PriceJob[] {
  const by = new Map<string, PriceJob>();
  lineRefs(b).filter((r) => r.state === 'newprice').forEach((r) => {
    const l = r.line, sid = l.supplierId as string, supplier = b.suppliers.find((s) => s.id === sid), now = l.newPrice as UGX;
    if (!supplier) return;
    const key = [sid, itemKey(l), l.cost, now].join('|');
    const j = by.get(key) || { key, supplier, name: l.name, was: l.cost, now, at: r.order.confirms[sid]?.answeredAt ?? null, refs: [], prices: [] };
    j.refs.push(r); j.prices.push({ orderId: r.order.id, key: l.key, cost: now });
    by.set(key, j);
  });
  return [...by.values()];
}

export interface SaidItem { key: string; name: string; have: number; asked: number; was: UGX | null; now: UGX | null }
export interface SaidCard { supplier: Supplier; at: Ms | null; app: boolean; items: SaidItem[]; orders: BOrder[]; same: boolean }

/** Each supplier that answered, newest first: per item what they have of what was asked, and a price that changed. */
export function answeredCards(b: BuyerBooks): SaidCard[] {
  const by = new Map<string, SaidCard>();
  lineRefs(b).forEach((r) => {
    const l = r.line, sid = l.supplierId || outBy(l), supplier = sid ? b.suppliers.find((s) => s.id === sid) : null;
    const no = r.state === 'notfound';
    if (!supplier || !(no || r.state === 'found' || r.state === 'newprice' || r.state === 'priceup')) return;
    const c = r.order.confirms[supplier.id], out = l.supplierId ? null : l.outOf;
    const at = out ? out.at : c?.answeredAt ?? null, app = out ? true : !!c?.app;
    const g = by.get(supplier.id) || { supplier, at: null, app: false, items: [], orders: [], same: true };
    if (at != null && (g.at == null || at >= g.at)) { g.at = at; g.app = app; }
    if (!g.orders.includes(r.order)) g.orders.push(r.order);
    let it = g.items.find((x) => x.key === itemKey(l));
    if (!it) { it = { key: itemKey(l), name: l.name, have: 0, asked: 0, was: null, now: null }; g.items.push(it); }
    it.asked += l.qty;
    if (!no) it.have += l.qty;
    const was = r.state === 'newprice' ? l.cost : no ? null : l.priceWas, to = r.state === 'newprice' ? (l.newPrice as UGX) : l.cost;
    if (was != null && was !== to) { it.was = was; it.now = to; }
    by.set(supplier.id, g);
  });
  return [...by.values()].map((g) => ({ ...g, same: g.items.every((i) => i.have === i.asked && i.now == null) }))
    .sort((x, y) => Number(x.same) - Number(y.same) || (y.at || 0) - (x.at || 0));
}

const WHY: Record<string, string> = { how_many: 'how many?', how_much: 'how much?', price: 'price', pay_day: 'pay day', item: 'item', not_in_bank: 'not in the bank', taken_off: 'taken off', sold: 'sold' };
export const questionWord = (q: Question): string => WHY[q.why] || 'how much?';
