/*
 * An item Sourcing wants: its price, or Out. And the same, when it did not go.
 *
 * The price says its size and what it is for (Kevin, 30 Dec 2026; 0207), with the rows the shop itself types a
 * supplier's price in (src/ui/SizeRows.tsx): the sizes the shop named are listed, one left empty is a size they do not
 * have, another is typed here; "For 1 [Ctn] of [24] [Pcs]" under each price. The phone's own keyboard, not the pad:
 * a size and a pack are words. Send waits until every price says what it is for.
 */
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { hears, itemGo, minsSince } from '../../../core/supplier/rules.ts';
import type { ItemAsk, Say, SupplierDay } from '../../../core/supplier/types.ts';
import { rowsNeed, SizeRows, sizesSeen, type SizeRow } from '../../../ui/SizeRows.tsx';
import { cx } from '../../../ui/util.tsx';
import { Waited } from '../parts/ask.tsx';
import { Pill, Round } from '../parts/bits.tsx';
import { Foot } from '../parts/foot.tsx';
import { Editor } from '../parts/line.tsx';
import { NotSent } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { day, now } from '../shell/store.ts';
import { Gone, Next } from './bits.tsx';
import { priceSay, rowsOf, saidAs, UNITS } from './priced.ts';
import { itemTotal } from './rules.ts';
import { asIs, lastSaid, seeItem, seenItem, send, type SaidOf } from './said.ts';
import { numParam } from './typing.ts';

interface Set { price: number | null; out: boolean }
const setOf = (x: SaidOf<'item'>): Set => ('out' in x.say ? { price: null, out: true } : { price: x.say.price, out: false });

function Form(p: { ask: ItemAsk; set: Set; focus: string; onFocus: () => void; onPick: (out: boolean) => void }): JSX.Element {
  const v = p.set.price ? money(p.set.price) : '';
  return (
    <div class={cx(v.length > 9 && 'ow-u-prices-long')}>
      <Editor item={p.ask.item} word={p.set.out ? 'Out' : 'New price'} words={['New price', 'Out']} focus={p.focus} onFocus={p.onFocus} onPick={p.onPick}
        fields={[{ key: 'qty', label: 'Asked', value: String(p.ask.qty), unit: p.ask.item.unit, fixed: true }, { key: 'price', label: 'Price', value: v }]} />
    </div>
  );
}

/** On the tab: not sent, with Try again; any touch opens it to change it. */
export function ItemStuck(p: { day: SupplierDay; said: SaidOf<'item'> }): JSX.Element | null {
  const a = p.day.itemAsks.find((x) => x.ref === p.said.say.ref) || seenItem(p.said.say.ref);
  if (!a) return null;
  seeItem(a);
  const open = () => nav.push('prices/item', { ref: a.ref });
  return (
    <div class="ow-u-prices-stuck">
      {p.said.state === 'refused' && <NotSent said={p.said} />}
      <Form ask={a} set={setOf(p.said)} focus="" onFocus={open} onPick={(out) => { if (out !== setOf(p.said).out) nav.push('prices/item', { ref: a.ref, out }); }} />
      <Foot go={{ words: p.said.words, ok: true }} who={[a.by]} said={p.said} onSend={() => undefined} />
    </div>
  );
}

export function ItemSheet(p: { params: Params }): JSX.Element {
  const d = day.value, ref = String(p.params.ref), live = d ? d.itemAsks.find((x) => x.ref === ref) || null : null, last = useRef(live);
  if (live) { last.current = live; seeItem(live); }
  const was = lastSaid('item', (x) => x.ref === ref), before = was && was.state === 'refused' ? was : null, a = last.current;
  const [rows, setRows] = useState<SizeRow[] | null>(null), [active, setActive] = useState(0);
  const [out, setOut] = useState(p.params.out != null ? !!p.params.out : !!before && 'out' in before.say);
  if (!d || !a) return <Gone />;
  // `a.sizes` is not there from a server before 0207: none.
  const own = a.sizes || [], shown = rows || rowsOf(before && !('out' in before.say) ? before.say : null, own, numParam(p.params.price));
  // Only the rows with a price are the answer: a size left empty is one they do not have.
  const seen = sizesSeen(shown, UNITS).filter((x) => Number(x.price) > 0), need = rowsNeed(seen), price = out ? null : priceSay(seen, own), said: Say | null = price && { kind: 'item', ref: a.ref, ...price };
  const s: Say = out ? { kind: 'item', ref: a.ref, out: true } : said || { kind: 'item', ref: a.ref, price: 0 };
  const one = price && !price.sizes ? price : null, first = seen[0] && seen[0].per;
  const go = out ? itemGo({ price: null, out: true })
    : said && first ? { ...itemGo({ price: first.price, out: false }), words: `New price · ${saidAs(seen)}` }
    : { ...itemGo({ price: null, out: false }), words: need || (seen.length ? 'Price for 1 what?' : 'Price or Out?') };
  const no = asIs(was, s), asked = `${a.by.name} asks${a.qty ? ` · ${a.qty}${a.item.unit ? ` ${a.item.unit}` : ''}` : ''}`;
  return (
    <main>
      <header class="su-hero ow-u-prices-top">
        <div class="su-hello"><Round dark icon="back" label="Back" onClick={() => nav.back()} /><div><h1 class="small">{a.item.name}</h1><p>{asked}</p></div><Waited mins={minsSince(a.at, now.value)} /></div>
      </header>
      <div class="su-body ow-u-prices-sheet sized">
        {no && <NotSent said={no} />}
        {!out && <SizeRows rows={shown} active={active} units={UNITS} worked on={(r, i) => { setRows(r); setActive(i); }} />}
        {out
          ? <div class="su-card su-empty"><b>{`Out · ${a.item.name}`}</b><Pill soft icon="revert" onClick={() => setOut(false)}>I have it</Pill></div>
          : !seen.length && <Pill soft icon="ban" class="ow-u-prices-out" onClick={() => setOut(true)}>I don’t have it</Pill>}
        {!out && said && <Next who={a.by} end="Listed" />}
      </div>
      <Foot dock go={go} who={hears(d, s)} total={no || !one ? null : itemTotal(a, { price: one.price, out: false })} said={no} onSend={() => { send(s, go.words, was); nav.back(); }} />
    </main>
  );
}
