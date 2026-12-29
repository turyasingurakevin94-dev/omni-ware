/*
 * The pickup. Coming (phone 5): how many are ready, a cell a piece, from all of it. After it is collected (phone 6): the
 * cash, the same goods counted in every hand, and Not right with its reasons already there.
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { CASH_WHY, hm, minsSince, needsReady, noneReady, readyDraft } from '../../../core/supplier/rules.ts';
import type { Pickup, PickupLine, SupplierDay } from '../../../core/supplier/types.ts';
import type { Params } from '../../../ui/stack.ts';
import { cx } from '../../../ui/util.tsx';
import { Call, Round, WasNow } from '../parts/bits.tsx';
import { LineBones } from '../parts/ask.tsx';
import { Foot, Pad } from '../parts/foot.tsx';
import { Face, itemIcon, Mark, Me, Tile, type MarkName } from '../parts/glyph.tsx';
import { SheetTop } from '../parts/hero.tsx';
import { NotRight } from '../parts/NotRight.tsx';
import { EmptyCard, NotSent } from '../parts/say.tsx';
import { MoneyLine, pickupTimes, Steps } from '../parts/steps.tsx';
import { nav } from '../shell/nav.ts';
import { day, drop, now, readySet, saidOn, setReady } from '../shell/store.ts';
import { useTrying } from './AskOnToday.tsx';
import { AnswerCard } from './bits.tsx';
import { PickupFoot } from './PickupFoot.tsx';
import { cellsOf, hands, shownReady, stageOf, typeCount, type Stage } from './rules.ts';
import './pickup.css';

const BIG: Record<Stage, [MarkName, string]> = { coming: ['truck', 'Coming'], ready: ['box', 'Ready'], collected: ['out', 'Collected'], checkedIn: ['shop', 'Checked in'] };

function Top(p: { d: SupplierDay; k: Pickup }): JSX.Element {
  const { d, k } = p, at = stageOf(k), none = noneReady(k), [icon, word]: [MarkName, string] = none ? ['ban', 'Out'] : BIG[at], times = pickupTimes(k), s = k.steps;
  const sub = none ? <span class="mono">{hm(s.ready as string)}</span> : at === 'checkedIn' ? (k.checkedBy ? `${k.checkedBy.name} · ${k.checkedBy.job}` : d.shop.name) : at === 'collected' ? <>{k.by.name} · <span class="mono">{hm(s.collected as string)}</span></>
    : s.coming ? <>Set off <span class="mono">{hm(s.coming)}</span>{` · ${minsSince(s.coming, now.value)} min ago`}</> : k.by.name;
  return (
    <SheetTop>
      <div class="ow-u-pickup-who"><Face who={k.by} size={44} /><span><b>{k.by.name}</b><small>{`${k.by.job} · ${d.shop.name}`}</small></span><Call phone={d.shop.phone} name={k.by.name} /><Round icon="close" label="Close" dark onClick={() => nav.back()} /></div>
      <div class={cx('ow-u-pickup-big', none && 'out')}><i><Mark name={icon} size={28} stroke={2.2} /></i><span><b>{word}</b><small>{sub}</small></span></div>
      {!none && <Steps dark done={times.length} now={times.length - 1} times={times} />}
      {!none && !s.collected && k.pays === 'cash' && <MoneyLine dark words={`${k.by.name} pays cash`} when="when collected" />}
    </SheetTop>
  );
}

const Head = (p: { l: PickupLine; size: number; children?: JSX.Element | false }): JSX.Element => (
  <div class="ow-u-pickup-item"><Tile icon={itemIcon(p.l.item)} tone="blue" size={p.size} /><span><b>{p.l.item.name}</b><small class="mono">{`${money(p.l.price)} each`}</small></span>{p.children}</div>
);

/** One cell a piece, in tens, so 56 can be counted. */
function Cells(p: { have: number; asked: number }): JSX.Element {
  const { all, full } = cellsOf(p.have, p.asked, 60), tens = Array.from({ length: Math.ceil(all / 10) }, (_x, t) => t * 10);
  return <div class="ow-u-pickup-cells" aria-hidden="true">{tens.map((t) => <div key={t}>{Array.from({ length: Math.min(10, all - t) }, (_x, i) => <i key={i} class={t + i < full ? 'full' : undefined} />)}</div>)}</div>;
}

