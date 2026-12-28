/* Done today (Today p4): each thing Esther did, once; five on Today, all of it on the sheet `today/done`. */
import type { JSX } from 'preact';
import { doneToday, type Done } from '../../../core/accounts/needs.ts';
import { whenShort } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { Mark } from '../parts/glyph.tsx';
import { nav } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { Frame, None } from './parts.tsx';

export function DoneRow(p: { d: Done; now: number }): JSX.Element {
  const { d } = p;
  return (
    <div class="ow-a-today-done">
      <time class="mono">{whenShort(d.at, p.now)}</time><b>{d.word}</b>
      <span class="w">{d.told && <><Mark name="bell" size={13} />{d.told}</>}</span>
      {d.amount != null && <span class={cx('mono v', d.move ? 'move' : d.amount > 0 && 'good')}>{d.move && <Mark name="swap" size={14} />}{fig(d.amount, false, !d.move)}</span>}
    </div>
  );
}

export function DoneSheet(): JSX.Element | null {
  const b = books.value;
  if (!b) return null;
  const all = doneToday(b, now.value);
  return (
    <Frame title="Done today" sub={String(all.length)} lead={<span class="ax-tile good" style={{ width: '44px', height: '44px' }} aria-hidden="true"><Mark name="check" size={22} stroke={2.4} /></span>}>
      {all.length ? <div class="ow-a-today-card list">{all.map((d, i) => <DoneRow key={i} d={d} now={now.value} />)}</div> : <None icon="clock" title="Nothing done yet" />}
    </Frame>
  );
}

export const openDone = (): void => nav.push('today/done');
