/*
 * Today (route `today`; docs/canvas/manager/Today.dc.html p1 "TODAY · 09:40"): the navy hero
 * (the month's sales invoiced against the shop's goal, ahead or behind the pace), the four
 * "On the move" tiles, what waits on the Manager (Needs.tsx) and Watch. The shell draws the bar, the red + and
 * the amber "No signal" bar.
 */
import { DayLine } from '../../../ui/DayLine.tsx';
import type { JSX } from 'preact';
import { money, short } from '../../../core/money.ts';
import { firstWord } from '../../../core/names.ts';
import { dayLabel, greeting, monthName } from '../../../core/time.ts';
import { heroGoal, stageTiles, watchTiles } from '../../../core/manager/today.ts';
import { stuck } from '../../../core/manager/watch.ts';
import type { ManagerBooks, Stage } from '../../../core/manager/types.ts';
import { hm, STAGE } from '../../../core/manager/words.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { StageTiles } from '../../../ui/StageTiles.tsx';
import { nav } from '../shell/nav.ts';
import { books, kept, now, online, waiting } from '../shell/store.ts';
import { Needs } from './Needs.tsx';
import './today.css';

/** The Manager's stages as the shared tiles name them. */
const TILE: Partial<Record<Stage, 'checking' | 'buying' | 'packing' | 'road'>> = { draft: 'checking', awaiting_goods: 'buying', preparing: 'packing', pending_delivery: 'road' };

function Hero(p: { b: ManagerBooks; at: number }): JSX.Element {
  const g = heroGoal(p.b, p.at), me = p.b.me;
  const waits = kept.value.filter((k) => k.state !== 'refused').length;
  const pct = Math.round(g.pct * 100);
  const ahead = g.ahead >= 0, none = !(g.goal > 0);
  return (
    <header class="mg-today-hero">
      <div class="mg-today-hi">
        <div>
          <h1>{`${greeting(p.at)}, ${firstWord(me.name)}`}</h1>
          <DayLine day={dayLabel(p.at)} say={waits > 0 ? `${waits} waiting to send` : online.value ? null : `Saved ${hm(p.b.at)}`} />
        </div>
        <button type="button" class="mg-today-me" aria-label={`${firstWord(me.name)}, your page`} onClick={() => nav.push('shell/you', {})}>{me.initials}</button>
      </div>
      <button type="button" class="mg-today-sold" aria-label={`Sales invoiced in ${monthName(p.at)}: ${money(g.sold)} UGX. Open the team`} onClick={() => nav.tab('team')}>
        <span class="mg-today-over"><span>{`SALES INVOICED · ${monthName(p.at).toUpperCase()} ›`}</span></span>
        <span class="mg-today-fig"><small>UGX</small> {money(g.sold)}</span>
      </button>
      <button type="button" class="mg-today-goal" onClick={() => nav.push('team/goals', {})}
        aria-label={none ? `No goal set for ${monthName(p.at)}. Set a goal` : `${pct}% of the ${money(g.goal)} goal; ${money(Math.abs(g.ahead))} ${ahead ? 'ahead of' : 'behind'} the pace. Open goals`}>
        <span class="mg-today-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, pct)}%` }} />{!none && <b style={{ left: `${Math.min(100, g.pacePct * 100).toFixed(1)}%` }} />}</span>
        <span class="mg-today-gl">
          {none ? <><span>No goal set · <b>{g.daysLeft}</b> days left</span><span class="mg-today-set">Set a goal ›</span></> : <>
            <span><b>{`${pct}%`}</b> of <b>{short(g.goal)}</b> · <b>{g.daysLeft}</b> days left ›</span>
            <span class={'mg-today-ahead' + (ahead ? '' : ' behind')}>{`${ahead ? '+' : ''}${short(Math.abs(g.ahead), 2)} ${ahead ? 'ahead' : 'behind'}`}</span>
          </>}
        </span>
      </button>
    </header>
  );
}

/** The same tiles as Sales and the Store; one opens Orders on its stage. */
function Tiles(p: { b: ManagerBooks }): JSX.Element {
  const who = (id: string) => p.b.team.find((x) => x.id === id) || null;
  return (
    <StageTiles tiles={stageTiles(p.b, waiting.value).map((t) => {
      const ppl = t.holders.map(who).filter((x): x is NonNullable<typeof x> => !!x), names = ppl.map((x) => firstWord(x.name));
      return {
        stage: TILE[t.stage] || 'checking', word: STAGE[t.stage], count: t.count, need: t.need || undefined,
        faces: ppl.slice(0, 3).map((x) => ({ initials: x.initials, tint: x.tint === 'me' ? 'n' : x.tint })), more: ppl.length > 3 ? ppl.length - 3 : undefined,
        label: `${STAGE[t.stage]}: ${t.count} ${t.count === 1 ? 'order' : 'orders'}${t.need ? `, ${t.need} ${t.need === 1 ? 'waits' : 'wait'} on you` : ''}${names.length ? `, ${names.join(' and ')} ${names.length === 1 ? 'holds' : 'hold'} them` : ''}`,
        on: () => { nav.tab('orders'); nav.replace('orders', { stage: t.stage }); },
      };
    })} />
  );
}

function Watch(p: { b: ManagerBooks; at: number }): JSX.Element | null {
  const tiles = watchTiles(p.b, p.at), late = stuck(p.b, p.at).length;
  if (!tiles.length) return null;
  return (
    <>
      <div class="mg-today-sec">
        <Icon name="eye" size={18} stroke={2} />
        <span class="t">Watch</span>
        {/* How many are stuck, not how many rows are here: five were, and "1" stood there (LINEUP Ma-29). */}
        {late > 1 && <button type="button" class="mg-today-late" onClick={() => nav.push('orders/stuck', {})}>{`${late} stuck ›`}</button>}
      </div>
      <div class="mg-today-needs">
        {tiles.map((t) => (
          <div key={t.key} class="mg-today-wrow">
            <div class="mg-today-row">
              <Avatar initials={t.staff.initials} tint={t.staff.tint === 'me' ? 'n' : t.staff.tint} size={34} />
              <span class="mg-today-rb"><span class="t">{t.what}</span><span class="s">{t.sub}</span></span>
              <button type="button" class="mg-today-nudge" aria-label={t.label} onClick={() => nav.push('team/nudge', t.order != null ? { staff: t.staff.id, order: t.order } : { staff: t.staff.id })}><span>Nudge</span></button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export function Today(): JSX.Element {
  const b = books.value;
  if (!b) return <main class="mg-today" aria-busy="true" />;
  const at = now.value;
  return (
    <main class="mg-today">
      <Hero b={b} at={at} />
      <div class="mg-today-body">
        <Tiles b={b} />
        <Needs b={b} at={at} />
        <Watch b={b} at={at} />
      </div>
    </main>
  );
}
