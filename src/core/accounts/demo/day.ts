/*
 * Sat 17 Oct 2026, line by line, as docs/canvas/accounts-agent/tools/day.py has it. Each moment runs the app's own
 * writes (ops/), so the day's figures come from the same rules a tap uses; `test/accounts-core.test.js` holds them
 * to day.py's at every moment the boards draw.
 */
import { at } from '../../time.ts';
import type { Ms, UGX } from '../../types.ts';
import * as B from '../ops/bills.ts';
import * as D from '../ops/day.ts';
import * as M from '../ops/money.ts';
import { balances, putLine } from '../ops/shared.ts';
import { payPlan, toPay } from '../pay.ts';
import type { AccountsBooks, AccountsOrder } from '../types.ts';
import { emptyShop, FRI, seed, TODAY } from './seed.ts';

type Step = [string, (b: AccountsBooks, now: Ms) => void];
const order = (b: AccountsBooks, id: number) => b.orders.find((o) => o.id === id) as AccountsOrder;
const lineAt = (b: AccountsBooks, hm: string, who: string) => b.lines.find((l) => l.at === at(TODAY, hm) && l.who === who) as { id: number };

const sales = (by: string, amount: UGX, count: number, note = ''): Step[1] => (b, now) => { putLine(b, now, { account: 'cash', amount, kind: 'sale', who: 'Counter sales', by, count, note, category: 'Sales Revenue' }); };
const take = (customerId: string, amount: UGX, account: 'cash' | 'momo' | 'bank', bill: number, by = 'EA', ref = ''): Step[1] => (b, now) => { M.takePayment(b, now, { customerId, orderId: null, amount, account, ref, picks: [bill], over: null }, by); };

/** The one transaction ID the Take payment board types (15:40). */
export const TXN = '14829035517';

