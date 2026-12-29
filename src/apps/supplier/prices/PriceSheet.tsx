/* New price, from the price of a row; and cheaper for many ("From 20"), the same form with one box more. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { hears, priceGo, quickDown, quickUp, waitingPrice } from '../../../core/supplier/rules.ts';
import type { Say } from '../../../core/supplier/types.ts';
import { cx } from '../../../ui/util.tsx';
import { Pill } from '../parts/bits.tsx';
import { Foot, Pad } from '../parts/foot.tsx';
import { Editor } from '../parts/line.tsx';
import { NotSent } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { day } from '../shell/store.ts';
import { Gone, SheetHead } from './bits.tsx';
import { MANY, manyTotal, unitsOf } from './rules.ts';
import { asIs, lastSaid, send } from './said.ts';
import { numParam, useTyping } from './typing.ts';

export function PriceSheet(p: { params: Params }): JSX.Element {
  const d = day.value, id = Number(p.params.priceId), row = d ? d.prices.find((x) => x.priceId === id) : undefined, t = useTyping(false);
  const was = lastSaid('price', (x) => x.priceId === id), sent = d && row ? waitingPrice(d, row) : null;
  // It opens where they left it: what did not go, else what waits with Sourcing, else the price that stands.
  const before = was && was.state === 'refused' ? was.say : sent;
  const [price, setPrice] = useState<number | null>(before?.price ?? (row ? row.price : null));
  /** null: the one price. 0: how many is rubbed out. */
  const [from, setFrom] = useState<number | null>(before ? before.from ?? null : numParam(p.params.from));
  const [focus, setFocus] = useState<'from' | 'price'>('price');
  if (!d || !row) return <Gone />;
  const s: Say = from == null ? { kind: 'price', priceId: id, price: price || 0 } : { kind: 'price', priceId: id, price: price || 0, from };
  const go = priceGo(row, price, from, sent), no = asIs(was, s), unit = unitsOf(row.item.unit), many = row.from ? row.from.qty : MANY;
  const at = (f: string) => { t.fresh(); setFocus(f === 'from' ? 'from' : 'price'); };
  const quick = (from == null ? quickUp(row.price) : quickDown(row.price)).map((q) => ({ word: q.word, on: price === q.value, pick: () => { t.fresh(); setPrice(q.value); } }));
  const v = price ? money(price) : '';
  return (
    <main>
      <div class="su-body ow-u-prices-sheet">
        {no && <NotSent said={no} />}
        <SheetHead title="New price" />
        <div class={cx(from != null && v.length > 9 && 'ow-u-prices-long')}>
          <Editor plain item={row.item} word="New price" focus={focus} onFocus={at}
            fields={[...(from == null ? [] : [{ key: 'from', label: 'From', value: from ? String(from) : '', unit }]), { key: 'price', label: 'Price', value: v, was: price !== row.price ? money(row.price) : undefined }]} />
        </div>
        {from == null && <div><Pill line icon="chart" onClick={() => { setFrom(many); setPrice(row.price); at('price'); }}>From {many} · cheaper</Pill></div>}
      </div>
      <Foot dock go={go} who={hears(d, s)} said={no} total={from == null || no ? null : manyTotal(from, price)} label={`Total for ${from} ${unit}`} onSend={() => { send(s, go.words, was); nav.back(); }}>
        {focus === 'price' && <Pad quick={quick} onKey={(k) => setPrice(t.press(price, k))} />}
        {focus === 'from' && <Pad onKey={(k) => setFrom(t.press(from, k) || 0)} />}
      </Foot>
    </main>
  );
}
