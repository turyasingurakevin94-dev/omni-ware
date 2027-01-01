/*
 * Today: what the shop owes them and the day it comes; under Needs you, each thing that waits for them as one row that opens
 * its page (canvas 1 · Order page, Kevin 1 Jan 2027); what the shop still has, and what was done today.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { counted, firstWord } from '../../../core/names.ts';
import type { SaidNow } from '../../../core/supplier/hold.ts';
import { answerTotal, CASH_WHY, hm, minsSince, needsReady, noneReady, shopShort } from '../../../core/supplier/rules.ts';
import type { Ask, Done, Pickup, SupplierDay, Waiting, Who } from '../../../core/supplier/types.ts';
import { greeting } from '../../../core/time.ts';
import { cx } from '../../../ui/util.tsx';
import { AskCard, askSub, askTitle, LineBones, Waited } from '../parts/ask.tsx';
import { Pill, Sec, Struck } from '../parts/bits.tsx';
import { Foot } from '../parts/foot.tsx';
import { Face, itemIcon, Tile } from '../parts/glyph.tsx';
import { Hero, Owes } from '../parts/hero.tsx';
import { NotRight } from '../parts/NotRight.tsx';
import { Band, NoSignal, NothingWaits, NotSent, NotSentYet, WithWho } from '../parts/say.tsx';
import { isSheet, nav } from '../shell/nav.ts';
import { day, draftsOf, drop, now, online, readError, refresh, saidOn } from '../shell/store.ts';
import { Chev, GoesBackCard, GoneLine, Leaf, NotTodayCard, Rows } from './bits.tsx';
import { OrderRow } from './order.tsx';
import { perUnit } from '../prices/rules.ts';
import { answeredLines, goesBack, notNeeded, notToday, shownDrafts } from './rules.ts';
import { isStuck, useTrying } from './tries.ts';
import './today.css';

/** "12 min", "3 h", "2 days": how long they have waited. */
const longFor = (m: number): string => (m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h` : counted(Math.floor(m / 1440), 'day'));
const openPickup = () => nav.push('today/pickup');

/** Not asked any more: its reason is read once, and let go when they leave the page. */
function useSeen(s: SaidNow | null): void {
  const key = s && s.code ? s.key : '';
  useEffect(() => (key && !isSheet.peek() ? () => { void drop(key); } : undefined), [key]);
}

/** No signal: the answer as it waits here. */
const Kept = (p: { s: SaidNow; who: Who; total: number }): JSX.Element => <NotSentYet said={p.s} lead={<Face who={p.who} size={44} />} sub={<span class="mono">{money(p.total)}</span>} />;

/** The Buyer's order, as one row: it waits for an answer, or it has one. Its page does the rest. */
function AskOnToday(p: { ask: Ask }): JSX.Element {
  const { ask } = p, s = saidOn('ask'), trying = useTrying(s), open = () => nav.push('today/ask'), stuck = trying || isStuck(s);
  const x = shownDrafts(ask, s, draftsOf(ask)), said = answeredLines(ask), total = said.reduce((t, l) => t + l.have * l.price, 0);
  if (s && s.state === 'kept') return <Kept s={s} who={ask.by} total={total} />;
  const mins = minsSince(ask.at, now.value), sub = `${ask.by.name}, ${counted(ask.lines.length, 'item')}`;
  return (
    <>
      {s && s.state === 'refused' && <NotSent said={s} />}
      {ask.answered && !stuck ? <OrderRow who={ask.by} title={total ? `${ask.by.name} is coming` : 'You have none'} sub={total ? money(total) : 'You said so'} amount={null} word={!total ? hm(ask.answered.at) : said.every((l) => l.word === 'Yes') ? 'all of it' : 'changed'} tone={said.every((l) => l.word === 'Yes') ? 'good' : 'warn'} onClick={open} />
        : <OrderRow hot who={ask.by} title={ask.again ? 'Asked again' : 'New order'} sub={sub} amount={answerTotal(ask, x)} word={stuck ? 'not sent' : mins < 1 ? 'waiting now' : `${longFor(mins)} waiting`} tone="warn" onClick={open} />}
    </>
  );
}

/** They are on the way, or have the goods. */
function PickupOnToday(p: { k: Pickup }): JSX.Element {
  const { k } = p, s = saidOn(`pickup:${k.id}`), trying = useTrying(s), st = k.steps, hot: boolean = needsReady(k), total = k.lines.reduce((t, l) => t + (l.collected ?? l.ready ?? l.asked) * l.price, 0);
  useSeen(s);
  if (s && s.state === 'kept') return <Kept s={s} who={k.by} total={total} />;
  const none = noneReady(k), at = st.collected || st.ready || st.coming || st.yes;
  return (
    <>
      {s && s.state === 'refused' && <NotSent said={s} />}
      <OrderRow hot={hot} who={k.by} title={none ? 'You have none' : `${k.by.name} ${st.collected ? 'collected' : 'is coming'}`} sub={none ? 'You said so' : hot ? 'Is it ready?' : money(total)} amount={null}
        word={none ? hm(at) : trying || isStuck(s) ? 'not sent' : hot ? `set off ${hm(at)}` : st.collected ? (k.paid ? 'paid' : hm(at)) : `ready ${hm(at)}`} tone={hot || isStuck(s) ? 'warn' : 'good'} onClick={openPickup} />
    </>
  );
}

const WORD: Record<Waiting['kind'], string> = { price: 'New price', item: 'New price', offer: 'Offer', question: 'Not right' };
/** What the shop has to answer: a tap goes to where it is shown. */
function WaitRow(p: { w: Waiting; d: SupplierDay }): JSX.Element {
  const { w, d } = p, about = w.kind === 'question';
  const to = () => { if (about && w.with.job === 'Buyer' && d.pickup) openPickup(); else nav.tab(about ? 'money' : 'prices'); };
  return (
    <button type="button" class="ow-u-today-wait" onClick={to}>
      <Tile icon={about ? 'warning' : itemIcon(w.item)} tone="blue" size={44} />
      <span class="w"><b>{w.item ? w.item.name : WORD[w.kind]}</b><span><WithWho who={[w.with]} /></span></span>
      {(w.item || w.price != null) && <span class="fig"><small>{w.from ? `From ${w.from}` : WORD[w.kind]}</small>{w.price != null && <span>{!!w.was && <Struck v={w.was} />}<b class="mono">{money(w.price)}</b>{w.kind === 'item' && w.item && perUnit(w.item.unit) && <i>{perUnit(w.item.unit)}</i>}</span>}</span>}
      <Chev />
    </button>
  );
}

/**
 * Sourcing waits for prices (Kevin, 30 Dec 2026: Today said "Nothing waits" while an ask sat on the Prices tab). What
 * waits is on Today whoever asked; it is answered where it always was, on Prices: one way to do the job.
 */
function PricesWait(p: { d: SupplierDay }): JSX.Element | null {
  const { d } = p, a = d.priceAsk, items = d.itemAsks, first = items.length ? items.reduce((x, y) => (x.at < y.at ? x : y)) : null;
  const by = a ? a.by : first ? first.by : null, at = a ? a.at : first ? first.at : '';
  if (!by) return null;
  const names = [...items.map((x) => x.item.name), ...(a ? a.lines.map((l) => l.item.name) : [])], n = names.length;
  return (
    <button type="button" class="su-card ow-u-today-asks" aria-label={`${askTitle(by)}: ${names.join(', ')}. Open Prices`} onClick={() => nav.tab('prices')}>
      <Face who={by} size={44} />
      <span class="w"><b>{askTitle(by)}</b><span>{n === 1 ? names[0] : askSub(by, n, 'price')}</span></span>
      <Waited mins={minsSince(at, now.value)} /><Chev />
    </button>
  );
}

/** A supplier with nothing yet (no prices listed, nothing paid): how it goes, in three steps. It goes once they have either. */
function HowItGoes(): JSX.Element {
  return <div class="su-card ow-u-today-how" role="img" aria-label="How it goes: they ask, you say Yes, you are paid">{['They ask', 'Say Yes', 'Get paid'].map((w, i) => <span key={w}><i>{i + 1}</i>{w}</span>)}</div>;
}

/**
 * One thing sold today, as a row: what, how many, the money, how it was paid (Kevin, 1 Jan 2027: the big rings "make the
 * thing feel intense"). The count says "of" only when some did not come. The pickup still shown opens; its times are there.
 */
function DoneRow(p: { x: Done; k: Pickup | null }): JSX.Element {
  const { x } = p, k = p.k && p.k.id === x.pickupId, paid = x.how !== 'Later', short = x.of > 0 && x.qty < x.of;
  const inside = (
    <>
      <Tile icon={itemIcon(x.item)} tone="blue" size={40} />
      <span class="w"><b>{x.item.name}</b><small class={cx(short && 'short')}>{`${short ? `${x.qty} of ${x.of}` : x.qty} ${x.item.unit}`.trim()}</small></span>
      <span class="fig"><b class="mono">{money(x.amount)}</b><small class={cx(paid && 'good')}>{paid ? `Paid · ${x.how}` : 'Paid later'}</small></span>
      {k && <Chev />}
    </>
  );
  return k ? <button type="button" class="ow-u-today-done" onClick={openPickup}>{inside}</button> : <div class="ow-u-today-done">{inside}</div>;
}

function Section(p: { title: string; n: number; children: ComponentChildren }): JSX.Element {
  return <section class="ow-u-today-sec"><Sec title={p.title}><span class="mono">{p.n}</span></Sec>{p.children}</section>;
}

/** The day has not come yet: what will be there, and why it is not. */
function Coming(): JSX.Element {
  const off = !online.value;
  return (
    <main>
      <Hero title={greeting(now.value)} small />
      <div class="su-body ow-u-today">
        {off ? <NoSignal sub="Opens when it is back" /> : readError.value && <Band tone="bad" icon="warning" title="It did not open"><Pill icon="retry" onClick={() => { void refresh(); }}>Try again</Pill></Band>}
        <AskCard head={<span />} foot={<Foot go={{ words: '', ok: false }} who={[]} loading onSend={() => undefined} />}><LineBones /><LineBones /></AskCard>
      </div>
    </main>
  );
}

export function Today(): JSX.Element {
  const d = day.value, ask = saidOn('ask'), title = d ? `${greeting(now.value)}, ${firstWord(d.me.name)}` : '';
  useSeen(ask);
  if (!d) return <Coming />;
  const k = d.pickup, way = k && !k.steps.checkedIn ? k : null, next = d.owed.next, told = d.ask && d.ask.answered ? new Set(d.ask.lines.map((l) => l.item.id)) : null;
  // The answer's own rows say its new price already.
  const waiting = d.waiting.filter((w) => !(told && w.kind === 'price' && w.with.job === 'Buyer' && w.item && told.has(w.item.id)));
  const asked = !!d.priceAsk || d.itemAsks.length > 0, fresh = !d.prices.length && !d.done.length && !d.owed.total && !d.money.months.some((m) => m.amount > 0);
  const q = k ? saidOn(`not:pickup:${k.id}`) : null, stuck = !!q && (q.state === 'refused' || q.state === 'kept'), lost = !d.ask && !!ask && ask.state === 'refused';
  const askWaits = !!d.ask && (!d.ask.answered || isStuck(ask)) && !(ask && ask.state === 'kept'), hotWay: boolean = needsReady(way), needs = (askWaits ? 1 : 0) + (hotWay ? 1 : 0) + (asked ? 1 : 0);
  const askRow = d.ask ? <AskOnToday ask={d.ask} /> : null;
  return (
    <main>
      <Hero title={title} small class={cx('ow-u-today-hero', title.length > 20 && 'long')}>
        <div class="ow-u-today-owes"><Owes amount={d.owed.total} size={34} />{next && d.owed.total > 0 && <Leaf day={next.day} />}</div>
      </Hero>
      <div class="su-body ow-u-today">
        {lost && <NotSent said={ask} />}
        {needs > 0 ? <section class="ow-u-today-sec"><Sec title={<><i class="dot" />Needs you</>}><span class="mono">{needs}</span></Sec>{askRow}{hotWay && way && <PickupOnToday k={way} />}<PricesWait d={d} /></section> : askRow || (!way && <NothingWaits />)}
        {!d.ask && !way && !asked && fresh && <HowItGoes />}
        {notNeeded(d).alone.length > 0 && <Rows>{notNeeded(d).alone.map((n) => <GoneLine key={n.at} n={n} />)}</Rows>}
        {notToday(d).map((n) => <NotTodayCard key={n.at} n={n} by={d.team.Buyer} />)}
        {way && !hotWay && <PickupOnToday k={way} />}
        {k && stuck && <NotRight about="pickup" id={k.id} reasons={CASH_WHY} question={k.question} />}
        {goesBack(d).map((n) => <GoesBackCard key={n.at} n={n} />)}
        {waiting.length > 0 && <Section title={`With ${shopShort(d.shop.name)}`} n={waiting.length}><Rows>{waiting.map((w) => <WaitRow key={w.kind + (w.item ? w.item.id : w.at)} w={w} d={d} />)}</Rows></Section>}
        {d.done.length > 0 && <Section title="Done today" n={d.done.length}><Rows>{d.done.map((x) => <DoneRow key={x.pickupId + x.item.id} x={x} k={k} />)}</Rows></Section>}
      </div>
    </main>
  );
}
