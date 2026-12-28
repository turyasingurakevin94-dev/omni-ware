/*
 * A payment (canvas Money 3; Not right, on cash at the stall): it opens from the push with nothing to answer. Who paid,
 * how, the transaction to check against, and what is still owed on the bill. Cash at the stall has no bill: its own row.
 */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { hm, paymentWhy, shortDay } from '../../../core/supplier/rules.ts';
import type { Bill, Payment } from '../../../core/supplier/types.ts';
import { dayLabel } from '../../../core/time.ts';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { Pill } from '../parts/bits.tsx';
import { Face, Mark, Tile, itemIcon } from '../parts/glyph.tsx';
import { SheetTop } from '../parts/hero.tsx';
import { Steps } from '../parts/steps.tsx';
import { nav } from '../shell/nav.ts';
import { day } from '../shell/store.ts';
import { AtFoot, BILL_CHAIN, Close, Gone } from './Bill.tsx';
import { Ask, Asked, HOW, owesYou, PaidRow, Rows } from './bits.tsx';
import { billWhat, fits } from './rules.ts';

/** Copied, or it says it was not: the button is the answer. */
function Copy(p: { text: string }): JSX.Element {
  const [done, set] = useState(false);
  useEffect(() => { if (!done) return undefined; const t = setTimeout(() => set(false), 2500); return () => clearTimeout(t); }, [done]);
  const go = async () => { try { await navigator.clipboard.writeText(p.text); set(true); } catch (_e) { toast.show('Not copied', { kind: 'warn' }); } };
  return <Pill soft icon={done ? 'check' : undefined} label={done ? 'Copied' : 'Copy the transaction ID'} onClick={() => { void go(); }}>{done ? 'Copied' : 'Copy'}</Pill>;
}

export function PaidSheet(p: { params: { id?: string } }): JSX.Element {
  const d = day.value, x = d && d.money.paid.find((y) => y.id === String(p.params.id));
  if (!d || !x) return <Gone title="This payment" icon="wallet" />;
  const b = d.money.bills.find((y) => y.id === x.billId) || null, scope = `not:payment:${x.id}`, sd = (v: string) => shortDay(dayLabel(v));
  return (
    <main class="ow-u-money-full">
      <SheetTop>
        <div class="ow-u-money-head"><h1>{d.shop.name}</h1><Close /></div>
        <div class="ow-u-money-tick">
          <span><Mark name="check" size={30} stroke={3} /></span><h2>Paid</h2><b class="mono" style={{ fontSize: `${fits(money(x.amount), 42, 340)}px` }}>{money(x.amount)}</b>
          <p><span><Mark name={HOW[x.how]} size={16} />{x.how}</span>{dayLabel(x.day)}</p>
        </div>
        {b && <Steps dark chain={BILL_CHAIN} done={3} times={[sd(b.day), b.due ? sd(b.due) : '', x.at ? hm(x.at) : sd(x.day)]} />}
      </SheetTop>
      <div class="su-body facts">
        <Asked q={x.question} scope={scope} amount={x.amount} />
        <Facts x={x} b={b} />
      </div>
      <AtFoot><Ask about="payment" id={x.id} reasons={paymentWhy(x)} question={x.question} /></AtFoot>
    </main>
  );
}

function Facts(p: { x: Payment; b: Bill | null }): JSX.Element {
  const { x, b } = p;
  return (
    <Rows>
      {b ? <div class="ow-u-money-fact"><Face who={x.by} size={40} /><span class="w"><small>From</small><b>{x.by.name} · {x.by.job}</b></span></div> : <PaidRow p={x} open={false} />}
      {x.txn && <div class="ow-u-money-fact"><Tile icon={HOW[x.how]} tone="good" /><span class="w"><small>Transaction ID</small><b class="mono txn">{x.txn}</b></span><Copy text={x.txn} /></div>}
      {b && <button type="button" class="ow-u-money-fact" onClick={() => nav.push('money/bill', { id: b.id })}><Tile icon={itemIcon(b.lines[0] && b.lines[0].item.icon)} tone="blue" /><span class="w"><small>Bill {b.no}{b.lines.length > 0 && ` · ${billWhat(b)}`}</small><b>{owesYou()}</b></span><span class={cx('mono fig', !b.balance && 'none')}>{money(b.balance)}</span><Mark name="chevron-right" size={18} /></button>}
    </Rows>
  );
}
