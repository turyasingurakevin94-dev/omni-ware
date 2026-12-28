/*
 * Today's navy hero (Today p1, p2, p4): the greeting, the date and Live, the face (opens You); In hand with the day's
 * in and out beside it (not when the steps are drawn under it), and where the money is.
 */
import type { JSX } from 'preact';
import { dayMoney, handOn, sumOf } from '../../../core/accounts/hand.ts';
import type { AccountsBooks } from '../../../core/accounts/types.ts';
import { firstWord } from '../../../core/names.ts';
import { dayLabel, dayOf, greeting } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { InHand } from '../parts/hand.tsx';
import { nav } from '../shell/nav.ts';

export function Hero(p: { b: AccountsBooks; now: number; offline: boolean; waiting: number; moves: boolean }): JSX.Element {
  const { b, now } = p, today = dayOf(now), h = handOn(b, today), m = dayMoney(b, today), i = sumOf(m.in), o = sumOf(m.out);
  return (
    <header class="ow-a-today-hero">
      <div class="ow-a-today-hi">
        <span>
          <h1>{`${greeting(now)}, ${firstWord(b.me.name)}`}</h1>
          <span class="d">{dayLabel(now)}<i class={cx('live', (p.offline || p.waiting > 0) && 'off')}>{p.offline ? 'No signal' : p.waiting ? `${p.waiting} not sent yet` : 'Live'}</i></span>
        </span>
        <button type="button" class="me" aria-label={`${firstWord(b.me.name)}, your page`} onClick={() => nav.push('today/you')}>{b.me.initials}</button>
      </div>
      <div class="ow-a-today-in">
        <div class="k"><span>In hand</span>{p.moves && <span class="mono">{i > 0 && <b>{`${fig(i, false, true)} in`}</b>}{o > 0 && <em>{`${fig(-o)} out`}</em>}</span>}</div>
        <div class="v mono"><small>UGX</small><strong>{fig(h.total)}</strong></div>
      </div>
      <InHand hand={h} members={b.members} today={today} onTrip={(id) => nav.push('today/trip', { trip: id })} />
    </header>
  );
}
