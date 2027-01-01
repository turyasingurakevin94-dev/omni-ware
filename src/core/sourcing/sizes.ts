/*
 * The sizes of an item not listed yet, and what each supplier charges for each (Kevin, 30 Dec 2026: a price is of one
 * size). Kept on the lead in the console's own shape (index.html leadVariantAttrs, candidateVariantOverrides), so both
 * make the same product of it:
 *
 *   variant_attrs                    [{ name: 'Size', values: ['5M', '7.5M'] }]
 *   candidates[].variantOverrides    [tiers of 5M, tiers of 7.5M]     a hole: this supplier gave no price for it
 *   candidates[].packOverrides       [packing of 5M, packing of 7.5M]
 *
 * A supplier's one price with no size (`tiers`) is for every size they gave none of their own for, only when they
 * priced no size at all: a price is never lent from one size to another.
 */
import type { UGX } from '../types.ts';
import type { RivalPrice } from './packing.ts';
import type { Ask, Quote, Step } from './types.ts';

export interface SizeSeen { size: string; per: RivalPrice | null }

const COLOURS = new Set(['black', 'white', 'grey', 'gray', 'silver', 'gold', 'golden', 'brown', 'blue', 'green', 'red', 'yellow', 'orange', 'pink', 'purple', 'cream', 'beige', 'chrome', 'ivory', 'maroon', 'bronze', 'transparent', 'clear']);
/** What the sizes are called: Colour when every one is a colour, else Size. */
export const kindOf = (sizes: readonly string[]): string => (sizes.length > 0 && sizes.every((s) => s.toLowerCase().split(/\s+/).some((w) => COLOURS.has(w))) ? 'Colour' : 'Size');
export const cleanSize = (s: string): string => s.trim().replace(/\s+/g, ' ');
const same = (a: string, b: string): boolean => cleanSize(a).toLowerCase() === cleanSize(b).toLowerCase();
/** Where a size is in the list, however its letters were typed; -1 when it is not. */
export const sizeAt = (sizes: readonly string[], s: string): number => sizes.findIndex((x) => same(x, s));
/** The first size typed twice, or null. */
export const twice = (sizes: readonly string[]): string | null => sizes.find((s, i) => sizeAt(sizes, s) !== i) || null;
/** The list with the new ones after it: a size keeps its place, because prices are kept by place. */
export const withSizes = (had: readonly string[], more: readonly string[]): string[] => more.reduce<string[]>((l, s) => (sizeAt(l, s) < 0 ? [...l, cleanSize(s)] : l), [...had]);

/** What a supplier asks for one size: their price for it, else their one price when they priced no size. */
export function sizePrice(q: Quote, i: number): { price: UGX; unit: string; packUnit: string; packQty: number; more?: Step[] } | null {
  const own = (q.sizes || [])[i];
  if (own) return own;
  if ((q.sizes || []).some(Boolean) || q.price == null) return null;
  return { price: q.price, unit: q.unit, packUnit: q.packUnit, packQty: q.packQty, ...(q.more ? { more: q.more } : {}) };
}
/** Each size with its best price and who gave it. */
export const sizeCosts = (a: Ask): { size: string; best: { supplierId: string; price: UGX; unit: string; more?: Step[] } | null }[] =>
  (a.sizes || []).map((size, i) => {
    const all = a.quotes.filter((q) => !q.no).map((q) => ({ supplierId: q.supplierId, x: sizePrice(q, i) })).filter((r) => r.x).sort((r, s) => (r.x as { price: number }).price - (s.x as { price: number }).price);
    const x = all.length ? all[0].x : null;
    return { size, best: x ? { supplierId: all[0].supplierId, price: x.price, unit: x.unit, ...(x.more ? { more: x.more } : {}) } : null };
  });
