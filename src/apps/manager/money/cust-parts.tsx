/* The customer page's own pieces (Customer.tsx): their promises as dots, the credit asked, one of two records that look alike. */
import type { JSX } from 'preact';
import { dayLabel } from '../../../core/time.ts';
import { money } from '../../../core/money.ts';
import { firstWord } from '../../../core/names.ts';
import { promiseLine } from '../../../core/manager/money.ts';
import type { Cust, LimitAsk, Promise_ } from '../../../core/manager/types.ts';
import { creditChip, hm, keepsWord, waited, whoSee } from '../../../core/manager/words.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { cx } from '../../../ui/util.tsx';
import type { InPlace } from '../orders/useAnswer.ts';
import { books, now } from '../shell/store.ts';

const ink = { kept: '#0F6B43', broken: '#8E2A22', open: '#16203C' } as const;

export function Dots(p: { ps: Promise_[]; today: string }): JSX.Element {
  const W = 300, x = (f: number) => 10 + f * (W - 20);
  const { dots: line, today: tx } = promiseLine(p.ps, p.today);
  return (
    <svg width="100%" height="52" viewBox={`0 0 ${W} 52`} preserveAspectRatio="xMidYMid meet" role="img"
      aria-label={line.map((d) => `${dayLabel(d.p.on)} ${d.p.state}`).join(', ')}>
      <line x1="10" y1="22" x2={W - 10} y2="22" stroke="#E6E3DD" stroke-width="2" />
      {line.map((d) => {
        // A promise still to come is named above the line, so it never sits on "today" below it.
        const ahead = d.x > tx, end = d.x > 0.93, lx = end ? W - 4 : x(d.x);
        return (
          <g key={d.p.id}>
            {d.p.state === 'kept'
              ? <><circle cx={x(d.x)} cy="22" r="7" fill={ink.kept} /><path d={`M${x(d.x) - 3} 22l2 2 4-4`} stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" /></>
              : <circle cx={x(d.x)} cy="22" r="6" fill="#fff" stroke={ink[d.p.state]} stroke-width="2.5" />}
            <text x={lx} y={ahead ? 9 : 46} text-anchor={end ? 'end' : 'middle'} font-family="IBM Plex Mono" font-size="11" font-weight="600" fill={ahead ? '#16203C' : '#6B7480'}>{dayLabel(d.p.on).split(' ').slice(1).join(' ')}</text>
          </g>
        );
      })}
      <rect x={x(tx) - 1} y="12" width="2" height="20" fill="#1C2233" />
      <text x={tx >= 1 ? x(tx) - 3 : x(tx)} y="46" text-anchor={tx >= 1 ? 'end' : 'middle'} font-family="IBM Plex Mono" font-size="11" font-weight="600" fill="#1C2233">today</text>
    </svg>
  );
}

const limitWord = (limit: number, days: number) => `Limit ${money(limit)} · ${days} days`;

export function Rec(p: { c: Cust; on: boolean; open: () => void }): JSX.Element {
  return (
    <button type="button" class="mg-mo-rec" aria-pressed={p.on} aria-label={`Keep ${p.c.name}`} onClick={p.open}>
      <span class="h"><span class={cx('mg-mo-tick', p.on && 'on')}>{p.on && <Icon name="check" size={12} stroke={3} />}</span><b>{p.c.name}</b></span>
      <span class="mono m">{p.c.phone}</span>
      <span class="r"><span class="mono m">{p.c.orders === 1 ? '1 order' : `${p.c.orders} orders`}</span><b class="mono v">{p.c.owes < 0 ? `deposit ${money(-p.c.owes)}` : money(p.c.owes)}</b></span>
    </button>
  );
}

export function Asked(p: { a: LimitAsk; c: Cust; spot: InPlace }): JSX.Element | null {
  const b = books.value!;
  const who = b.team.find((x) => x.id === p.a.askerId) || null, seller = b.team.find((x) => x.id === p.c.sellers[0]) || null;
  const told = [who, seller].filter((x, i, l) => x && l.indexOf(x) === i).map((x) => firstWord(x!.name));
  const word = limitWord(p.a.amount, p.a.days);
  const why = p.a.why ? p.a.why.charAt(0).toLowerCase() + p.a.why.slice(1) : '';
  return (
    <div class="mg-mo-ask">
      <div class="mg-mo-ask-h">
        {who && <Avatar initials={who.initials} tint={who.tint} size={36} />}
        <span class="n"><b>{`From ${who ? firstWord(who.name) : ''} · Credit asked`}</b><span class="mono">{[hm(p.a.at), why].filter(Boolean).join(' · ')}</span></span>
        <span class="mg-mo-chip">{waited(p.a.at, now.value)}</span>
      </div>
      <div class="mg-mo-ask-to">
        <span class="mono">{p.c.limit ? money(p.c.limit) : creditChip('nolimit', 0)}</span><Icon name="chevron-right" size={16} stroke={2.2} />
        <b class="mono">{`${money(p.a.amount)} · ${p.a.days} days`}</b>
      </div>
      <div class="mg-mo-ask-a">
        <button type="button" class="mg-mo-pill navy" onClick={() => p.spot.go(word, 'limitAsk', [p.a.askId, true, { limit: p.a.amount, days: p.a.days }], p.a.key)}>{word}</button>
        <button type="button" class="mg-mo-pill" onClick={() => p.spot.go(keepsWord(p.c.limit), 'limitAsk', [p.a.askId, false, null], p.a.key)}>{keepsWord(p.c.limit)}</button>
      </div>
      <div class="mg-mo-ask-who"><Icon name="bell" size={14} stroke={2} /><span>{whoSee(told)} <b>{word}</b></span></div>
    </div>
  );
}
