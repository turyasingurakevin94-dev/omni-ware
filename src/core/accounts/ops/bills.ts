/* What the shop pays, and the asks to Ruth, in memory (ops/shared.ts says why). */
import { money } from '../../money.ts';
import { addDays, dayOf, monthOf } from '../../time.ts';
import type { Day, Ms, UGX } from '../../types.ts';
import { handOn } from '../hand.ts';
import { billLeft } from '../pay.ts';
import type { AskBillIn, BillIn, BookKind, BookRow, PayLine } from '../source.ts';
import { ACCOUNTS, ACCOUNT_WORD, type Account, type AccountsBooks, type DayPay } from '../types.ts';
import { wageLeft } from '../wages.ts';
import { above0, customerOf, openDayOnly, putLine, refuse } from './shared.ts';

const same = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase();

/** record_bill: one bill for each delivery, and for each number of a supplier. */
export function recordBill(b: AccountsBooks, now: Ms, x: BillIn): void {
  const s = b.suppliers.find((y) => y.id === x.supplierId) || refuse('That supplier is gone', 'P0002');
  const total = above0(x.total), number = String(x.number || '').trim();
  if (number && b.bills.some((y) => y.supplierId === s.id && same(y.number, number))) refuse(`${s.name}’s bill ${number} is in already`, 'OWDUP');
  if (x.deliveryId && !b.deliveries.some((d) => d.id === x.deliveryId)) refuse('That delivery has its bill already', 'OWDUP');
  // What they owe us comes off their next bill (0197 purchase_invoices_zz_owed).
  let left = total;
  if (!x.owesUs) b.bills.filter((y) => y.owesUs && y.supplierId === s.id).forEach((y) => { const off = Math.min(left, y.total - y.paid); y.paid += off; left -= off; });
  b.bills.push({
    id: 'bill-' + (b.bills.length + 1) + '-' + now, supplierId: s.id, supplier: s.name, number, day: dayOf(now), due: x.due, lines: x.lines, total: left, paid: 0, payments: [],
    deliveryId: x.deliveryId || null, owesUs: !!x.owesUs, orderId: null, recordedAt: now, recordedBy: b.me.id,
  });
  b.deliveries = b.deliveries.filter((d) => d.id !== x.deliveryId && (!x.differenceId || d.differenceId !== x.differenceId));
}

/** pay_bills: every line or none; a paid line is refused; an account never goes below nothing. */
export function payBills(b: AccountsBooks, now: Ms, lines: PayLine[]): void {
  if (!lines.length) refuse('Tick a bill', '22023');
  const day = dayOf(now), have = handOn(b, day).split;
  openDayOnly(b, day);
  ACCOUNTS.forEach((a) => { const out = lines.filter((l) => l.account === a).reduce((s, l) => s + l.amount, 0); if (out > have[a]) refuse(`${ACCOUNT_WORD[a]} has only ${money(have[a])}`, 'OWLOW'); });
  const jobs = lines.map((l) => plan(b, now, l)); // every line is checked before one is booked
  jobs.forEach((go) => go());
}

function plan(b: AccountsBooks, now: Ms, l: PayLine): () => void {
  const v = above0(l.amount), over = (left: UGX) => { if (v > left) refuse(left > 0 ? `Only ${money(left)} is left on it` : 'That is paid already', 'OWCLASH'); };
  const line = (kind: Parameters<typeof putLine>[2]['kind'], who: string, category: string, more: object = {}) => putLine(b, now, { account: l.account, amount: -v, kind, who, category, ...more });
  if (l.kind === 'supplier') {
    const x = b.bills.find((y) => y.id === l.id) || refuse('That bill is gone', 'P0002');
    over(billLeft(x));
    return () => { x.paid += v; x.payments.push({ at: now, day: dayOf(now), amount: v, account: l.account }); line('bill', x.supplier, 'Stock Purchase', { supplierId: x.supplierId, note: x.number && `bill ${x.number}` }); };
  }
  if (l.kind === 'consignor') {
    const x = b.consigned.find((y) => y.supplierId === l.id) || refuse('That is paid already', 'OWCLASH');
    over(x.owed);
    return () => { x.owed -= v; line('consignor', x.supplier, 'Supplier Payment', { supplierId: x.supplierId, note: 'Goods left with us' }); };
  }
  if (l.kind === 'bonus') {
    const x = b.bonuses.find((y) => y.id === l.id) || refuse('That is gone', 'P0002'), ag = b.agents.find((y) => y.id === x.agentId);
    over(x.paidAt == null ? x.amount : 0);
    return () => { x.paidAt = now; line('bonus', ag ? ag.name : 'Agent', 'Agent Commission'); };
  }
  if (l.kind === 'rent') {
    const x = b.rents.find((y) => y.id === l.id) || refuse('That is gone', 'P0002');
    over(x.amount - x.paid);
    return () => { x.paid += v; line('rent', x.landlord, 'Rent'); };
  }
  if (l.kind === 'wages') {
    const x = b.wages.find((y) => y.personId === l.id && (!l.month || y.month === l.month) && wageLeft(y) > 0) || refuse('That is paid already', 'OWCLASH');
    over(wageLeft(x));
    return () => { x.paid += v; x.paidAt = now; line('wages', x.name, 'Salaries & Wages'); };
  }
  const x = b.loans.find((y) => y.id === l.id) || refuse('That is gone', 'P0002');
  if (!x.next) refuse('Nothing is due on it', 'OWCLASH');
  return () => { x.left = Math.max(0, x.left - v); x.next = x.left > 0 && x.next ? { ...x.next, day: addDays(x.next.day, 30) } : null; line('loanPay', x.lender, 'Loan Repayment'); };
}

