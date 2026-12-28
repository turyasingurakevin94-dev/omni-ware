/*
 * Money (canvas Money 1 and 4, Late, Taken off, Commission, nothing owed): how much the shop owes them, the day it
 * comes, and the proof. The first bill opens from the top; the others are rows under it.
 */
import type { JSX } from 'preact';
import { money, short, signed } from '../../../core/money.ts';
import { billWhy, leftWhy, shopShort, shortDay } from '../../../core/supplier/rules.ts';
import type { Bill, Left, LeftItem, SupplierDay } from '../../../core/supplier/types.ts';
import { dayLabel, monthName } from '../../../core/time.ts';
import { cx } from '../../../ui/util.tsx';
import { Sec } from '../parts/bits.tsx';
import { LineBones } from '../parts/ask.tsx';
import { Face, Mark, Tile, itemIcon } from '../parts/glyph.tsx';
import { Hero, Owes } from '../parts/hero.tsx';
import { Band, EmptyCard, NoSignal, WithWho } from '../parts/say.tsx';
import { nav } from '../shell/nav.ts';
import { day, online, readError } from '../shell/store.ts';
import { openAll } from './All.tsx';
import { Ask, Asked, BillRow, Cells, CountFoot, Days, HOW, isOpen, Ledger, LedgerRow, PaidRow, Rows, When } from './bits.tsx';
import { billWhat, count, fits, leads, openBills, paidNow, paidToday } from './rules.ts';

export function MoneyTab(): JSX.Element {
  const d = day.value;
  if (!d) return <main class="ow-u-money"><Hero title="Money" /><div class="su-body">{readError.value ? (online.value ? <Band tone="bad" icon="warning" title="Did not load" /> : <NoSignal />) : <section class="su-card"><LineBones /></section>}</div></main>;
  const lead = leads(d), first = lead && 'bill' in lead ? lead.bill : null, others = openBills(d).filter((b) => b !== first), off = openBills(d).filter((b) => b.takenOff);
  const left = d.money.left && (d.money.left.items.length || d.money.left.due) ? d.money.left : null, paid = paidNow(d), bare = !d.money.bills.length && !paid.length && !left;
  return (
    <main class="ow-u-money">
      <Top d={d} lead={lead} many={d.owed.total !== (first ? first.balance : left ? left.due : 0)} />
      <div class="su-body">
        {others.length > 0 && <Rows>{others.map((b) => <BillRow key={b.id} b={b} />)}</Rows>}
        {off.map((b) => <TakenOff key={b.id} b={b} />)}
        {left ? <GoodsLeft l={left} /> : null}
        {paid.length > 0 ? <><Sec title="Paid to you"><button type="button" class="ow-u-money-more" aria-label="All paid to you" onClick={openAll}>All<Mark name="chevron-right" size={18} stroke={2.2} /></button></Sec><Rows>{paid.map((p) => <PaidRow key={p.id} p={p} />)}</Rows></> : !left && <EmptyCard icon="wallet" title="Nothing paid yet" />}
        {bare && <EmptyCard icon="box" title={`No goods left with ${shopShort(d.shop.name)}`} />}
        <Months d={d} />
        {d.money.commission.length > 0 && <section class="su-card ow-u-money-ledger">{d.money.commission.map((c) => <LedgerRow key={c.month} icon="minus" tone="warn" title="Commission" sub={`${monthName(`${c.month}-01`)} · you pay ${shopShort(d.shop.name)}`} v={signed(-c.amount)} />)}</section>}
      </div>
    </main>
  );
}

