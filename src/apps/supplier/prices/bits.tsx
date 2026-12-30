/*
 * The small parts only Prices has (docs/canvas/supplier-agent/tools/prices.py).
 *
 *   <Next who={MOSES} end="Listed" />            Send → With Moses → Listed; sent: the first is ticked, his ring is solid
 *   <Went list={waits} end="Price saved" />      what is with Sourcing now, each by name, over one track
 *   <SheetHead title="Offer an item" />          the cross, the tag, the title
 *   <Fig price unit />                           8,000/kg
 *   <OfferFields … />                            Item is typed on the phone's keyboard, Price on the pad
 */
import type { JSX, Ref } from 'preact';
import { money } from '../../../core/money.ts';
import type { Waiting, Who } from '../../../core/supplier/types.ts';
import { cx } from '../../../ui/util.tsx';
import { Round, WasNow } from '../parts/bits.tsx';
import { Face, itemIcon, Tile } from '../parts/glyph.tsx';
import { NothingWaits } from '../parts/say.tsx';
import { Chain, Steps } from '../parts/steps.tsx';
import { nav } from '../shell/nav.ts';
import { perUnit } from './rules.ts';
import './prices.css';

export type End = 'Price saved' | 'Listed';
export function Next(p: { who: Who; end: End; sent?: boolean }): JSX.Element {
  return <Chain><Steps done={p.sent ? 1 : 0} now={p.sent ? 1 : null} chain={[[p.sent ? 'Sent' : 'Send', 'send'], [`With ${p.who.name}`, <Face who={p.who} size={28} />], [p.end, p.end === 'Listed' ? 'tag' : 'check']]} /></Chain>;
}

export function Went(p: { list: Waiting[]; end: End }): JSX.Element | null {
  if (!p.list.length) return null;
  return (
    <>
      <div class="su-card ow-u-prices-went">
        {p.list.map((w) => (
          <div key={`${w.at}${w.item ? w.item.id : ''}`}>
            <Tile icon={w.kind === 'offer' ? 'tag' : itemIcon(w.item)} tone="blue" size={44} />
            <span><b>{w.item ? w.item.name : ''}</b>{w.price != null && (w.was != null ? <><WasNow was={w.was} now={w.price} />{w.from && <small> from {w.from}</small>}</> : <span class="mono"><Fig price={w.price} unit={w.kind === 'item' && w.item ? w.item.unit : ''} /></span>)}</span>
          </div>
        ))}
      </div>
      <Next who={p.list[0].with} end={p.end} sent />
    </>
  );
}

export function SheetHead(p: { title: string }): JSX.Element {
  return <div class="ow-u-prices-head"><Round icon="close" label="Close" onClick={() => nav.back()} /><Tile icon="tag" tone="blue" size={44} /><h2>{p.title}</h2></div>;
}
/** Opened late, from an old notification: it is not asked any more. */
export const Gone = (): JSX.Element => <main><div class="su-body ow-u-prices-sheet"><div class="ow-u-prices-head"><Round icon="close" label="Close" onClick={() => nav.back()} /></div><NothingWaits /></div></main>;

export const Fig = (p: { price: number; unit: string }): JSX.Element => <>{money(p.price)}{perUnit(p.unit) && <small class="ow-u-prices-unit">{perUnit(p.unit)}</small>}</>;

export interface OfferFieldsProps {
  name: string;
  price: string;
  focus: 'name' | 'price' | '';
  input?: Ref<HTMLInputElement>;
  onName?: (v: string) => void;
  onFocus: (f: 'name' | 'price') => void;
}
/** With no onName they are only shown (Not sent, on the tab): a tap opens the offer again. */
export function OfferFields(p: OfferFieldsProps): JSX.Element {
  const typing = p.onName;
  return (
    <>
      {typing
        ? <label class={cx('ow-u-prices-field', p.focus === 'name' && 'on')}><span>Item</span><input ref={p.input} type="text" value={p.name} maxLength={80} autoComplete="off" enterKeyHint="next" onFocus={() => p.onFocus('name')} onInput={(e) => typing(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.currentTarget.blur(); p.onFocus('price'); } }} /></label>
        : <button type="button" class="ow-u-prices-field" onClick={() => p.onFocus('name')}><span>Item</span><b>{p.name}</b></button>}
      <button type="button" class={cx('ow-u-prices-field', p.focus === 'price' && 'on')} aria-label={`Price ${p.price || 'nothing typed'}`} onClick={() => p.onFocus('price')}><span>Price</span><b class="mono">{p.price}{p.focus === 'price' && <i aria-hidden="true" />}</b></button>
    </>
  );
}