/** How many of it are ready: one less, one more, or typed. */
function Setter(p: { l: PickupLine; v: number; text: string | null; onSet: (n: number) => void; onType: () => void }): JSX.Element {
  const { l, v } = p, typing = p.text != null, miss = l.asked - v, blank = p.text === '', box = useRef<HTMLElement>(null);
  // The line being typed, clear of the pad.
  useEffect(() => { if (typing && box.current) box.current.scrollIntoView({ block: 'nearest' }); }, [typing]);
  return (
    <section ref={box} class="su-card ow-u-pickup-set">
      <Head l={l} size={48}>{!blank && miss > 0 && <span class={cx('chip', !v && 'out')}>{v ? `Short · ${miss}` : <><Mark name="ban" size={16} stroke={2.6} />Out</>}</span>}</Head>
      <div class="set">
        <button type="button" aria-label="One less" disabled={v <= 0} onClick={() => p.onSet(v - 1)}><Mark name="minus" size={26} stroke={2.4} /></button>
        <button type="button" class="n" aria-label={`${v} of ${l.asked} ready: type it`} aria-pressed={typing} onClick={p.onType}><b class="mono">{typing ? p.text : v}</b>{typing && <i aria-hidden="true" />}<span class="mono">{`of ${l.asked}`}</span>{!typing && <Mark name="edit" size={16} stroke={2.3} />}</button>
        <button type="button" aria-label="One more" disabled={v >= l.asked} onClick={() => p.onSet(v + 1)}><Mark name="plus" size={26} stroke={2.4} /></button>
      </div>
      {!typing && <Cells have={v} asked={l.asked} />}
    </section>
  );
}

/** Not answered yet: how many are ready of each. */
function SayReady(p: { d: SupplierDay; k: Pickup; q: Params }): JSX.Element {
  const { d, k, q } = p, one = k.lines[0], s = saidOn(`pickup:${k.id}`), trying = useTrying(s), stuck = trying || (!!s && s.state === 'refused' && !s.code);
  // What they have set and not sent: still there after Undo, a look at another page, or a reload.
  const draft = readySet(k.id) || { ...readyDraft(k), ...(one && q.ready != null ? { [one.item.id]: Math.max(0, Math.min(one.asked, Number(q.ready))) } : {}) };
  // The line being typed, and what is typed so far ('' rubbed out); fresh: the next digit starts it again.
  const [typing, setTyping] = useState(q.typing && one ? one.item.id : ''), [text, setText] = useState<string | null>(null), fresh = useRef(true);
  const v = shownReady(s, draft), l = k.lines.find((x) => x.item.id === typing), show = text ?? (l ? String(v[l.item.id]) : '');
  const put = (id: string, n: number) => {
    const x = saidOn(`pickup:${k.id}`);
    if (x && x.state === 'sending') return;
    if (x && x.state === 'refused') void drop(x.key);
    setReady(k.id, { ...v, [id]: n });
  };
  const type = (id: string) => { fresh.current = true; setText(null); setTyping(id === typing ? '' : id); };
  const key = (c: string) => {
    if (!l) return;
    const t = typeCount(fresh.current && c !== 'del' ? '' : show, c, l.asked);
    fresh.current = false;
    setText(t);
    put(l.item.id, t === '' ? l.asked : Number(t));
  };
  return (
    <>
      <div class="su-body ow-u-pickup coming">
        {s && s.state === 'refused' && <NotSent said={s} />}
        {k.lines.map((x) => <Setter key={x.item.id} l={x} v={v[x.item.id]} text={!stuck && x === l ? show : null} onSet={(n) => { fresh.current = true; setText(null); put(x.item.id, n); }} onType={() => type(x.item.id)} />)}
      </div>
      <PickupFoot dock d={d} k={k} ready={v} said={s} blank={!!l && text === ''} sent={() => nav.back()}>{l && !stuck && <Pad onKey={key} />}</PickupFoot>
    </>
  );
}

