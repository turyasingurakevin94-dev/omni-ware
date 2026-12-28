/* An item Sourcing wants (phone 3): its price, or Out. Asked is a guide, never typed. And the same, when it did not go. */
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { hears, itemGo, itemSay, minsSince } from '../../../core/supplier/rules.ts';
import type { ItemAsk, SupplierDay } from '../../../core/supplier/types.ts';
import { cx } from '../../../ui/util.tsx';
import { AskHead, askSub, askTitle } from '../parts/ask.tsx';
import { Foot, Pad } from '../parts/foot.tsx';
import { Editor } from '../parts/line.tsx';
import { NotSent } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { day, now } from '../shell/store.ts';
import { Gone, Next } from './bits.tsx';
import { itemTotal } from './rules.ts';
import { asIs, lastSaid, seeItem, seenItem, send, type SaidOf } from './said.ts';
import { numParam, useTyping } from './typing.ts';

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
  const typed = numParam(p.params.price), t = useTyping(typed != null), was = lastSaid('item', (x) => x.ref === ref), before = was && was.state === 'refused' ? setOf(was) : null;
  const [set, put] = useState<Set>({ price: typed ?? (before ? before.price : null), out: p.params.out != null ? !!p.params.out : !!before && before.out });
  const a = last.current;
  if (!d || !a) return <Gone />;
  const s = itemSay(a, set), go = itemGo(set), no = asIs(was, s);
  return (
    <main>
      <div class="su-body ow-u-prices-sheet">
        {no && <NotSent said={no} />}
        <AskHead who={a.by} title={askTitle(a.by)} sub={askSub(a.by, 1, 'item')} mins={minsSince(a.at, now.value)} onClose={() => nav.back()} />
        <Form ask={a} set={set} focus="price" onFocus={t.fresh} onPick={(out) => put({ ...set, out })} />
        {!set.out && <Next who={a.by} end="Listed" />}
      </div>
      <Foot dock go={go} who={hears(d, s)} total={no ? null : itemTotal(a, set)} said={no} onSend={() => { send(s, go.words, was); nav.back(); }}>
        {!set.out && <Pad onKey={(k) => put({ ...set, price: t.press(set.price, k) })} />}
      </Foot>
    </main>
  );
}
