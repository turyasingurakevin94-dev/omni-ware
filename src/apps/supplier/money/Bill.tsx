/*
 * A bill (canvas Money 2; Corrected and Kept as it was): what it comes to and when it is paid, what is on it against what
 * was checked in, and Not right at the foot. More than one item: a row each, and one count for them all.
 */
import type { ComponentChildren, JSX } from 'preact';
import { money } from '../../../core/money.ts';
import { billWhy, shortDay } from '../../../core/supplier/rules.ts';
import type { Bill } from '../../../core/supplier/types.ts';
import { dayLabel } from '../../../core/time.ts';
import { cx } from '../../../ui/util.tsx';
import { Round, Sec } from '../parts/bits.tsx';
import { Face, Tile, itemIcon, type MarkName } from '../parts/glyph.tsx';
import { SheetTop } from '../parts/hero.tsx';
import { EmptyCard } from '../parts/say.tsx';
import { Steps, type Step } from '../parts/steps.tsx';
import { nav } from '../shell/nav.ts';
import { day } from '../shell/store.ts';
import { Ask, Asked, Cells, CountFoot, Ledger, PaidRow, Rows, When } from './bits.tsx';
import { count, fits, paidBeside, paidOn, pieces } from './rules.ts';

export const BILL_CHAIN: Step[] = [['Bill recorded', 'receipt'], ['Due', 'calendar'], ['Paid', 'coins']];
export const Close = (): JSX.Element => <Round icon="close" label="Close" dark onClick={() => nav.back()} />;

/** The bill or payment a notification named is not on the books any more. */
export function Gone(p: { title: string; icon: MarkName }): JSX.Element {
  const d = day.value;
  return <main class="ow-u-money-full"><SheetTop><div class="ow-u-money-head"><h1>{d ? d.shop.name : p.title}</h1><Close /></div></SheetTop>{d && <div class="su-body"><EmptyCard icon={p.icon} title={`${p.title} is not here now`} /></div>}</main>;
}
/** A sheet's foot: Not right stands at the bottom, or after what is above it. */
export const AtFoot = (p: { children: ComponentChildren }): JSX.Element => <div class="ow-u-money-foot sheet">{p.children}</div>;

export function BillSheet(p: { params: { id?: string | number } }): JSX.Element {
  const d = day.value, b = d && d.money.bills.find((x) => String(x.id) === String(p.params.id));
  if (!d || !b) return <Gone title="This bill" icon="receipt" />;
  const who = d.team.Accounts, id = String(b.id), scope = `not:bill:${id}`, done = b.balance <= 0, last = paidOn(d, b)[0], amount = done ? b.total : b.balance;
  const at = b.due && b.due <= d.today ? 2 : 1, sd = (x: string) => shortDay(dayLabel(x)), beside = paidBeside(d, b);
  return (
    <main class="ow-u-money-full">
      <SheetTop>
        <div class="ow-u-money-head"><Face who={who} size={40} ring="0 0 0 2px rgba(255,255,255,.3)" /><span class="w"><h1>Bill {b.no}</h1><small>{who.name} · {who.job}</small></span><Close /></div>
        <div class="ow-u-money-sum"><b class="mono" style={{ fontSize: `${fits(money(amount), 34, 236)}px` }}><small>UGX</small>{money(amount)}</b>{done ? <span class="ow-u-money-when">Paid</span> : b.due && <When due={b.due} />}</div>
        <Steps dark chain={BILL_CHAIN} done={done ? 3 : at} now={done ? null : at - 1} times={[sd(b.day), b.due ? sd(b.due) : '', done && last ? sd(last.day) : '']} />
      </SheetTop>
      <div class="su-body">
        <Asked q={b.question} scope={scope} bill={b} amount={amount} />
        <Paper b={b} />
        <Ledger b={b} />
        {beside.length > 0 && <><Sec title="Paid to you" /><Rows>{beside.map((x) => <PaidRow key={x.id} p={x} />)}</Rows></>}
      </div>
      <AtFoot><Ask about="bill" id={id} reasons={billWhy(b)} question={b.question} /></AtFoot>
    </main>
  );
}

function Paper(p: { b: Bill }): JSX.Element {
  const b = p.b, of = pieces(b), one = b.lines.length === 1, sub = `${b.came ? 'Came' : 'Bill'} ${dayLabel(b.day)}`;
  return (
    <section class={cx('su-card ow-u-money-paper', !one && 'many')}>
      {b.lines.map((l, i) => <div class="ow-u-money-item" key={`${l.item.id}:${i}`}><Tile icon={itemIcon(l.item.icon)} tone="blue" size={one ? 44 : 40} /><span class="w"><b>{l.item.name}</b>{one && <small>{sub}</small>}</span><span class="x mono">{count(l.qty)} × {money(l.price)}</span></div>)}
      {b.came && of > 0 && (
        <>
          <Cells of={of} done={b.came.qty} unit={one ? b.lines[0].item.unit : undefined} />
          <CountFoot by={b.came.by} agrees={b.came.qty === of} short={b.came.qty < of}><span class={b.came.qty === of ? 'good' : undefined}>{count(b.came.qty)} of {count(of)} checked in</span></CountFoot>
        </>
      )}
    </section>
  );
}
