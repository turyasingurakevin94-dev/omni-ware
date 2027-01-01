/*
 * Today (phones 3 and 7, and the states between them): what the shop owes them and the day it comes, the ask answered in
 * place, the pickup, what the shop still has, and what was done today.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { firstWord } from '../../../core/names.ts';
import type { SaidNow } from '../../../core/supplier/hold.ts';
import { CASH_WHY, hm, minsSince, needsReady, noneReady, shopShort } from '../../../core/supplier/rules.ts';
import type { Done, Pickup, SupplierDay, Waiting } from '../../../core/supplier/types.ts';
import { greeting } from '../../../core/time.ts';
import { cx } from '../../../ui/util.tsx';
import { AskCard, askSub, askTitle, LineBones, Waited } from '../parts/ask.tsx';
import { Call, Pill, Sec, Struck } from '../parts/bits.tsx';
import { Foot } from '../parts/foot.tsx';
import { Face, itemIcon, Tile } from '../parts/glyph.tsx';
import { Hero, Owes } from '../parts/hero.tsx';
import { NotRight } from '../parts/NotRight.tsx';
import { Band, NoSignal, NothingWaits, NotSent, NotSentYet, WithWho } from '../parts/say.tsx';
import { Chain, MoneyLine, pickupTimes, Steps } from '../parts/steps.tsx';
import { isSheet, nav } from '../shell/nav.ts';
import { day, drop, now, online, readError, refresh, saidOn } from '../shell/store.ts';
import { AskOnToday, useTrying } from './AskOnToday.tsx';
import { Chev, Ended, GoesBackCard, GoneLine, Leaf, NoneRow, NotTodayCard, Rows } from './bits.tsx';
import { perUnit } from '../prices/rules.ts';
import { PickupFoot } from './PickupFoot.tsx';
import { goesBack, notNeeded, notToday, shownReady, stageOf } from './rules.ts';
import './today.css';

const openPickup = () => nav.push('today/pickup');

/** Not asked any more: its reason is read once, and let go when they leave the page. */
function useSeen(s: SaidNow | null): void {
  const key = s && s.code ? s.key : '';
  useEffect(() => (key && !isSheet.peek() ? () => { void drop(key); } : undefined), [key]);
}

/** They are on the way, or have the goods: who, and how far. It opens the pickup. */
function OnTheWay(p: { p: Pickup }): JSX.Element {
  const { p: k } = p, times = pickupTimes(k), first = k.lines[0], more = k.lines.length - 1;
  const word = { coming: 'is coming', ready: 'is coming', collected: 'collected', checkedIn: 'collected' }[stageOf(k)];
  return (
    <button type="button" class="ow-u-today-way" onClick={openPickup}>
      <span class="who"><Face who={k.by} size={44} /><span class="w"><b>{`${k.by.name} ${word}`}</b>{first && <small>{`${first.item.name} · ${more ? `+${more}` : first.collected ?? first.ready ?? first.asked}`}</small>}</span><Chev /></span>
      <Chain><Steps done={times.length} now={needsReady(k) ? times.length - 1 : null} times={times} />{needsReady(k) && k.pays === 'cash' && <MoneyLine words={`${k.by.name} pays cash`} when="when collected" />}</Chain>
    </button>
  );
}

function PickupOnToday(p: { d: SupplierDay; k: Pickup }): JSX.Element {
  const { d, k } = p, s = saidOn(`pickup:${k.id}`), trying = useTrying(s), icon = itemIcon(k.lines[0]?.item);
  useSeen(s);
  if (s && s.state === 'kept') return <NotSentYet said={s} lead={<Tile icon={icon} tone="blue" size={44} />} sub={<span class="mono">{money(k.lines.reduce((t, l) => t + (l.ready ?? l.asked) * l.price, 0))}</span>} />;
  const stuck = trying || (!!s && s.state === 'refused' && !s.code);
  return (
    <>
      {s && s.state === 'refused' && <NotSent said={s} />}
      {stuck ? <div class="ow-u-today-foot"><PickupFoot d={d} k={k} said={s} ready={shownReady(s, {})} /></div> : null}
      {noneReady(k) ? <Rows>{k.lines.map((l) => <NoneRow key={l.item.id} l={l} />)}<Ended at={hm(k.steps.ready as string)}><Call plain phone={d.shop.phone} name={k.by.name} /></Ended></Rows> : <OnTheWay p={k} />}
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
  return (
    <main>
      <Hero title={title} small class={cx('ow-u-today-hero', title.length > 20 && 'long')}>
        <div class="ow-u-today-owes"><Owes amount={d.owed.total} size={34} />{next && d.owed.total > 0 && <Leaf day={next.day} />}</div>
      </Hero>
      <div class="su-body ow-u-today">
        {lost && <NotSent said={ask} />}
        {d.ask ? <AskOnToday d={d} ask={d.ask} /> : !way && !asked && <NothingWaits />}
        <PricesWait d={d} />
        {!d.ask && !way && !asked && fresh && <HowItGoes />}
        {notNeeded(d).alone.length > 0 && <Rows>{notNeeded(d).alone.map((n) => <GoneLine key={n.at} n={n} />)}</Rows>}
        {notToday(d).map((n) => <NotTodayCard key={n.at} n={n} by={d.team.Buyer} />)}
        {way && <PickupOnToday d={d} k={way} />}
        {k && stuck && <NotRight about="pickup" id={k.id} reasons={CASH_WHY} question={k.question} />}
        {goesBack(d).map((n) => <GoesBackCard key={n.at} n={n} />)}
        {waiting.length > 0 && <Section title={`With ${shopShort(d.shop.name)}`} n={waiting.length}><Rows>{waiting.map((w) => <WaitRow key={w.kind + (w.item ? w.item.id : w.at)} w={w} d={d} />)}</Rows></Section>}
        {d.done.length > 0 && <Section title="Done today" n={d.done.length}><Rows>{d.done.map((x) => <DoneRow key={x.pickupId + x.item.id} x={x} k={k} />)}</Rows></Section>}
      </div>
    </main>
  );
}
