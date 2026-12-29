/*
 * Database rows → AccountsBooks: customers, orders and asks by the shared mappers (src/core/supabase/rows.ts), the
 * cash book and the days here, what the shop pays in paying.ts, the Buyer's cash in trips.ts. Each names the
 * accounts.html line it follows.
 */
import { looksHandle } from '../../names.ts';
import { whole } from '../../money.ts';
import type { Row } from '../../supabase/client.ts';
import { billAskOf, customerOf, membersOf, orderOf, paymentAskOf, priceBookOf, promiseOf, settingsOf } from '../../supabase/rows.ts';
import { dayOf } from '../../time.ts';
import type { Member, Ms } from '../../types.ts';
import { ACCOUNTS, type Account, type AccountsAsk, type AccountsBooks, type AccountsOrder, type BookLine, type CashDay, type LimitAsk, type LineKind, type Refund, type Sent, type Split } from '../types.ts';
import { payingOf, whoOf, type Whose } from './paying.ts';
import { questionOf } from './questions.ts';
import type { Raw } from './read.ts';
import { buyersOf, deliveriesOf, stem, tripsOf } from './trips.ts';

export const num = (v: unknown): number => Number(v) || 0;
export const str = (v: unknown): string => (v == null ? '' : String(v));
export const msOf = (v: unknown): Ms | null => { const n = typeof v === 'number' ? v : Date.parse(str(v)); return Number.isNaN(n) ? null : n; };

/** accounts.html:1589 normaliseCashAccount: rows older than the word 'momo' carry the provider's name; the unknown is cash. */
export function accountOf(v: unknown): Account {
  const s = str(v).trim().toLowerCase();
  if ((ACCOUNTS as string[]).includes(s)) return s as Account;
  return /momo|mobile|mtn|airtel/.test(s) ? 'momo' : /bank/.test(s) ? 'bank' : 'cash';
}

/* ---- one line of the cash book ---- */

const IN_KIND: Record<string, LineKind> = { 'Sales Revenue': 'sale', 'Agent Payment': 'agent', 'Loan Received': 'loan', 'Asset Sale': 'assetSold', 'Owner Investment': 'ownerIn', 'Other Income': 'other' };
const CUSTOMER = new Set(['Debt Payment', 'Invoice Payment', 'Customer Payment', 'Mobile Money']);
const OUT_KIND: Record<string, LineKind> = {
  'Stock Purchase': 'bill', 'Supplier Payment': 'bill', Refund: 'refund', 'Customer Refund': 'refund', 'Change given back': 'change', 'Agent Commission': 'bonus',
  'Salaries & Wages': 'wages', Rent: 'rent', 'Loan Repayment': 'loanPay', 'Equipment purchase': 'asset', 'Capital Withdrawal': 'ownerOut', 'Owner Withdrawal': 'ownerOut',
};

export function kindOfRow(category: string, isIn: boolean, transfer: boolean, trip: boolean, counter: boolean): LineKind {
  if (transfer || category === 'Account Transfer') return 'move';
  if (category === 'Cash Shortage' || category === 'Cash Overage') return 'gap';
  if (!isIn) return trip && category === 'Stock Purchase' ? 'trip' : OUT_KIND[category] || 'cost';
  if (counter) return 'sale';
  return IN_KIND[category] || (CUSTOMER.has(category) ? 'cust' : 'other');
}

/** "Payment — Kato Construction · ref 14829" → "Kato Construction". */
const named = (d: string): string => ((/—\s*(.+)$/.exec(d) || [])[1] || '').replace(/ · ref .*$/, '').trim();

