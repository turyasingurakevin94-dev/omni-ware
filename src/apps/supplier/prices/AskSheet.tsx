/* The price check opened (phone 2): the lines in their order, the one they touch opened where it stands, its price typed there. */
import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { hears, minsSince, pricesGo, pricesSay, pricesWords, quickUp } from '../../../core/supplier/rules.ts';
import { AskHead, askSub, askTitle } from '../parts/ask.tsx';
import { Foot, Quick } from '../parts/foot.tsx';
import { Editor, Line } from '../parts/line.tsx';
import { NotSent } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { day, draftsOf, now, setDraft } from '../shell/store.ts';
import { Fig, Gone } from './bits.tsx';
import { lineWords } from './rules.ts';
import { asIs, lastSaid, send } from './said.ts';
import { numParam } from './typing.ts';

export function AskSheet(p: { params: Params }): JSX.Element {
  const d = day.value, live = d ? d.priceAsk : null, last = useRef(live), box = useRef<HTMLDivElement>(null);
  if (live) last.current = live;
  const ask = last.current, typed = numParam(p.params.price);
  const was = ask ? lastSaid('prices', (x) => x.ref === ask.ref) : null;
  const [open, setOpen] = useState(numParam(p.params.priceId));
  // What did not go opens with no line being typed: Try again is what they came for.
  const [typing, setTyping] = useState(!was || was.state !== 'refused');
  useLayoutEffect(() => {
    if (ask && typed != null && open != null) setDraft(ask, String(open), { ...draftsOf(ask)[String(open)], price: typed, out: false });
  }, []);
  useEffect(() => { if (box.current) box.current.scrollIntoView({ block: 'nearest' }); }, [open, typing]);
  if (!d || !ask) return <Gone />;
  const x = draftsOf(ask), words = pricesWords(ask, x), s = pricesSay(ask, x), go = pricesGo(ask, x), no = asIs(was, s);
  const touch = (id: number) => { setOpen(id); setTyping(true); };
  const line = ask.lines.find((l) => l.priceId === open), mine = line ? x[String(line.priceId)] : null;
  const put = (price: number | null) => { if (line && mine) setDraft(ask, String(line.priceId), { ...mine, price }); };
  return (
    <main>
      <div class="su-body ow-u-prices-sheet lines">
        {no && <NotSent said={no} />}
        <AskHead who={ask.by} title={askTitle(ask.by)} sub={askSub(ask.by, ask.lines.length, 'price')} mins={minsSince(ask.at, now.value)} onClose={() => nav.back()} />
        {ask.lines.map((l, i) => {
          const id = String(l.priceId), y = x[id], pick = (out: boolean) => setDraft(ask, id, { ...y, out });
          return l === line
            ? <div key={id} ref={box} class="open"><Editor item={l.item} word={words[i]} words={lineWords(l, y)} focus={typing ? 'price' : ''} onFocus={() => touch(l.priceId)} auto={typing} onType={(_, d) => put(Number(d) || null)} onPick={pick} fields={[{ key: 'price', label: 'Price', value: y.price ? money(y.price) : '', was: y.price !== l.price ? money(l.price) : undefined }]} /></div>
            : <div key={id} class="flat"><Line h={48} item={l.item} word={words[i]} words={lineWords(l, y)} fig={<Fig price={y.price || l.price} unit={l.item.unit} />} onOpen={() => touch(l.priceId)} onPick={pick} /></div>;
        })}
      </div>
      <Foot dock go={go} who={hears(d, s)} said={no} onSend={() => { send(s, go.words, was); nav.back(); }}>
        {line && mine && typing && !mine.out && <Quick items={quickUp(line.price).map((q) => ({ word: q.word, on: mine.price === q.value, pick: () => put(q.value) }))} />}
      </Foot>
    </main>
  );
}
