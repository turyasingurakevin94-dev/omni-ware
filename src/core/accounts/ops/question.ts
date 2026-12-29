/* A supplier's question answered, in memory (ops/shared.ts says why): 0202 correct_bill, 0199 answer_supplier_question. */
import { money, whole } from '../../money.ts';
import { orderNo } from '../../names.ts';
import { dayOf } from '../../time.ts';
import type { Ms } from '../../types.ts';
import { dueDay } from '../pay.ts';
import type { FixBillIn } from '../source.ts';
import type { AccountsBooks } from '../types.ts';
import { openDayOnly, refuse } from './shared.ts';

function answer(b: AccountsBooks, now: Ms, id: number, status: 'corrected' | 'kept'): void {
  const q = b.questions.find((x) => x.id === id) || refuse('That question is gone', 'P0002');
  if (q.status !== 'open') refuse('Someone answered this already', 'OWCLASH');
  q.status = status; q.answeredAt = now; q.answeredBy = b.me.id;
}

export const keepQuestion = (b: AccountsBooks, now: Ms, id: number): void => answer(b, now, id, 'kept');

export function correctBill(b: AccountsBooks, now: Ms, a: FixBillIn): void {
  openDayOnly(b, dayOf(now));
  const x = b.bills.find((y) => y.id === a.billId) || refuse('That bill is gone', 'P0002');
  if (x.orderId != null) refuse(`This bill follows order ${orderNo(x.orderId)}. It is put right there`, '22023');
  if (x.owesUs) refuse('That is not a bill of theirs', '22023');
  let sum = x.total, changed = false;
  const lines = x.lines.map((l) => ({ ...l }));
  a.lines.forEach((f) => {
    const l = lines[f.i] || refuse('That line is not on the bill', 'P0002'), qty = f.qty ?? l.qty, price = f.price ?? l.price;
    if (!(qty >= 0) || !(price == null || price >= 0)) refuse(`${l.name} needs its count and its price`, '22023');
    if (qty !== l.qty || price !== l.price) changed = true;
    sum += qty * (price || 0) - l.qty * (l.price || 0);
    l.qty = qty; l.price = price;
  });
  if (a.due && a.due !== dueDay(b, x)) changed = true;
  if (!changed) refuse('Nothing has changed', '22023');
  const total = whole(sum);
  if (!(total > 0)) refuse('What does the bill come to?', '22023');
  if (total < x.paid) refuse(`${money(x.paid)} is paid on it already`, '22023');
  if (a.questionId != null) answer(b, now, a.questionId, 'corrected');
  Object.assign(x, { lines, total, due: a.due || x.due });
}
