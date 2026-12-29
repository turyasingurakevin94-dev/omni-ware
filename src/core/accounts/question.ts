/*
 * A supplier says something is not right (0199 supplier_questions; docs/spec/04-screens-accounts-data.md §5.12):
 * what they ask, whether Accounts can put it right here, and what the bill comes to once it is.
 *
 * Only a bill Accounts recorded by hand is put right here (0202 correct_bill). A bill an order raised follows its
 * order; a payment, a credit and goods left with us have no write of Accounts' own: Leave it, or call them.
 */
import { whole } from '../money.ts';
import type { Day, UGX } from '../types.ts';
import { dueDay } from './pay.ts';
import type { FixBillIn } from './source.ts';
import type { AccountsBooks, BillLine, QuestionWhy, SupplierBill, SupplierQuestion } from './types.ts';

const WHY: Record<QuestionWhy, string> = {
  how_many: 'How many?', how_much: 'How much?', price: 'Price?', pay_day: 'Pay day?', item: 'Which item?', not_in_bank: 'Not in the bank?', taken_off: 'How much?', sold: 'How many sold?',
};
export const whyWord = (q: Pick<SupplierQuestion, 'why'>): string => WHY[q.why] || 'Not right';

/** What of the bill is put right: its counts, its prices, or its day. */
export type FixKind = 'qty' | 'price' | 'due';
const KIND: Partial<Record<QuestionWhy, FixKind>> = { how_many: 'qty', how_much: 'price', price: 'price', pay_day: 'due' };

export const billAsked = (b: Pick<AccountsBooks, 'bills'>, q: SupplierQuestion): SupplierBill | null => (q.about === 'bill' && b.bills.find((x) => x.id === q.ref)) || null;

/** What can be put right here, or null: then it is Leave it, or a call. */
export function fixKind(b: Pick<AccountsBooks, 'bills'>, q: SupplierQuestion): FixKind | null {
  const x = billAsked(b, q), k = KIND[q.why] || null;
  if (!x || !k || x.owesUs || x.orderId != null || (k !== 'due' && !x.lines.length)) return null;
  return k;
}

/** The figure the question is on: the bill's own total, else what they were shown. */
export function askedAmount(b: Pick<AccountsBooks, 'bills'>, q: SupplierQuestion): UGX {
  const x = q.why === 'taken_off' ? null : billAsked(b, q);
  return x ? x.total : q.was || 0;
}

export const openQuestion = (b: Pick<AccountsBooks, 'questions'>, id: unknown): SupplierQuestion | null => b.questions.find((q) => String(q.id) === String(id) && q.status === 'open') || null;

/** What was typed for a line of the bill, by its place on it. */
export type Typed = Record<number, number>;
export interface Fixed { lines: BillLine[]; total: UGX; due: Day | null; changed: boolean; fix: Pick<FixBillIn, 'lines' | 'due'> }

/** The bill with what was typed on it. Transport and credits stay as they are: only the lines' own money moves. */
export function fixedBill(b: Pick<AccountsBooks, 'suppliers'>, x: SupplierBill, kind: FixKind, typed: Typed, day: Day | null): Fixed {
  const was = dueDay(b, x), due = kind === 'due' && day ? day : was, sent: FixBillIn['lines'] = [];
  const lines = x.lines.map((l, i): BillLine => {
    const v = typed[i];
    if (kind === 'due' || v == null || v === l[kind]) return l;
    sent.push(kind === 'qty' ? { i, qty: v } : { i, price: v });
    return { ...l, [kind]: v };
  });
  const sum = (ls: BillLine[]) => ls.reduce((s, l) => s + l.qty * (l.price || 0), 0), moved = kind === 'due' && due !== was;
  return { lines, total: whole(x.total + sum(lines) - sum(x.lines)), due, changed: sent.length > 0 || moved, fix: { lines: sent, due: moved ? due : null } };
}
