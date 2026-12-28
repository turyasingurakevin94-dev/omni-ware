/*
 * You (board You): a sheet over Today, in the shape of the Agent's, Sales' and the Store's. Who is signed in, the last six
 * working days' closes, what was done today, whether this phone hears pushes and has anything not sent yet, and Sign out.
 * Sign out waits while money is still on this phone: it would not be in the books until the same person signs in here again.
 */
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { gapWord } from '../../../core/accounts/count.ts';
import { dayMoney, lastDays, notClosed, sumOf, type DayMark } from '../../../core/accounts/hand.ts';
import { doneToday } from '../../../core/accounts/needs.ts';
import type { AccountsBooks } from '../../../core/accounts/types.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import type { Day, UGX } from '../../../core/types.ts';
import { fig } from '../../../ui/Money.tsx';
import { useDragClose } from '../../../ui/sheet.tsx';
import { cx } from '../../../ui/util.tsx';
import { closedBefore, closedDay } from '../cash/rules.ts';
import { Mark, Tile, type MarkName } from '../parts/glyph.tsx';
import { pad } from '../parts/when.ts';
import { nav } from '../shell/nav.ts';
import { books, kept, now, online, pushes, session, signOut } from '../shell/store.ts';
import { Pill } from './parts.tsx';
import './you.css';

const R = 34, ROUND = 2 * Math.PI * R;

/** The face in a ring: how many of the days shown are closed. */
function Ring(p: { share: number; warn: boolean; letters: string }): JSX.Element {
  return (
    <span class={cx('ow-a-you-ring', p.warn && 'warn')} aria-hidden="true">
      <svg width="76" height="76" viewBox="0 0 76 76" fill="none"><circle cx="38" cy="38" r={R} />{p.share > 0 && <circle class="on" cx="38" cy="38" r={R} stroke-dasharray={`${(ROUND * p.share).toFixed(1)} ${ROUND.toFixed(1)}`} transform="rotate(-90 38 38)" />}</svg>
      <b>{p.letters}</b>
    </span>
  );
}

const Fig = (p: { icon: MarkName; word: string; value: string; under: string; good?: boolean }): JSX.Element => (
  <span><small><Mark name={p.icon} size={13} />{p.word}</small><b class={cx('mono', p.good && 'good')}>{p.value}</b><i class="mono">{p.under}</i></span>
);

/** One day: agreed, over or short, not closed, no money that day, or today. */
function DayTile(p: { day: Day; mark: DayMark; gap: UGX }): JSX.Element {
  const [name, num] = dayLabel(p.day).split(' '), { mark, gap } = p;
  const [tone, icon, word, said]: [string, MarkName | null, string, string] = mark === 'closed' ? (gap ? ['warn', 'scale', fig(gap, Math.abs(gap) >= 1e4, true), gapWord(gap)] : ['good', 'check', 'Agrees', 'agrees'])
    : mark === 'now' ? ['', null, 'Today', 'today, not closed yet'] : mark === 'open' ? ['warn', 'warning', '–', 'not closed'] : ['none', null, '–', 'no money'];
  return (
    <span class={cx('ow-a-you-day', tone)} role="img" aria-label={`${name} ${num}, ${said}`}>
      <small>{name}</small><i>{icon ? <Mark name={icon} size={18} stroke={icon === 'check' ? 2.6 : 2} /> : mark === 'now' && <u />}</i><b class="mono">{num}</b><em>{word}</em>
    </span>
  );
}

function Closes(p: { b: AccountsBooks; days: { day: Day; mark: DayMark }[]; left: Day[]; today: Day }): JSX.Element {
  const { b, today } = p, last = closedDay(b, today) || closedBefore(b, today), miss = p.left[0];
  return (
    <section class="ow-a-you-card">
      <header><h2>Daily close</h2>{(last || miss) && <span>Last 6 days</span>}</header>
      {(last || miss) && <div class="ow-a-you-days">{p.days.map((d) => <DayTile key={d.day} day={d.day} mark={d.mark} gap={closedDay(b, d.day)?.gapAll || 0} />)}</div>}
      {miss ? (
        <div class="ow-a-you-last"><Tile what="warning" tone="warn" size={36} /><span class="t"><b>{dayLabel(miss)}</b><em>Not closed</em></span><Pill on={() => nav.push('cash/close', { day: miss })}>Count</Pill></div>
      ) : last ? (
        <button type="button" class="ow-a-you-last" aria-label={`Open ${dayLabel(last.day)}, closed`} onClick={() => nav.push('cash/closed', { day: last.day, again: true })}>
          <Tile what="lock" tone="good" size={36} /><span class="t"><b>{dayLabel(last.day)}</b><small class="mono">Closed {pad(last.at)}</small></span>
          <span class="v"><b class="mono">{fig(last.total)}</b><em class={cx(!last.gapAll && 'good')}>{gapWord(last.gapAll)}</em></span><Mark name="chevron-right" size={16} />
        </button>
      ) : <div class="ow-a-you-last first"><Tile what="calendar" tone="blue" size={36} /><span class="t"><b>No day closed yet</b><small class="mono">the first one shows here</small></span></div>}
    </section>
  );
}

