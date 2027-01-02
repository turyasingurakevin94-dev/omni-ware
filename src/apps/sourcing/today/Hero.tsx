/*
 * Today's navy hero (board Today p1): the phone's time line is the phone's own; the greeting, the date and Live
 * (Offline, or what waits to send), the face (opens You), one figure "2 listed this week ›" (opens the week's
 * list) with the week's six days drawn beside it. Under it, Today's prices on its own line (opens today/prices).
 * And the four On the move tiles (Today, Pipeline p1): count, who asked, the red need badge; a tile opens its stage.
 */
import { DayLine } from '../../../ui/DayLine.tsx';
import type { JSX } from 'preact';
import { firstWord } from '../../../core/names.ts';
import { share } from '../../../core/sourcing/prices.ts';
import { listedThisWeek, STAGE_WORD, tiles, WORD } from '../../../core/sourcing/rules.ts';
import type { MoveStage, SourcingBooks } from '../../../core/sourcing/types.ts';
import { dayLabel, greeting } from '../../../core/time.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { STAGE_MARK } from '../parts/marks.tsx';
import { weekBars } from './rules.ts';
import './hero.css';

export function Hero(p: { b: SourcingBooks; now: number; offline: boolean; waiting: number }): JSX.Element {
  const { b, now } = p;
  const n = listedThisWeek(b, now).length, week = weekBars(b, now);
  return (
    <header class="ow-s-today-hero">
      <div class="ow-s-today-hero-top">
        <div class="ow-s-today-hero-hi">
          <span class="ow-s-today-hero-greet">{`${greeting(now)}, ${firstWord(b.me.name)}`}</span>
          <DayLine day={dayLabel(now)} say={p.offline ? 'Offline' : p.waiting ? `${p.waiting} waiting to send` : null} tone={p.offline ? 'off' : 'upd'} />
        </div>
        <button type="button" class="ow-s-today-me" aria-label={`${firstWord(b.me.name)}, your page`} onClick={() => nav.push('suppliers/you')}>{b.me.initials}</button>
      </div>
      <div class="ow-s-today-hero-fig">
        <button type="button" class="ow-s-today-hero-n" aria-label={`Listed this week: ${n}`} onClick={() => nav.push('today/stage', { stage: 'listed' })}>
          <span class="mono">{n}</span><span>{`${WORD.listedWeek} ›`}</span>
        </button>
        <span class="ow-s-today-week" aria-label={`Listed by day this week: ${week.map((d) => d.n).join(', ')}`}>
          {week.map((d) => (
            <span key={d.day} class={cx('ow-s-today-week-d', d.today && 'today')}>
              <span class="bar"><i class={cx(d.n > 0 && 'on', d.n > 0 && d.today && 'mint')} style={{ height: `${d.n ? Math.min(22, 4 + 9 * d.n) : 3}px` }} /></span>
              <span class="w">{d.day}</span>
            </span>
          ))}
        </span>
      </div>
    </header>
  );
}

/** "Today’s prices 2 of 6 ›"; at the day's share: a check, "6 of 6 · Done". A count is a number, never a bar (Kevin, 31 Dec 2026). */
export function PricesLine(p: { b: SourcingBooks; now: number }): JSX.Element {
  const s = share(p.b, p.now);
  // Suppliers' new prices to answer: this line is the one place that says so.
  const said = new Set(p.b.said.filter((x) => x.kind !== 'new').map((x) => (x.kind === 'still' ? 'still:' + x.supplierId : x.id))).size;
  // A new price to answer: not done, whatever the day's share (LINEUP So-12).
  const done = s.done >= s.perDay && !said;
  return (
    <button type="button" class={cx('ow-s-today-prices', done && 'done')} aria-label={s.perDay ? `${WORD.todaysPrices}: ${s.done} of ${s.perDay}${done ? ', done' : ''}${said ? `, ${said} new to answer` : ''}` : `${WORD.todaysPrices}: none due${said ? `, ${said} new to answer` : ''}`}
      onClick={() => nav.push('today/prices')}>
      <Icon name={done ? 'check' : 'tag'} size={16} stroke={2.2} />
      <span class="t">{WORD.todaysPrices}</span>
      <span class="mono n">{s.perDay ? `${s.done} of ${s.perDay}${done ? ' · Done' : ''}` : 'None due'}</span>
      {said > 0 && <span class="mono need" aria-hidden="true">{said}</span>}
      <span class="chev" aria-hidden="true">›</span>
    </button>
  );
}

/** The four tiles: Asked (dashed: nobody asked yet) · Looking · Found · Priced. `on` marks the open one. */
export function MoveTiles(p: { b: SourcingBooks; now: number; on?: string; go: (s: MoveStage) => void }): JSX.Element {
  return (
    <div class="ow-s-today-tiles" role="group" aria-label={WORD.onMove}>
      {tiles(p.b, p.now).map((t) => {
        const w = STAGE_WORD[t.stage];
        return (
          <button key={t.stage} type="button" aria-pressed={p.on ? p.on === t.stage : undefined}
            aria-label={`${w}: ${t.count}${t.need ? `, ${t.need} wait on you` : ''}`}
            class={cx('ow-s-today-tile', t.stage === 'asked' && 'dash', !t.count && 'zero', p.on === t.stage && 'on')} onClick={() => p.go(t.stage)}>
            <span class="n"><Icon name={STAGE_MARK[t.stage]} size={14} stroke={2} /><b class="mono">{t.count}</b></span>
            <span class="l">{w}</span>
            <span class="faces">
              {t.faces.slice(0, 3).map((f, i) => <Avatar key={`${f.kind}:${f.by}:${i}`} initials={f.initials} tint={f.tint} size={20} class="ow-s-today-face" style={i ? { marginLeft: '2px' } : undefined} />)}
            </span>
            {/* All of them wait on you: a dot; the number is already there. Only some: how many. */}
            {t.need > 0 && <span aria-hidden="true" class={cx('mono need', t.need >= t.count && 'dot')}>{t.need >= t.count ? '' : t.need}</span>}
          </button>
        );
      })}
    </div>
  );
}