export function lineOfRow(t: Row, ctx: { orders: Map<number, AccountsOrder>; customerOfTxn: Map<number, string>; customers: Map<string, string>; suppliers: { id: string; name: string }[]; whose?: Map<number, Whose>; buyerOf?: Map<string, string> }): BookLine {
  const id = num(t.id), text = str(t.description), category = str(t.category), day = str(t.date).slice(0, 10), account = accountOf(t.account);
  const isIn = t.type === 'receipt' || t.type === 'in', orderId = t.quote_id == null ? null : num(t.quote_id), o = orderId == null ? null : ctx.orders.get(orderId) || null;
  const trip = (/TRIP-[A-Za-z0-9]+(?:-[0-9]+)?/.exec(text) || [])[0] || null;
  // What was paid names its receipt: that row says who it was, better than the words.
  const mine = (ctx.whose && ctx.whose.get(id)) || null;
  const kind = (mine && mine.kind) || kindOfRow(category, isIn, t.transfer_id != null, trip != null, !!(o && o.counter));
  const customerId = ctx.customerOfTxn.get(id) ?? (o && (kind === 'cust' || kind === 'agent' || kind === 'refund' || kind === 'change') ? o.customerId : null);
  const s = kind === 'bill' || kind === 'trip' || kind === 'consignor' ? ctx.suppliers.find((x) => x.name && text.includes(x.name)) || null : null;
  const other = t.transfer_id == null ? id : num(t.transfer_id);
  const who = mine ? mine.who : customerId ? ctx.customers.get(customerId) || (o ? o.client.name : '') : kind === 'sale' ? 'Counter sales'
    : s ? s.name : kind === 'cost' || kind === 'asset' ? category : kind === 'gap' ? (isIn ? 'Cash over' : 'Cash short') : named(text) || category;
  return {
    id, day, at: msOf(`${day}T${str(t.time) || '00:00'}:00+03:00`) || msOf(day) || 0, account, amount: (isIn ? 1 : -1) * Math.abs(whole(t.amount)), kind, who,
    customerId, supplierId: s ? s.id : null, orderId, by: (kind === 'trip' && trip && ctx.buyerOf && ctx.buyerOf.get(stem(trip))) || (t.entered_by ? str(t.entered_by) : null), note: (kind === 'cost' || kind === 'other' || kind === 'asset') && text !== category ? text : '',
    ref: str(t.ref) || (/ · ref ([A-Za-z0-9._/:-]+)/.exec(text) || [])[1] || '', moveId: kind === 'move' ? 'tr-' + Math.min(id, other) : null, tripId: trip ? stem(trip) : null, category, count: 1,
  };
}

/** Both lines of a move carry what it was: "Bank the cash", not its two halves. */
function nameMoves(lines: BookLine[], word: (from: Account, to: Account) => string): void {
  const by = new Map<string, BookLine[]>();
  lines.forEach((l) => { if (l.moveId) by.set(l.moveId, [...(by.get(l.moveId) || []), l]); });
  by.forEach((ls) => { const a = ls.find((l) => l.amount < 0), c = ls.find((l) => l.amount > 0); if (a && c) ls.forEach((l) => { l.who = word(a.account, c.account); }); });
}

/* ---- the days ---- */

export function dayOfRow(d: Row): CashDay {
  const split = (v: Row | null): Split => ({ cash: num(v && v.cash), momo: num(v && v.momo), bank: num(v && v.bank) });
  const all = !!d.actual && ACCOUNTS.every((a) => d.actual[a] != null && d.actual[a] !== ''), counted = all ? split(d.actual) : null;
  // close_day (0197) keeps Cash as the drawer and what is with the Buyer together, and each beside it.
  const drawer = counted && d.actual.drawer != null && num(d.actual.drawer) + num(d.actual.withBuyer) === counted.cash;
  if (counted && drawer) counted.cash = num(d.actual.drawer);
  return { day: str(d.date).slice(0, 10), opening: d.opening_set ? split(d.opening) : null, counted, out: drawer ? num(d.actual.withBuyer) : null, closedAt: msOf(d.closed_at), closedBy: d.closed_by ? str(d.closed_by) : null, ...(d.reopened_at && !d.closed_at ? { again: true } : {}) };
}

/* ---- asks and orders ---- */

const askRow = (r: Row): AccountsAsk => ({ ...paymentAskOf(r), decidedAt: msOf(r.decided_at), decidedBy: r.decided_by ? str(r.decided_by) : null, note: str(r.note) });

const limitRow = (r: Row): LimitAsk => ({
  id: str(r.id), customerId: str(r.customer_id), amount: whole(r.amount), days: r.days == null ? null : num(r.days), why: str(r.why),
  status: ['accepted', 'declined', 'withdrawn'].includes(r.status) ? r.status : 'sent', at: msOf(r.created_at) || 0, by: str(r.asked_by), decidedAt: msOf(r.decided_at),
});

const refundRow = (r: Row): Refund => ({
  id: str(r.id), customerId: r.customer_id ? str(r.customer_id) : null, orderId: r.order_id == null ? null : num(r.order_id), amount: whole(r.amount),
  why: r.why === 'cancelled' || r.why === 'credit note' ? r.why : 'voided', dueAt: msOf(r.due_at) || 0, paidAt: msOf(r.paid_at), account: r.account ? accountOf(r.account) : null,
});

