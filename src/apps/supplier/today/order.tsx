/*
 * The parts of an order's page (Kevin's choice, 1 Jan 2027: "lets go with this design"; canvas "Supplier app: five looks
 * for an incoming order", 1 · Order page), from the Agent app's own order page: a navy top with who, the word and the
 * money, the goods on one white card, one slide in the dock.
 *
 *   <OrderSheet who title sub top={<Gets … />} foot={…}>…</OrderSheet>
 *   <YouGet now={390000} was={480000} />       the money, the figure before struck beside it
 *   <Track done={1} now={1} cash />            Yes → Ready → Collected → Paid
 *   <Goods rows={…} total={480000} words="Pays cash" />
 *   <ChangeLine … />                           one line opened: how many, the price, or none of it
 *   <OrderRow … />                             the same order on Today, as one row
 */
import type { ComponentChildren, JSX } from 'preact';
import { money } from '../../../core/money.ts';
import { unitA, unitsOf } from '../../../core/names.ts';
import type { Item, Who } from '../../../core/supplier/types.ts';
import { cx } from '../../../ui/util.tsx';
import { Struck } from '../parts/bits.tsx';
import { Face, itemIcon, Mark, Tile, type MarkName } from '../parts/glyph.tsx';
import { nav } from '../shell/nav.ts';
import { day } from '../shell/store.ts';
import './order.css';

export function OrderSheet(p: { who: Who; title: string; sub?: string; top?: ComponentChildren; foot?: ComponentChildren; children: ComponentChildren }): JSX.Element {
  const d = day.value;
  return (
    <main class="ow-u-order">
      <div class="page">
        <header>
          <span class="grab" aria-hidden="true" />
          <div class="who">
            <Face who={p.who} size={44} /><span><b>{p.who.name}</b><small>{d ? d.shop.name : ''}</small></span>
            {d && d.shop.phone && <a class="call" href={`tel:${d.shop.phone.replace(/[^\d+]/g, '')}`} aria-label={`Call ${p.who.name}`}><Mark name="phone" size={17} />Call</a>}
            <button type="button" class="x" aria-label="Close" onClick={() => nav.back()}><Mark name="close" size={18} stroke={2.4} /></button>
          </div>
          <div class="word"><h1>{p.title}</h1>{p.sub && <span>{p.sub}</span>}</div>
          {p.top}
        </header>
        <div class="in">{p.children}</div>
      </div>
      {p.foot}
    </main>
  );
}

export function YouGet(p: { now: number; was?: number | null }): JSX.Element {
  return <div class="ow-u-order-get"><small>You get</small><span><i class="mono">UGX</i><b class="mono">{money(p.now)}</b>{p.was != null && p.was !== p.now && <Struck v={p.was} />}</span></div>;
}

/** What has happened is ticked; `now` is the one to do next. Paid is a step only when they pay at the stall. */
export function Track(p: { done: number; now: number | null; cash: boolean }): JSX.Element {
  const all: [string, MarkName][] = [['Yes', 'check'], ['Ready', 'box'], ['Collected', 'truck'], ...(p.cash ? [['Paid', 'cash'] as [string, MarkName]] : [])], n = all.length;
  return (
    <ol class="ow-u-order-track" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
      {all.map(([w, icon], i) => {
        const done = i < p.done, now = i === p.now;
        return <li key={w} class={cx(done && 'done', now && 'now', (done || now) && i > 0 && 'lit')} aria-current={now ? 'step' : undefined}><i><Mark name={done ? 'check' : icon} size={now ? 18 : 14} stroke={2.6} /></i>{w}</li>;
      })}
    </ol>
  );
}

/** "8 rolls", "60 pcs" */
export const many = (n: number, item: Item): string => `${n} ${unitsOf(n, item.unit)}`.trim();

/** have of `of`, at `price`; was: the price asked, when theirs is different. */
export interface GoodsRow { item: Item; have: number; of: number; price: number; was?: number; note?: string; /** What was paid for it, when that is known: never worked out again from a rounded price. */ sum?: number }
export const rowTotal = (rows: GoodsRow[]): number => rows.reduce((t, r) => t + (r.sum ?? r.have * r.price), 0);

export function Goods(p: { rows: GoodsRow[]; words?: string; navy?: boolean }): JSX.Element {
  return (
    <section class={cx('ow-u-order-goods', p.navy && 'navy')}>
      {p.rows.map((r) => {
        const out = r.have === 0, short = !out && r.have < r.of, dearer = r.was != null && r.was !== r.price;
        return (
          <div key={r.item.id} class={cx('line', out && 'out')}>
            <Tile icon={itemIcon(r.item)} tone={p.navy ? undefined : out ? 'plain' : 'blue'} size={44} />
            <span class="w"><b>{r.item.name}</b><small class={cx('mono', (short || dearer) && 'warn')}>{out ? 'Not available' : `${short ? `${r.have} of ` : ''}${many(r.of, r.item)} × ${money(r.price)}`}</small>{r.note && <small class="warn">{r.note}</small>}</span>
            <b class="mono">{money(r.sum ?? r.have * r.price)}</b>
          </div>
        );
      })}
      {p.words && <div class="sum"><span>{p.words}</span><b class="mono">{money(rowTotal(p.rows))}</b></div>}
    </section>
  );
}

