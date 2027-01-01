/*
 * The pickup, as the order's page goes on (canvas 1 · Order page: After yes, Paid). On the way: what to have ready, one
 * slide. Collected: how many, and when. Paid: the one full confirmation page, with Something wrong? under it.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { firstWord } from '../../../core/names.ts';
import { CASH_WHY, hm, needsReady, noneReady, readyDraft, readySay, readySlide, pickupSums } from '../../../core/supplier/rules.ts';
import type { Pickup, PickupLine, SupplierDay } from '../../../core/supplier/types.ts';
import type { Params } from '../../../ui/stack.ts';
import { LineBones } from '../parts/ask.tsx';
import { Call, Round, WasNow } from '../parts/bits.tsx';
import { Foot } from '../parts/foot.tsx';
import { Face, Mark, type MarkName } from '../parts/glyph.tsx';
import { NotRight } from '../parts/NotRight.tsx';
import { EmptyCard, NotSent, Waits } from '../parts/say.tsx';
import { nav } from '../shell/nav.ts';
import { day, drop, readySet, saidOn, say, setReady } from '../shell/store.ts';
import { AnswerCard } from './bits.tsx';
import { ChangeLine, Goods, many, OrderSheet, Tiles, Track, type GoodsRow } from './order.tsx';
import { hands, shownReady } from './rules.ts';
import { useTrying } from './tries.ts';

/** How many of it, as far as it has gone; and where some went missing. */
function rowOf(d: SupplierDay, k: Pickup, l: PickupLine): GoodsRow {
  const miss = hands(k, l, firstWord(d.me.name)).filter((h) => h.tone === 'warn').pop();
  return { item: l.item, have: l.checkedIn ?? l.collected ?? l.ready ?? l.asked, of: l.asked, price: l.price, sum: k.paid ? pickupSums(k)[k.lines.indexOf(l)] : undefined, note: miss && miss.word !== 'Ready' ? `${miss.sub.replace('Short · ', '')} short when ${miss.word.toLowerCase()}` : undefined };
}

/** On the way: all of it is ready, or how many of each. */
function SayReady(p: { d: SupplierDay; k: Pickup; q: Params }): JSX.Element {
  const { k, q } = p, one = k.lines[0], s = saidOn(`pickup:${k.id}`), trying = useTrying(s);
  // What they have set and not sent: still there after Undo, a look at another page, or a reload.
  const draft = readySet(k.id) || { ...readyDraft(k), ...(one && q.ready != null ? { [one.item.id]: Math.max(0, Math.min(one.asked, Number(q.ready))) } : {}) };
  const v = shownReady(s, draft), less = k.lines.some((l) => v[l.item.id] !== l.asked);
  const [count, setCount] = useState(!!q.typing || less), [open, setOpen] = useState(one ? one.item.id : ''), [blank, setBlank] = useState(false);
  const put = (id: string, n: number) => {
    const x = saidOn(`pickup:${k.id}`);
    if (x && x.state === 'sending') return;
    if (x && x.state === 'refused') void drop(x.key);
    setReady(k.id, { ...v, [id]: n });
  };
  const go = blank ? { words: 'Type how many', ok: false } : readySlide(k, v), cash = k.pays === 'cash';
  return (
    <OrderSheet who={k.by} title={`${k.by.name} is coming`} sub={k.steps.coming ? `set off ${hm(k.steps.coming)}` : undefined} top={<Track done={1} now={1} cash={cash} />}
      foot={<Foot dock go={go} who={[]} said={s} onSend={() => { say(readySay(k, v), go.words); }} />}>
      {s && s.state === 'refused' && <NotSent said={s} />}
      {count ? k.lines.map((l) => {
        const id = l.item.id, n = v[id];
        return <ChangeLine key={id} item={l.item} asked={`${k.by.name} collects ${many(l.asked, l.item)}`} of={l.asked} have={blank && id === open ? null : n || l.asked} out={n === 0} open={id === open} off={trying}
          onOpen={() => { setBlank(false); setOpen(id === open ? '' : id); }} onHave={(x) => { setBlank(!x); if (x) put(id, x); }} onOut={(out) => { setBlank(false); put(id, out ? 0 : l.asked); }} />;
      }) : <Goods rows={k.lines.map((l) => ({ item: l.item, have: v[l.item.id], of: l.asked, price: l.price }))} words={`Pays ${cash ? 'cash' : 'later'}`} />}
      {!count && <Tiles who={k.by} onChange={() => setCount(true)} />}
    </OrderSheet>
  );
}

