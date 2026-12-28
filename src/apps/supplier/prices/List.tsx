/*
 * Their own prices (prices.py price_row, list_card, list_head, counts): a row says the price, how old it is, and Have it
 * or Out in one tap. The name and the price open New price.
 *
 *   <Rows list={…} />      one card · <ListHead count /> with the way to the whole list, or <ListHead offer />
 *   <Counts /> <Find />    in the hero; what they hold is kept while a sheet is open over the list
 */
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { ageWord, hm, priceCounts } from '../../../core/supplier/rules.ts';
import type { Price, SupplierDay } from '../../../core/supplier/types.ts';
import { Search } from '../../../ui/Search.tsx';
import { cx } from '../../../ui/util.tsx';
import { Pill, Struck } from '../parts/bits.tsx';
import { Face, Mark, Tile } from '../parts/glyph.tsx';
import { Line, Switch } from '../parts/line.tsx';
import { Gets } from '../parts/say.tsx';
import { nav } from '../shell/nav.ts';
import { again, draftsOf, drop, say, setDraft, undo } from '../shell/store.ts';
import { Fig } from './bits.tsx';
import { isAsked, type Show } from './rules.ts';
import { canRetry, lastSaid, shownAgain } from './said.ts';

export const show = signal<Show>('');
export const find = signal('');

export function Counts(p: { day: SupplierDay }): JSX.Element {
  const n = priceCounts(p.day);
  const one = (id: Show, v: number, w: string) => <button type="button" class={cx('ow-u-prices-count', id)} disabled={!v && show.value !== id} aria-pressed={show.value === id} aria-label={`${v} ${w}: show only these`} onClick={() => { show.value = show.value === id ? '' : id; }}><i /><b class="mono">{v}</b>{w}</button>;
  return <div class="ow-u-prices-counts">{one('have', n.have, 'Have it')}{one('out', n.out, 'Out')}</div>;
}
export const Find = (): JSX.Element => <Search tone="navy" class="ow-u-prices-find" placeholder="Find an item" label="Find an item" value={find.value} onInput={(v) => { find.value = v; }} onClear={() => { find.value = ''; }} />;

export const openOffer = (): void => nav.push('prices/offer');
/** The heading says once who hears a tap in this list. */
export function ListHead(p: { day: SupplierDay; whole?: boolean }): JSX.Element {
  const inside = <><h2>Your prices</h2>{!p.whole && <span class="mono n">{priceCounts(p.day).all}</span>}<Gets who={[p.day.team.Sourcing]} /></>;
  return p.whole
    ? <div class="ow-u-prices-lhead">{inside}<Pill line icon="tag" label="Offer an item" class="offer" onClick={openOffer}>Offer</Pill></div>
    : <button type="button" class="ow-u-prices-lhead" aria-label={`Your prices, all ${priceCounts(p.day).all}`} onClick={() => nav.push('prices', { all: true })}>{inside}<Mark name="chevron-right" size={18} stroke={2.2} class="go" /></button>;
}

/** One tap. Tapped back before it went, it is an Undo: nobody hears twice. */
function pick(d: SupplierDay, p: Price, out: boolean): void {
  if (isAsked(d, p.priceId) && d.priceAsk) {
    const id = String(p.priceId), x = draftsOf(d.priceAsk)[id];
    setDraft(d.priceAsk, id, { ...x, out });
    nav.push('prices/ask', { priceId: p.priceId });
    return;
  }
  const was = lastSaid('stock', (s) => s.priceId === p.priceId);
  if (was && was.state !== 'sending' && was.say.out !== out) {
    if (was.state === 'refused') void drop(was.key); else undo(was.key);
    return;
  }
  if (p.out === out || (was && was.state !== 'refused')) return;
  say({ kind: 'stock', priceId: p.priceId, out }, `${out ? 'Out' : 'Have it'} · ${p.item.name}`);
}

function Row(p: { day: SupplierDay; price: Price }): JSX.Element {
  const { day: d, price: x } = p, s = lastSaid('stock', (y) => y.priceId === x.priceId), busy = !!s && s.state === 'sending';
  if (s && canRetry(s)) {
    shownAgain(s, x);
    return (
      <div class="ow-u-prices-row">
        <div class="ow-u-prices-no" role="alert"><Tile icon="warning" tone="bad" /><span><b>{x.item.name}</b><small>Not sent</small></span><Switch compact name={x.item.name} on={s.say.out ? 'Out' : 'Have it'} words={['Have it', 'Out']} state="failed" onPick={(o) => pick(d, x, o)} /></div>
        <Pill icon="retry" class="again" onClick={() => { void again(s.key); }}>Try again</Pill>
      </div>
    );
  }
  const open = () => (isAsked(d, x.priceId) ? nav.push('prices/ask', { priceId: x.priceId }) : nav.push('prices/price', { priceId: x.priceId }));
  return (
    <div class={cx('ow-u-prices-row', x.saved && 'saved')}>
      <Line compact h={50} item={x.item} word={x.out ? 'Out' : 'Have it'} words={['Have it', 'Out']} state={busy ? 'busy' : undefined}
        fig={x.saved ? <span class="ow-u-prices-was"><Struck v={x.saved.was} /><Fig price={x.price} unit={x.item.unit} /></span> : <Fig price={x.price} unit={x.item.unit} />}
        after={x.saved ? undefined : ageWord(x.day, d.today)} onOpen={open} onPick={(o) => pick(d, x, o)} />
      {x.saved && <p><Face who={d.team.Sourcing} size={22} /><b>Price saved</b><span class="mono">{hm(x.saved.at)}</span></p>}
    </div>
  );
}
export const Rows = (p: { day: SupplierDay; list: Price[] }): JSX.Element => <div class="ow-u-prices-list">{p.list.map((x) => <Row key={x.priceId} day={p.day} price={x} />)}</div>;
