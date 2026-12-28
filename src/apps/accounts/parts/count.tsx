/*
 * Counting money (Cash p2, p4; Today p3). The figures and the words are core/accounts/count.ts countOf; nothing is
 * worked out here.
 *
 *   <CountCard row={count.rows[0]} on={typing} onTap={type} out={count.out} trips={hand.trips} members={b.members} behind="None found" />
 *   <SameRow row={count.rows[1]} onSame={…} onType={…} />     "Same", then the green tick; the figure opens the keys
 *   <CountField label="Cash back" value={182000} square><button …>Differs</button></CountField>   in a dock; hot: being typed
 */
import type { ComponentChildren, JSX } from 'preact';
import { gapWord, type CountRow } from '../../../core/accounts/count.ts';
import { ACCOUNT_WORD, type TripCash } from '../../../core/accounts/types.ts';
import { heldBy } from '../../../core/accounts/hand.ts';
import { firstWord } from '../../../core/names.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { ACCOUNT_ICON, Mark, Tile } from './glyph.tsx';
import type { People } from './hand.tsx';

/** "5,000 short" in amber, "Agrees" in green. */
export function GapChip(p: { gap: number }): JSX.Element {
  return <span class={cx('ax-chip', p.gap ? 'warn' : 'good')}><Mark name={p.gap ? 'scale' : 'check'} size={13} />{gapWord(p.gap)}</span>;
}

/** The book against the count: the piece apart is amber (at least 1.5%); cash still out is the pale amber beside the drawer. */
export function GapBar(p: { book: number; count: number; out?: number }): JSX.Element {
  const top = Math.max(p.book, p.count) + (p.out || 0), gap = Math.abs(p.count - p.book), w = (v: number) => (top > 0 ? (v / top) * 100 : 0);
  return (
    <span aria-hidden="true" class="ax-gapbar"><i class="in" />
      {gap > 0 && <i class="gap" style={{ width: `${Math.max(1.5, w(gap))}%` }} />}
      {!!p.out && <i class="out" style={{ width: `${w(p.out)}%` }} />}
    </span>
  );
}

export interface CountCardProps {
  row: CountRow;
  /** Being typed: the navy outline. `typed` is the figure as it is typed. */
  on?: boolean;
  onTap?: () => void;
  /** Shop cash still out: shown, and never short for it. */
  out?: number;
  trips?: TripCash[];
  members?: People;
  /** count.ts behind(): what may explain the gap; "None found". */
  behind?: ComponentChildren;
}

export function CountCard(p: CountCardProps): JSX.Element {
  const { row } = p, done = row.count != null, out = p.out || 0;
  const figure = <span class="ax-count-f"><small>{ACCOUNT_WORD[row.account]} counted</small><b class="mono">{done ? fig(row.count as number) : '–'}{p.on && <i class="ax-caret" />}</b></span>;
  return (
    <section class={cx('ax-count', p.on && 'on')}>
      <button type="button" class="ax-count-h" aria-label={`Type the ${ACCOUNT_WORD[row.account].toLowerCase()} counted`} onClick={p.onTap}>
        <Tile what={ACCOUNT_ICON[row.account]} />{figure}
        {done && !p.on ? <GapChip gap={row.gap} /> : <span class={cx('ax-count-b', done && Math.max(row.count as number, row.book) >= 1e6 && 'long')}>Book <b class="mono">{fig(row.book)}</b></span>}
      </button>
      {done && !p.on && (
        <>
          {out > 0 && heldBy(p.trips || []).map((t) => {
            const m = (p.members || []).find((x) => x.id === t.who);
            return <div key={t.who} class="ax-count-w">{m && <Avatar initials={m.initials} tint={m.tint} size={24} font={12} />}<b>With {m ? firstWord(m.name) : 'the Buyer'}</b><span class="mono">{fig(t.given)}</span></div>;
          })}
          <GapBar book={row.book} count={row.count as number} out={out} />
          <div class="ax-pair"><span>Book</span><b class="mono">{fig(row.book + out)}</b></div>
          {row.gap !== 0 && p.behind != null && <div class="ax-pair"><span>Behind the gap</span><b>{p.behind}</b></div>}
        </>
      )}
    </section>
  );
}

/** Mobile and Bank: the book's figure and one answer. Another figure typed shows its gap in place of the tick. */
export function SameRow(p: { row: CountRow; onSame: () => void; onType: () => void }): JSX.Element {
  const { row } = p, done = row.count != null;
  return (
    <div class="ax-same">
      <Tile what={ACCOUNT_ICON[row.account]} />
      <button type="button" class="ax-same-f" aria-label={`Type the ${ACCOUNT_WORD[row.account].toLowerCase()} counted`} onClick={p.onType}><small>{ACCOUNT_WORD[row.account]}</small><b class="mono">{fig(done ? row.count as number : row.book)}</b></button>
      {done && row.gap !== 0 ? <GapChip gap={row.gap} />
        : <button type="button" aria-pressed={done} class={cx('ax-same-b', done && 'on')} onClick={done ? p.onType : p.onSame}>{done && <Mark name="check" size={16} stroke={2.6} />}Same</button>}
    </div>
  );
}

export function CountField(p: { label: string; value: number | null; hot?: boolean; square?: boolean; children?: ComponentChildren }): JSX.Element {
  return (
    <div class={cx('ax-field', p.hot && 'hot')}>
      <span><small>{p.square && <i />}{p.label}</small><b class={cx('mono', !p.value && 'none')}>{fig(p.value || 0)}</b></span>
      {p.children}
    </div>
  );
}
