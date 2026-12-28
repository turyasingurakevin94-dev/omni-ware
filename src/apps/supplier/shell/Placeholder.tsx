/*
 * A route's stand-in until its area builds it: the id, its boards, a way back; on a tab, the figures the core works
 * out, to check against the canvas's day.py before the tab is built.
 */
import type { JSX } from 'preact';
import { money } from '../../../core/money.ts';
import { askDrafts, askGo, askTotal, badges, priceCounts, priceDrafts, pricesGo } from '../../../core/supplier/rules.ts';
import type { SupplierDay } from '../../../core/supplier/types.ts';
import type { ScreenDef } from '../../../ui/stack.ts';
import { nav, stack } from './nav.ts';
import type { Route } from './routes.ts';
import { day } from './store.ts';

const FIGURES: Record<string, (d: SupplierDay) => string[]> = {
  today: (d) => [`Asked of you ${badges(d).today} · waiting ${d.waiting.length} · done ${d.done.length}`, ...(d.ask ? [`${askGo(d.ask, askDrafts(d.ask)).words} · ${money(askTotal(d.ask))}`] : [])],
  prices: (d) => { const c = priceCounts(d); return [`${c.all} prices · have ${c.have} · out ${c.out}`, ...(d.priceAsk ? [pricesGo(d.priceAsk, priceDrafts(d.priceAsk)).words] : [])]; },
  money: (d) => [`Owed ${money(d.owed.total)} · late ${money(d.owed.late)}`],
};

export function placeholder(r: Route): ScreenDef {
  return {
    view: ({ params }): JSX.Element => {
      const shown = Object.entries(params).filter(([, v]) => v != null).map(([k, v]) => `${k}: ${v}`).join(' · '), d = day.value;
      return (
        <main class={r.kind === 'sheet' ? 'su-ph sheet' : 'su-ph'}>
          <div class="ow-todo" data-route={r.id}>
            <b>{r.id}</b><span>{`Built next by the ${r.area} area, to the canvas`}</span><code>{r.boards}</code>
            {shown && <code>{shown}</code>}
            {d && FIGURES[r.id] && FIGURES[r.id](d).map((l) => <code key={l}>{l}</code>)}
            {stack.value.length > 1 && <button type="button" onClick={() => nav.back()}>Back</button>}
          </div>
        </main>
      );
    },
  };
}
