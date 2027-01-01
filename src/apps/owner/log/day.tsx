/* A day of the log (Log 1): the week as bars, who decided, what stands out with Put back or Call, and the rest folded. */
import type { JSX } from 'preact';
import { asUsual, byPerson, decided, looks, looksWith, strip } from '../../../core/owner/rules.ts';
import type { Act, LogDay } from '../../../core/owner/types.ts';
import { addDays, dayLabel, dayOf } from '../../../core/time.ts';
import type { Day } from '../../../core/types.ts';
import { Card, More, Round, Rows, Sec } from '../parts/bits.tsx';
import { Face, Mark } from '../parts/glyph.tsx';
import { justNow, Looks, Thin } from '../parts/row.tsx';
import { Empty, ShopBands } from '../parts/say.tsx';
import { Counts, DayStrip } from '../parts/strip.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, dayActs, now, online } from '../shell/store.ts';
import { DaysBand, Looking, useDays, useKept } from './bits.tsx';
import { weekStart } from './rules.ts';

const LEAD = 5, USUAL = 8;

/** What was routine, folded: a face and a count a person, each opening their page; the arrow unfolds the lines here. */
function Usual(p: { acts: Act[]; day: Day; params: Params }): JSX.Element | null {
  const b = books.value, open = useKept(p.params, 'usual', false), all = useKept(p.params, 'usualAll', false);
  if (!b || !p.acts.length) return null;
  const shown = all.value ? p.acts : p.acts.slice(0, USUAL);
  return (
    <>
      <Card class="ow-u-log-usual">
        {/* The words open the list too, not only the arrow (LINEUP Ow-3). */}
        <button type="button" class="word" aria-expanded={open.value} onClick={() => { open.value = !open.value; }}><b>As usual</b></button>
        <div>{byPerson(b, decided(p.acts)).map((w) => <button type="button" key={w.id} aria-label={`${w.name}, ${w.n}`} onClick={() => nav.push('log/person', { who: w.id, day: p.day })}><Face who={w.id === '' ? null : w.person || { initials: w.name.slice(0, 2).toUpperCase(), tint: 'n' }} size={26} /><span class="mono">{w.n}</span></button>)}</div>
        <button type="button" class="fold" aria-label="As usual, each one" aria-expanded={open.value} onClick={() => { open.value = !open.value; }}><Mark name="chev" size={16} stroke={2.2} /></button>
      </Card>
      {open.value && <Rows>{shown.map((a) => <Thin key={a.id} act={a} face />)}<More n={p.acts.length - shown.length} on={() => { all.value = true; }} /></Rows>}
    </>
  );
}

export function Log(p: { params: Params }): JSX.Element | null {
  const b = books.value, today = dayOf(now.value), day = String(p.params.day || today), more = useKept(p.params, 'more', false);
  const live = b ? strip(b, now.value) : [], inStrip = !b || day === today || live.some((d) => d.day === day), mon = weekStart(day), read = useDays(inStrip ? day : mon, inStrip ? day : addDays(mon, 6));
  if (!b) return null;
  // A day before the strip's stands in its own week, Monday first, so the bars do not move under the thumb.
  const week = Array.from({ length: 7 }, (_, i) => addDays(mon, i)).filter((d) => d <= today).map((d): LogDay => { const l = dayActs(d) || []; return { day: d, decided: decided(l).length, standsOut: looks(decided(l)).length }; }).filter((d, i) => i < 6 || d.decided > 0 || d.day === day);
  const acts = dayActs(day), n = decided(acts || []).length, who = byPerson(b, decided(acts || [])), out = looksWith(acts || [], justNow()), most = more.value ? out.length : LEAD;
  return (
    <main class="ow-u-log">
      <header class="ow-u-log-hero">
        <div><h1>Log</h1>{acts && <b class="mono">{n}</b>}<span><i />stands out</span><Round dark icon="search" label="Search" onClick={() => nav.push('log/search')} /><Round dark icon="calendar" label="Another day" onClick={() => nav.push('log/days', { day })} /></div>
        <DayStrip days={inStrip ? live : week} on={day} onPick={(d) => nav.replace('log', { day: d })} />
      </header>
      <div class="own-page">
        {read.why ? <DaysBand read={read} /> : <ShopBands />}
        {!inStrip && <Sec title={dayLabel(day)} />}
        {read.wait && !acts && <Looking />}
        {n > 0 && <Counts label="Who decided" items={[{ id: null, word: 'All', n }, ...who.map((w) => ({ id: w.id, word: w.name, n: w.n }))]} on={null} onPick={(id) => { if (id != null) nav.push('log/person', { who: id, day }); }} />}
        {out.length > 0 && <Sec title="Worth a look" right={looks(acts || []).length} />}
        <Looks acts={out} most={most} compact><More n={out.length - most} on={() => { more.value = true; }} /></Looks>
        {acts && !out.length && (acts.length ? <Empty icon="check" title="All as usual" sub="nothing to put back" /> : <Empty icon="log" title="Nothing decided" sub={online.value || day !== today ? dayLabel(day) : undefined} />)}
        <Usual acts={asUsual(acts || []).filter((a) => !out.includes(a))} day={day} params={p.params} />
      </div>
    </main>
  );
}
