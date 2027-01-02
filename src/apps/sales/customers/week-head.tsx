/* CU03 · how many are due, the week ahead, on src/ui WeekStrip (P03c). */
import type { JSX } from 'preact';
import { WeekStrip } from '../../../ui/PageHead.tsx';
import { weekday } from '../../../core/time.ts';
import type { Day } from '../../../core/types.ts';
import type { ListData } from './list-data.ts';

export function WeekHead(p: { d: ListData; today: Day; day: Day | null; onDay: (d: Day) => void }): JSX.Element {
  const late = p.d.due.filter((w) => w.r.tone === 'late'), now = p.d.due.filter((w) => w.r.tone === 'due');
  const days = [
    { key: 'late', name: 'Late', count: late.length, kind: 'late' as const },
    { key: 'today', name: 'Today', count: now.length, kind: 'today' as const },
    ...p.d.week.map(([d, l]) => ({ key: d, name: weekday(d), count: l.length, kind: undefined })),
  ].map((c) => ({ ...c, selected: p.day === c.key, on: () => (c.kind ? p.onDay('') : p.onDay(c.key)) }));
  return <WeekStrip title="Who's due, the week ahead" hint="tap a day" days={days} />;
}
