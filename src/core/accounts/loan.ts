/*
 * A loan's next payment (accounts.html:4745–4880 loanSchedule, 5306 loanDuePosition), carried over as it is: the
 * instalments from the loan's terms, less what has been paid. An instalment falls due on the first of each month
 * after it started (weekly and fortnightly count their days).
 */
import type { Day, UGX } from '../types.ts';

export interface LoanTerms {
  principal: UGX; ratePct: number; method: string; months: number; startedOn: Day; roundTo: number; frequency: string; fee: UGX;
  repayments: { date: Day | null; amount: UGX }[];
}
const FREQ: Record<string, { perYear: number; days: number }> = { weekly: { perYear: 52, days: 7 }, fortnightly: { perYear: 26, days: 14 }, monthly: { perYear: 12, days: 0 } };

function dueOn(l: LoanTerms, i: number): Day | null {
  const start = new Date(`${l.startedOn}T00:00:00Z`), f = FREQ[l.frequency] || FREQ.monthly;
  if (Number.isNaN(start.getTime())) return null;
  const d = f.days ? new Date(start.getTime() + f.days * (i + 1) * 864e5) : new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i + 1, 1));
  return d.toISOString().slice(0, 10);
}

export interface Instalment { day: Day; payment: number; closing: number }

export function schedule(l: LoanTerms): Instalment[] {
  const P = Math.max(0, l.principal), n = Math.max(1, Math.round(l.months) || 0), f = FREQ[l.frequency] || FREQ.monthly;
  if (P <= 0 || dueOn(l, 0) == null) return [];
  const annual = Math.max(0, l.ratePct) / 100, r = annual / f.perYear, step = l.roundTo;
  const rnd = (x: number) => (step > 0 ? Math.round(x / step) * step : x);
  const flat = l.method === 'flat', equal = l.method === 'equal_principal';
  const flatInterest = (P * annual * (n / f.perYear)) / n;
  const level = flat ? (P + P * annual * (n / f.perYear)) / n : r === 0 ? P / n : (P * r) / (1 - (1 + r) ** -n);
  const pi = level, slice = rnd(P / n), out: Instalment[] = [];
  let bal = P;
  for (let i = 0; i < n && bal > 1e-9; i += 1) {
    const interest = flat ? flatInterest : rnd(bal * r);
    const principal = i === n - 1 ? bal : equal ? Math.min(bal, slice) : Math.min(bal, pi - interest);
    bal -= principal;
    out.push({ day: dueOn(l, i) as Day, payment: principal + interest + l.fee, closing: bal });
  }
  return out;
}

/** The first instalment not covered by what has been paid, and what is left to pay in all. */
export function loanNext(l: LoanTerms): { next: { day: Day; amount: UGX } | null; left: UGX } {
  const rows = schedule(l), paid = l.repayments.reduce((s, x) => s + Math.max(0, x.amount), 0), all = rows.reduce((s, x) => s + x.payment, 0);
  let asked = 0;
  for (const x of rows) {
    asked += x.payment;
    if (asked - paid >= 1) return { next: { day: x.day, amount: Math.round(Math.min(asked - paid, x.payment)) }, left: Math.max(0, Math.round(all - paid)) };
  }
  return { next: null, left: 0 };
}
