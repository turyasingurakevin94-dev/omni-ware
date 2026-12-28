/*
 * No price yet (Kevin, 28 Dec 2026; board R3NoPrice): a size that is not on the price list never shows another
 * size's price. The Buyer asks a supplier who sells the item in other sizes, then types what a unit costs and
 * how many come in a carton; both go on the line and on the list (supabase/write.ts answerPrice).
 *
 *   sameItem(price, line)   the list price is this very size's
 *   noPrice(line)           a line that has a supplier and no cost
 *   sizesOf(books, line)    the unit, the pack's word and the pack sizes the item's other sizes come in
 */
import type { BLine, BuyerBooks, ListPrice } from './types.ts';

const vi = (v: number | null | undefined): number | null => (v == null ? null : v);

/** The same product in the same size; by name when either has no product. */
export const sameItem = (p: ListPrice, l: BLine): boolean =>
  (p.productId && l.productId ? p.productId === l.productId && vi(p.variantIdx) === vi(l.variantIdx) : p.item === l.name);

/** The same product, in another size. */
export const otherSize = (p: ListPrice, l: BLine): boolean => !!p.productId && p.productId === l.productId && !sameItem(p, l);

export const noPrice = (l: BLine): boolean => !l.removed && !!l.supplierId && !(l.cost > 0);

export interface Sizes { unit: string; packUnit: string; packs: number[] }

/** What the item's other sizes say: the unit it sells by, and up to three carton sizes, the smallest first. */
export function sizesOf(b: BuyerBooks, l: BLine): Sizes {
  const kin = b.prices.filter((p) => !!p.productId && p.productId === l.productId);
  const n = new Map<number, number>();
  kin.forEach((p) => { if (p.packQty && p.packQty > 1) n.set(p.packQty, (n.get(p.packQty) || 0) + 1); });
  const packs = [...n.entries()].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 3).map((x) => x[0]).sort((x, y) => x - y);
  const withPack = kin.find((p) => p.packQty && p.packQty > 1 && p.packUnit);
  return { unit: l.unit || kin.map((p) => p.unit).find(Boolean) || '', packUnit: withPack ? String(withPack.packUnit) : '', packs };
}
