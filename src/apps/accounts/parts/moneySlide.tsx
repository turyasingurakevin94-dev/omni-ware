/*
 * The slide that books money. On a day already closed the books refuse every figure, so it is locked from the start
 * and says so, with the way to open the day beside it (ACC-011: it used to take everything, then refuse).
 *
 *   <MoneySlide label="Pay 40,000" onCommit={pay} … />          the shared Slide's own props (src/ui/Slide.tsx)
 */
import type { JSX } from 'preact';
import { isClosed } from '../../../core/accounts/hand.ts';
import { dayOf } from '../../../core/time.ts';
import { Slide, type SlideProps } from '../../../ui/Slide.tsx';
import { nav } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';

export function MoneySlide(p: SlideProps): JSX.Element {
  const b = books.value, day = dayOf(now.value);
  if (!b || !isClosed(b, day) || p.state === 'sending') return <Slide {...p} />;
  return (
    <div class="ax-shut">
      <Slide label="Closed" onCommit={() => undefined} lock={{ icon: 'lock', label: 'Closed' }} />
      <button type="button" onClick={() => nav.replace('cash/closed', { day, again: true })}>Open again</button>
    </div>
  );
}
