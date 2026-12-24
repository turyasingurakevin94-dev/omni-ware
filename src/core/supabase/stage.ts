/*
 * An order's stage move, as every app writes it (buyer.html:1020 / manager.html:3406 setSavedQuoteStatus):
 * the stage, the clock of the stage it enters, a line in its stage log; leaving Packing marks the pick
 * done. The log line says who moved it: the Buyer's own moves are {auto: true}, the Manager's {by: 'manager'}.
 * The server's Checking gate may still keep a move out of Checking (0119 gateHeldMove, 0174).
 */
import type { Row } from './client.ts';

export const STATUS_ORDER = ['draft', 'awaiting_goods', 'preparing', 'pending_delivery', 'completed'];

export function setStage(q: Row, status: string, now: number, mark: Row): void {
  if (!STATUS_ORDER.includes(status)) return;
  if (q.status === 'preparing' && STATUS_ORDER.indexOf(status) > STATUS_ORDER.indexOf('preparing') && q.pickingStatus && q.pickingStatus !== 'done') q.pickingStatus = 'done';
  if (q.status !== status) {
    q.stageEnteredAt = now;
    q.stageLog = (Array.isArray(q.stageLog) ? q.stageLog : []).concat([{ status, at: now, ...mark }]);
  }
  q.status = status;
}
