/*
 * Customers' money and the Buyer's cash, in memory (ops/shared.ts says why). Each does what the contract's §1 says
 * its function books, and refuses as the server does.
 */
import { money, orderOwes, orderTotal, settleOver as settle, splitPayment } from '../../money.ts';
import { payOrder } from '../owed.ts';
import { firstWord } from '../../names.ts';
import { DEBT, owingOf } from '../../owing.ts';
import { dayOf } from '../../time.ts';
import type { Ms, UGX } from '../../types.ts';
import { alreadyIn, refUsed } from '../book.ts';
import { handOn } from '../hand.ts';
import { tripBack } from '../needs.ts';
import type { CorrectIn, TakeIn } from '../source.ts';
import type { Account, AccountsBooks, BookLine } from '../types.ts';
import { above0, balances, closeAsk, customerOf, logDebt, openDayOnly, orderOf, putLine, putOnBill, refuse, takeOffBills } from './shared.ts';

/** receive_payment: the money in, on the bills it pays. A transaction ID is used once. */
export function takePayment(b: AccountsBooks, now: Ms, a: TakeIn, by: string = b.me.id): BookLine {
  const amount = above0(a.amount), used = refUsed(b, a.account, a.ref);
  if (used) refuse(alreadyIn(used), 'OWREF');
  if (a.orderId != null) {
    const o = orderOf(b, a.orderId), owes = orderOwes(o);
    if (amount > owes) refuse('That is more than the order owes', 'OWOVR');
    const l = putLine(b, now, { account: a.account, amount, kind: 'cust', who: o.client.name, customerId: o.customerId, orderId: o.id, ref: a.ref, by, category: 'Invoice Payment' });
    putOnBill(b, l, o.id, amount);
    balances(b, now);
    return l;
  }
  const c = customerOf(b, a.customerId), w = owingOf(b, c, dayOf(now));
  const on = splitPayment(w.bills.map((x) => ({ id: x.id, left: x.left })), amount, payOrder(w.bills, a.picks)).filter((x) => x.applied > 0), paid = on.reduce((s, x) => s + x.applied, 0);
  const s = settle(paid, amount, a.over);
  if (s.refused) refuse(`${firstWord(c.name)} owes ${money(paid)} there. Give change, or keep a deposit`, 'OWOVR');
  const l = putLine(b, now, { account: a.account, amount: s.moneyIn, kind: 'cust', who: c.name, customerId: c.id, orderId: on.length === 1 && on[0].id !== DEBT ? on[0].id : null, ref: a.ref, by, category: 'Invoice Payment' });
  on.forEach((x) => putOnBill(b, l, x.id, x.applied));
  if (s.deposit > 0) logDebt(b, c.id, { day: l.day, type: 'payment', amount: s.deposit, orderId: null, paymentId: l.id, note: 'Deposit' });
  balances(b, now);
  return l;
}

/** ow_correct_payment: one payment moved, changed or taken out; the ask closed "Corrected". */
export function correct(b: AccountsBooks, now: Ms, a: CorrectIn): void {
  const l = b.lines.find((x) => x.id === a.paymentId) || refuse('That payment is gone', 'P0002');
  openDayOnly(b, l.day);
  if (a.day) openDayOnly(b, a.day);
  const was = b.orders.flatMap((o) => o.payments.filter((p) => p.paymentId === l.id).map((p) => ({ id: o.id, amount: p.amount })));
  const amount = a.amount == null ? l.amount : above0(a.amount), account = a.account || l.account;
  const used = a.ref ? refUsed(b, account, a.ref, l.id) : null;
  if (used) refuse(alreadyIn(used), 'OWREF');
  const to = a.moveTo;
  if (to != null && to !== DEBT) {
    const o = orderOf(b, to), back = was.filter((x) => x.id === to).reduce((s, x) => s + x.amount, 0);
    if (amount > orderOwes(o) + back) refuse(`That bill has only ${money(orderOwes(o) + back)} left`, 'OWOVR');
  }
  closeAsk(b, now, a.askId, 'done');
  const moves = a.remove || to != null || a.toDeposit || amount !== l.amount;
  if (moves) takeOffBills(b, l);
  if (a.remove) { b.lines = b.lines.filter((x) => x !== l); balances(b, now); return; }
  l.amount = amount; l.account = account;
  if (a.day) l.day = a.day;
  if (a.ref != null) l.ref = a.ref;
  if (a.toDeposit && l.customerId) { logDebt(b, l.customerId, { day: l.day, type: 'payment', amount, orderId: null, paymentId: l.id, note: 'Deposit' }); l.orderId = null; }
  else if (to != null) { putOnBill(b, l, to, amount); l.orderId = to === DEBT ? null : to; }
  else if (moves) {
    const on = splitPayment(was.map((x) => ({ id: x.id, left: orderOwes(orderOf(b, x.id)) })), amount);
    on.filter((x) => x.applied > 0).forEach((x) => putOnBill(b, l, x.id, x.applied));
    const left = amount - on.reduce((t, x) => t + x.applied, 0);
    if (left > 0 && l.customerId) logDebt(b, l.customerId, { day: l.day, type: 'payment', amount: left, orderId: null, paymentId: l.id, note: 'Deposit' });
  }
  b.orders.forEach((o) => o.payments.forEach((p) => { if (p.paymentId === l.id) { p.method = l.account; p.day = l.day; } }));
  balances(b, now);
}

export function keepAsk(b: AccountsBooks, now: Ms, askId: string, why: string | null): void {
  const a = closeAsk(b, now, askId, 'declined');
  if (a && why) a.note = why;
}

