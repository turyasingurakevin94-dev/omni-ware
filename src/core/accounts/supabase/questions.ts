/*
 * Suppliers' questions on the real books: supplier_questions (0199) read, and their two answers (0199
 * answer_supplier_question; 0202 correct_bill, which answers in the same write). Not there yet: none are read.
 */
import { dataError } from '../../datasource.ts';
import type { Row } from '../../supabase/client.ts';
import { ok } from '../../supabase/write.ts';
import type { FixBillIn } from '../source.ts';
import type { SupplierQuestion } from '../types.ts';
import { call, NEEDS, type Ctx } from './write.ts';

const ms = (v: unknown): number | null => { const n = Date.parse(String(v || '')); return Number.isNaN(n) ? null : n; };

export const questionOf = (r: Row): SupplierQuestion => ({
  id: Number(r.id), supplierId: String(r.supplier_id), about: r.about, ref: String(r.ref), why: r.why, label: String(r.label || ''), was: r.was == null ? null : Number(r.was),
  at: ms(r.at) || 0, status: r.status, answeredAt: ms(r.answered_at), answeredBy: r.answered_by ? String(r.answered_by) : null,
});

export async function keepQuestion(c: Ctx, id: number): Promise<void> {
  const r = await ok<Row>(c.sb.rpc('answer_supplier_question', { p_id: id, p_corrected: false }));
  // Answered before this one: fine when it says the same (this phone's own write, sent twice).
  if (r && r.already && r.status !== 'kept') throw dataError('refused', 'Someone answered this already', 'OWCLASH');
}

export const correctBill = (c: Ctx, a: FixBillIn, key?: string): Promise<void> =>
  call(c, 'correct_bill', { p_bill_id: Number(a.billId), p_fix: { lines: a.lines, ...(a.due ? { due: a.due } : {}) }, p_question: a.questionId }, key,
    async () => { throw dataError('refused', 'Correcting a bill comes with the next update. Leave it, or call them', NEEDS); });