const DAY: Step[] = [
  // Friday, left open, is counted and closed: 3,000 over.
  ['8:03', (b, now) => D.closeDay(b, now, FRI, { cash: 2150000, momo: 1840000, bank: 9260000 })],
  ['8:05', sales('BO', 340000, 6)],
  ['8:20', take('c-kato', 1200000, 'cash', 526, 'GA')],
  ['8:55', take('c-ggaba', 600000, 'momo', 519, 'FN', '14829011204')],
  ['9:05', sales('FN', 420000, 9)],
  // Faith: Ggaba's 600,000 was for Fri 9 Oct.
  ['9:20', (b, now) => { b.paymentAsks.push({ id: 'ask-ggaba', paymentId: lineAt(b, '8:55', 'Ggaba Stores').id, customerId: 'c-ggaba', orderId: 519, what: 'bill', want: { orderId: 533 }, amount: 600000, status: 'sent', by: 'FN', at: now, decidedAt: null, decidedBy: null, note: '' }); }],
  // Brian: Lubowa's money came with no bill named.
  ['9:31', (b, now) => {
    const l = putLine(b, now, { account: 'momo', amount: 276000, kind: 'cust', who: 'Lubowa Builders', customerId: 'c-lubowa', by: 'BO', ref: '14829017733', category: 'Customer Payment' });
    b.paymentAsks.push({ id: 'ask-lubowa', paymentId: l.id, customerId: 'c-lubowa', orderId: null, what: 'bill', want: {}, amount: 276000, status: 'sent', by: 'BO', at: now, decidedAt: null, decidedBy: null, note: '' });
  }],
  ['9:45', (b, now) => { M.billSent(b, now, 'bill', '546'); M.billSent(b, now, 'statement', 'c-kyaligonza'); M.billSent(b, now, 'statement', 'c-ggaba'); }],
  ['9:50', (b, now) => M.correct(b, now, { paymentId: lineAt(b, '8:55', 'Ggaba Stores').id, orderId: 519, moveTo: 533, askId: 'ask-ggaba' })],
  ['9:52', (b, now) => M.correct(b, now, { paymentId: lineAt(b, '9:31', 'Lubowa Builders').id, orderId: null, moveTo: 504, askId: 'ask-lubowa' })],
  // Ruth's credit note on Lubowa's bill of Tue 6 Oct: 5 Timber back.
  ['9:58', (b, now) => { order(b, 547).discount += 56250; balances(b, now); }],
  ['10:10', (b, now) => B.book(b, now, 'cost', 40000, 'cash', null, { category: 'Fuel', note: 'Ssali’s truck' })],
  ['10:20', (b, now) => B.payBills(b, now, payPlan(toPay(b, TODAY).due).lines)],
  ['11:25', sales('GA', 400000, 1, 'Cement 50 kg, 10 bags')],
  ['11:30', (b, now) => { b.trips.push({ id: 'trip-denis', who: 'DO', askedAt: now, asked: 3500000, withdrawn: false, givenAt: null, given: 0, from: 'cash', tripIds: [], stops: [], handedInAt: null, countedAt: null, counted: null }); }],
  ['11:31', (b, now) => B.askLimit(b, now, 'c-ggaba', 3000000, 14, 'Pays every 2 weeks')],
  ['11:41', (b, now) => { const a = b.limitAsks[0]; a.status = 'accepted'; a.decidedAt = now; (b.customers.find((c) => c.id === a.customerId) as { creditLimit: UGX | null }).creditLimit = a.amount; }],
  ['11:45', (b, now) => M.giveCash(b, now, 'trip-denis', 3500000, 'cash')],
  // The yard counted in Nakawa's cement: 20 bags.
  ['12:05', (b, now) => { b.deliveries.push({ id: 'del-nakawa', supplierId: 's-nakawa', at: now, by: 'MK', lines: [{ productId: null, name: 'Cement 50 kg', qty: 20, unit: 'bag', price: null }], owesUs: false, differenceId: null }); }],
  ['12:10', (b, now) => B.recordBill(b, now, { supplierId: 's-nakawa', deliveryId: 'del-nakawa', lines: [{ productId: null, name: 'Cement 50 kg', qty: 20, unit: 'bag', price: 34000 }], total: 680000, due: '2026-10-31' })],
  ['14:05', (b, now) => B.askBill(b, now, { orderId: 545, kind: 'void', amount: 320000, reason: 'Entered twice', note: '' })],
  // Ruth voids #0545: 200,000 was paid on it, and goes back.
  ['14:20', (b, now) => {
    Object.assign(order(b, 545), { voided: true, voidedAt: now, voidedBy: 'RN' });
    b.billAsks.forEach((a) => { if (a.orderId === 545) a.status = 'accepted'; });
    b.refunds.push({ id: 'refund-545', customerId: 'c-kato', orderId: 545, amount: 200000, why: 'voided', dueAt: now, paidAt: null, account: null });
    balances(b, now);
  }],
  ['14:40', (b, now) => Object.assign(b.trips[0], {
    handedInAt: now, tripIds: ['TRIP-0550', 'TRIP-0553', 'TRIP-0552'],
    stops: [{ supplierId: 's-nakawa', supplier: 'Nakawa Cement Depot', amount: 650000, orders: [550] }, { supplierId: 's-owino', supplier: 'Owino Plumbing', amount: 540000, orders: [553] }, { supplierId: 's-namanve', supplier: 'Namanve Sheets', amount: 2128000, orders: [550, 552] }],
  })],
  ['14:46', (b, now) => M.countTrip(b, now, 'trip-denis', 182000, false)],
  ['15:05', (b, now) => M.giveRefund(b, now, 'refund-545', 'cash')],
  ['15:10', take('c-mukono', 600000, 'bank', 525, 'EA', 'FT26290881')],
  ['15:40', take('c-kyaligonza', 860000, 'momo', 487, 'EA', TXN)],
  // Peter brings Mukono's cash for #0560.
  ['16:05', (b, now) => { order(b, 560).cashComingAt = now; }],
  ['16:20', (b, now) => M.settleAgent(b, now, 'ag-peter', [560], 'cash', 210000)],
  ['16:40', (b, now) => B.book(b, now, 'move', 800000, 'cash', 'bank', {})],
  // #0548 bills itself, 24 hours after it was delivered.
  ['17:00', (b, now) => {
    const o = order(b, 548); Object.assign(o, { invoiced: true, invoicedAt: now });
    (b.customers.find((c) => c.id === 'c-kato') as { debtLog: object[] }).debtLog.push({ id: 5480, day: TODAY, type: 'charge', amount: 430000, orderId: 548, paymentId: null, note: '' });
    balances(b, now);
  }],
  // The close: 273,000 counted, 5,000 short.
  ['18:07', (b, now) => D.closeDay(b, now, TODAY, { cash: 273000, momo: 3576000, bank: 8400000 })],
];

/** "0940" or "9:40" as a time of the day, or null. */
export function readTime(s: string | null): string | null {
  const m = /^(\d{1,2}):?(\d{2})$/.exec(String(s || ''));
  return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? `${Number(m[1])}:${m[2]}` : null;
}

/** The shop at a time of the day. */
export function dayUpTo(hm: string): { books: AccountsBooks; now: Ms } {
  const b = seed(), now = at(TODAY, hm);
  DAY.forEach(([t, run]) => { const ms = at(TODAY, t); if (ms <= now) run(b, ms); });
  b.at = now;
  return { books: b, now };
}

export function emptyDay(): { books: AccountsBooks; now: Ms } {
  const now = at(TODAY, '9:40');
  return { books: { ...emptyShop(), at: now }, now };
}
