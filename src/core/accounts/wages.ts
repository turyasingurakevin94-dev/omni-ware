/*
 * The month's wages (spec §5.8). A day off with no pay takes one thirtieth of the month's wage off
 * (accounts.html:4434 WAGE_DAYS_PER_MONTH, the shop's own rule in every app); half pay takes half of that;
 * full pay takes nothing. Pay by the day or week keeps the books' own figure (`fixed`).
 */
import { whole } from '../money.ts';
import { monthOf } from '../time.ts';
import type { Day, UGX } from '../types.ts';
import type { AccountsBooks, DayOff, DayPay, Wage } from './types.ts';

export const WAGE_DAYS = 30;
const OFF: Record<DayPay, number> = { full: 0, half: 0.5, none: 1 };

/** What pay comes to in a month, whatever it is by (0197 ow_wage_amount: a month is 30 days). */
export const monthOfPay = (rate: UGX, basis: string): UGX => whole(basis === 'daily' ? rate * WAGE_DAYS : basis === 'weekly' ? (rate / 7) * WAGE_DAYS : rate);
/** A month's wage with its days off. */
export function wageWith(base: UGX, off: Pick<DayOff, 'pay'>[]): UGX {
  return Math.max(0, whole(base - (base * off.reduce((s, d) => s + OFF[d.pay], 0)) / WAGE_DAYS));
}
export const wageOf = (w: Pick<Wage, 'base' | 'off' | 'fixed'>): UGX => (w.fixed != null ? w.fixed : wageWith(w.base, w.off));
export const wageLeft = (w: Wage): UGX => Math.max(0, wageOf(w) - w.paid);

/** The three choices for a day off, each with the month's wage it makes ("Full pay 550,000"). */
export function dayPays(w: Wage, day: Day): { pay: DayPay; word: string; wage: UGX }[] {
  const rest = w.off.filter((d) => d.day !== day);
  return ([['full', 'Full pay'], ['half', 'Half pay'], ['none', 'No pay']] as [DayPay, string][])
    .map(([pay, word]) => ({ pay, word, wage: w.fixed != null ? w.fixed : wageWith(w.base, [...rest, { pay }]) }));
}

export interface Month { month: string; people: Wage[]; total: UGX; left: UGX; due: Day | null; paid: boolean; /** What the Bank lacks to pay it (Wages p3). */ short: UGX }

/** One month's wages against the Bank, the account they leave from. */
export function wageMonth(b: Pick<AccountsBooks, 'wages'>, month: string, bank: UGX): Month {
  const people = b.wages.filter((w) => w.month === month);
  const total = people.reduce((s, w) => s + wageOf(w), 0), left = people.reduce((s, w) => s + wageLeft(w), 0);
  return { month, people, total, left, due: people.length ? people[0].due : null, paid: people.length > 0 && left === 0, short: Math.max(0, left - bank) };
}
export const wageMonths = (b: Pick<AccountsBooks, 'wages'>): string[] => [...new Set(b.wages.map((w) => w.month))].sort();
export const thisMonth = (day: Day): string => monthOf(day);
