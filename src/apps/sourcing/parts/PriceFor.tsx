/*
 * What a price seen at a rival shop is for: one line under the price, read as a sentence (Kevin, 30 Dec 2026):
 *
 *   For 1 [Ctn] of [24] [Pcs]
 *
 * Any word can be typed; the shop's own units are offered while typing. Nothing in it: leave the last two empty.
 */
import type { JSX } from 'preact';

export interface Packing { what: string; count: string; inside: string }
export const NO_PACKING: Packing = { what: '', count: '', inside: '' };

const text = (e: Event): string => (e.target as HTMLInputElement).value;

export function PriceFor(p: { units: readonly string[]; value: Packing; on: (v: Packing) => void }): JSX.Element {
  const v = p.value;
  return (
    <div class="ow-s-capture-for">
      <span>For 1</span>
      <input class="w" list="ow-s-units" autoComplete="off" maxLength={16} placeholder="Ctn, Pcs…" aria-label="The price is for one" value={v.what} onInput={(e) => p.on({ ...v, what: text(e) })} />
      <span>of</span>
      <input class="n" inputMode="numeric" placeholder="24" aria-label="How many in it, if any" value={v.count} onInput={(e) => p.on({ ...v, count: text(e).replace(/\D/g, '').replace(/^0+/, '').slice(0, 5) })} />
      <input class="w" list="ow-s-units" autoComplete="off" maxLength={16} placeholder="Pcs" aria-label="Counted in" value={v.inside} onInput={(e) => p.on({ ...v, inside: text(e) })} />
      <datalist id="ow-s-units">{p.units.map((u) => <option key={u} value={u} />)}</datalist>
    </div>
  );
}
