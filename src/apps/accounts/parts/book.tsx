/*
 * The Cash book's own parts (Cash p1, p4). Rows from core/accounts/book.ts bookRows, the week and the bars from hand.ts.
 *
 *   <Days days={dayPage(b, today, 0).days} on={day} onPick={…} onEarlier={…} />      cash/parts.tsx Strip turns its pages
 *   <HourBars hours={hours(b, day)} />             short enough that three lines show under it (round 4)
 *   <BookRow row={r} members={b.members} customers={b.customers} me={b.me.id} open={…} onTap={…} />
 */
import type { JSX } from 'preact';
import type { BookRowView } from '../../../core/accounts/book.ts';
import type { DayMark, HourBar } from '../../../core/accounts/hand.ts';
import { ACCOUNT_WORD } from '../../../core/accounts/types.ts';
import { initials } from '../../../core/names.ts';
import { dayLabel } from '../../../core/time.ts';
import type { Day } from '../../../core/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { LINE_ICON, Mark, Tile } from './glyph.tsx';
import type { People } from './hand.tsx';
import { pad } from './when.ts';

const MARK_WORD: Record<DayMark, string> = { closed: 'Closed', open: 'Not closed', now: 'today', none: 'nothing' };
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function Days(p: { days: { day: Day; mark: DayMark }[]; on: Day; onPick: (d: Day) => void; onEarlier?: () => void; onLater?: () => void }): JSX.Element {
  const step = (word: string, icon: 'back' | 'chevron-right', on?: () => void) => on && <button type="button" class="ax-day step" aria-label={word} onClick={on}><Mark name={icon} size={20} /></button>;
  return (
    <div class="ax-days">
      {step('Earlier days', 'back', p.onEarlier)}
      {p.days.map(({ day, mark }) => (
        <button key={day} type="button" class={cx('ax-day', day === p.on && 'on')} aria-pressed={day === p.on} disabled={mark === 'none'} aria-label={`${dayLabel(day)}, ${MARK_WORD[mark]}`} onClick={() => p.onPick(day)}>
          <span>{DOW[new Date(day + 'T00:00:00Z').getUTCDay()]}</span><b class="mono">{Number(day.slice(8))}</b>
          <i class={mark}>{mark === 'closed' && <Mark name="check" size={12} stroke={3} />}</i>
        </button>
      ))}
      {step('Later days', 'chevron-right', p.onLater)}
    </div>
  );
}

export function HourBars(p: { hours: HourBar[] }): JSX.Element {
  const top = Math.max(1, ...p.hours.map((h) => Math.max(h.in, h.out))), px = (v: number) => (v ? `${Math.max(4, Math.round((v / top) * 36))}px` : '0');
  const sum = (k: 'in' | 'out') => p.hours.reduce((s, h) => s + h[k], 0);
  return (
    <div role="img" aria-label={`In ${fig(sum('in'))}, out ${fig(sum('out'))}, by hour`} class="ax-hours">
      {p.hours.map((h) => <span key={h.hour}><i class="in"><b style={{ height: px(h.in) }} /></i><i class="out"><b style={{ height: px(h.out) }} /></i><small class="mono">{h.hour % 4 === 0 ? String(h.hour).padStart(2, '0') : ''}</small></span>)}
    </div>
  );
}

export interface BookRowProps { row: BookRowView; members: People; me: string; onTap?: () => void; open?: boolean }

/** Time, what, who took it when it was not the person signed in, and the amount over its account. A move is one row. */
export function BookRow(p: BookRowProps): JSX.Element {
  const { row } = p, move = row.kind === 'move', person = row.kind === 'cust' || row.kind === 'agent';
  const by = row.by && row.by !== p.me ? p.members.find((m) => m.id === row.by) : null;
  const body = (
    <>
      <Tile size={36} tone={move ? 'blue' : row.amount > 0 ? 'good' : 'plain'} {...(person ? { letters: initials(row.who) } : { what: LINE_ICON[row.kind] })} />
      <span class="ax-row-t"><b>{row.who}</b><small class="mono">{pad(row.at)}{row.sub && ` · ${row.sub}`}</small></span>
      {by && <Avatar initials={by.initials} tint={by.tint} size={28} font={12} />}
      <span class="ax-row-v"><b class={cx('mono', move ? 'move' : row.amount > 0 && 'good')}>{fig(row.amount, false, !move)}</b><small>{move ? 'Moved' : ACCOUNT_WORD[row.account]}</small></span>
      {p.open != null && <Mark name={p.open ? 'chevron-up' : 'chevron-down'} size={16} />}
    </>
  );
  return p.onTap ? <button type="button" class="ax-row" aria-expanded={p.open} onClick={p.onTap}>{body}</button> : <div class="ax-row">{body}</div>;
}