const KIND_OF = { cost: 'cost', income: 'other', owner_in: 'ownerIn', owner_out: 'ownerOut', loan_in: 'loan', asset_bought: 'asset', asset_sold: 'assetSold' } as const;
const WORD_OF: Record<BookKind, string> = { cost: 'Cost', income: 'Other', owner_in: 'Owner puts in', owner_out: 'Owner', loan_in: 'Loan', asset_bought: 'Asset', asset_sold: 'Asset sold', move: 'Move' };
/** A move's name: "Bank the cash", "Mobile to Bank", "Bank to Cash". */
export const moveWord = (from: Account, to: Account): string => (from === 'cash' && to === 'bank' ? 'Bank the cash' : `${ACCOUNT_WORD[from]} to ${ACCOUNT_WORD[to]}`);

/** book_money: a cost, other income, the owner's money, a loan, an asset, or a move: its line, or both lines. */
export function book(b: AccountsBooks, now: Ms, kind: BookKind, amount: UGX, account: Account, to: Account | null, row: BookRow): void {
  const v = above0(amount), out = kind === 'cost' || kind === 'owner_out' || kind === 'asset_bought' || kind === 'move';
  openDayOnly(b, dayOf(now));
  if (out) { const have = handOn(b, dayOf(now)).split[account]; if (v > have) refuse(`${ACCOUNT_WORD[account]} has only ${money(have)}`, 'OWLOW'); }
  if (kind === 'move') {
    if (!to || to === account) refuse('Pick where it goes', '22023');
    const moveId = 'move-' + now, who = moveWord(account, to as Account), more = { kind: 'move' as const, who, moveId, category: 'Account Transfer', note: row.note || '' };
    putLine(b, now, { account, amount: -v, ...more });
    putLine(b, now, { account: to as Account, amount: v, ...more });
    return;
  }
  const asset = kind === 'asset_sold' ? b.assets.find((x) => x.id === row.assetId) || refuse('Pick what was sold', '22023') : null;
  const who = kind === 'cost' ? row.category || 'Other' : kind === 'loan_in' ? row.lender || 'Loan' : kind === 'asset_bought' ? row.name || refuse('What was bought?', '22023') : asset ? asset.name : WORD_OF[kind];
  putLine(b, now, { account, amount: out ? -v : v, kind: KIND_OF[kind], who, note: row.note || '', category: row.category || WORD_OF[kind] });
  if (kind === 'asset_bought') b.assets.push({ id: 'asset-' + now, name: who, cost: v, boughtOn: dayOf(now), years: row.years || 5, soldOn: null });
  if (asset) asset.soldOn = dayOf(now);
  if (kind === 'loan_in') b.loans.push({ id: 'loan-' + now, lender: who, months: row.months || 12, ratePct: row.rate || 0, startedOn: dayOf(now), left: v, next: null });
}

/** mark_day_off: that day at full, half or no pay; the month's wage follows (wages.ts). */
export function dayOff(b: AccountsBooks, _now: Ms, personId: string, day: Day, pay: DayPay): void {
  const w = b.wages.find((x) => x.personId === personId && x.month === monthOf(day)) || refuse('They are not on wages this month', 'P0002');
  if (w.paidAt != null) refuse('That month is paid', 'OWCLASH');
  w.off = [...w.off.filter((d) => d.day !== day), { day, pay }];
}

/* ---- asks to Ruth, promises ---- */

export function askLimit(b: AccountsBooks, now: Ms, customerId: string, amount: UGX, days: number, why: string): void {
  const c = customerOf(b, customerId);
  if (b.limitAsks.some((a) => a.customerId === c.id && a.status === 'sent')) refuse(`A credit ask for ${c.name} waits already`, '22023');
  b.limitAsks.push({ id: 'limit-' + now, customerId, amount: above0(amount), days, why, status: 'sent', at: now, by: b.me.id, decidedAt: null });
}

export function askBill(b: AccountsBooks, now: Ms, a: AskBillIn): void {
  if (b.billAsks.some((x) => x.orderId === a.orderId && x.status === 'sent')) refuse('Ruth is asked about this bill already', '22023');
  const o = b.orders.find((x) => x.id === a.orderId) || refuse('That bill is gone', 'P0002');
  b.billAsks.push({ id: 'bill-ask-' + now, orderId: a.orderId, customerId: o.customerId, kind: a.kind, amount: a.amount, reason: a.reason, note: a.note, status: 'sent', by: b.me.id, at: now });
}

export function promise(b: AccountsBooks, now: Ms, customerId: string, on: Day, amount: UGX | null): void {
  customerOf(b, customerId);
  if (on < dayOf(now)) refuse('Pick a day to come', '22023');
  b.promises.push({ id: b.promises.reduce((m, p) => Math.max(m, p.id), 0) + 1, customerId, on, madeOn: dayOf(now), amount });
}
