/*
 * A route's stand-in until its area builds it to the canvas: the id, its boards, and a way back (a sheet route
 * drawn as a sheet over the dimmed page under it). A tab's root also shows what the core works out for it, so
 * the foundation can be checked against day.py before the tab is built.
 */
import type { JSX } from 'preact';
import { countOf } from '../../../core/accounts/count.ts';
import { dayMoney, handOn, sumOf } from '../../../core/accounts/hand.ts';
import { doneToday, needsYou } from '../../../core/accounts/needs.ts';
import { owedTotal, owers } from '../../../core/accounts/owed.ts';
import { toPay } from '../../../core/accounts/pay.ts';
import type { AccountsBooks } from '../../../core/accounts/types.ts';
import { money } from '../../../core/money.ts';
import { dayOf } from '../../../core/time.ts';
import type { Ms } from '../../../core/types.ts';
import type { ScreenDef } from '../../../ui/stack.ts';
import { nav, stack } from './nav.ts';
import type { Route } from './routes.ts';
import { books, now } from './store.ts';

const FIGURES: Record<string, (b: AccountsBooks, t: Ms) => string[]> = {
  today: (b, t) => {
    const h = handOn(b, dayOf(t));
    return [`In hand ${money(h.total)}`, `Cash ${money(h.split.cash)} · Mobile ${money(h.split.momo)} · Bank ${money(h.split.bank)}${h.out ? ` · With Denis ${money(h.out)}` : ''}`, `Needs you ${needsYou(b, t).length} · Done today ${doneToday(b, t).length}`];
  },
  owed: (b, t) => { const w = owers(b, t); return [`${w.length} owe ${money(owedTotal(w))}`]; },
  bills: (b, t) => { const p = toPay(b, dayOf(t)); return [`To pay ${money(p.total)} · today ${money(p.dueTotal)} · short ${money(p.short)}`]; },
  cash: (b, t) => { const m = dayMoney(b, dayOf(t)); return [`In ${money(sumOf(m.in))} · Out ${money(sumOf(m.out))}`, `Counted ${countOf(b, dayOf(t), {}).done} of 3`]; },
};

export function placeholder(r: Route): ScreenDef {
  return {
    view: ({ params }): JSX.Element => {
      const shown = Object.entries(params).filter(([, v]) => v != null).map(([k, v]) => `${k}: ${v}`).join(' · ');
      const b = books.value, lines = b && FIGURES[r.id] ? FIGURES[r.id](b, now.value) : [];
      return (
        <main class={r.kind === 'sheet' ? 'ax-ph ax-ph-sheet' : 'ax-ph'}>
          <div class="ow-todo" data-route={r.id}>
            <b>{r.id}</b>
            <span>{`Built next by the ${r.area} area, to the canvas`}</span>
            <code>{r.boards}</code>
            {shown && <code>{shown}</code>}
            {lines.length > 0 && <code class="ax-ph-day">{lines.map((l) => <span key={l}>{l}<br /></span>)}</code>}
            {stack.value.length > 1 && <button type="button" onClick={() => nav.back()}>Back</button>}
          </div>
        </main>
      );
    },
  };
}
