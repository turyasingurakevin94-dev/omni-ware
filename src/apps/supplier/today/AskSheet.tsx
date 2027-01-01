/*
 * The order's page (canvas 1 · Order page): what they get, the goods, and one slide that says yes to all of it. Change price
 * and Remove item open the change page. Said, the same page says who is coming; once they set off it is the pickup's page.
 *
 *   today/ask                                  the order
 *   today/change { item?, price?, have? }      what do you have: each line folds; it goes back to the order
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { counted } from '../../../core/names.ts';
import { answerSay, answerTotal, askTotal, hm, orderGo, type Draft } from '../../../core/supplier/rules.ts';
import type { Ask, AskLine } from '../../../core/supplier/types.ts';
import type { Params } from '../../../ui/stack.ts';
import { Round } from '../parts/bits.tsx';
import { Foot } from '../parts/foot.tsx';
import { Mark } from '../parts/glyph.tsx';
import { NothingWaits, NotSent, Waits } from '../parts/say.tsx';
import { nav } from '../shell/nav.ts';
import { day, draftsOf, saidOn, say, setDraft } from '../shell/store.ts';
import { GoneLine, Rows } from './bits.tsx';
import { ChangeLine, Goods, many, OrderSheet, PaysCash, Tiles, Track, YouGet, type GoodsRow } from './order.tsx';
import { PickupSheet } from './PickupSheet.tsx';
import { answeredLines, notNeeded, shownDrafts } from './rules.ts';
import { isStuck, setLine, useTrying } from './tries.ts';
import './today.css';

const change = (item?: string) => nav.push('today/change', item ? { item } : {});
const Nothing = (p: { ready: boolean }): JSX.Element => <main><div class="su-body ow-u-today-ask"><div><Round icon="close" label="Close" onClick={() => nav.back()} /></div>{p.ready && <NothingWaits />}</div></main>;

/** Answered, and they have not set off. */
function Said(p: { ask: Ask }): JSX.Element {
  const { ask } = p, a = ask.answered!, lines = answeredLines(ask), none = lines.every((x) => x.have === 0), cash = ask.pays === 'cash';
  const rows: GoodsRow[] = lines.map((x) => ({ item: x.line.item, have: x.have, of: x.line.qty, price: x.price, was: x.line.price }));
  return (
    <OrderSheet who={ask.by} title={none ? 'You have none' : `${ask.by.name} is coming`} sub={`you said ${none ? 'so' : 'yes'} ${hm(a.at)}`} top={none ? null : <Track done={1} now={1} cash={cash} />}>
      <Waits said={saidOn('ask')} />
      <Goods rows={rows} words={none ? undefined : ask.pays ? `Pays ${cash ? 'cash' : 'later'}` : 'You get'} />
      {a.canChange && <Tiles who={ask.by} onChange={() => change()} />}
    </OrderSheet>
  );
}

export function AskSheet(p: { params: Params }): JSX.Element {
  const d = day.value, ask = d ? d.ask : null, s = saidOn('ask'), trying = useTrying(s);
  if (d && !ask && d.pickup) return <PickupSheet params={p.params} />;
  if (!d || !ask) return <Nothing ready={!!d} />;
  if (ask.answered && !trying && !isStuck(s)) return <Said ask={ask} />;
  const x = shownDrafts(ask, s, draftsOf(ask)), go = orderGo(ask, x), gone = notNeeded(d).inAsk, first = ask.lines[0]?.item.id;
  return (
    <OrderSheet who={ask.by} title={ask.again ? 'Asked again' : 'New order'} sub={counted(ask.lines.length, 'item')} top={<YouGet now={answerTotal(ask, x)} was={askTotal(ask)} />}
      foot={<Foot dock go={go} who={[]} said={s} onSend={() => { say(answerSay(ask, x), go.words); }} />}>
      {s && s.state === 'refused' && <NotSent said={s} />}
      <Goods rows={ask.lines.map((l) => { const v = x[l.item.id]; return { item: l.item, have: v.out ? 0 : v.have, of: l.qty, price: v.price || l.price, was: l.price }; })} />
      {gone.length > 0 && <Rows>{gone.map((n) => <GoneLine key={n.at} n={n} />)}</Rows>}
      <div class="push" />
      <div class="ow-u-order-acts"><button type="button" onClick={() => change(first)}><Mark name="edit" size={17} />Change price</button><button type="button" onClick={() => change(first)}><Mark name="close" size={17} stroke={2.4} />Remove item</button></div>
      {ask.pays === 'cash' && <PaysCash who={ask.by} />}
    </OrderSheet>
  );
}

export function ChangeSheet(p: { params: Params }): JSX.Element {
  const q = p.params, d = day.value, ask = d ? d.ask : null, s = saidOn('ask'), trying = useTrying(s);
  const [open, setOpen] = useState<string>(q.item ? String(q.item) : ask && ask.lines.length === 1 ? ask.lines[0].item.id : '');
  // The count rubbed out and not typed yet: the slide waits for it.
  const [blank, setBlank] = useState(false);
  const x = ask ? shownDrafts(ask, s, draftsOf(ask)) : {}, here = useRef({ ask, x });
  here.current = { ask, x };
  /** A price rubbed out and left: the line stands at the old one again. */
  const settle = () => { const { ask: a, x: y } = here.current; if (a) a.lines.forEach((z) => { const v = y[z.item.id]; if (v && v.price == null) setDraft(a, z.item.id, { ...v, price: z.price }); }); };
  useEffect(() => {
    const l = ask && ask.lines.find((y) => y.item.id === q.item), at = l && x[l.item.id];
    if (ask && l && at && (q.price != null || q.have != null)) setDraft(ask, l.item.id, { ...at, price: q.price == null ? at.price : Number(q.price), have: q.have == null ? at.have : Math.min(l.qty, Number(q.have)) });
    return settle;
  }, []);
  // They set off, or dropped it, while this was open: the order's page says which.
  const gone = !!d && (!ask || (!!ask.answered && !ask.answered.canChange));
  useEffect(() => { if (gone) nav.back(); }, [gone]);
  if (!d || !ask) return <Nothing ready={!!d} />;
  const put = (z: AskLine, v: Partial<Draft>) => setLine(ask, x, z.item.id, { ...x[z.item.id], ...v });
  const look = (id: string) => { settle(); setBlank(false); setOpen(id === open ? '' : id); };
  const go = blank ? { words: 'Type how many', ok: false } : orderGo(ask, x), off = trying || (!!s && s.state === 'sending');
  return (
    <OrderSheet who={ask.by} title={ask.answered ? 'Change it' : 'New order'} sub="what do you have?" top={<YouGet now={answerTotal(ask, x)} was={askTotal(ask)} />}
      foot={<Foot dock go={go} who={[]} said={s} onSend={() => { say(answerSay(ask, x), go.words); nav.back(); }} />}>
      {s && s.state === 'refused' && <NotSent said={s} />}
      {ask.lines.map((z) => {
        const v = x[z.item.id], id = z.item.id;
        return (
          <ChangeLine key={id} item={z.item} asked={`${ask.by.name} asked for ${many(z.qty, z.item)}`} of={z.qty} have={blank && id === open ? null : v.have} out={v.out} price={v.price} was={z.price} open={id === open} off={off}
            onOpen={() => look(id)} onHave={(n) => { setBlank(!n); if (n) put(z, { have: n }); }} onPrice={(n) => put(z, { price: n })} onOut={(out) => { setBlank(false); put(z, { out }); }} />
        );
      })}
    </OrderSheet>
  );
}
