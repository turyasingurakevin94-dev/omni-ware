/*
 * S03 · The price change (LANGUAGE.md §5.2 S03), in a light sheet
 * "Price · Iron sheet G28": the ladder (where the price sits: cost, the
 * shop's price; cost is never written as a number to Sales), the price
 * field (typed with the phone's own keyboard), what the line comes to, a
 * Callout below the shop's price, and the pair "Keep 38,000" (ghost) / "Use 36,500" (navy).
 *
 *   <PriceLadder pct={ladderPct(36500, cost, 38000)} shop={38000} label="36,500 is under the shop's price of 38,000" />
 *   <PriceField label="Their price, each" value={36500} diff={-1500} type={{ value: typed, onChange: setTyped, auto: true }} />
 *   <Outcome words="40 sheets come to" was={1520000} now={1460000} />
 */
import type { JSX } from 'preact';
import { fig } from './Money.tsx';
import { TypeOver, type TypeOverProps } from './TypeOver.tsx';
import { cx, type Fig } from './util.tsx';
import './price.css';

/** Where a price sits on the ladder, %: the cost end at 18, the shop's price at 72. */
export function ladderPct(price: number, cost: number, shop: number): number {
  if (!(shop > cost)) return price >= shop ? 80 : 40;
  return Math.max(2, Math.min(98, 18 + ((price - cost) / (shop - cost)) * 54));
}

export function PriceLadder(p: { pct: number; shop: Fig; label: string; shopWord?: string; shopPct?: number }): JSX.Element {
  const at = p.shopPct ?? 72;
  return (
    <div role="img" aria-label={p.label} class="ow-ladder">
      <div class="ow-ladder-t">
        <span class="ow-ladder-band" style={{ background: `linear-gradient(90deg, #FBE5E2 0 18%, #FDEEE1 18% ${at}%, #E4F4EA ${at}% 100%)` }} />
        <span class="ow-ladder-tick" style={{ left: `${at}%` }} />
        <span class="ow-ladder-mark" style={{ left: `calc(${p.pct}% - 10px)` }} />
      </div>
      <div class="ow-ladder-l"><span>cost</span><span class="mono" style={{ left: `${at}%` }}>{`${p.shopWord || 'shop'} ${fig(p.shop)}`}</span></div>
    </div>
  );
}

/** The price field: 60 tall, a 2 px ink outline, the key and the figure, the difference as a chip. */
export function PriceField(p: { label: string; value: Fig; diff?: Fig; style?: JSX.CSSProperties; type?: Omit<TypeOverProps, 'label'> }): JSX.Element {
  return (
    <div class={cx('ow-pfield', p.type && 'ow-typeon')} style={p.style}>
      <span class="ow-pfield-t"><span>{p.label}</span><span class="mono" aria-live="polite">{fig(p.value)}{p.type && <i aria-hidden="true" class="ow-type-caret" />}</span></span>
      {p.diff != null && <span class="mono ow-pfield-d">{fig(p.diff)}</span>}
      {p.type && <TypeOver label={p.label} {...p.type} />}
    </div>
  );
}

/** "40 sheets come to 1,520,000 → 1,460,000": the old figure struck. */
export function Outcome(p: { words: string; was?: Fig; now: Fig }): JSX.Element {
  return (
    <div class="ow-outcome">
      <span>{p.words}</span>
      <span class="mono">{p.was != null && <><s>{fig(p.was)}</s> → </>}<b>{fig(p.now)}</b></span>
    </div>
  );
}
