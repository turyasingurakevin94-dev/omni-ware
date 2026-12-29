/*
 * Which screen a tapped push opens (push-send: data = { kind, ...ref }, every value a string). Pure, so a node
 * test can require it. The kinds: docs/canvas/accounts-agent/tools/handoffs.py and spec §4.
 *
 * A push whose thing is still there opens it; one whose thing is done, or not read yet, opens the page it was on.
 */
import { notClosed } from '../../../core/accounts/hand.ts';
import { fixKind, openQuestion } from '../../../core/accounts/question.ts';
import type { AccountsBooks } from '../../../core/accounts/types.ts';
import { dayOf } from '../../../core/time.ts';
import type { Params } from './nav.ts';

export type PushData = Record<string, string | undefined>;
export interface Opens { id: string; params?: Params }

export function pushRoute(d: PushData, b: AccountsBooks | null): Opens {
  const k = String(d.kind || ''), id = String(d.id || '');
  const TODAY: Opens = { id: 'today' }, OWED: Opens = { id: 'owed' }, BILLS: Opens = { id: 'bills' };
  /** The customer a push is about: named, or by its bill, its ask or its order. */
  const customer = (): Opens => {
    if (!b) return OWED;
    const order = b.orders.find((o) => String(o.id) === (d.order || d.orderId || id));
    const ask = b.limitAsks.find((a) => a.id === id) || b.billAsks.find((a) => a.id === id);
    const c = d.customer || d.customerId || (ask && ask.customerId) || (order && order.customerId);
    return c && b.customers.some((x) => x.id === c) ? { id: 'owed/one', params: { customer: c } } : OWED;
  };
  /** A hand-off names itself; a trip's push names its trip. */
  const trip = (back: boolean) => b && (b.trips.find((t) => (t.id === id || t.tripIds.includes(id)) && t.countedAt == null && !t.withdrawn && (t.handedInAt != null) === back && (t.givenAt != null) === back));

  switch (k) {
    case 'trip.cash.ask': { const t = trip(false); return t ? { id: 'today/give', params: { trip: t.id } } : TODAY; }
    case 'trip.cash': case 'trip.own_money': { const t = trip(true); return t ? { id: 'today/trip', params: { trip: t.id } } : TODAY; }
    case 'refund.due': return b && b.refunds.some((r) => r.id === id && r.paidAt == null) ? { id: 'today/refund', params: { id } } : TODAY;
    case 'credit_note.raised': case 'credit.limit.ask.decided': case 'invoice.ask.decided': case 'invoice.voided': return customer();
    case 'delivery.checked': case 'store.ask.decided': case 'trip.difference.decided': {
      const x = b && b.deliveries.find((y) => y.id === id || y.differenceId === id || y.id === 'paper:' + id), sid = (x && x.supplierId) || d.supplierId;
      return b && sid && b.suppliers.some((s) => s.id === sid) ? { id: 'bills/supplier', params: x ? { id: sid, delivery: x.id } : { id: sid } } : BILLS;
    }
    // The bill it is about, open to be put right; what can't be, or is answered: Needs you.
    case 'supplier.question': { const q = b && openQuestion(b, id); return b && q && fixKind(b, q) ? { id: 'bills/supplier', params: { id: q.supplierId, question: q.id } } : TODAY; }
    case 'bill.paper': return { id: 'bills/new', params: d.supplierId ? { supplier: d.supplierId } : {} };
    case 'agent.bonus.asked': case 'pay.due': case 'bill.due': return BILLS;
    case 'day.open': {
      const open = b ? notClosed(b, dayOf(b.at)) : [];
      const day = open.includes(d.date || id) ? d.date || id : open[0];
      return day ? { id: 'cash/close', params: { day } } : { id: 'cash' };
    }
    // payment.taken · payment.ask · order.invoiced · agent.cash.coming · trip.cash.withdrawn · team.nudge: Needs you.
    default: return TODAY;
  }
}
