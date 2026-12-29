/* What two or more Cash screens draw: the hero of a day, a small card with a mark, the closed day's card, the way between days. */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { gapWord } from '../../../core/accounts/count.ts';
import { dayMoney, dayPage, isClosed, notClosed, pageOf, sumOf } from '../../../core/accounts/hand.ts';
import type { AccountsBooks } from '../../../core/accounts/types.ts';
import { firstWord } from '../../../core/names.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import type { Day } from '../../../core/types.ts';
import { isDataError } from '../../../core/datasource.ts';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { Days } from '../parts/book.tsx';
import { Mark, Tile, type MarkName, type TileTone } from '../parts/glyph.tsx';
import { nav } from '../shell/nav.ts';
import { now } from '../shell/store.ts';
import { pad } from '../parts/when.ts';
import { type ClosedDay } from './rules.ts';
import './cash.css';

/** "5,000 short"; two accounts off that cancel out: "10,000 apart" (as count.ts countOf words it). */
export const closedWord = (c: ClosedDay): string => (c.apart > 0 && c.gapAll === 0 ? `${fig(c.apart)} apart` : gapWord(c.gapAll));

/** Why a slide did not go, in one short line. */
export function whyNot(e: unknown, none: string): string {
  return isDataError(e) && (e.kind === 'refused' || e.message === 'Needs signal') ? e.message : none;
}

export const hint = (): void => { toast.show('Slide the red button across', { kind: 'warn' }); };

export const ownerName = (b: AccountsBooks): string => { const m = b.members.find((x) => x.role === 'owner'); return m ? firstWord(m.name) : 'The owner'; };

/** The days strip's tap, from any Cash page: a closed day (to open again), a day not closed (its count),
 * or a day's book: today's, or an old day nobody ever closed, to read. */
export function pickDay(b: AccountsBooks, d: Day, from: 'book' | 'page'): void {
  const today = dayOf(now.value), go = from === 'book' ? nav.push : nav.replace;
  if (isClosed(b, d)) go('cash/closed', { day: d });
  else if (d !== today && notClosed(b, today).includes(d)) go('cash/close', { day: d });
  else if (from === 'book') nav.replace('cash', { day: d });
  else { nav.tab('cash'); nav.replace('cash', { day: d }); }
}

/** The days, and the way to earlier ones. It opens on the page its day is on. */
export function Strip(p: { b: AccountsBooks; day: Day; onPick: (d: Day) => void }): JSX.Element {
  const today = dayOf(now.value), [page, setPage] = useState(() => pageOf(p.b, today, p.day)), v = dayPage(p.b, today, page);
  useEffect(() => { setPage(pageOf(p.b, today, p.day)); }, [p.day]);
  return <Days days={v.days} on={p.day} onPick={p.onPick} onEarlier={v.earlier ? () => setPage(page + 1) : undefined} onLater={page > 0 ? () => setPage(page - 1) : undefined} />;
}

/** The hero of one day (Cash p4): back, the day, its state, the week, what came in and went out. */
export function DayHero(p: { b: AccountsBooks; day: Day; chip: ComponentChildren }): JSX.Element {
  const m = dayMoney(p.b, p.day);
  return (
    <header class="ow-a-cash-hero">
      <div class="ow-a-cash-strip">
        <button type="button" class="ow-a-cash-round" aria-label="Back" onClick={nav.back}><Icon name="back" size={20} stroke={2} /></button>
        <h1>{dayLabel(p.day)}</h1>{p.chip}
      </div>
      <Strip b={p.b} day={p.day} onPick={(d) => { if (d !== p.day) pickDay(p.b, d, 'page'); }} />
      <div class="ow-a-cash-inout">
        <span>In <b class="mono mint">{fig(sumOf(m.in), false, true)}</b></span><span>Out <b class="mono">{fig(0 - sumOf(m.out))}</b></span>
      </div>
    </header>
  );
}

/** One card that says how things stand: a mark, a line, a mono line, and what to do. */
export function SayCard(p: { icon: MarkName; tone?: TileTone; title: string; sub: string; on?: () => void; act?: ComponentChildren }): JSX.Element {
  const body = <><Tile what={p.icon} tone={p.tone || 'good'} size={44} /><span class="ow-a-cash-say"><b>{p.title}</b><small class="mono">{p.sub}</small></span>{p.act}{p.on && <Mark name="chevron-right" size={16} />}</>;
  return p.on ? <button type="button" class="ow-a-cash-card ow-a-cash-saycard" onClick={p.on}>{body}</button> : <div class="ow-a-cash-card ow-a-cash-saycard">{body}</div>;
}

/** A closed day on one row: locked, what was counted, how it agreed. */
export function ClosedCard(p: { c: ClosedDay; on: () => void }): JSX.Element {
  const { c } = p;
  return (
    <button type="button" class="ow-a-cash-card ow-a-cash-closedcard" onClick={p.on}>
      <Tile what="lock" tone="good" />
      <span class="ow-a-cash-say"><b>{dayLabel(c.day)}</b><small class="mono">Closed {pad(c.at)}</small></span>
      <span class="ow-a-cash-sum"><b class="mono">{fig(c.total)}</b><small class={cx(c.apart > 0 && 'warn')}>{closedWord(c)}</small></span>
      <Mark name="chevron-right" size={16} />
    </button>
  );
}

/** An action on a row (kit pill): navy, line-off, sending. */
export function Pill(p: { on?: () => void; icon?: MarkName; ghost?: boolean; off?: boolean; label?: string; children: ComponentChildren }): JSX.Element {
  return <button type="button" class={cx('ow-a-cash-pill', p.ghost && 'ghost')} disabled={p.off} aria-label={p.label} onClick={p.on}>{p.icon && <Mark name={p.icon} size={16} />}{p.children}</button>;
}
