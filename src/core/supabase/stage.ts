/*
 * An order's stage move, as every app writes it (buyer.html:1020 / manager.html:3406 setSavedQuoteStatus):
 * the stage, the clock of the stage it enters, a line in its stage log; leaving Packing marks the pick
 * done. The log line says who moved it: the Buyer's own moves are {auto: true}, the Manager's {by: 'manager'}.
 * The server's Checking gate may still keep a move out of Checking (0119 gateHeldMove, 0174).
 */
import type { Row } from './client.ts';

export const STATUS_ORDER = ['draft', 'awaiting_goods', 'preparing', 'pending_delivery', 'completed'];

/** Our own shelf, as a line's supplier. */
export const SHELF = '__stock__';
/** A line bought in from a supplier (not off our shelf, and not one with no supplier yet). */
export const boughtIn = (it: Row | null): boolean => !!(it && it.supplierId && it.supplierId !== SHELF);
/** A bought-in line that has come in at the yard. */
export const received = (it: Row | null): boolean => !!(it && it.receivedAt && Number(it.receivedQty) > 0);
/**
 * Goods still to come from a supplier. An order with none has nothing to buy: out of Checking it goes straight
 * to Packing, never to Buying (spec 01 §5 Q3), whoever moves it: the Buyer's last yes or the Manager's "Move it on".
 */
/** A line Sourcing still hunts: no supplier yet and the client waits for it (0139). Nothing of it is on any shelf. */
export const hunted = (it: Row | null): boolean => !!(it && !it.supplierId && it.clientWaits);
/**
 * Line-up A3-2, A2-5: an order with a line still hunted waits in Buying, as it does for a bought-in line not in
 * yet: the yard packs an order once, when all of it is there, and is never told "New to pack" for goods nobody
 * has found (1 Jan 2027: #0686 went to the yard as "2 lines" with one camera still with Sourcing).
 */
export const awaitsGoods = (q: Row): boolean => {
  const items: Row[] = q.items || [];
  return items.some((it) => (boughtIn(it) && !received(it)) || hunted(it));
};
/** The stage after this one for the order as it stands; null at the end. */
export function stageAfter(q: Row): string | null {
  const i = STATUS_ORDER.indexOf(String(q.status || 'draft'));
  if (i < 0 || i >= STATUS_ORDER.length - 1) return null;
  return STATUS_ORDER[i] === 'draft' && !awaitsGoods(q) ? 'preparing' : STATUS_ORDER[i + 1];
}

export function setStage(q: Row, status: string, now: number, mark: Row): void {
  if (!STATUS_ORDER.includes(status)) return;
  if (q.status === 'preparing' && STATUS_ORDER.indexOf(status) > STATUS_ORDER.indexOf('preparing') && q.pickingStatus && q.pickingStatus !== 'done') q.pickingStatus = 'done';
  if (q.status !== status) {
    q.stageEnteredAt = now;
    q.stageLog = (Array.isArray(q.stageLog) ? q.stageLog : []).concat([{ status, at: now, ...mark }]);
  }
  q.status = status;
}
