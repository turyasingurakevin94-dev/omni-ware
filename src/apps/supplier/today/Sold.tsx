/*
 * Sold today (canvas "Supplier app: five looks for an incoming order", Today-new and Today-sold; Kevin, 1 Jan 2027: "done
 * today list is endless"). On Today it is one line in the navy top; its page has a row per item, each folding open to its sales.
 *
 *   <SoldTile d={d} />      in Today's top, when anything was sold
 *   today/sold              the page
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { counted } from '../../../core/names.ts';
import type { Done, Pickup, SupplierDay } from '../../../core/supplier/types.ts';
import { cx } from '../../../ui/util.tsx';
import { Round } from '../parts/bits.tsx';
import { itemIcon, Mark, Tile } from '../parts/glyph.tsx';
import { SheetTop } from '../parts/hero.tsx';
import { nav } from '../shell/nav.ts';
import { day } from '../shell/store.ts';
import { many } from './order.tsx';
import { soldToday, type SoldItem } from './rules.ts';
import './sold.css';

export function SoldTile(p: { d: SupplierDay }): JSX.Element | null {
  if (!p.d.done.length) return null;
  const s = soldToday(p.d.done);
  return (
    <button type="button" class="ow-u-sold-tile" onClick={() => nav.push('today/sold')}>
      <i><Mark name="check" size={20} stroke={2.6} /></i><span><b>Sold today</b><small>{counted(s.sales, 'sale')}</small></span><b class="mono">{money(s.total)}</b><Mark name="chevron-right" size={17} stroke={2.2} />
    </button>
  );
}

/** Its sales drawn before the rest are asked for. */
const FIRST = 4;
function Sale(p: { x: Done; k: Pickup | null }): JSX.Element {
  const { x } = p, short = x.of > 0 && x.qty < x.of, each = x.qty ? x.amount / x.qty : 0;
  const words = <><span class={cx('mono', short && 'short')}>{`${short ? `${x.qty} of ` : ''}${many(short ? x.of : x.qty, x.item)}${each && Number.isInteger(each) ? ` × ${money(each)}` : ''}`}{x.how === 'Later' && <em>paid later</em>}</span><b class="mono">{money(x.amount)}</b></>;
  // The last pickup still opens: its times, and Something wrong?
  return p.k && p.k.id === x.pickupId ? <button type="button" class="sale" onClick={() => nav.push('today/pickup')}>{words}<Mark name="chevron-right" size={16} stroke={2.2} /></button> : <div class="sale">{words}</div>;
}

function ItemRow(p: { g: SoldItem; k: Pickup | null; open: boolean; onOpen: () => void }): JSX.Element {
  const { g } = p, [all, setAll] = useState(false), n = g.sales.length, shown = all || n <= FIRST + 1 ? g.sales : g.sales.slice(0, FIRST);
  return (
    <section class={cx('ow-u-sold-item', p.open && 'open')}>
      <button type="button" class="head" aria-expanded={p.open} onClick={p.onOpen}>
        <Tile icon={itemIcon(g.item)} tone="blue" size={44} /><span class="w"><b>{g.item.name}</b><small>{`${many(g.qty, g.item)}, ${counted(n, 'sale')}`}</small></span><b class="mono">{money(g.amount)}</b><Mark name={p.open ? 'chevron-up' : 'chevron-down'} size={18} stroke={2.2} />
      </button>
      {p.open && <div class="sales">{shown.map((x, i) => <Sale key={x.pickupId + i} x={x} k={p.k} />)}{shown.length < n && <button type="button" class="more" onClick={() => setAll(true)}>{`${n - shown.length} more sales`}</button>}</div>}
    </section>
  );
}

export function SoldPage(): JSX.Element {
  const d = day.value, s = soldToday(d ? d.done : []), [open, setOpen] = useState(s.items.length === 1 ? s.items[0].item.id : '');
  return (
    <main class="ow-u-sold">
      <SheetTop>
        <div class="top"><h1>Sold today</h1><Round icon="close" label="Close" dark onClick={() => nav.back()} /></div>
        <div class="sum"><small class="mono">UGX</small><b class="mono">{money(s.total)}</b></div>
        <span class="said">{counted(s.sales, 'sale')}{s.total > 0 && (s.later === 0 ? ', all paid' : s.later === s.total ? ', paid later' : <>, <em class="mono">{money(s.later)}</em> paid later</>)}</span>
      </SheetTop>
      <div class="su-body list">{s.items.map((g) => { const id = g.item.id; return <ItemRow key={id + g.item.unit} g={g} k={d ? d.pickup : null} open={open === id} onOpen={() => setOpen(open === id ? '' : id)} />; })}</div>
    </main>
  );
}