const digits = (e: Event, n: number): string => (e.target as HTMLInputElement).value.replace(/\D/g, '').replace(/^0+/, '').slice(0, n);

/** A line that folds (Kevin: "make collapsable"). Open: how many they have, the price, or none of it. No `price`: only how many. */
export function ChangeLine(p: {
  item: Item; asked: string; of: number; have: number | null; out: boolean; price?: number | null; was?: number; open: boolean; off?: boolean;
  onOpen: () => void; onHave: (n: number | null) => void; onPrice?: (v: number | null) => void; onOut: (out: boolean) => void;
}): JSX.Element {
  const n = p.have ?? 0, name = p.item.name, short = p.have != null && n < p.of, dearer = p.price != null && p.was != null && p.price !== p.was;
  const said = p.out ? 'I don’t have it' : `${short ? `${n} of ` : ''}${many(p.of, p.item)}${p.price != null ? ` × ${money(p.price)}` : ''}`;
  return (
    <section class={cx('ow-u-order-change', p.open && 'open')}>
      <button type="button" class="head" aria-expanded={p.open} onClick={p.onOpen}>
        <Tile icon={itemIcon(p.item)} tone={p.out ? 'plain' : 'blue'} size={44} />
        <span class="w"><b>{name}</b><small class={cx('mono', !p.open && (p.out || short || dearer) && 'warn')}>{p.open ? p.asked : said}</small></span>
        <i><Mark name={p.open ? 'chevron-up' : 'edit'} size={18} stroke={2.2} /></i>
      </button>
      {p.open && !p.out && (
        <div class="set">
          <div class="f"><span>I have</span>
            <div class="count">
              <button type="button" aria-label="One fewer" disabled={p.off || n <= 1} onClick={() => p.onHave(n - 1)}><Mark name="minus" size={20} stroke={2.4} /></button>
              <input class="mono" inputMode="numeric" aria-label={`How many ${name}`} disabled={p.off} value={p.have == null ? '' : String(n)} onFocus={(e) => e.currentTarget.select()} onInput={(e) => { const t = digits(e, 6); p.onHave(t ? Math.min(p.of, Number(t)) : null); }} />
              <button type="button" aria-label="One more" disabled={p.off || n >= p.of} onClick={() => p.onHave(n + 1)}><Mark name="plus" size={20} stroke={2.4} /></button>
            </div>
          </div>
          {p.onPrice && <label class="f"><span class="one">{`Price for a ${unitA(p.item.unit)}`}</span><input class="mono price" inputMode="numeric" aria-label={`Price of ${name}`} disabled={p.off} value={p.price ? money(p.price) : ''} onInput={(e) => { const t = digits(e, 9); p.onPrice?.(t ? Number(t) : null); }} /></label>}
        </div>
      )}
      {p.open && <button type="button" class="none" disabled={p.off} onClick={() => p.onOut(!p.out)}>{p.out ? 'I have it' : 'I don’t have it'}</button>}
    </section>
  );
}

/** Two things they can still do, side by side. */
export function Tiles(p: { who: Who; onChange: () => void }): JSX.Element {
  const phone = day.value ? day.value.shop.phone : '';
  return (
    <div class="ow-u-order-tiles">
      <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}><i class="good"><Mark name="phone" size={18} /></i>{`Call ${p.who.name}`}</a>
      <button type="button" onClick={p.onChange}><i><Mark name="edit" size={18} /></i>Change</button>
    </div>
  );
}
export const PaysCash = (p: { who: Who }): JSX.Element => <div class="ow-u-order-cash"><Tile icon="cash" tone="good" size={44} /><span><b>{`${p.who.name} pays cash`}</b><small>when collected</small></span></div>;

/** An order on Today. `hot`: it waits for their answer, so it has the red line round it (Kevin: "so that suppliers can work on it in time"). */
export function OrderRow(p: { who: Who; title: string; sub: string; amount: number | null; word: string; tone?: 'warn' | 'good'; hot?: boolean; /** On the way: the truck, in place of the face. */ truck?: boolean; onClick: () => void }): JSX.Element {
  return (
    <button type="button" class={cx('ow-u-order-row', p.hot && 'hot')} onClick={p.onClick}>
      {p.truck ? <Tile icon="truck" tone="good" size={44} /> : <Face who={p.who} size={44} />}
      <span class="w"><b>{p.title}</b><small>{p.sub}</small></span>
      <span class="fig">{p.amount != null && <b class="mono">{money(p.amount)}</b>}<small class={p.tone}>{p.word}</small></span>
      <Mark name="chevron-right" size={17} stroke={2.2} class="ow-u-today-chev" />
    </button>
  );
}
