/*
 * The price rows (src/ui/SizeRows.tsx) as the supplier's app says them: an answer to Sourcing (ItemSheet) and an item they
 * offer (OfferSheet) say a price in one way (0207, 0220).
 *
 *   rowsOf(said, sizes, typed)   the rows a sheet opens with; what was said before (not sent) is put back as typed
 *   priceSay(seen, sizes)        what the rows say: null until a price is in and says what it is for
 *   saidAs(seen)                 "45,000 a roll", or "3 sizes"
 */
import { counted } from '../../../core/names.ts';
import { money } from '../../../core/money.ts';
import { oneWord, unitList } from '../../../core/sourcing/packing.ts';
import { kindOf, withSizes } from '../../../core/sourcing/sizes.ts';
import type { MorePrice, SizePrice } from '../../../core/supplier/types.ts';
import { NO_PACKING } from '../../../ui/PriceFor.tsx';
import { moreOf, rowsNeed, type More, type Seen, type SizeRow } from '../../../ui/SizeRows.tsx';

export const UNITS = unitList(undefined);
export interface PriceSay { price: number; unit?: string; packUnit?: string; packQty?: number; forPack?: boolean; more?: MorePrice[]; sizeKind?: string; sizes?: SizePrice[] }

/** A pack's price from the one kept for a unit: 2,917 × 24 was typed 70,000, not 70,008, so the round figure that gives the same unit price. */
function typedAs(each: number, packQty: number): number {
  const all = Math.round(each * packQty);
  if (packQty <= 1 || !Number.isInteger(each)) return all;
  return [1000, 500, 100, 50].map((to) => Math.round(all / to) * to).find((x) => x > 0 && Math.round(x / packQty) === each) || all;
}

export function rowsOf(said: PriceSay | null, own: readonly string[], typed: number | null): SizeRow[] {
  const pack = (x: { unit?: string; packUnit?: string; packQty?: number }) => (x.packUnit && x.packQty ? { what: x.packUnit, count: String(x.packQty), inside: x.unit || '' } : x.unit ? { what: x.unit, count: '', inside: '' } : NO_PACKING);
  // A pack's price is shown as it was typed: for the pack.
  const fig = (x: { price: number; packQty?: number; forPack?: boolean }) => String(typedAs(x.price, (x.forPack && x.packQty) || 1));
  const again = (x: { packQty?: number; forPack?: boolean; more?: MorePrice[] }): { more?: More[] } => { const in1 = (x.forPack && x.packQty) || 1; return x.more && x.more.length ? { more: x.more.map((m) => ({ from: String(m.qty / in1), price: String(typedAs(m.price, in1)) })) } : {}; };
  const mine = said && said.sizes ? said.sizes : [], names = withSizes(own, mine.map((x) => x.size));
  if (names.length) return names.map((size) => { const x = mine.find((y) => y.size.toLowerCase() === size.toLowerCase()); return { size, price: x ? fig(x) : '', packing: x ? pack(x) : NO_PACKING, ...(x ? again(x) : {}), fixed: own.some((y) => y.toLowerCase() === size.toLowerCase()) }; });
  return [{ size: '', price: said ? fig(said) : typed ? String(typed) : '', packing: said ? pack(said) : NO_PACKING, ...(said ? again(said) : {}) }];
}

export function priceSay(seen: Seen[], own: readonly string[]): PriceSay | null {
  if (!seen.length || rowsNeed(seen)) return null;
  const per = seen.map((x) => ({ size: x.size, more: moreOf(x), ...(x.per as NonNullable<Seen['per']>) })), low = per.slice().sort((x, y) => x.price - y.price)[0];
  const more = (x: { more: MorePrice[] }) => (x.more.length ? { more: x.more } : {});
  const base = { price: low.price, unit: low.unit, packUnit: low.packUnit, packQty: low.packQty, forPack: low.forPack };
  if (!per.some((x) => x.size)) return { ...base, ...more(low) };
  return { ...base, sizeKind: kindOf(withSizes(own, per.map((x) => x.size))), sizes: per.map((x) => ({ size: x.size, price: x.price, unit: x.unit, packUnit: x.packUnit, packQty: x.packQty, forPack: x.forPack, ...more(x) })) };
}

/** One kind: the figure as it was typed, and what it is for. Sizes: how many were priced. */
export function saidAs(seen: Seen[]): string {
  const one = seen.length === 1 && !seen[0].size ? seen[0].per : null;
  return one ? `${money(one.said)} a ${oneWord(one.forPack ? one.packUnit : one.unit)}` : counted(seen.length, kindOf(seen.map((x) => x.size)).toLowerCase());
}
