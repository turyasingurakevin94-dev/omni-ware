/*
 * The small parts only Prices has (docs/canvas/supplier-agent/tools/prices.py).
 *
 *   <Next who={MOSES} end="Listed" />            Send → With Moses → Listed; sent: the first is ticked, his ring is solid
 *   <Went list={waits} end="Price saved" />      what is with Sourcing now, each by name, over one track
 *   <SheetHead title="New price" />              the cross, the tag, the title
 *   <Fig price unit />                           8,000/kg
 *   <Offered name price unit photo sizes />      an offer, as a row: its photo, its name, what it costs
 */
import type { ComponentChildren, JSX } from 'preact';
import { money } from '../../../core/money.ts';
import { oneWord } from '../../../core/sourcing/packing.ts';
import type { FromPrice, Waiting, Who } from '../../../core/supplier/types.ts';
import { Round, WasNow } from '../parts/bits.tsx';
import { Face, itemIcon, Tile } from '../parts/glyph.tsx';
import { NothingWaits, WithWho } from '../parts/say.tsx';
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
        {p.list.map((w) => (w.kind === 'offer' && w.item ? <div key={w.at}><Offered name={w.item.name} price={w.price || 0} unit={w.item.unit} photo={w.photo} sizes={w.sizes} more={w.more}><WithWho who={[w.with]} /></Offered></div> : (
          <div key={`${w.at}${w.item ? w.item.id : ''}`}>
            <Tile icon={itemIcon(w.item)} tone="blue" size={44} />
            <span><b>{w.item ? w.item.name : ''}</b>{w.price != null && (w.was != null ? <><WasNow was={w.was} now={w.price} />{w.from && <small> from {w.from}</small>}</> : <span class="mono"><Fig price={w.price} unit={w.kind === 'item' && w.item ? w.item.unit : ''} /></span>)}</span>
          </div>
        )))}
      </div>
      {!p.list.every((w) => w.kind === 'offer') && <Next who={p.list[0].with} end={p.end} sent />}
    </>
  );
}

export function SheetHead(p: { title: string }): JSX.Element {
  return <div class="ow-u-prices-head"><Round icon="close" label="Close" onClick={() => nav.back()} /><Tile icon="tag" tone="blue" size={44} /><h2>{p.title}</h2></div>;
}
/** Opened late, from an old notification: it is not asked any more. */
export const Gone = (): JSX.Element => <main><div class="su-body ow-u-prices-sheet"><div class="ow-u-prices-head"><Round icon="close" label="Close" onClick={() => nav.back()} /></div><NothingWaits /></div></main>;

export const Fig = (p: { price: number; unit: string }): JSX.Element => <>{money(p.price)}{perUnit(p.unit) && <small class="ow-u-prices-unit">{perUnit(p.unit)}</small>}</>;

/** An item they offer: its photo (else the tag), its name, and "45,000 a roll" or "3 sizes · from 25,000". */
export function Offered(p: { name: string; price: number; unit: string; photo?: string; sizes?: number; more?: FromPrice[]; children?: ComponentChildren }): JSX.Element {
  const many = (p.sizes || 0) > 1;
  return (
    <>
      {p.photo ? <img class="ow-u-prices-thumb" src={p.photo} alt="" /> : <Tile icon="tag" tone="blue" size={44} />}
      <span><b>{p.name}</b><span class="mono">{many && <small class="ow-u-prices-unit">{`${p.sizes} sizes · from `}</small>}{money(p.price)}{!many && p.unit && <small class="ow-u-prices-unit">{` a ${oneWord(p.unit)}`}</small>}</span>{!many && (p.more || []).map((m) => <span key={m.from} class="mono many">{`from ${m.from} · ${money(m.price)}`}</span>)}{p.children && <span class="tag">{p.children}</span>}</span>
    </>
  );
}
