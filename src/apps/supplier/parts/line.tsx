/*
 * A line of an ask, and the same line opened (parts.py switch, line, editor).
 *
 *   <Switch on="Yes" words={['Yes', 'Out']} onPick={…} />            one tap: the answer | Out · wide · compact (a long list) · state
 *   <Line item={l.item} fig="60 × 38,000" word="Yes" onOpen={…} onPick={…} />
 *   <Editor item word fields={[qtyField, priceField]} focus="price" onFocus onPick />   the figures, typed in their boxes (onType)
 *
 * The lit half says the answer itself: Yes, Same and Have it green, New price navy, Short amber, Out red-soft.
 */
import type { ComponentChildren, JSX } from 'preact';
import type { Word } from '../../../core/supplier/rules.ts';
import type { Item } from '../../../core/supplier/types.ts';
import { TypeOver } from '../../../ui/TypeOver.tsx';
import { cx } from '../../../ui/util.tsx';
import { itemIcon, Mark, Tile, type MarkName } from './glyph.tsx';
import './line.css';

const LOOK: Record<Word, [string, MarkName]> = {
  Yes: ['good', 'check'], Same: ['good', 'check'], 'Have it': ['good', 'check'], 'New price': ['navy', 'tag'], Price: ['navy', 'tag'], Short: ['warn', 'minus'], Out: ['out', 'ban'],
};

export interface SwitchProps {
  /** What is lit. '': nothing yet (loading). */
  on: Word | '';
  /** The answer's own word, and Out. */
  words: [Word, 'Out'];
  /** Whose switch it is, for a screen reader. */
  name: string;
  wide?: boolean;
  compact?: boolean;
  /** A long list of their own prices: having it is the normal case, so only Out is drawn, as one quiet button (Kevin, 30 Dec 2026). A tap marks it Out, a tap on Out takes it back. */
  quiet?: boolean;
  state?: 'off' | 'busy' | 'failed';
  onPick: (out: boolean) => void;
}
export function Switch(p: SwitchProps): JSX.Element {
  const first: Word = p.on && p.on !== 'Out' ? p.on : p.words[0];
  const half = (w: Word) => {
    const a = w === p.on, [tone, icon] = LOOK[w], busy = a && p.state === 'busy';
    return <button type="button" key={w === 'Out' ? 'out' : 'yes'} aria-pressed={a} disabled={p.state === 'off' || p.state === 'busy'} class={cx(a && tone, busy && 'busy', a && p.state === 'failed' && 'failed')} onClick={() => p.onPick(w === 'Out')}>{(!p.compact || a) && <Mark name={busy ? 'spin' : icon} size={14} stroke={2.8} />}{w}</button>;
  };
  if (p.quiet) {
    const out = p.on === 'Out', busy = p.state === 'busy';
    return <button type="button" class={cx('su-out', out && 'on', busy && 'busy', p.state === 'failed' && 'failed')} aria-pressed={out} aria-label={`${p.name}: ${out ? 'Out. Tap when you have it again' : 'mark it Out'}`} disabled={p.state === 'off' || busy} onClick={() => p.onPick(!out)}><Mark name={busy ? 'spin' : 'ban'} size={out ? 14 : 18} stroke={out ? 2.8 : 2.2} />{out && 'Out'}</button>;
  }
  // Nothing answered yet: the answer itself is the navy one, so it does not read as switched off.
  return <div role="group" aria-label={p.name} class={cx('su-switch', p.wide && 'wide', p.compact && 'compact', !p.on && !p.state && 'ask')}>{half(first)}{half('Out')}</div>;
}