/** Not right, or what the shop answered to it. */
function Right(p: { d: SupplierDay; k: Pickup }): JSX.Element {
  const { d, k } = p, q = k.question, cash = q && q.why === 'how_much';
  if (q && q.answer === 'corrected') return <AnswerCard by={q.with} good title="Corrected" end={<Mark name="check" size={24} stroke={3} />}>{q.was != null && q.now != null && <WasNow was={q.was} now={q.now} />}</AnswerCard>;
  if (q && q.answer === 'kept') return <AnswerCard by={q.with} title="Kept as it was" end={<Call plain phone={d.shop.phone} name={q.with.name} />}>{<b class="mono fig">{cash && k.paid ? money(k.paid.amount) : k.lines.reduce((t, l) => t + (l.checkedIn ?? l.collected ?? l.asked), 0)}</b>}</AnswerCard>;
  return <NotRight about="pickup" id={k.id} reasons={k.paid ? CASH_WHY : CASH_WHY.filter((r) => r.why === 'how_many')} question={q} />;
}

function PaidPage(p: { d: SupplierDay; k: Pickup }): JSX.Element {
  const { d, k } = p, x = k.paid!, [wrong, setWrong] = useState(!!k.question || !!saidOn(`not:pickup:${k.id}`));
  return (
    <main class="ow-u-paid">
      <button type="button" class="x" aria-label="Close" onClick={() => nav.back()}><Mark name="close" size={18} stroke={2.4} /></button>
      <span class="tick"><Mark name="check" size={46} stroke={3} /></span>
      <h1>Paid</h1>
      <div class="sum"><i class="mono">UGX</i><b class="mono">{money(x.amount)}</b></div>
      <span class="by"><Face who={k.by} size={28} /><span>{`${k.by.name}, ${x.how.toLowerCase()} `}<span class="mono">{hm(x.at)}</span></span></span>
      <Goods navy rows={k.lines.map((l) => rowOf(d, k, l))} />
      {wrong ? <div class="right"><Right d={d} k={k} /></div> : <button type="button" class="wrong" onClick={() => setWrong(true)}>Something wrong?</button>}
      <div class="gap" />
      <button type="button" class="home" onClick={() => nav.back()}>Back to Today</button>
    </main>
  );
}

const Nobody = (p: { icon: MarkName; title: string }): JSX.Element => <main><div class="su-body ow-u-today-ask"><div><Round icon="close" label="Close" onClick={() => nav.back()} /></div><EmptyCard icon={p.icon} title={p.title} /></div></main>;

export function PickupSheet(p: { params: Params }): JSX.Element {
  const d = day.value, k = d ? d.pickup : null, s = k ? saidOn(`pickup:${k.id}`) : null, trying = useTrying(s);
  if (!d) return <main><div class="su-body ow-u-today-ask"><section class="su-card"><LineBones /></section></div><Foot dock loading go={{ words: '', ok: false }} who={[]} onSend={() => undefined} /></main>;
  if (!k) { const been = d.done.length > 0; return <Nobody icon={been ? 'shop' : 'truck'} title={been ? 'Nothing on its way' : 'No one is coming'} />; }
  const asks: boolean = needsReady(k);
  if (asks || trying) return <SayReady key={k.id} d={d} k={k} q={p.params} />;
  if (k.paid) return <PaidPage key={k.id} d={d} k={k} />;
  const st = k.steps, got = st.collected || st.checkedIn, none = noneReady(k), cash = k.pays === 'cash';
  const title = none ? 'You have none' : got ? `${k.by.name} collected` : `${k.by.name} is coming`, sub = none || !got ? (st.ready ? `${none ? 'you said so' : 'ready'} ${hm(st.ready)}` : undefined) : hm(got);
  return (
    <OrderSheet who={k.by} title={title} sub={sub} top={none ? null : <Track done={got ? 3 : st.ready ? 2 : 1} now={got ? (cash ? 3 : null) : st.ready ? 2 : 1} cash={cash} />}>
      <Waits said={s} />
      <Goods rows={k.lines.map((l) => rowOf(d, k, l))} words={none ? undefined : `Pays ${cash ? 'cash' : 'later'}`} />
      {got && <Right d={d} k={k} />}
    </OrderSheet>
  );
}
