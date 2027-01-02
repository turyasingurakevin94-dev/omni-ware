/*
 * D-12 Packed short (DecideOrders p1): the line's sheets packed of those ordered, drawn as a
 * grid (the short ones dashed); what each answer bills. Bill what went (a tap) · Bill it all.
 * The pattern every kind follows: the evidence from the books by one rule, the words from
 * core/manager/words.ts, the answer through c.tap / c.slide.
 */
import { unitA, unitsOf } from '../../../../core/names.ts';
import { money, overSay } from '../../../../core/money.ts';
import type { ShortAsk } from '../../../../core/manager/types.ts';
import { wentTotal } from '../../../../core/manager/orders.ts';
import { ANSWER } from '../../../../core/manager/words.ts';
import type { Kind } from '../kit.ts';
import './short.css';

export const kind: Kind<ShortAsk> = (c) => {
  const o = c.b.orders.find((x) => x.id === c.a.orderId)!;
  const lines = o.lines.filter((l) => l.packed != null && l.packed < l.qty);
  const went = wentTotal(o);
  const all = o.total;
  const packer = c.asker ? c.asker.id : 'musa';
  // Nothing went and nothing is paid: the answer ends the order (write.ts settlePick; LINEUP E-1-7).
  const none = o.lines.length > 0 && o.lines.every((l) => (l.packed ?? l.qty) <= 0) && !(o.paid > 0);
  return {
    evidence: (
      <>
        {lines.map((l) => (
          <div class="mg-card" key={l.idx}>
            <div class="mg-card-h"><b class="mg-sh-name">{l.name}</b><span class="mg-mono mg-soft">{`${money(l.price || 0)} a ${unitA(l.unit)}`}</span></div>
            <div class="mg-sh-big"><b class="mg-mono">{l.packed}</b><span>{`of ${l.qty} ${unitsOf(l.qty, l.unit)} packed`}</span><span class="mg-pill warn">{`${l.qty - (l.packed || 0)} short`}</span></div>
            {/* The line's own working (36 × 47,500 = 1,710,000); the bill's totals, with any charge, are on the dock. */}
            <div class="mg-sh-row"><span>{ANSWER.billWent} <span class="mg-mono">{`${l.packed} × ${money(l.price || 0)}`}</span></span><b class="mg-mono">{money(Math.round((l.packed || 0) * (l.price || 0)))}</b></div>
            <div class="mg-sh-row soft"><span>{ANSWER.billAll} <span class="mg-mono">{`${l.qty} × ${money(l.price || 0)}`}</span></span><b class="mg-mono">{money(Math.round(l.qty * (l.price || 0)))}</b></div>
          </div>
        ))}
        {!none && overSay(o.paid, went, !!o.customerId) && <div class="mg-card"><div class="mg-sh-row"><span>{`Paid ${money(o.paid)}`}</span><b>{overSay(o.paid, went, !!o.customerId)}</b></div></div>}
      </>
    ),
    dock: {
      told: [packer, o.sellerId || ''],
      word: none ? 'Cancelled' : ANSWER.billWent,
      primary: { tap: none ? { label: 'Nothing went · cancel it', on: () => c.tap('Cancelled · nothing went', 'settlePick', [o.id, false]) }
        : { label: `${ANSWER.billWent} · ${money(went)}`, on: () => c.tap(`${ANSWER.billWent} · ${money(went)}`, 'settlePick', [o.id, false]) } },
      secondary: { label: `${ANSWER.billAll} · ${money(all)}`, on: () => c.tap(`${ANSWER.billAll} · ${money(all)}`, 'settlePick', [o.id, true]) },
    },
  };
};
