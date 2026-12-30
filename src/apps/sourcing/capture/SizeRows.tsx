/*
 * What was seen, size by size (Kevin, 30 Dec 2026: "how can you know the price of an item without knowing the variant"):
 * the size and its price share one row, and the packing line sits under the row being typed.
 *
 *   [5M        330,000 UGX]  Ctn of 20 Dozen      a finished one, folded: tap it to change it
 *   [7.5M    | 400,000 UGX]                       the one being typed
 *   For 1 [Ctn] of [20] [Dozen]                   copied from the size above; changed only when it differs
 *   [Another size  |  price]                      offered by itself once a size has its price
 *
 * An item with one kind leaves the size empty, and no second row comes.
 */
import type { JSX } from 'preact';
import { oneWord, perOf, unitWord, type RivalPrice } from '../../../core/sourcing/packing.ts';
import { cleanSize, twice } from '../../../core/sourcing/sizes.ts';
import { fig } from '../../../ui/Money.tsx';
import { NO_PACKING, PriceFor, type Packing } from './PriceFor.tsx';

export interface SizeRow { size: string; price: string; packing: Packing }
export const ONE_ROW: SizeRow[] = [{ size: '', price: '', packing: NO_PACKING }];

export interface Seen extends SizeRow { per: RivalPrice | null }
/** The rows with something in them, each price worked out for one unit. */
export const sizesSeen = (rows: SizeRow[], units: readonly string[]): Seen[] => rows.filter((r) => r.size.trim() || Number(r.price) > 0)
  .map((r) => ({ ...r, size: cleanSize(r.size), per: perOf(Number(r.price), unitWord(r.packing.what, units), Number(r.packing.count), unitWord(r.packing.inside, units)) }));
/** What is still missing, as the button asks it; null: nothing. */
export function rowsNeed(seen: Seen[]): string | null {
  const many = seen.length > 1, dup = twice(seen.map((x) => x.size).filter(Boolean));
  if (dup) return `${dup} is there twice`;
  for (const x of seen) {
    const of = many && x.size ? `${x.size} · ` : '';
    if (many && !x.size) return `Which size is ${fig(Number(x.price))}?`;
    if (many && !(Number(x.price) > 0)) return `Price for ${x.size}?`;
    if (Number(x.price) > 0 && !x.per) return of + (x.packing.what.trim() ? `1 ${oneWord(x.packing.what)} of what?` : 'Price for 1 what?');
  }
  return null;
}

const val = (e: Event): string => (e.target as HTMLInputElement).value;
const packText = (p: Packing): string => (p.what ? (Number(p.count) ? `${p.what} of ${p.count} ${p.inside || 'Pcs'}` : p.what) : '');

export function SizeRows(p: { rows: SizeRow[]; active: number; units: readonly string[]; on: (rows: SizeRow[], active: number) => void }): JSX.Element {
  const set = (i: number, x: Partial<SizeRow>) => p.on(p.rows.map((r, n) => (n === i ? { ...r, ...x } : r)), i);
  // Opening another row drops the ones left empty.
  const open = (i: number) => { const keep = p.rows.filter((r, n) => n === i || r.size.trim() || Number(r.price) > 0); p.on(keep, keep.indexOf(p.rows[i])); };
  const last = p.rows[p.rows.length - 1];
  const done = (r: SizeRow) => !!r.size.trim() && Number(r.price) > 0 && !!r.packing.what.trim();
  return (
    <div class="ow-s-capture-sizes">
      {p.rows.map((r, i) => (i !== p.active ? (
        <button key={i} type="button" class="fold" aria-label={`${r.size}, ${fig(Number(r.price))}: change it`} onClick={() => open(i)}>
          <b>{r.size || 'One size'}</b><span class="mono">{packText(r.packing)}</span><b class="mono">{fig(Number(r.price))}</b>
        </button>
      ) : (
        <div key={i} class="open">
          <div class="pair">
            <input class="s" autoComplete="off" maxLength={40} placeholder="Size, colour…" aria-label="Size or colour, optional" value={r.size} onInput={(e) => set(i, { size: val(e) })} />
            <input class="p mono" inputMode="numeric" placeholder="Price" aria-label="Their price, optional" value={r.price ? fig(Number(r.price)) : ''} onInput={(e) => set(i, { price: val(e).replace(/\D/g, '').slice(0, 10) })} />
            <span class="mono">UGX</span>
          </div>
          {Number(r.price) > 0 && <PriceFor units={p.units} value={r.packing} on={(packing) => set(i, { packing })} />}
        </div>
      )))}
      {done(last) && p.rows.every((r) => r.size.trim()) && (
        <button type="button" class="more" onClick={() => p.on([...p.rows, { size: '', price: '', packing: last.packing }], p.rows.length)}>+ Another size</button>
      )}
    </div>
  );
}
