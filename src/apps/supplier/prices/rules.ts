/*
 * The Prices tab's own rules, pure: which rows it shows, what is with Sourcing, and how an answer reads once it is
 * kept on the phone. Everything both tabs share is in src/core/supplier/rules.ts.
 */
import { money } from '../../../core/money.ts';
import { priceList, wordOf, type Draft, type Word } from '../../../core/supplier/rules.ts';
import type { Item, ItemAsk, Price, Say, SupplierDay, Waiting } from '../../../core/supplier/types.ts';

export type Show = 'have' | 'out' | '';
/** The usual "for many", until they have said another (prices.py MANY). */
export const MANY = 20;

/** Every price they have, those Sourcing is asking about too: the counts and the search must find them all. */
export const allPrices = (d: SupplierDay): Price[] => priceList({ ...d, priceAsk: null });
export const isAsked = (d: SupplierDay, priceId: number): boolean => !!d.priceAsk && d.priceAsk.lines.some((l) => l.priceId === priceId);
/** Have it or Out, and every word typed, in any order. */
export function findIn(l: Price[], show: Show, q: string): Price[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return l.filter((p) => (!show || p.out === (show === 'out')) && words.every((w) => p.item.name.toLowerCase().includes(w)));
}

/** A price line's two words. Out by mistake, the way back says what it goes back to: a price typed before is still there. */
export const lineWords = (l: { price: number }, d: Draft): [Word, 'Out'] => [wordOf({ qty: 1, price: l.price }, { ...d, out: false }, 'Same'), 'Out'];

/** "/kg"; nothing for a piece. */
export const perUnit = (unit: string): string => (!unit || unit === 'pc' || unit === 'pcs' ? '' : `/${unit}`);
/** "20 pcs", "5 kg". */
export const unitsOf = (unit: string): string => (unit === 'pc' || !unit ? 'pcs' : unit);
export const itemTotal = (a: ItemAsk, d: { price: number | null; out: boolean }): number | null => (d.out || !d.price ? null : a.qty * d.price);
export const manyTotal = (from: number, price: number | null): number | null => (from && price ? from * price : null);

/** What Sourcing has now. What is only on this phone yet (`unsent`, by when it was said) is not with anyone. */
export function withSourcing(d: SupplierDay, unsent: number[]): { prices: Waiting[]; items: Waiting[] } {
  const l = d.waiting.filter((w) => w.with.job === 'Sourcing' && !unsent.includes(Date.parse(w.at)));
  return { prices: l.filter((w) => w.kind === 'price'), items: l.filter((w) => w.kind === 'item' || w.kind === 'offer') };
}

/** How an answer reads on "Not sent yet". item null: the face of who asked leads it. */
export interface KeptWords { title: string; sub: string; item: Item | null; out: boolean }
export function keptWords(d: SupplierDay, s: Say, words: string, asked: ItemAsk | undefined): KeptWords {
  const row = (id: number) => d.prices.find((p) => p.priceId === id);
  if (s.kind === 'stock' || s.kind === 'price') {
    const p = row(s.priceId);
    return { title: s.kind === 'price' ? words : s.out ? 'Out' : 'Have it', sub: p ? p.item.name : '', item: p ? p.item : null, out: s.kind === 'stock' && s.out };
  }
  if (s.kind === 'item') return { title: words, sub: asked ? asked.item.name : '', item: asked ? asked.item : null, out: 'out' in s };
  if (s.kind === 'offer') return { title: words, sub: s.name, item: { id: '', name: s.name, unit: '', icon: 'tag' }, out: false };
  // One line of the ask is different: that line is what they said.
  const diff = s.kind === 'prices' ? s.lines.filter((x) => { const p = row(x.priceId); return 'out' in x || !p || p.price !== x.price; }) : [];
  const one = diff.length === 1 ? diff[0] : null, p = one ? row(one.priceId) : undefined;
  if (one && p) return { title: 'out' in one ? 'Out' : `New price ${money(one.price)}`, sub: p.item.name, item: p.item, out: 'out' in one };
  return { title: words, sub: `${d.team.Sourcing.name} asks`, item: null, out: false };
}
