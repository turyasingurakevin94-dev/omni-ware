/* Another day (Log 9): one month, amber where something stood out, days ahead grey. A tap opens the Log on that day. */
import type { JSX } from 'preact';
import { decided, looks } from '../../../core/owner/rules.ts';
import { dayLabel, dayOf, monthName } from '../../../core/time.ts';
import { cx } from '../../../ui/util.tsx';
import { Round } from '../parts/bits.tsx';
import { Mark } from '../parts/glyph.tsx';
import { Strip } from '../parts/hero.tsx';
import { Paper } from '../parts/step.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, dayActs, now } from '../shell/store.ts';
import { DaysBand, useDays, useKept } from './bits.tsx';
import { firstOf, lastOf, monthCells, monthStep } from './rules.ts';

const pick = (day: string): void => { nav.tab('log'); nav.replace('log', { day }); };

export function Days(p: { params: Params }): JSX.Element | null {
  const b = books.value, today = dayOf(now.value), on = String(p.params.day || today), month = useKept(p.params, 'month', firstOf(on)), first = month.value;
  const read = useDays(first, lastOf(first)), ahead = first >= firstOf(today), year = first.slice(0, 4);
  if (!b) return null;
  return (
    <Paper>
      <Strip title="Another day" sub={dayLabel(on)} />
      <div class="ow-u-log-month">
        <div class="head"><Round icon="back" label="The month before" onClick={() => { month.value = monthStep(first, -1); }} /><b aria-live="polite">{monthName(first)}{year !== today.slice(0, 4) && <span class="mono"> {year}</span>}</b>{ahead ? <span class="off" aria-hidden="true"><Mark name="chev" size={20} /></span> : <Round icon="chev" label="The month after" onClick={() => { month.value = monthStep(first, 1); }} />}</div>
        <div class="names" aria-hidden="true">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}</div>
        <div class="cells">
          {monthCells(first).map((d, i) => {
            if (!d) return <span key={i} />;
            const acts = d > today ? null : dayActs(d), n = decided(acts || []).length, out = looks(acts || []).length, wait = d <= today && !acts, off = !acts || (!acts.length && d !== today);
            return <button type="button" key={d} class={cx('mono', d === on && 'on', wait && 'wait')} disabled={off} aria-pressed={d === on} aria-label={off ? dayLabel(d) : `${dayLabel(d)}, ${n} decided${out ? `, ${out} stand out` : ''}`} onClick={() => pick(d)}>{Number(d.slice(8))}<i class={out ? 'out' : undefined} /></button>;
          })}
        </div>
      </div>
      {read.why ? <DaysBand read={read} /> : read.wait ? <p class="ow-u-log-key big" role="status"><Mark name="spin" size={18} stroke={2.2} />Looking</p> : <p class="ow-u-log-key"><i />stands out</p>}
    </Paper>
  );
}