/** accounts.html:6569 agentCashOrders: the shop said yes to a prepaying agent's order, and its cash is not in. */
function agentParts(q: Row, terms: Map<string, string>): Pick<AccountsOrder, 'agentId' | 'cashComingAt'> {
  const p: Row = q.payload || {}, agentId = p.originAgentId ? str(p.originAgentId) : null;
  const waits = agentId && terms.get(agentId) === 'prepay' && p.agentPaymentStatus !== 'paid' && p.shopConfirmedAt;
  return { agentId, cashComingAt: waits ? msOf(p.shopConfirmedAt) : null };
}

/** What went out: a bill's sends on its order (invoiceSends), a statement's own row (statements_sent). */
function sentOf(raw: Raw): Sent[] {
  const bills = raw.quotes.flatMap((q) => ((q.payload && Array.isArray(q.payload.invoiceSends) ? q.payload.invoiceSends : []) as Row[]).map((x): Sent => ({ kind: 'bill', id: str(q.id), at: msOf(x.at) || 0, by: x.by ? str(x.by) : null })));
  return [...bills, ...raw.statements.map((x): Sent => ({ kind: 'statement', id: str(x.customer_id), at: msOf(x.created_at) || msOf(`${str(x.sent_on).slice(0, 10)}T12:00:00+03:00`) || 0, by: x.sent_by ? str(x.sent_by) : null }))];
}

export function booksOf(raw: Raw, moveWord: (from: Account, to: Account) => string): AccountsBooks {
  const s = raw.session, pb = priceBookOf(raw.products, raw.prices, [], [], raw.presets.defaultMarkup || {});
  const logBy = new Map<string, Row[]>(), customerOfTxn = new Map<number, string>();
  raw.debtLog.forEach((l) => { const k = str(l.customer_id); logBy.set(k, [...(logBy.get(k) || []), l]); if (l.cash_txn_id != null) customerOfTxn.set(num(l.cash_txn_id), k); });
  const customers = raw.customers.map((c) => customerOf(c, logBy.get(str(c.id)) || []));
  const terms = new Map(raw.agents.map((a) => [str(a.id), str(a.payment_term) || 'prepay']));
  const orders = raw.quotes.map((q): AccountsOrder => ({ ...orderOf(q, pb), ...agentParts(q, terms) }));
  // A login handle is never shown as a name (names.ts looksHandle): the staff record's name, else the role's word.
  const real = (n: unknown): string | null => (n && !looksHandle(str(n)) ? str(n) : null);
  const members = membersOf(raw.members.map((m) => ({ ...m, display_name: real(m.display_name) })), raw.staff.map((x) => (x.user_id ? { ...x, name: real(x.name) } : x)), [], s.userId);
  const me: Member = members.find((m) => m.id === s.userId) || { id: s.userId, name: s.name, initials: s.name.slice(0, 2).toUpperCase(), role: s.role, tint: 'me', presence: 'on', presenceSince: null, inChat: null, typingIn: null };
  const suppliers = raw.suppliers.map((x) => ({ id: str(x.id), name: str(x.name) })).sort((x, y) => y.name.length - x.name.length);
  // SAL-018 (accounts.html:1567): a test payment was never cash.
  const ctx = { orders: new Map(orders.map((o) => [o.id, o])), customerOfTxn, customers: new Map(customers.map((c) => [c.id, c.name])), suppliers, whose: whoOf(raw), buyerOf: buyersOf(raw) };
  const lines = raw.txns.filter((t) => !t.qa).map((t) => lineOfRow(t, ctx));
  nameMoves(lines, moveWord);
  return {
    at: raw.now, shop: { id: s.shopId, name: s.shopName }, settings: settingsOf(raw.presets), me, members, customers, orders,
    paymentAsks: raw.payAsks.map(askRow), billAsks: raw.billAsks.map(billAskOf), limitAsks: raw.limitAsks.map(limitRow), promises: raw.promises.map(promiseOf),
    lines, days: raw.days.map(dayOfRow), refunds: (raw.refunds || []).map(refundRow), trips: tripsOf(raw), deliveries: deliveriesOf(raw), sent: sentOf(raw),
    ...payingOf(raw, dayOf(raw.now)),
    questions: (raw.questions || []).map(questionOf),
    keyed: raw.refunds != null,
  };
}

/** A payment's own number on a bill (what ow_correct_payment asks for), by its receipt. One with no number (an agent's mobile money) goes by the receipt itself. */
export const paymentNo = (o: AccountsOrder, receipt: number): number | null => { const p = o.payments.find((x) => x.paymentId === receipt); return p ? p.id || receipt : null; };
