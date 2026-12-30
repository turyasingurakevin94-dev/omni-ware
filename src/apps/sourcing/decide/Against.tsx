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

export function Against(p: { a: Ask; sid: string; name: string; price: number; unit: string; /** Their own price before this one, when one is being changed. */ was?: { price: number; unit: string } | null; sup: (id: string) => string }): JSX.Element | null {
  const others = pricesIn(p.a).filter((q) => q.supplierId !== p.sid && !(q.sizes || []).some(Boolean) && sameUnit(q.unit, p.unit));
  // A price being changed says what it was; a first price says what it saves or costs against the others.
  const was = p.was && sameUnit(p.was.unit, p.unit) && p.was.price !== p.price ? p.was.price : null;
  if (!others.length && was == null) return null;
  const by = others.length ? (others[0].price as number) - p.price : 0;
  return (
    <div class="ow-s-decide-vs" aria-label={others.length ? `${p.name} against ${others.length === 1 ? 'the other price' : 'the other prices'}` : `${p.name}, the price before`}>
      <span class="r"><b>{p.name}</b>{was != null ? <span class={was > p.price ? 'tag' : 'tag more'}>{`was ${fig(was)}`}</span> : by !== 0 && <span class={by > 0 ? 'tag' : 'tag more'}>{`${fig(Math.abs(by))} ${by > 0 ? 'less' : 'more'}`}</span>}<span class={by > 0 ? 'mono v best' : 'mono v'}>{fig(p.price)}</span></span>
      {others.map((q) => <span key={q.supplierId} class="r o"><b>{p.sup(q.supplierId)}</b><span class="mono v">{fig(q.price as number)}</span></span>)}
      <span class="mono u">{`a ${oneWord(p.unit)}`}</span>
    </div>
  );
}
