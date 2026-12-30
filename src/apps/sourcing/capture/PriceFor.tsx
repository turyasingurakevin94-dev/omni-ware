/*
 * What a price seen at a rival shop is for: shown under the price once a figure is typed (Kevin, 30 Dec 2026).
 * One tap for a piece, a kilo, a roll; for a carton, bag, pack, box or bundle, how many are in it, and the
 * price of one worked out beside it so a wrong count is seen at once.
 */
import type { JSX } from 'preact';
import { HOLDS, INSIDE, oneWord, perOf, PRICE_FOR } from '../../../core/sourcing/packing.ts';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';

export interface Packing { what: string; count: string; inside: string }
export const NO_PACKING: Packing = { what: '', count: '', inside: 'Pcs' };

function Chips(p: { label: string; items: readonly string[]; value: string; on: (v: string) => void }): JSX.Element {
  return (
    <div class="ow-s-capture-chips" role="radiogroup" aria-label={p.label}>
      {p.items.map((u) => <button key={u} type="button" role="radio" aria-checked={p.value === u} class={cx(p.value === u && 'on')} onClick={() => p.on(u)}>{u}</button>)}
    </div>
  );
}

export function PriceFor(p: { said: number; value: Packing; on: (v: Packing) => void }): JSX.Element {
  const v = p.value, holds = HOLDS.includes(v.what), per = perOf(p.said, v.what, Number(v.count), v.inside);
  const pick = (what: string) => p.on({ ...v, what, count: what === v.what ? v.count : '', inside: v.inside === what ? 'Pcs' : v.inside });
  return (
    <div class="ow-s-capture-for">
      <b>{`${fig(p.said)} is for one…`}</b>
      <Chips label="The price is for one" items={PRICE_FOR} value={v.what} on={pick} />
      {holds && (
        <>
          <b>{`How many in a ${oneWord(v.what)}?`}</b>
          <div class="ow-s-capture-count">
            <input class="mono" inputMode="numeric" placeholder="—" aria-label={`How many in a ${oneWord(v.what)}`} value={v.count}
              onInput={(e) => p.on({ ...v, count: (e.target as HTMLInputElement).value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 5) })} />
            <Chips label="Counted in" items={INSIDE.filter((u) => u !== v.what)} value={v.inside} on={(inside) => p.on({ ...v, inside })} />
          </div>
          {per && <span class="mono" role="status">{`= ${fig(per.price)} a ${oneWord(per.unit)}`}</span>}
        </>
      )}
    </div>
  );
}