export interface LineProps {
  item: Item;
  /** "60 × 38,000", or a price; said again in grey after it: "/kg", "10 days". */
  fig: ComponentChildren;
  after?: ComponentChildren;
  word: Word | '';
  words?: [Word, 'Out'];
  state?: SwitchProps['state'];
  compact?: boolean;
  quiet?: boolean;
  /** The least height: 68, 78 on the Today card, 50 in the price list. */
  h?: number;
  /** In place of the switch ("Not needed"). */
  right?: ComponentChildren;
  /** The name and the figure are one button: they open the line. */
  onOpen: () => void;
  onPick: (out: boolean) => void;
}
export function Line(p: LineProps): JSX.Element {
  const out = p.word === 'Out';
  return (
    <div class={cx('su-line', out && 'out', p.compact && 'compact')} style={{ minHeight: `${p.h || 68}px` }}>
      <button type="button" class="what" aria-label={`${p.item.name}: change it`} onClick={p.onOpen}>
        <Tile icon={itemIcon(p.item)} tone={out ? 'plain' : 'blue'} />
        <span><b>{p.item.name}</b><span class="fig"><span class="mono">{p.fig}</span>{(!out || p.compact) && <Mark name="edit" size={15} stroke={2.5} />}{p.after && <small>{p.after}</small>}</span></span>
      </button>
      {p.right || <Switch name={p.item.name} on={p.word} words={p.words || ['Yes', 'Out']} state={p.state} compact={p.compact} quiet={p.quiet} onPick={p.onPick} />}
    </div>
  );
}

/** A box typed into: How many, Price, From. */
export interface Field {
  key: string;
  label: string;
  /** '' is rubbed out. */
  value: string;
  /** "pcs", beside it. */
  unit?: string;
  /** The figure before, struck beside the label. */
  was?: string;
  /** A guide only: grey, never typed ("Asked 15 pcs"). */
  fixed?: boolean;
}
export interface EditorProps {
  item: Item;
  word: Word;
  words?: [Word, 'Out'];
  /** No switch: a price from the list, "From 20". */
  plain?: boolean;
  fields: Field[];
  /** The box with the navy ring. '': none (sending, or just opened). */
  focus: string;
  onFocus: (key: string) => void;
  /** The boxes are typed in, with the phone's own keyboard: the digits, '' rubbed out. None: a tap only opens the line. */
  onType?: (key: string, digits: string) => void;
  /** The keyboard comes up by itself for the box with the ring. */
  auto?: boolean;
  onPick?: (out: boolean) => void;
}
export function Editor(p: EditorProps): JSX.Element {
  const out = p.word === 'Out';
  return (
    <section class="su-editor" aria-label={p.item.name}>
      <div class="name"><Tile icon={itemIcon(p.item)} tone={out ? 'plain' : 'blue'} /><b>{p.item.name}</b></div>
      {!p.plain && <Switch wide name={p.item.name} on={p.word} words={p.words || ['Yes', 'Out']} onPick={(o) => p.onPick && p.onPick(o)} />}
      {!out && <div class="boxes">{p.fields.map((f) => {
        const on = f.key === p.focus;
        const inside = <><span class="l">{f.label}{f.was && <s class="mono">{f.was}</s>}{!on && !f.fixed && p.focus && <Mark name="edit" size={15} stroke={2.4} />}</span><span class="v"><b class="mono">{f.value}</b>{on && <i aria-hidden="true" />}{f.unit && <small>{f.unit}</small>}</span></>;
        const c = cx('box', on && 'on', f.key === 'price' && 'price'), said = `${f.label} ${f.value || 'nothing typed'}`, type = p.onType;
        if (type && !f.fixed) return <div key={f.key} class={cx(c, 'ow-typeon')}>{inside}<TypeOver replace label={said} value={f.value.replace(/\D/g, '')} auto={p.auto && on} onFocus={() => p.onFocus(f.key)} onChange={(d) => type(f.key, d)} /></div>;
        return f.fixed ? <div key={f.key} class="box fixed">{inside}</div> : <button type="button" key={f.key} class={c} aria-pressed={on} aria-label={said} onClick={() => p.onFocus(f.key)}>{inside}</button>;
      })}</div>}
    </section>
  );
}
