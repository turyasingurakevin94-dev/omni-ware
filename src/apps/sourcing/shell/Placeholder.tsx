/*
 * A route's stand-in until its area builds it to the canvas: the id, its boards, and a way back
 * (a sheet route drawn as a sheet over the dimmed page under it).
 * On Today it also shows what the core works out for the day (the figures the real Today will draw),
 * so the foundation can be checked against BRIEF.md before the tab is built.
 */
import type { JSX } from 'preact';
import { cleanUp, listedThisWeek, needsYou, tiles, waitingOn, STAGE_WORD } from '../../../core/sourcing/rules.ts';
import { share } from '../../../core/sourcing/prices.ts';
import type { ScreenDef } from '../../../ui/stack.ts';
import { nav, stack } from './nav.ts';
import type { Route } from './routes.ts';
import { books, now } from './store.ts';

function DayFigures(): JSX.Element | null {
  const b = books.value, t = now.value;
  if (!b) return null;
  const s = share(b, t);
  return (
    <code class="sx-ph-day">
      {`${listedThisWeek(b, t).length} listed this week · Today’s prices ${s.done} of ${s.perDay}`}<br />
      {tiles(b, t).map((x) => `${STAGE_WORD[x.stage]} ${x.count}${x.need ? ` (${x.need})` : ''}`).join(' · ')}<br />
      {`Needs you ${needsYou(b, t).length} · Clean-up ${cleanUp(b).length} · Waiting on others ${waitingOn(b, t).length}`}
    </code>
  );
}

export function placeholder(r: Route): ScreenDef {
  return {
    view: ({ params }): JSX.Element => {
      const shown = Object.entries(params).filter(([, v]) => v != null).map(([k, v]) => `${k}: ${v}`).join(' · ');
      return (
        <main class={r.kind === 'sheet' ? 'sx-ph sx-ph-sheet' : 'sx-ph'}>
          <div class="ow-todo" data-route={r.id}>
            <b>{r.id}</b>
            <span>{`Built next by the ${r.area} area, to the canvas`}</span>
            <code>{r.boards}</code>
            {shown && <code>{shown}</code>}
            {r.id === 'today' && <DayFigures />}
            {stack.value.length > 1 && <button type="button" onClick={() => nav.back()}>Back</button>}
          </div>
        </main>
      );
    },
  };
}
