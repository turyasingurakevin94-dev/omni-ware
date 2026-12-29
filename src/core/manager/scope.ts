/*
 * What a Manager write is about, for the outbox's order (spec 06 §7a): answers on one order, or one customer,
 * go in the order they were made; an answer on another never waits behind them. Anything else keeps the one line.
 */
import type { ScopeOf } from '../outbox.ts';

const ORDER = ['price', 'costAndPrice', 'askCost', 'credit', 'storeCredit', 'invoiceNow', 'billSmall', 'givenAway', 'priceAgain', 'settlePick', 'agent'];
/** (askId, orderId, …): the order is the second argument. */
const ASK_ORDER = ['creditNote', 'voidBill', 'cancel'];
const CUSTOMER = ['setLimit', 'editCustomer', 'opening', 'promise'];

export const managerScope: ScopeOf = (kind, args) => {
  const a = Array.isArray(args) ? args : [args];
  const one = (v: unknown): string | null => (v == null || typeof v === 'object' ? null : String(v));
  if (ORDER.includes(kind) && one(a[0])) return 'order:' + one(a[0]);
  if (ASK_ORDER.includes(kind) && one(a[1])) return 'order:' + one(a[1]);
  if (CUSTOMER.includes(kind) && one(a[0])) return 'customer:' + one(a[0]);
  return '*';
};
