/*
 * What a price seen at a rival shop is for (Kevin, 30 Dec 2026: "the system can't tell whether it's a carton price
 * or a per piece price"). The shop prices by a unit and an outer pack of so many of it (prices.unit, pack_unit,
 * pack_qty), so a price is only complete once it says which. Kept for one unit, as the price list keeps it.
 *
 *   perOf(60000, 'Ctn', 24, 'Pcs')  → { price: 2500, unit: 'Pcs', packUnit: 'Ctn', packQty: 24, forPack: true, said: 60000 }
 *   perOf(9000, 'Kg', 0, 'Pcs')     → { price: 9000, unit: 'Kg', packUnit: '', packQty: 0, forPack: false, said: 9000 }
 *   perOf(60000, 'Ctn', 0, 'Pcs')   → null      a carton of how many?
 */
import type { UGX } from '../types.ts';

/** The units and packs the shop's price list uses, the most used first. */
export const PRICE_FOR = ['Pcs', 'Ctn', 'Kg', 'Bag', 'Pack', 'Box', 'Roll', 'Dozen', 'Pair', 'Bundle'] as const;
/** Those that hold others: the price needs how many. */
export const HOLDS: readonly string[] = ['Ctn', 'Bag', 'Pack', 'Box', 'Bundle'];
/** What is counted inside them. */
export const INSIDE = ['Pcs', 'Kg', 'Pack', 'Box'] as const;

export interface RivalPrice { price: UGX; unit: string; packUnit: string; packQty: number; forPack: boolean; /** The figure as it was seen. */ said: UGX }

export function perOf(said: number, what: string, count: number, inside: string): RivalPrice | null {
  if (!(said > 0) || !what) return null;
  if (!HOLDS.includes(what)) return { price: said, unit: what, packUnit: '', packQty: 0, forPack: false, said };
  if (!(count > 0)) return null;
  return { price: Math.max(1, Math.round(said / count)), unit: inside, packUnit: what, packQty: count, forPack: true, said };
}

const key = (u: string): string => { const w = u.trim().toLowerCase().replace(/s$/, ''); return !w || w === 'piece' ? 'pc' : w; };
/** "a pc", "a ctn": the unit in a sentence. */
export const oneWord = (u: string): string => (u === 'Box' ? 'box' : key(u));
/** Two prices can be set side by side only when both are for the same unit (an old one that never said counts as a piece). */
export const sameUnit = (a: string, b: string): boolean => key(a) === key(b);