function Top(p: { d: SupplierDay; lead: ReturnType<typeof leads>; many: boolean }): JSX.Element {
  const { d, lead } = p, b = lead && 'bill' in lead ? lead.bill : null, l = lead && 'left' in lead ? lead.left : null, due = b ? b.due : l ? l.day : null;
  const late = !!due && due < d.today, got = d.owed.total ? null : paidToday(d), who = d.team.Accounts, amount = (v: number) => <span class="mono">{money(v)}</span>;
  return (
    <Hero title="Money">
      <Owes amount={d.owed.total} size={fits(money(d.owed.total), 42, 318)} />
      {due && <p class={cx('ow-u-money-day', late && 'late')}><Mark name="calendar" size={22} /><b>{dayLabel(due)}</b><When due={due} /></p>}
      {got && <p class="ow-u-money-day"><Mark name="check" size={22} stroke={2.6} /><b>Paid today</b><span class="got"><Mark name={HOW[got.how]} size={18} /><span class="mono">{money(got.amount)}</span></span></p>}
      {b && b.due && b.due > b.day && <Days from={b.day} due={b.due} word={b.came ? 'Came' : 'Bill'} />}
      {b && (
        <button type="button" class="ow-u-money-who" onClick={() => nav.push('money/bill', { id: b.id })}>
          <Face who={who} size={36} ring="0 0 0 2px rgba(255,255,255,.3)" /><span class="w"><b>Bill {b.no}</b><small>{who.name} · {who.job}</small></span>
          {isOpen(b.question) ? <WithWho who={[b.question.with]} /> : <span class="r">{p.many ? amount(b.balance) : billWhat(b)}</span>}<Mark name="chevron-right" size={18} />
        </button>
      )}
      {l && <div class="ow-u-money-who"><Face who={who} size={36} ring="0 0 0 2px rgba(255,255,255,.3)" /><span class="w"><b>{who.name} pays</b><small>{who.job}</small></span><span class="r how">{l.how && <Mark name={HOW[l.how]} size={18} />}{p.many ? amount(l.due) : l.how}</span></div>}
    </Hero>
  );
}

function TakenOff(p: { b: Bill }): JSX.Element {
  const b = p.b, id = String(b.id), scope = `not:bill:${id}`;
  return <><Asked q={b.question} scope={scope} bill={b} amount={b.balance} /><Ledger b={b} /><Ask about="bill" id={id} reasons={billWhy(b)} question={b.question} /></>;
}

function GoodsLeft(p: { l: Left }): JSX.Element {
  const d = day.value, l = p.l, sold = l.items.reduce((t, i) => t + i.sold, 0);
  return (
    <>
      <Sec title={`Goods left with ${shopShort(d ? d.shop.name : '')}`} />
      <Asked q={l.question} scope="not:left:left" amount={l.due} />
      {l.items.map((i) => <LeftCard key={`${i.item.id}:${i.price}`} i={i} />)}
      <div class="ow-u-money-foot"><Ask about="left" id="left" reasons={leftWhy(sold)} question={l.question} /></div>
    </>
  );
}
function LeftCard(p: { i: LeftItem }): JSX.Element {
  const i = p.i, icon = itemIcon(i.item.icon);
  return (
    <section class="su-card ow-u-money-goods">
      <div class="ow-u-money-item"><Tile icon={icon} size={44} /><span class="w"><b>{i.item.name}</b><small>{count(i.came)} since {shortDay(dayLabel(i.since))}</small></span><span class="x"><strong>{count(i.sold)} sold</strong> <span class="mono">× {money(i.price)}</span></span></div>
      {i.came <= 20 && Number.isInteger(i.came) ? <div class="ow-u-money-units" aria-hidden="true">{Array.from({ length: i.came }, (_x, n) => <i key={n} class={n < i.sold ? 'on' : undefined}><Mark name={icon} size={23} /></i>)}</div> : <Cells of={i.came} done={i.sold} unit={i.item.unit} />}
      <CountFoot by={i.countedOn ? i.countedBy : undefined} on={i.countedOn} agrees={!!i.countedOn}><strong>{count(i.sold)} sold</strong> · {count(i.came - i.sold)} left</CountFoot>
    </section>
  );
}

/** Paid to them by month, drawn from zero; this month is solid, with its figure. */
function Months(p: { d: SupplierDay }): JSX.Element | null {
  const m = p.d.money.months.slice(-6), top = Math.max(0, ...m.map((x) => x.amount)), last = m.length - 1, name = (x: string) => monthName(`${x}-01`), peak = m.findIndex((x) => x.amount === top);
  if (!top) return null;
  return (
    <section class="su-card ow-u-money-months">
      <h2>Paid in {name(m[last].month)}<b class="mono">{money(m[last].amount)}</b></h2>
      <div class="bars" aria-hidden="true">{m.map((x, i) => <span key={x.month} class={i === last ? 'on' : undefined}>{i === peak && <small class="mono">{short(x.amount)}</small>}<i style={{ height: `${Math.round((x.amount / top) * 60)}px` }} /></span>)}</div>
      <p aria-hidden="true">{m.map((x, i) => <span key={x.month} class={i === last ? 'on' : undefined}>{name(x.month).slice(0, 3)}</span>)}</p>
    </section>
  );
}
