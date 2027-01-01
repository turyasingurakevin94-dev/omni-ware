/*
 * Counting money (the close and a closed day; Today p3). The figures and the words are core/accounts/count.ts countOf;
 * nothing is worked out here.
 *
 *   <CountTiles rows={count.rows} onTap={type} />     the three accounts side by side; only one that is apart says so
 *   <AskTile row={count.rows[1]} onSame={…} onType={…} />     "Same", then the green tick; the figure is typed
 *   <StillOut word="With Denis" given={50000} m={member} />   shop cash in someone's pocket: not counted, never short
 *   <CountField label="Cash back" value={182000} square><button …>Differs</button></CountField>   in a dock; hot: being typed
 */
import type { ComponentChildren, JSX } from 'preact';
import { gapWord, type CountRow } from '../../../core/accounts/count.ts';
import { ACCOUNT_WORD, type Account } from '../../../core/accounts/types.ts';
import type { Member } from '../../../core/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { fig } from '../../../ui/Money.tsx';
import { TypeOver, type TypeOverProps } from '../../../ui/TypeOver.tsx';
import { cx } from '../../../ui/util.tsx';
import { ACCOUNT_ICON, Mark, Tile } from './glyph.tsx';
import './count.css';

const Pic = (p: { a: Account }): JSX.Element => <i aria-hidden="true" class={`ax-coin of-${p.a}`}><Mark name={ACCOUNT_ICON[p.a]} size={20} /></i>;

/** One size for the three, by the longest. "Agrees" is said once, over them. */
export function CountTiles(p: { rows: { account: Account; count: number | null; gap: number }[]; onTap?: (a: Account) => void }): JSX.Element {
  const most = Math.max(...p.rows.map((r) => fig(r.count || 0).length)), size = most > 9 ? 'xs' : most > 8 && 's';
  return (
    <div class="ax-tiles">
      {p.rows.map((r) => {
        const inside = <><Pic a={r.account} /><small>{ACCOUNT_WORD[r.account]}</small><b class={cx('mono', !r.count && 'none', size)}>{fig(r.count || 0)}</b>{r.gap !== 0 && <em>{gapWord(r.gap)}</em>}</>;
        const c = cx('ax-tile', r.gap !== 0 && 'apart');
        return p.onTap ? <button type="button" key={r.account} class={c} aria-label={`Count ${ACCOUNT_WORD[r.account]} again`} onClick={() => p.onTap?.(r.account)}>{inside}</button> : <div key={r.account} class={c}>{inside}</div>;
      })}
    </div>
  );
}

/** An account beside the one being typed: the book's figure and one answer. Cash is always typed, so it has no Same. */
export function AskTile(p: { row: CountRow; onSame: () => void; onType: () => void }): JSX.Element {
  const { row } = p, done = row.count != null, word = ACCOUNT_WORD[row.account], cash = row.account === 'cash', v = done ? row.count as number : cash ? null : row.book, t = v == null ? '–' : fig(v);
  return (
    <div class={cx('ax-ask', row.gap !== 0 && 'apart')}>
      <button type="button" class="f" aria-label={`Type the ${word.toLowerCase()} counted`} onClick={p.onType}><Pic a={row.account} /><span><small>{word}</small><b class={cx('mono', t.length > 10 && 's')}>{t}</b></span></button>
      {done && row.gap !== 0 ? <button type="button" class="b gap" onClick={p.onType}>{gapWord(row.gap)}</button>
        : cash ? <button type="button" class={cx('b', done && 'on')} onClick={p.onType}>{done ? <><Mark name="check" size={16} stroke={2.6} />Counted</> : 'Count'}</button>
          : <button type="button" aria-pressed={done} aria-label={`${word}: the same`} class={cx('b', done && 'on')} onClick={done ? p.onType : p.onSame}>{done && <Mark name="check" size={16} stroke={2.6} />}Same</button>}
    </div>
  );
}

export function StillOut(p: { word: string; given: number; m?: Member | null }): JSX.Element {
  return <div class="ax-out">{p.m ? <Avatar initials={p.m.initials} tint={p.m.tint} size={40} font={14} /> : <Tile what="person" tone="warn" />}<span><b>{p.word}</b><small>not counted</small></span><b class="mono">{fig(p.given)}</b></div>;
}

export function CountField(p: { label: string; value: number | null; hot?: boolean; square?: boolean; /** It is typed here. */ type?: TypeOverProps; children?: ComponentChildren }): JSX.Element {
  return (
    <div class={cx('ax-field', p.hot && 'hot')}>
      <span class={p.type && 'ow-typeon'}><small>{p.square && <i />}{p.label}</small><b class={cx('mono', !p.value && 'none')}>{fig(p.value || 0)}{p.type && <i aria-hidden="true" class="ow-type-caret" />}</b>{p.type && <TypeOver {...p.type} />}</span>
      {p.children}
    </div>
  );
}
