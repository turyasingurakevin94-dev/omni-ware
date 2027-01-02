/*
 * A line of decision_log read as a decision, for every app that shows the log off the books (the Owner's before 0203, the
 * Manager's Today's answers). One act writes a line per side effect (a void: the order, the supplier's bills, the shelf,
 * the ask it answers), all with one act_id: `actKey` puts them together, `leadOf` picks the one that is the decision.
 */
import type { Row } from './supabase/client.ts';

const str = (v: unknown): string => (v == null ? '' : String(v));

/** task → kind and word. Where one task has several words, the line's own sentence says which. */
export function kindOf(l: Row): [number, string] {
  const w = str(l.what), t: Row = l.ref || {};
  switch (l.task) {
    case 'price.approve': { const a: Row = l.after || {}; return [1, /not approved|kept/i.test(w) ? 'Price kept' : a.state === 'changed' ? 'Price set' : 'Price approved']; }
    case 'markup.set': return t.table === 'app_settings' ? [3, 'Shop’s markup'] : [2, 'Markup'];
    case 'credit.set': return t.table === 'app_settings' ? [5, 'Hold credit after'] : [4, 'Limit'];
    case 'team.limits': return [5, 'Stage limits'];
    case 'credit.release': return [6, /cash first/i.test(w) ? 'Cash first' : 'On credit'];
    case 'debt.open': return [7, 'Opening balance'];
    case 'customer.edit': return [8, 'Edited']; case 'customer.merge': return [8, 'Merged'];
    // A no is not the thing asked for, as the Owner's log says it (0203; LINEUP E-4-14).
    case 'invoice.void': return [9, /^declined/i.test(w) ? 'Kept as billed' : 'Voided']; case 'order.cancel': return [10, /^kept/i.test(w) ? 'Kept' : 'Cancelled'];
    case 'credit_note.raise': return [11, /^declined/i.test(w) ? 'Kept as sold' : 'Credit note']; case 'pick.settle': return [12, 'Packed short']; case 'invoice.make': return [13, 'Billed'];
    case 'agent.change': { const a: Row = l.after || {}; return a.cancel && a.cancel.agreed ? [10, 'Cancelled'] : [14, a.change && a.change.state === 'declined' ? 'Kept' : 'Agreed']; }
    case 'stock.writeoff': return [15, 'Written off']; case 'stock.correct': return [16, 'Count taken']; case 'trip.difference': return [17, 'Took the check-in'];
    case 'restock.hold': return [18, /go ahead/i.test(w) ? 'Go ahead' : 'Not yet']; case 'goal.set': return [19, 'Goal'];
    case 'order.move': return [20, 'Moved on']; case 'order.assign': return [20, 'Job given']; case 'team.nudge': return [20, 'Nudged'];
    case 'chat.move': case 'chat.take': return [21, 'Chat moved'];
    case 'day.close': case 'variance.book': return [22, 'Closed']; case 'day.open': return [23, 'Opened again'];
    case 'payment.edit': return /refund/i.test(w) ? [25, 'Refund given'] : [24, 'Corrected'];
    case 'bill.record': return [26, 'Bill recorded']; case 'bill.pay': case 'consign.settle': return [26, 'Bill paid'];
    case 'cash.expense': return [27, 'Money out']; case 'cash.income': return [27, 'Money in']; case 'cash.transfer': return [27, 'Moved'];
    case 'payroll.run': return [28, /rent/i.test(w) ? 'Rent paid' : 'Wages paid']; case 'agent.pay': return [28, 'Bonus paid'];
    case 'loan.edit': return [29, 'Loan']; case 'asset.edit': return [29, 'Asset']; case 'trip.cash': return [30, /gave|given/i.test(w) ? 'Gave' : 'Counted'];
    case 'price.list': return [31, 'New price']; case 'price.confirm': return t.table === 'app_settings' ? [32, 'Prices a day'] : [31, 'New price'];
    case 'product.edit': case 'sourcing.lead': return [33, 'Listed']; case 'supplier.edit': return [34, /merg/i.test(w) ? 'Merged' : 'Edited'];
    case 'counter.sell': return [36, 'Sold at the counter']; case 'promise.record': return [37, 'Promise recorded'];
    default: return [0, w.split(/[:·]/)[0].slice(0, 24) || 'Decided'];
  }
}

/** The lines of one act share this. Before act_id: the same person, moment and order. */
export function actKey(l: Row): string {
  const r: Row = l.ref || {};
  return l.act_id ? 'act:' + l.act_id : [l.by || l.role, l.at, r.table === 'saved_quotes' ? r.id : r.order || ''].join('|');
}

/** Leads first: the money or the thing itself, not what followed from it. */
const LEAD = ['invoice.void', 'order.cancel', 'credit.release', 'day.close', 'markup.set', 'price.approve'];
/** What follows from an act: the ask it answers, the shelf, the supplier's bills. */
const AFTER = ['invoice_asks', 'cancel_asks', 'stock_log', 'purchase_invoices'];
export function leadOf(ls: Row[]): Row {
  const task = (l: Row) => { const i = LEAD.indexOf(l.task); return i < 0 ? LEAD.length : i; }, side = (l: Row) => AFTER.indexOf(str(l.ref && l.ref.table)) + 1;
  return [...ls].sort((x, y) => task(x) - task(y) || side(x) - side(y))[0];
}
