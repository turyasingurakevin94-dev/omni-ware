/*
 * No price yet (board R3NoPrice, phones 3, 4 and 9): what a unit costs is typed above; here, how many come in
 * a carton: the sizes the item's other sizes come in, Other (a number, or No carton), then one carton drawn
 * with what it costs, so a wrong size is easy to spot.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { capWord } from '../../../core/units.ts';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { unitWord } from '../today/rules.ts';

/** null: not said yet · 0: no carton. */
export type Pack = number | null;

/** The most units drawn one by one; past it the figure says it alone. */
const DRAWN = 40;

export function PackPick(p: { unit: string; pack: string; sizes: number[]; value: Pack; each: number; off: boolean; onPick: (v: Pack) => void }): JSX.Element {
  const [other, setOther] = useState(false);
  const known = p.value != null && p.sizes.includes(p.value) && !other;
  const pick = (v: number): void => { setOther(false); p.onPick(v); };
  return (
    <div class="ow-b-size">
      <span class="ow-b-size-l">{`${capWord(unitWord(2, p.unit))} in 1 ${p.pack}`}</span>
      <div class="ow-b-size-row" role="group" aria-label={`How many in a ${p.pack}`}>
        {p.sizes.map((n) => (
          <button key={n} type="button" class={cx('mono', known && p.value === n && 'on')} aria-pressed={known && p.value === n} disabled={p.off} onClick={() => pick(n)}>{n}</button>
        ))}
        <button type="button" class={cx(other && 'on')} aria-pressed={other} disabled={p.off} onClick={() => { setOther(true); p.onPick(null); }}>Other</button>
      </div>
      {other && (
        <div class="ow-b-size-row">
          <input class="mono" type="text" inputMode="numeric" autocomplete="off" placeholder="how many?" disabled={p.off} aria-label={`How many in a ${p.pack}, another number`}
            value={p.value ? String(p.value) : ''} onInput={(e) => { const n = Number((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 5)); p.onPick(n > 0 ? n : null); }} />
          <button type="button" class={cx('none', p.value === 0 && 'on')} aria-pressed={p.value === 0} disabled={p.off} onClick={() => p.onPick(0)}>{`No ${p.pack}`}</button>
        </div>
      )}
      {!!p.value && p.each > 0 && (
        <div class="ow-b-size-one">
          {p.value <= DRAWN && (
            <span class="pic" role="img" aria-label={`${p.value} ${unitWord(p.value, p.unit)} make one ${p.pack}`}>
              {Array.from({ length: p.value }, (_, i) => <i key={i} />)}
            </span>
          )}
          <span class="t"><span>{`1 ${p.pack}`}</span><b class="mono">{fig(p.each * p.value)}</b></span>
        </div>
      )}
    </div>
  );
}