const Half = (p: { icon: MarkName; warn: boolean; plain?: boolean; chip: JSX.Element; title: string; sub: string }): JSX.Element => (
  <section class="ow-a-you-card half"><span class="top"><Tile what={p.icon} tone={p.warn ? 'warn' : p.plain ? 'plain' : 'good'} size={36} />{p.chip}</span><b>{p.title}</b><small>{p.sub}</small></section>
);

/** Sign out, small and last. Locked while a write waits on this phone. */
function Out(p: { name: string; waits: number }): JSX.Element {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle'), busy = state === 'busy';
  const go = () => { setState('busy'); signOut().catch(() => setState('failed')); };
  return (
    <>
      {state === 'failed' && <div role="alert" class="ow-a-you-no"><Mark name="warning" size={20} /><span><b>Not signed out</b><small>You are still signed in</small></span></div>}
      <footer class="ow-a-you-foot">
        <span><small>Signed in as</small><b>{p.name}</b></span>
        <button type="button" class={cx(busy && 'busy')} disabled={busy || p.waits > 0} onClick={go}>
          {busy ? <><span class="ow-spin" />Signing out</> : p.waits ? <><Mark name="lock" size={17} />{`Send ${p.waits} first`}</> : <><Mark name="sign-out" size={18} />{state === 'failed' ? 'Try again' : 'Sign out'}</>}
        </button>
      </footer>
    </>
  );
}

export function You(): JSX.Element | null {
  const box = useRef<HTMLDivElement>(null), scrim = useRef<HTMLDivElement>(null), close = () => nav.back(), b = books.value, ses = session.value;
  useDragClose(box, close, scrim);
  if (!b) return null;
  const t = now.value, today = dayOf(t), days = lastDays(b, today), shut = days.filter((d) => d.mark === 'closed').length, left = notClosed(b, today);
  const behind = Math.max(left.length, days.filter((d) => d.mark === 'open').length), done = doneToday(b, t), m = dayMoney(b, today), into = sumOf(m.in), out = sumOf(m.out);
  const waits = kept.value.length, on = pushes.value;
  return (
    <div class="ow-sheet-layer">
      <div ref={scrim} class="ow-scrim" aria-hidden="true" onClick={close} />
      <div ref={box} class="ow-sheet ow-a-you" role="dialog" aria-modal="true" aria-label="You">
        <header class="ow-a-you-head">
          <span aria-hidden="true" class="grab" />
          <div class="who">
            <Ring share={shut / days.length} warn={behind > 0} letters={b.me.initials} />
            <span class="t"><h1>{b.me.name}</h1><small>{`Accounts · ${ses ? ses.shopName : b.shop.name}`}</small>
              <em class={cx(behind > 0 ? 'warn' : !shut && 'none')}><Mark name={behind ? 'warning' : shut ? 'check' : 'calendar'} size={13} stroke={2.4} />{!behind && !shut ? 'No day closed yet' : behind ? `${behind} ${behind === 1 ? 'day' : 'days'} not closed` : `${shut} of ${days.length} days closed`}</em></span>
            <button type="button" class="x" aria-label="Close" onClick={close}><Mark name="close" size={18} /></button>
          </div>
          <div class="figs">
            <Fig icon="check" word="Done today" value={String(done.length)} under={done.length ? `last ${pad(done[0].at)}` : 'none yet'} />
            <Fig icon="arrow-down" word="In" value={fig(into, true, true)} under="today" good={into > 0} />
            <Fig icon="arrow-up" word="Out" value={fig(0 - out, true)} under="today" />
          </div>
        </header>
        <div class="ow-a-you-body">
          <Closes b={b} days={days} left={left} today={today} />
          <div class="ow-a-you-halves">
            <Half icon="bell" warn={!on} chip={<span class={cx('ax-chip', on ? 'good' : 'warn')}>{on ? <><Mark name="check" size={13} />On</> : 'Off'}</span>} title="Alerts" sub={on ? 'Payments, asks, cash' : 'Only in the phone app'} />
            <Half icon="mobile" warn={waits > 0} plain chip={waits ? <span class="ax-chip warn"><Mark name="clock" size={13} />{waits}</span> : <span class="ax-chip good"><Mark name="check" size={13} />Saved</span>} title="This phone" sub={waits ? `${waits} not sent yet` : online.value ? 'Everything is sent' : 'No signal · all sent'} />
          </div>
          <Out name={b.me.name} waits={waits} />
        </div>
      </div>
    </div>
  );
}
