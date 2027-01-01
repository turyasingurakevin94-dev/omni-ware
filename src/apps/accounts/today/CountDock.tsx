/*
 * The dock of a count (Today p3): what should come back is on the slide already; Differs opens the keys, and the gap
 * is booked by the same slide.
 */
import type { JSX } from 'preact';
import { gapWord } from '../../../core/accounts/count.ts';
import { fig } from '../../../ui/Money.tsx';
import { type SlideProps } from '../../../ui/Slide.tsx';
import { MoneySlide } from '../parts/moneySlide.tsx';
import { cx } from '../../../ui/util.tsx';
import { CountField } from '../parts/count.tsx';
import { Mark } from '../parts/glyph.tsx';
import { Keys } from '../parts/plus.tsx';
import { Say } from '../parts/say.tsx';
import { Pill } from './parts.tsx';

export interface CountDockProps {
  label: string;
  /** What should be there. */
  expected: number;
  /** null: as expected; '' : Differs tapped, nothing typed yet. */
  typed: string | null;
  onType: (v: string) => void;
  told: JSX.Element | null;
  err: { title: string; sub: string } | null;
  /** It cannot be booked as typed ("Give back 10,000 first"). */
  stop?: string | null;
  onCommit: () => Promise<void>;
}

export function CountDock(p: CountDockProps): JSX.Element {
  const typing = p.typed != null, empty = p.typed === '', v = typing ? Number(p.typed) || 0 : p.expected, gap = v - p.expected;
  const slide: SlideProps = empty ? { label: 'Count the cash', state: 'blocked', onCommit: () => undefined } : p.stop ? { label: p.stop, state: 'blocked', onCommit: () => undefined }
    : { label: p.err ? 'Try again' : `${fig(v)} counted`, sendWord: 'Sending', onCommit: p.onCommit };
  return (
    <>
      {p.err && <Say bad title={p.err.title} sub={p.err.sub} />}
      {typing
        ? <CountField label="Counted" value={v} hot><span class={cx('ow-a-today-gap', empty ? 'type' : gap === 0 && 'ok')}><Mark name={empty ? 'pen' : gap ? 'warning' : 'check'} size={17} stroke={2.4} />{empty ? 'Type it' : gapWord(gap)}</span></CountField>
        : <CountField label={p.label} value={v} square><Pill tone="ghost" icon="pen" on={() => p.onType('')}>Differs</Pill></CountField>}
      {typing && <Keys value={p.typed || ''} onChange={p.onType} />}
      {/* Its place is kept while nothing is typed: the keys do not move under the finger at the first digit (LINEUP Ac-11). */}
      {!p.err && (empty ? <div aria-hidden="true" style={{ visibility: 'hidden' }}>{p.told}</div> : p.told)}
      <MoneySlide key={slide.state || 'ready'} {...slide} />
    </>
  );
}
