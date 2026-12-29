/*
 * Which screen a tapped push opens (push-send: data = { kind, ...ref }, every value a string). Pure, so a
 * node test can require it (test/buyer-pushes.test.js). The kinds, each onto a drawn screen (board R2Answers):
 *
 *   supplier.answered                               Replies
 *   supplier.ready                                  the trip, where the stop says what is ready
 *   supplier.question                               Today, where Not right waits
 *   order.to_ask · order.buying · sourcing.found    the order (Orders when it is gone); order.to_ask is a new order to ask for (0205)
 *   price.find                                      the order, and the item's Pick sheet while it still needs one (0201)
 *   agent.change.decided · order.cancelled          the order Ruth answered (Orders when it is gone)
 *   trip.difference.decided                         the handed-in trip, where Ruth's answer shows (the trip when none)
 *   trip.*                                          the trip
 *   restock.held · restock.released · carton.refused   the trip plan, where the carton's card is
 *   anything else                                   Today
 */
import { handedInTrip } from '../../../core/buyer/rules.ts';
import type { BuyerBooks } from '../../../core/buyer/types.ts';
import type { Params } from './nav.ts';

export type PushData = Record<string, string | undefined>;
/** `line`: the line whose Pick sheet opens over the page. */
export interface Opens { id: string; params?: Params; line?: string }

const ORDER_KINDS = new Set(['price.find', 'order.to_ask', 'order.buying', 'sourcing.found', 'agent.change.decided', 'order.cancelled']);
const PLAN_KINDS = new Set(['restock.held', 'restock.released', 'carton.refused']);

export function pushRoute(d: PushData, b: BuyerBooks | null): Opens {
  const k = String(d.kind || '');
  // A restock_buys ref carries the restock row's id, never an order's.
  const id = d.table && d.table !== 'saved_quotes' ? Number(d.orderId || 0) : Number(d.orderId || d.id || 0);
  const order = id && b && b.orders.some((o) => o.id === id) ? { id: 'orders/order', params: { id } } : null;
  if (k === 'supplier.answered') return { id: 'replies' };
  if (k === 'supplier.ready') return { id: 'trip' };
  if (k === 'price.find' && order && b) {
    // Still to pick: somebody else may have found it since the push went.
    const l = (b.orders.find((o) => o.id === id)?.lines || []).find((x) => x.key === d.line);
    return l && !l.removed && !l.supplierId && !(l.cost > 0) ? { ...order, line: l.key } : order;
  }
  if (ORDER_KINDS.has(k)) return order || { id: 'orders' };
  if (k === 'trip.difference.decided') return b && handedInTrip(b) ? { id: 'trip/done' } : { id: 'trip' };
  if (PLAN_KINDS.has(k) || /^trip\./.test(k)) return { id: 'trip' };
  return { id: 'today' };
}
