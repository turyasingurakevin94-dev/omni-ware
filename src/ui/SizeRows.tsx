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
 *
 * In the Price sheet (a supplier's answer) the sizes the ask came with are listed, their names not typed again
 * (`fixed`); one left with no price is a size they do not have. `worked`: a pack price also says what one unit costs.
 * `plain` (Offer an item): one kind, so the row says Price and asks for no size; the page opens the sizes itself.
 * `cheaper` (Offer an item; Kevin, 1 Jan 2027: "a cheaper price for buying more"): "+ Cheaper for more" adds a row under a
 * price, [From 10 Ctn | 140,000 UGX], for the same one the price is for. Three at most; one left empty is nothing.
 */
import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { oneWord, perOf, unitWord, type RivalPrice } from '../core/sourcing/packing.ts';
import { cleanSize, twice } from '../core/sourcing/sizes.ts';
import { fig } from './Money.tsx';
import { NO_PACKING, PriceFor, type Packing } from './PriceFor.tsx';
import { Icon } from './icons.tsx';
import './sizerows.css';

/** From this many on, this price: both as typed, for what the row's own price is for. */
export interface More { from: string; price: string }
export const MOST_MORE = 3;
export interface SizeRow { size: string; price: string; packing: Packing; more?: More[]; /** A size the ask came with: listed, its name not typed. */ fixed?: boolean }
export const ONE_ROW: SizeRow[] = [{ size: '', price: '', packing: NO_PACKING }];

export interface Seen extends SizeRow { per: RivalPrice | null }
/** The rows with something in them, each price worked out for one unit. */
export const sizesSeen = (rows: SizeRow[], units: readonly string[]): Seen[] => rows.filter((r) => r.size.trim() || Number(r.price) > 0)
  .map((r) => ({ ...r, size: cleanSize(r.size), per: perOf(Number(r.price), unitWord(r.packing.what, units), Number(r.packing.count), unitWord(r.packing.inside, units)) }));
/** A row's lower prices for many, as the price list keeps them: counted in its unit, each for one unit. */
export const moreOf = (x: Seen): { qty: number; price: number }[] => {
  const in1 = x.per && x.per.forPack ? x.per.packQty : 1;
  return (x.more || []).filter((m) => Number(m.from) > 0 && Number(m.price) > 0).map((m) => ({ qty: Number(m.from) * in1, price: Math.max(1, Math.round(Number(m.price) / in1)) }));
};
/** Each step is for more than the one before it, and costs less. */
function moreNeed(x: Seen): string | null {
  let n = 1, price = x.per ? x.per.price : 0;
  for (const m of x.more || []) {
    const from = Number(m.from), said = Number(m.price);
    if (!from && !said) continue;
    if (!from) return `${fig(said)} from how many?`;
    if (from <= n) return `From more than ${n}?`;
    if (!said) return `Price from ${from}?`;
    const each = Math.round(said / (x.per && x.per.forPack ? x.per.packQty : 1));
    if (each >= price) return `From ${from} must be cheaper`;
    n = from; price = each;
  }
  return null;
}
/** What is still missing, as the button asks it; null: nothing. */
export function rowsNeed(seen: Seen[]): string | null {
  const many = seen.length > 1, dup = twice(seen.map((x) => x.size).filter(Boolean));
  if (dup) return `${dup} is there twice`;
  for (const x of seen) {
    const of = many && x.size ? `${x.size} · ` : '';
    if (many && !x.size) return `Which size is ${fig(Number(x.price))}?`;
    if (many && !(Number(x.price) > 0)) return `Price for ${x.size}?`;
    if (Number(x.price) > 0 && !x.per) return of + (x.packing.what.trim() ? `1 ${oneWord(x.packing.what)} of what?` : 'Price for 1 what?');
    const need = moreNeed(x);
    if (need) return of + need;
  }
  return null;
}

const val = (e: Event): string => (e.target as HTMLInputElement).value;
const packText = (p: Packing): string => (p.what ? (Number(p.count) ? `${p.what} of ${p.count} ${p.inside || 'Pcs'}` : p.what) : '');

export function SizeRows(p: { rows: SizeRow[]; active: number; units: readonly string[]; worked?: boolean; plain?: boolean; cheaper?: boolean; /** The page is for one price: its box takes the typing at once. */ first?: boolean; on: (rows: SizeRow[], active: number) => void }): JSX.Element {
  // A listed size tapped for its price: the price box takes the typing at once (one tap, not two).
  const want = useRef(-1);
  const done = (r: SizeRow) => !!r.size.trim() && Number(r.price) > 0 && !!r.packing.what.trim();
  // A price typed on a row with no packing yet takes the packing of the size above: changed only when it differs.
  const above = (i: number): Packing => { for (let n = i - 1; n >= 0; n--) if (p.rows[n].packing.what.trim()) return p.rows[n].packing; return NO_PACKING; };
  const set = (i: number, x: Partial<SizeRow>) => p.on(p.rows.map((r, n) => (n === i ? { ...r, ...x, ...(x.price && !r.price && !r.packing.what.trim() ? { packing: above(i) } : {}) } : r)), i);
  // Opening another row drops the ones left empty.
  const open = (i: number) => { const keep = p.rows.filter((r, n) => n === i || r.fixed || r.size.trim() || Number(r.price) > 0); p.on(keep, keep.indexOf(p.rows[i])); };
  const lastDone = p.rows.slice().reverse().find(done);
  return (
    <div class="ow-s-capture-sizes">
      {p.rows.map((r, i) => (i !== p.active && r.fixed && !(Number(r.price) > 0) ? (
        <button key={i} type="button" class="pair" aria-label={`${r.size}: type their price`} onClick={() => { want.current = i; open(i); }}><b>{r.size}</b><span class="p">Price</span><span class="mono">UGX</span></button>
      ) : i !== p.active ? (
        <button key={i} type="button" class="fold" aria-label={`${r.size}, ${fig(Number(r.price))}: change it`} onClick={() => open(i)}>
          <b>{r.size || 'One size'}</b><span class="mono">{packText(r.packing) + (r.more && r.more[0] && r.more[0].from ? ` · from ${r.more[0].from}` : '')}</span><b class="mono">{fig(Number(r.price))}</b>
        </button>
      ) : (
        <div key={i} class="open">
          <div class="pair">
            {p.plain ? <b>Price</b> : r.fixed ? <b>{r.size}</b> : <input class="s" autoComplete="off" maxLength={40} placeholder="Size, colour…" aria-label="Size or colour, optional" value={r.size} onInput={(e) => set(i, { size: val(e) })} />}
            <input class="p mono" autoFocus={p.first && i === 0 && !r.price} ref={(el) => { if (el && want.current === i) { want.current = -1; el.focus(); } }} inputMode="numeric" placeholder={p.plain ? '0' : 'Price'} aria-label={p.plain ? 'Price' : r.fixed ? `Their price for ${r.size}` : 'Their price, optional'} value={r.price ? fig(Number(r.price)) : ''} onInput={(e) => set(i, { price: val(e).replace(/\D/g, '').slice(0, 10) })} />
            <span class="mono">UGX</span>
          </div>
          {Number(r.price) > 0 && <PriceFor units={p.units} value={r.packing} on={(packing) => set(i, { packing })} />}
          {p.worked && <Worked row={r} units={p.units} />}
          {p.cheaper && Number(r.price) > 0 && <Cheaper row={r} on={(more) => set(i, { more })} />}
        </div>
      )))}
      {!p.plain && lastDone && p.rows.every((r) => r.size.trim() && (r.fixed || done(r))) && (
        <button type="button" class="more" onClick={() => p.on([...p.rows, { size: '', price: '', packing: lastDone.packing }], p.rows.length)}>+ Another size</button>
      )}
    </div>
  );
}

/** The lower prices for many, under the price they lower. */
function Cheaper(p: { row: SizeRow; on: (more: More[]) => void }): JSX.Element {
  const more = p.row.more || [], digits = (e: Event, n: number) => val(e).replace(/\D/g, '').replace(/^0+/, '').slice(0, n);
  const put = (i: number, x: Partial<More>) => p.on(more.map((m, k) => (k === i ? { ...m, ...x } : m)));
  const fresh = useRef(false);
  return (
    <>
      {more.map((m, i) => (
        <div key={i} class="pair from">
          <span>From</span>
          <input class="n mono" ref={(el) => { if (el && fresh.current && i === more.length - 1) { fresh.current = false; el.focus(); } }} inputMode="numeric" placeholder="10" aria-label="From how many" value={m.from} onInput={(e) => put(i, { from: digits(e, 5) })} />
          <span class="u">{p.row.packing.what.trim()}</span>
          <input class="p mono" inputMode="numeric" placeholder="Price" aria-label={m.from ? `Price from ${m.from}` : 'Price for that many'} value={m.price ? fig(Number(m.price)) : ''} onInput={(e) => put(i, { price: digits(e, 10) })} />
          <span class="mono">UGX</span>
        </div>
      ))}
      {more.length < MOST_MORE && more.every((m) => m.from && m.price) && <button type="button" class="more" onClick={() => { fresh.current = true; p.on([...more, { from: '', price: '' }]); }}>+ Cheaper for more</button>}
    </>
  );
}

/** Under a pack price: what is in the pack, and what one unit costs ("1 Ctn = 24 Tin · 7,000 a tin": no plural is made up for a word the shop typed). */
function Worked(p: { row: SizeRow; units: readonly string[] }): JSX.Element | null {
  const x = perOf(Number(p.row.price), unitWord(p.row.packing.what, p.units), Number(p.row.packing.count), unitWord(p.row.packing.inside, p.units));
  if (!x || !x.forPack) return null;
  return <span class="per"><Icon name="box" size={14} stroke={2} /><span>{`1 ${x.packUnit} = ${x.packQty} ${x.unit}`}</span><span class="mono">{`${fig(x.price)} a ${oneWord(x.unit)}`}</span></span>;
}
