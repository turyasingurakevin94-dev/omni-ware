/*
 * A month's goal and its even pace (spec 04-screens-manager §6, 04-screens-owner-data §6). The Manager's goals and the
 * Owner's ring are this one rule; it was src/core/manager/watch.ts until both needed it (29 Dec 2026).
 */
import { addDays, dayOf, daysApart, daysLeftInMonth } from './time.ts';
import type { Ms, UGX } from './types.ts';

/**
 * The month's pace: today counts as a day sold (day 17 of 31 on Sat 17 Oct → 0.548). The boards drew
 * "day 17.6 of 31" (0.5667, which is 17 of 30); no clock gives that, so the app uses the rule (spec §7 Q6).
 */
export function pace(now: Ms): { day: number; of: number; frac: number; daysLeft: number } {
  const today = dayOf(now);
  const first = today.slice(0, 8) + '01';
  const of = daysApart(first, addDays(first, 32).slice(0, 8) + '01');
  const day = daysApart(first, today) + 1;
  return { day, of, frac: day / of, daysLeft: daysLeftInMonth(today) };
}

/** Ahead (+) or behind (−) of pace on a goal; what is needed a day for the rest. */
export function onPace(sold: UGX, goal: UGX | null, now: Ms): { ahead: UGX; perDay: UGX; pct: number; pacePct: number } {
  const p = pace(now);
  const g = goal || 0;
  const days = Math.max(1, p.of - p.day);
  return {
    ahead: Math.round(sold - g * p.frac),
    perDay: g ? Math.max(0, Math.round((g - sold) / days)) : 0,
    pct: g ? sold / g : 0,
    pacePct: p.frac,
  };
}
