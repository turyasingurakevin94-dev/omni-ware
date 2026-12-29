/*
 * The parts only Money has (docs/canvas/supplier-agent/tools/money.py), value for value.
 *
 *   <Days from="2026-10-10" due="2026-10-24" />     day cells to pay day, the money on its day
 *   <PaidRow p={payment} open />                    how it was paid, by whom, when and for what
 *   <Count of={70} done={70} by={MUSA} />           one cell a piece, and who counted
 *   <Ledger b={bill} />                             the bill, what came off it, what is left
 *   <Asked q={bill.question} … />                   with Esther, then her answer, in one place
 */
import type { ComponentChildren, JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { money, signed } from '../../../core/money.ts';
import { dueIn, shopShort, shortDay } from '../../../core/supplier/rules.ts';
import type { Bill, How, Payment, Question, Who } from '../../../core/supplier/types.ts';
import { dayLabel } from '../../../core/time.ts';
import { cx } from '../../../ui/util.tsx';
import { Chip } from '../parts/bits.tsx';
import { NotRight } from '../parts/NotRight.tsx';
import { Face, Mark, Tile, type MarkName, type Tone } from '../parts/glyph.tsx';
import { Band, WithWho } from '../parts/say.tsx';
import { Chain, Steps, type Step } from '../parts/steps.tsx';
import { nav } from '../shell/nav.ts';
import { day, saidOn } from '../shell/store.ts';
import { askedAt, billWhat, changed, countCells, dayCells, ledgerOf } from './rules.ts';
import './money.css';

export const HOW: Record<How, MarkName> = { Cash: 'cash', Mobile: 'mobile', Bank: 'bank' };
export const owesYou = (): string => `${shopShort(day.value ? day.value.shop.name : '')} owes you`;
export const today = (): string => (day.value ? day.value.today : '');
export const isOpen = (q?: Question): q is Question => !!q && !q.answer;

export const Rows = (p: { children: ComponentChildren }): JSX.Element => <section class="ow-u-money-rows">{p.children}</section>;

/** The pay day in words: "in 7 days", "late 3 days". */
export function When(p: { due: string }): JSX.Element {
  const w = dueIn(p.due, today());
  return <span class={cx('ow-u-money-when', w.late && 'late')}>{w.words}</span>;
}

export function Days(p: { from: string; due: string; word: string }): JSX.Element {
  const c = dayCells(p.from, p.due, today()), late = c.late > 0;
  return (
    <div class={cx('ow-u-money-days', late && 'late')} aria-hidden="true">
      <div>{c.cells.map((x, i) => <i key={i} class={x} />)}<span><Mark name="coins" size={18} /></span>{Array.from({ length: c.late }, (_x, i) => <i key={`l${i}`} class="over" />)}</div>
      <p>{(c.at == null || c.at > 0.28) && <span>{p.word} {shortDay(dayLabel(p.from))}</span>}{c.at != null && <b style={{ left: `max(16px, calc((100% - 36px) * ${c.at.toFixed(4)}))` }}>today</b>}{late && <em>today</em>}</p>
    </div>
  );
}

/** Opens the payment; `open` false on its own sheet. */
export function PaidRow(p: { p: Payment; open?: boolean }): JSX.Element {
  const x = p.p;
  const inside = (
    <>
      <Face who={x.by} size={40} />
      <span class="w"><span class="t"><b>{x.by.name}</b><em><Mark name={HOW[x.how]} size={15} stroke={2.2} />{x.how}</em></span><small>{x.day === today() ? <strong>Today</strong> : shortDay(dayLabel(x.day))}{x.what && ` · ${x.what}`}</small>{isOpen(x.question) && <WithWho who={[x.question.with]} />}</span>
      <span class="mono fig">{money(x.amount)}</span>
    </>
  );
  return p.open === false ? <div class="ow-u-money-paid">{inside}</div> : <button type="button" class="ow-u-money-paid" onClick={() => nav.push('money/paid', { id: x.id })}>{inside}<Mark name="chevron-right" size={18} /></button>;
}

/** Another bill, led by the day it is paid. */
export function BillRow(p: { b: Bill }): JSX.Element {
  const b = p.b, [, d, m] = b.due ? dayLabel(b.due).split(' ') : [];
  return (
    <button type="button" class="ow-u-money-bill" onClick={() => nav.push('money/bill', { id: b.id })}>
      {b.due ? <span class={cx('leaf', dueIn(b.due, today()).late && 'late')}><b class="mono">{d}</b><small>{m}</small></span> : <Tile icon="receipt" size={44} />}
      <span class="w"><b>Bill {b.no}</b><small>{billWhat(b)}</small>{isOpen(b.question) && <WithWho who={[b.question.with]} />}</span>
      <span class="mono fig">{money(b.balance)}</span><Mark name="chevron-right" size={18} />
    </button>
  );
}

/** Upright cells in tens, two tens across; what is not there is an outline. Many pieces share a cell, and it says so. */
export function Cells(p: { of: number; done: number; unit?: string }): JSX.Element {
  const c = countCells(p.of, p.done), n = c.full + c.empty;
  return (
    <div class="ow-u-money-cells" aria-hidden="true">
      <div>{Array.from({ length: Math.ceil(n / 10) }, (_x, t) => <span key={t}>{Array.from({ length: Math.min(10, n - t * 10) }, (_y, i) => <i key={i} class={t * 10 + i < c.full ? 'on' : undefined} />)}</span>)}</div>
      {c.each > 1 && <p><i class="on" />= {money(c.each)}{p.unit && ` ${p.unit}`}</p>}
    </div>
  );
}
export function CountFoot(p: { by?: Who; on?: string | null; agrees: boolean; short?: boolean; children: ComponentChildren }): JSX.Element {
  return (
    <div class="ow-u-money-count">
      {p.by && <Face who={p.by} size={40} />}
      <span class="w"><b>{p.children}</b>{p.by && <small>{p.by.name} counted{p.on && ` · ${shortDay(dayLabel(p.on))}`}</small>}</span>
      {p.agrees ? <Chip tone="good" icon="check">Agrees</Chip> : p.short && <Chip tone="warn">Short</Chip>}
    </div>
  );
}

/** The bill, what was taken off and why, and what is owed. Only when something was taken off. */
export function Ledger(p: { b: Bill }): JSX.Element | null {
  const d = day.value, b = p.b;
  if (!d || !b.takenOff) return null;
  const l = ledgerOf(d, b);
  return (
    <section class="su-card ow-u-money-ledger">
      <LedgerRow icon="receipt" title={`Bill ${b.no}`} sub={billWhat(b)} v={money(l.before)} />
      <LedgerRow icon="minus" tone="warn" title="Taken off" sub={b.takenOff.why} v={signed(-l.off)} />
      {l.paid > 0 && <LedgerRow icon="check" tone="good" title="Paid" v={signed(-l.paid)} />}
      <LedgerRow icon="calendar" tone="good" title={owesYou()} sub={b.due ? dayLabel(b.due) : undefined} v={money(b.balance)} last />
    </section>
  );
}
export function LedgerRow(p: { icon: MarkName; tone?: Tone; title: string; sub?: string; v: string; last?: boolean }): JSX.Element {
  return <div class={cx(p.tone === 'warn' && 'warn', p.last && 'last')}><Tile icon={p.icon} tone={p.tone} /><span class="w"><b>{p.title}</b>{p.sub && <small class="mono">{p.sub}</small>}</span><span class="mono fig">{p.v}</span></div>;
}

/** What they asked: who has it, then the answer, in the same place. Nothing until the server has it. */
export function Asked(p: { q?: Question; scope: string; bill?: Bill; amount: number }): JSX.Element | null {
  const q = p.q;
  if (!q || saidOn(p.scope)) return null;
  if (!q.answer) {
    const chain: Step[] = [['Not right', 'warning'], [`With ${q.with.name}`, 'clock'], ['Answer', 'message']];
    return <Chain><div class="ow-u-money-asked"><Steps done={1} now={1} times={[askedAt(q, today()), 'now']} chain={chain} /></div></Chain>;
  }
  const good = q.answer === 'corrected', l = changed(q, { bill: p.bill, owes: owesYou() });
  return (
    <>
      <section class="su-card ow-u-money-answer"><Face who={q.with} size={40} /><span class="w"><b class={good ? 'good' : undefined}>{good ? 'Corrected' : 'Kept as it was'}</b><small class="mono">{q.with.name} · {q.with.job}</small></span>{!good && <span class="mono fig">{money(p.amount)}</span>}</section>
      {l.length > 0 && <section class="su-card ow-u-money-changed">{l.map((x) => <p key={x.word}><span>{x.word}</span><s class="mono"><span class="su-sr">was </span>{money(x.was)}</s><b class="mono">{money(x.now)}</b></p>)}</section>}
    </>
  );
}

/** Not right, and over it the band while there is no signal. When it did not go, it comes into view whole. */
export function Ask(p: Parameters<typeof NotRight>[0]): JSX.Element {
  const box = useRef<HTMLDivElement>(null), s = saidOn(`not:${p.about}:${p.id}`), state = s ? s.state : '', stuck = state === 'kept' || state === 'refused';
  useLayoutEffect(() => { if (stuck && box.current) box.current.scrollIntoView({ block: 'end' }); }, [stuck]);
  return <div ref={box} class="ow-u-money-ask">{state === 'kept' && <Band tone="warn" icon="offline" title="Not sent yet" sub="Sends itself when signal is back" />}<NotRight {...p} /></div>;
}
