/*
 * The Log's own top: the week as bars, and the filter whose tiles add up to All (log_parts.py day_strip, tiles).
 *
 *   <DayStrip days={strip(b, now)} on={day} onPick={…} />
 *   <Counts label="Who decided" items={[{ id: null, word: 'All', n: 33 }, …]} on={null} onPick={…} />
 */
import type { JSX } from 'preact';
import type { LogDay } from '../../../core/owner/types.ts';
import { dayLabel } from '../../../core/time.ts';
import type { Day } from '../../../core/types.ts';
import { cx } from '../../../ui/util.tsx';
import './strip.css';

const H = 40;
export function DayStrip(p: { days: LogDay[]; on: Day; onPick: (d: Day) => void }): JSX.Element {
  const top = Math.max(1, ...p.days.map((d) => d.decided));
  return (
    <div class="own-week" role="radiogroup" aria-label="Day">
      {p.days.map((d) => {
        const on = d.day === p.on, h = d.decided ? Math.max(8, Math.round((H * d.decided) / top)) : 0, cap = d.standsOut ? Math.max(6, on ? Math.round((h * d.standsOut) / d.decided) : 6) : 0;
        const [wd, n] = dayLabel(d.day).split(' ');
        return (
          <button type="button" key={d.day} role="radio" aria-checked={on} aria-label={`${dayLabel(d.day)}, ${d.decided} decided, ${d.standsOut} stand out`} onClick={() => p.onPick(d.day)}>
            <span class="well"><span style={{ height: `${h}px` }}>{cap > 0 && <i style={{ height: `${cap}px` }} />}<em /></span>{on && <b class={cx('mono', h - cap < 24 && 'over')} style={h - cap < 24 ? { bottom: `${Math.min(h, H - 20)}px` } : undefined}>{d.decided}</b>}</span>
            <span>{`${wd} ${n}`}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface CountItem { id: string | null; word: string; n: number }
/** One tile a person or a kind; more than five go on to a second row. */
export function Counts(p: { label: string; items: CountItem[]; on: string | null; onPick: (id: string | null) => void }): JSX.Element {
  const cols = p.items.length <= 5 ? `.8fr repeat(${p.items.length - 1}, minmax(0, 1fr))` : 'repeat(4, minmax(0, 1fr))';
  return (
    <div class="own-counts" role="radiogroup" aria-label={p.label} style={{ gridTemplateColumns: cols }}>
      {p.items.map((x) => <button type="button" key={x.id ?? 'all'} role="radio" aria-checked={x.id === p.on} onClick={() => p.onPick(x.id)}><b class="mono">{x.n}</b>{x.word}</button>)}
    </div>
  );
}
