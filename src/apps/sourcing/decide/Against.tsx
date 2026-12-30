/*
 * A price being typed, against the prices the ask already has (board "+ Supplier", step 3; Kevin, 30 Dec 2026:
 * no bars, the cheapest marked): this supplier's line with what it saves or costs more, then the others.
 * Only prices for the same unit are set side by side.
 */
import type { JSX } from 'preact';
import { oneWord, sameUnit } from '../../../core/sourcing/packing.ts';
import { pricesIn } from '../../../core/sourcing/rules.ts';
import type { Ask } from '../../../core/sourcing/types.ts';
import { fig } from '../../../ui/Money.tsx';

export function Against(p: { a: Ask; sid: string; name: string; price: number; unit: string; sup: (id: string) => string }): JSX.Element | null {
  const others = pricesIn(p.a).filter((q) => q.supplierId !== p.sid && !(q.sizes || []).some(Boolean) && sameUnit(q.unit, p.unit));
  if (!others.length) return null;
  const by = (others[0].price as number) - p.price;
  return (
    <div class="ow-s-decide-vs" aria-label={`${p.name} against ${others.length === 1 ? 'the other price' : 'the other prices'}`}>
      <span class="r"><b>{p.name}</b>{by !== 0 && <span class={by > 0 ? 'tag' : 'tag more'}>{`${fig(Math.abs(by))} ${by > 0 ? 'less' : 'more'}`}</span>}<span class={by > 0 ? 'mono v best' : 'mono v'}>{fig(p.price)}</span></span>
      {others.map((q) => <span key={q.supplierId} class="r o"><b>{p.sup(q.supplierId)}</b><span class="mono v">{fig(q.price as number)}</span></span>)}
      <span class="mono u">{`a ${oneWord(p.unit)}`}</span>
    </div>
  );
}
