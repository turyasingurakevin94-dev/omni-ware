/*
 * What a price seen at a rival shop is for (Kevin, 30 Dec 2026: "the system can't tell whether it's a carton price
 * or a per piece price"). The shop prices by a unit and an outer pack of so many of it (prices.unit, pack_unit,
 * pack_qty), so a price is only complete once it says which. Kept for one unit, as the price list keeps it.
 *
 *   perOf(60000, 'Ctn', 24, 'Pcs')  → { price: 2500, unit: 'Pcs', packUnit: 'Ctn', packQty: 24, forPack: true, said: 60000 }
 *   perOf(60000, 'Drum', 0, '')     → { price: 60000, unit: 'Drum', … }   nothing said inside it: a price for the drum
 *   perOf(60000, '', 0, '')         → null      a price for what?
 *   unitWord('carton', units)       → 'Ctn'     any word may be typed; one the shop has is written the shop's way
 */
import type { UGX } from '../types.ts';

/** The rival shops named so far, and a typed one as it was first written ("mukwano hardware" → "Mukwano Hardware"). */
export const rivalShops = (asks: readonly { rivalShop?: string; seenShop?: string }[]): string[] =>
  [...new Map(asks.flatMap((a) => [a.seenShop || '', a.rivalShop || '']).filter(Boolean).map((n) => [n.toLowerCase(), n] as const)).values()].sort((x, y) => x.localeCompare(y));
export function shopWord(typed: string, known: readonly string[]): string {
  const w = typed.trim().replace(/\s+/g, ' ');
  return known.find((n) => n.toLowerCase() === w.toLowerCase()) || w;
}

/** Offered when the shop has no unit list of its own (presets.units). */
const COMMON = ['Pcs', 'Ctn', 'Kg', 'Bag', 'Pack', 'Box', 'Roll', 'Dozen', 'Pair', 'Bundle'];
export const unitList = (own: readonly string[] | undefined): readonly string[] => (own && own.length ? own : COMMON);

const ALSO: Record<string, string> = { carton: 'ctn', piece: 'pc', kilo: 'kg', kilogram: 'kg', packet: 'pack', pkt: 'pack', doz: 'dozen', liter: 'litre', meter: 'metre' };
const key = (u: string): string => { const w = u.trim().toLowerCase().replace(/([^s])s$/, '$1'), k = w === 'boxe' ? 'box' : w; return ALSO[k] || k || 'pc'; };
/** Two prices can be set side by side only when both are for the same unit (an old one that never said counts as a piece). */
export const sameUnit = (a: string, b: string): boolean => key(a) === key(b);
/** "a pc", "a ctn": the unit in a sentence. */
export const oneWord = (u: string): string => key(u);
/** A typed unit as the shop writes it, so "carton" and "ctn" are never two units; a word it does not have is kept as typed. */
export function unitWord(typed: string, units: readonly string[]): string {
  const w = typed.trim().replace(/\s+/g, ' ');
  return w ? units.find((u) => sameUnit(u, w)) || (key(w) === 'pc' ? 'Pcs' : w[0].toUpperCase() + w.slice(1)) : '';
}

export interface RivalPrice { price: UGX; unit: string; packUnit: string; packQty: number; forPack: boolean; /** The figure as it was seen. */ said: UGX }

export function perOf(said: number, what: string, count: number, inside: string): RivalPrice | null {
  if (!(said > 0) || !what) return null;
  if (!(count > 0)) return { price: said, unit: what, packUnit: '', packQty: 0, forPack: false, said };
  const unit = inside || 'Pcs';
  if (sameUnit(what, unit)) return null; // "1 pc of 24 pcs": the pack's own name is missing
  return { price: Math.max(1, Math.round(said / count)), unit, packUnit: what, packQty: count, forPack: true, said };
}
