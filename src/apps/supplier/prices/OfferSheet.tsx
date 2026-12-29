/* Offer an item: what it is, on the phone's own keyboard, then its price on the pad. */
import type { JSX } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { hears, offerGo } from '../../../core/supplier/rules.ts';
import type { Say } from '../../../core/supplier/types.ts';
import { Foot, Pad } from '../parts/foot.tsx';
import { NotSent } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { day } from '../shell/store.ts';
import { Gone, Next, OfferFields, SheetHead } from './bits.tsx';
import { asIs, lastSaid, send } from './said.ts';
import { useTyping } from './typing.ts';

export function OfferSheet(p: { params: Params }): JSX.Element {
  const d = day.value, t = useTyping(false), input = useRef<HTMLInputElement>(null), first = p.params.name == null ? '' : String(p.params.name);
  const was = first ? lastSaid('offer', (x) => x.name === first) : null, before = was && was.state === 'refused' ? was.say : null;
  const [name, setName] = useState(first), [price, setPrice] = useState<number | null>(before ? before.price : null);
  const [focus, setFocus] = useState<'name' | 'price'>(before ? 'price' : 'name');
  useLayoutEffect(() => { if (!before && input.current) input.current.focus(); }, []);
  if (!d) return <Gone />;
  const s: Say = { kind: 'offer', name: name.trim(), price: price || 0 }, go = offerGo(name, price), no = asIs(was, s);
  const at = (f: 'name' | 'price') => { t.fresh(); setFocus(f); if (f === 'price' && input.current) input.current.blur(); };
  return (
    <main>
      <div class="su-body ow-u-prices-sheet offer">
        {no && <NotSent said={no} />}
        <SheetHead title="Offer an item" />
        <OfferFields name={name} price={price ? money(price) : ''} focus={focus} input={input} onName={setName} onFocus={at} />
        <Next who={d.team.Sourcing} end="Listed" />
      </div>
      <Foot dock go={go} who={hears(d, s)} said={no} onSend={() => { send(s, go.words, was); nav.back(); }}>
        {focus === 'price' && <Pad onKey={(k) => setPrice(t.press(price, k))} />}
      </Foot>
    </main>
  );
}