/** ow_settle_over: the part over a bill's total goes back as change, or stays as a deposit. */
export function settleOver(b: AccountsBooks, now: Ms, orderId: number, how: 'change' | 'deposit', askId: string | null): void {
  const o = orderOf(b, orderId), over = o.paid - orderTotal(o), p = o.payments[o.payments.length - 1];
  if (!(over > 0) || !p) refuse('It is not paid over any more', 'OWCLASH');
  closeAsk(b, now, askId, 'done');
  p.amount -= over; o.paid -= over;
  if (how === 'change') putLine(b, now, { account: p.method, amount: -over, kind: 'change', who: o.client.name, customerId: o.customerId, orderId, category: 'Change given back' });
  else if (o.customerId) logDebt(b, o.customerId, { day: dayOf(now), type: 'payment', amount: over, orderId: null, paymentId: p.paymentId, note: 'Deposit' });
  balances(b, now);
}

export function billSent(b: AccountsBooks, now: Ms, kind: 'bill' | 'statement', id: string): void {
  if (!b.sent.some((s) => s.kind === kind && s.id === id && kind === 'bill')) b.sent.push({ kind, id, at: now, by: b.me.id });
}

const inDrawer = (b: AccountsBooks, now: Ms, account: Account, amount: UGX): void => {
  const have = handOn(b, dayOf(now)).split[account];
  if (amount > have) refuse(`Only ${money(have)} is there`, 'OWLOW');
};

/** pay_refund: booked when the money leaves the drawer (Kevin, Q1). */
export function giveRefund(b: AccountsBooks, now: Ms, refundId: string, account: Account): void {
  const r = b.refunds.find((x) => x.id === refundId) || refuse('That refund is gone', 'P0002');
  if (r.paidAt != null) refuse('That refund is given already', 'OWCLASH');
  inDrawer(b, now, account, r.amount);
  const c = b.customers.find((x) => x.id === r.customerId);
  putLine(b, now, { account, amount: -r.amount, kind: 'refund', who: c ? c.name : 'Walk-in', customerId: r.customerId, orderId: r.orderId, category: 'Customer Refund' });
  r.paidAt = now; r.account = account;
}

/** give_trip_cash: from the drawer to the Buyer. Not spent, so no line. */
export function giveCash(b: AccountsBooks, now: Ms, tripCashId: string, amount: UGX, account: Account): void {
  const t = b.trips.find((x) => x.id === tripCashId) || refuse('That ask is gone', 'P0002');
  if (t.withdrawn || t.givenAt != null) refuse('That cash ask is closed', 'OWCLASH');
  openDayOnly(b, dayOf(now));
  inDrawer(b, now, account, above0(amount));
  t.givenAt = now; t.given = amount; t.from = account;
  if (account !== 'cash') {
    // Taken from Mobile or Bank first: it is shop cash from then on.
    const moveId = 'give-' + t.id;
    putLine(b, now, { account, amount: -amount, kind: 'move', who: 'Cash for a trip', moveId, category: 'Account Transfer' });
    putLine(b, now, { account: 'cash', amount, kind: 'move', who: 'Cash for a trip', moveId, category: 'Account Transfer' });
  }
}

/** trip_cash_count: what he paid at each stop, the change back in the drawer, any gap; paid over: he is paid back. */
export function countTrip(b: AccountsBooks, now: Ms, tripCashId: string, counted: UGX, payBack: boolean): void {
  const t = b.trips.find((x) => x.id === tripCashId) || refuse('That trip is gone', 'P0002');
  if (t.givenAt == null || t.countedAt != null) refuse('That trip is counted already', 'OWCLASH');
  const x = tripBack(t);
  if (x.over > 0 && !payBack) refuse(`Pay back the ${money(x.over)} paid over`, 'OWOWN');
  if (counted < 0) refuse('Count the cash', '22023');
  t.stops.forEach((s) => putLine(b, now, { account: 'cash', amount: -s.amount, kind: 'trip', who: s.supplier, supplierId: s.supplierId, orderId: s.orders[0] ?? null, by: t.who, tripId: t.id, category: 'Stock Purchase' }));
  const gap = x.over > 0 ? 0 : Math.round(counted) - x.back;
  if (gap) putLine(b, now, { account: 'cash', amount: gap, kind: 'gap', who: gap < 0 ? 'Cash short' : 'Cash over', tripId: t.id, note: 'Trip cash', category: gap < 0 ? 'Cash Shortage' : 'Cash Overage' });
  t.countedAt = now; t.counted = Math.round(counted);
}

/** settle_agent: the orders ticked, at the sum counted. Less than they owe pays the oldest first; more is given back first. */
export function settleAgent(b: AccountsBooks, now: Ms, agentId: string, orders: number[], account: Account, counted: UGX): void {
  const ag = b.agents.find((x) => x.id === agentId) || refuse('That agent is gone', 'P0002');
  const os = orders.map((id) => orderOf(b, id)), due = os.reduce((s, o) => s + orderOwes(o), 0);
  if (!os.length || !(due > 0)) refuse('Those orders are paid already', 'OWCLASH');
  let left = Math.round(counted);
  if (!(left > 0)) refuse('Count what they brought', '22023');
  if (left > due) refuse(`They brought ${money(left)} and owe ${money(due)}. Give back ${money(left - due)} first`, 'OWOVR');
  os.sort((x, y) => x.id - y.id).forEach((o) => {
    const v = Math.min(left, orderOwes(o));
    if (!v) return;
    left -= v;
    const l = putLine(b, now, { account, amount: v, kind: 'agent', who: ag.name, customerId: o.customerId, orderId: o.id, category: 'Agent Payment' });
    putOnBill(b, l, o.id, v);
  });
  balances(b, now);
}
