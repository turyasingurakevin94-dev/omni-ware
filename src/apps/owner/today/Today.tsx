/*
 * Today (Today.png phones 1 to 4, and No signal): is the money right, are orders moving, is anything unusual, before any
 * tap. Then at most three worth a look, each with its one step; what is on the move, or in a quiet moment the month by
 * seller; and who decided how many. It counts what happened, never what waits.
 */
import type { JSX } from 'preact';
import { actsOn, byPerson, decided, decidedSays, freshActs, hm, lookDay, looksWith, meOf, moneySays, openOrders, ordersSay, ring, shares, stages, stuckOrders, TOP, worthALook } from '../../../core/owner/rules.ts';
import type { OwnerBooks } from '../../../core/owner/types.ts';
import { money } from '../../../core/money.ts';
import { roleName } from '../../../core/supabase/rows.ts';
import { dayOf, greeting, monthName } from '../../../core/time.ts';
import type { Stage } from '../../../core/types.ts';
import { cx } from '../../../ui/util.tsx';
import { Bar, Card, EvenPace, Sec } from '../parts/bits.tsx';
import { Face, Mark, type MarkName } from '../parts/glyph.tsx';
import { Goal, Hero, Verdicts } from '../parts/hero.tsx';
import { justNow, Looks, OpenDayCard, StuckCard } from '../parts/row.tsx';
import { Band, Empty, ShopBands } from '../parts/say.tsx';
import { nav } from '../shell/nav.ts';
import { asOf, books, now, online } from '../shell/store.ts';
import { faces, lookCount, quiet } from './rules.ts';
import './today.css';

export const STAGE_ICON: Record<Stage, MarkName> = { checking: 'search', buying: 'tag', packing: 'box', road: 'truck', delivered: 'check' };

function OnTheMove(p: { b: OwnerBooks }): JSX.Element {
  const late = new Set(stuckOrders(p.b, now.value).map((x) => x.o.stage));
  return (
    <>
      <Sec title="On the move" right={`${openOrders(p.b).length} open`} />
      <div class="ow-u-today-move">
        {stages(p.b).map((s) => <div key={s.stage} class={cx(late.has(s.stage) && 'late')}><b class="mono"><Mark name={STAGE_ICON[s.stage]} size={15} />{s.n}</b><small>{s.word}</small>{late.has(s.stage) && <i role="img" aria-label="Stuck" />}</div>)}
      </div>
    </>
  );
}

/** Each seller against their own goal, with today's even pace across it. */
function Sales(p: { b: OwnerBooks }): JSX.Element {
  const t = now.value, pace = ring(p.b, t).pace;
  return (
    <>
      <div class="own-sec"><h2>{`Sales · ${monthName(dayOf(t))}`}</h2><EvenPace /></div>
      <Card class="ow-u-today-sellers">
        {shares(p.b).people.map((s, i) => <div key={s.person ? s.person.id : i}><Face who={s.person} size={28} /><span><b>{s.person ? s.person.first : 'Someone'}<em class="mono">{s.goal ? `${Math.round(s.pct * 100)}%` : money(s.sold)}</em></b><Bar parts={[[s.pct, 'navy']]} tick={s.goal ? pace : undefined} /></span></div>)}
      </Card>
    </>
  );
}

function Deciders(p: { b: OwnerBooks }): JSX.Element | null {
  const f = faces(byPerson(p.b, decided(actsOn(p.b, dayOf(now.value)))));
  if (!f.shown.length) return null;
  return (
    <button type="button" class="ow-u-today-by" onClick={() => nav.tab('log')}>
      <b>Decided</b>{f.shown.map((x) => <span key={x.id} class="mono" aria-label={`${x.name} ${x.n}`}><Face who={x.id === '' ? null : x.person || { initials: x.name.slice(0, 2).toUpperCase(), tint: 'n' }} size={26} />{x.n}</span>)}{f.rest > 0 && <span class="mono">{`+${f.rest}`}</span>}<Mark name="chev" size={18} />
    </button>
  );
}

export function Today(): JSX.Element {
  const b = books.value, t = now.value;
  if (!b) return <main><Hero title={greeting(t)}><Verdicts items={['Money', 'Orders', 'Decided'].map((name) => ({ name, word: '–', sub: '–', tone: 'none' as const, on: () => undefined }))} /></Hero><div class="own-page"><ShopBands /></div></main>;
  const me = meOf(b), all = worthALook(b, t), first = all.filter((x) => x.kind !== 'act'), d = decidedSays(b, t), acts = looksWith(freshActs(b, t), justNow());
  const calm = quiet(all) && !justNow(), more = all.length > TOP, off = !online.value && asOf.value != null;
  const toLog = () => { const day = lookDay(b, t); nav.tab('log'); nav.replace('log', day === dayOf(t) ? {} : { day }); };
  return (
    <main>
      <Hero title={`${greeting(t)}${me && me.name !== roleName('owner') ? `, ${me.first}` : ''}`}>
        <Goal />
        <Verdicts items={[{ name: 'Money', ...moneySays(b, t), on: () => nav.push('today/money') }, { name: 'Orders', ...ordersSay(b, t), on: () => nav.push('today/orders') }, { name: 'Decided', ...d, on: toLog }]} />
      </Hero>
      <div class={cx('own-page ow-u-today', calm && 'calm')}>
        {/* The pill beside the date says No signal already. */}
        {off ? <Band tone="warn" title={`As of ${hm(asOf.value as number)}`} /> : <ShopBands />}
        {!all.length && !acts.length ? <Empty icon="check" title="All as usual" sub={`${d.n} decided`} />
          : off ? null : more ? <Sec title="Worth a look" right={all.length} label={`${all.length} worth a look, open`} on={() => (first.length > TOP ? nav.push('today/orders') : toLog())} /> : <Sec title="Worth a look" right={lookCount(all)} />}
        {first.slice(0, TOP).map((x) => (x.kind === 'day' ? <OpenDayCard key="day" look={x} /> : x.kind === 'order' ? <StuckCard key={x.o.id} look={x} /> : null))}
        <Looks acts={acts} most={Math.max(0, TOP - first.length)} />
        {calm && b.sales.sellers.length ? <Sales b={b} /> : b.orders.length ? <OnTheMove b={b} /> : null}
        <Deciders b={b} />
      </div>
    </main>
  );
}
