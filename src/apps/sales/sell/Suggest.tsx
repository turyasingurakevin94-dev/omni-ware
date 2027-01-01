/*
 * While the order is still being filled (SL04, SL05, SL14, SL27): what this
 * customer takes with the newest line (P13 "Often with", the agent app's
 * count). Only what fits whole above the dock is drawn: the screen never
 * tucks a suggestion under it. The aisles are the top bar's button alone (Kevin, 1 Jan 2027).
 */
import type { JSX } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Books, Customer } from '../../../core/types.ts';
import { OftenWith, OftenWithHead } from '../../../ui/OftenWith.tsx';
import { me, online } from '../shell/store.ts';
import { openWarns } from './Lines.tsx';
import { itemKey, oftenWith, whose } from './insights.ts';
import { add, cur, openId } from './model.ts';

/** How far above the dock, or the no-signal notice over it, a suggestion must end: 16 (SL06, SL22, SL27; the lead's ruling). */
const MARGIN = 16;

export function Suggest(p: { b: Books; c: Customer | null }): JSX.Element | null {
  const x = cur.value, b = p.b, c = p.c, box = useRef<HTMLDivElement>(null), [fit, setFit] = useState(3);
  const newest = x && x.lines.length ? x.lines[x.lines.length - 1] : null;
  const w = newest ? oftenWith(b, c ? c.id : null, { itemId: newest.itemId, variantIdx: newest.variantIdx }, new Set(x ? x.lines.map(itemKey) : []), me.value ? me.value.id : '') : null;
  const key = `${x ? x.lines.map((l) => `${itemKey(l)}:${l.qty}`).join() : ''}|${w ? w.rows.length : 0}|${openId.value}|${openWarns.value}|${online.value}`;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const notice = document.querySelector('.sl-notice'), bar = notice || document.querySelector('.sl-dock');
    const limit = (bar ? bar.getBoundingClientRect().top : window.innerHeight) - MARGIN + window.scrollY;
    const kids = [...el.querySelectorAll<HTMLElement>('[data-fit]')];
    let rows = 0;
    const bottom = (k: HTMLElement) => k.getBoundingClientRect().bottom + window.scrollY;
    // Lay them all out once, then keep what ends above the line (preact keeps its own style when the state does not change, so put it back here).
    kids.forEach((k) => { k.style.display = ''; });
    for (const k of kids) if (bottom(k) <= limit) rows++;
    kids.forEach((k, i) => { k.style.display = i < rows ? '' : 'none'; });
    if (rows !== fit) setFit(rows);
  }, [key]);
  if (!w || !newest) return null;
  const name = newest.name.split(' · ')[0];
  return (
    <div ref={box} class="sl-suggest">
      {w.rows.length > 0 && fit > 0 && <OftenWithHead item={name} whose={`in ${w.mine && c ? whose(c.name).replace('’', "'") : 'your'} orders`} />}
      {w.rows.map((r, i) => (
        <div key={itemKey(r.it)} data-fit="row" style={i < fit ? undefined : { display: 'none' }}>
          <OftenWith aisle={r.it.aisle} name={r.it.name} had={r.had} of={w.of} price={r.it.price} unit={r.it.unit} onAdd={() => add(r.it, 1)} />
        </div>
      ))}
    </div>
  );
}