/** The cash, as it was given. */
function Paid(p: { k: Pickup }): JSX.Element | null {
  const x = p.k.paid;
  return x ? <section class="su-card ow-u-pickup-paid"><Tile icon="cash" tone="white" size={52} /><span class="w"><span><b>{`Paid · ${x.how}`}</b><Face who={p.k.by} size={24} /><small class="mono">{hm(x.at)}</small></span><b class="mono">{money(x.amount)}</b></span></section> : null;
}

/** Whose count, how many: the bars are to one scale, so ends that are level agree. */
function Counts(p: { d: SupplierDay; k: Pickup; l: PickupLine }): JSX.Element {
  const { l, k, d } = p, most = l.asked % 4 === 0 && l.asked <= 60 ? l.asked / 4 : 15;
  return (
    <section class="su-card ow-u-pickup-counts">
      <Head l={l} size={44} />
      <ul>{hands(k, l, d.me.name.split(' ')[0]).map((h) => {
        const { all, full } = cellsOf(h.n, l.asked, most), agrees = h.tone === 'good';
        return (
          <li key={h.word} class={h.tone || undefined}>
            {h.who ? <Face who={h.who} size={34} /> : h.word === 'Ready' ? <Me name={d.me.name} size={34} /> : <Tile icon="shop" size={34} />}
            <span class="w"><b>{h.word}</b><small>{h.sub}</small></span>
            <span class="bar" aria-hidden="true">{Array.from({ length: all }, (_x, i) => <i key={i} class={i < full ? (agrees ? 'agrees' : 'full') : undefined} />)}</span>
            <b class="mono">{h.n}</b>
          </li>
        );
      })}</ul>
    </section>
  );
}

/** Not right, or what the shop answered to it. */
function Right(p: { d: SupplierDay; k: Pickup }): JSX.Element {
  const { d, k } = p, q = k.question, cash = q && q.why === 'how_much';
  if (q && q.answer === 'corrected') return <AnswerCard by={q.with} good title="Corrected" end={<Mark name="check" size={24} stroke={3} />}>{q.was != null && q.now != null && <WasNow was={q.was} now={q.now} />}</AnswerCard>;
  if (q && q.answer === 'kept') return <AnswerCard by={q.with} title="Kept as it was" end={<Call plain phone={d.shop.phone} name={q.with.name} />}>{<b class="mono fig">{cash && k.paid ? money(k.paid.amount) : k.lines.reduce((t, l) => t + (l.checkedIn ?? l.collected ?? l.asked), 0)}</b>}</AnswerCard>;
  return <NotRight about="pickup" id={k.id} reasons={k.paid ? CASH_WHY : CASH_WHY.filter((r) => r.why === 'how_many')} question={q} />;
}

const Nobody = (p: { icon: MarkName; title: string }): JSX.Element => <main><div class="su-body ow-u-pickup none"><div><Round icon="close" label="Close" onClick={() => nav.back()} /></div><EmptyCard icon={p.icon} title={p.title} /></div></main>;

export function PickupSheet(p: { params: Params }): JSX.Element {
  const d = day.value, k = d ? d.pickup : null, s = k ? saidOn(`pickup:${k.id}`) : null, trying = useTrying(s), tried = useRef(false), gone = !s || s.state === 'kept';
  useEffect(() => { if (trying) tried.current = true; else if (tried.current) { tried.current = false; if (gone) nav.back(); } }, [trying, gone]);
  if (!d) return <main><div class="su-body ow-u-pickup"><section class="su-card ow-u-pickup-bones"><LineBones /></section></div><Foot dock loading go={{ words: '', ok: false }} who={[]} onSend={() => undefined} /></main>;
  if (!k) { const been = d.done.length > 0; return <Nobody icon={been ? 'shop' : 'truck'} title={been ? 'Nothing on its way' : 'No one is coming'} />; }
  const asks: boolean = needsReady(k);
  return (
    <main>
      <Top d={d} k={k} />
      {asks || trying ? <SayReady key={k.id} d={d} k={k} q={p.params} /> : <div class="su-body ow-u-pickup"><Paid k={k} />{k.lines.map((l) => <Counts key={l.item.id} d={d} k={k} l={l} />)}{k.steps.collected && <Right d={d} k={k} />}</div>}
    </main>
  );
}
