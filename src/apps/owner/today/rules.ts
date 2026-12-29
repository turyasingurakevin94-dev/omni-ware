/*
 * What Today's three pages draw, worked out from the shared rules (src/core/owner/rules.ts and Accounts' own): nothing
 * here is a new figure, only which ones, and how long a bar is. Pure, so a node test can require it.
 */
import { gapWord } from '../../../core/accounts/count.ts';
import { dayMoney, dayRow, sumOf } from '../../../core/accounts/hand.ts';
import { ageWord, owedTotal, owers } from '../../../core/accounts/owed.ts';
import { toPay } from '../../../core/accounts/pay.ts';
import { firstWord } from '../../../core/names.ts';
import { deliveredToday, hm, lastClose, openOrders, personOf, stages, type By, type Look } from '../../../core/owner/rules.ts';
import type { OwnerBooks, OwnerOrder, Person } from '../../../core/owner/types.ts';
import { holdersOf } from '../../../core/owner/words.ts';
import { stageMins } from '../../../core/stuck.ts';
import { addDays, dayLabel, dayOf } from '../../../core/time.ts';
import type { Ms, UGX } from '../../../core/types.ts';

/** A quiet moment (Today 4): at most one thing to look at and nothing stuck, so there is room for the month by seller. */
export const quiet = (all: Look[]): boolean => all.length <= 1 && !all.some((x) => x.kind === 'order');
/** "1 order · 1 decision" when all of them are on the page; else their number, which opens the rest. */
export function lookCount(all: Look[]): string {
  const orders = all.filter((x) => x.kind === 'order').length, acts = all.filter((x) => x.kind === 'act').length;
  const n = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`;
  return orders && acts && orders + acts === all.length ? `${n(orders, 'order')} · ${n(acts, 'decision')}` : String(all.length);
}
/** Four fit one line at 360; with more, three and how many the others decided. */
export function faces(by: By[]): { shown: By[]; rest: number } {
  const shown = by.length > 4 ? by.slice(0, 3) : by;
  return { shown, rest: by.slice(shown.length).reduce((s, x) => s + x.n, 0) };
}

/* ---- Money ---- */
export interface Flow { word: string; /** Signed, but the first. */ amount: UGX; /** Shares of the biggest total. */ from: number; width: number; tone: 'start' | 'in' | 'out' | 'gap' }
/** Started with + in + other in − out ± the gap = in hand: each bar starts where the last one ended. */
export function flows(b: Pick<OwnerBooks, 'money'>, now: Ms): Flow[] {
  const m = dayMoney(b.money, dayOf(now)), start = sumOf(m.opening), gap = sumOf(m.gap);
  const moves: [string, UGX, Flow['tone']][] = [['In', sumOf(m.in), 'in'], ['Other in', sumOf(m.other), 'in'], ['Out', 0 - sumOf(m.out), 'out'], [gap < 0 ? 'Short' : 'Over', gap, 'gap']];
  const top = Math.max(1, start + sumOf(m.in) + sumOf(m.other) + Math.max(0, gap)), share = (n: UGX) => Math.max(0, Math.min(1, n / top));
  const out: Flow[] = [{ word: 'Started with', amount: start, from: 0, width: share(start), tone: 'start' }];
  let at = start;
  moves.forEach(([word, amount, tone]) => {
    const next = at + amount;
    if (amount || word === 'In' || word === 'Out') out.push({ word, amount, from: share(Math.min(at, next)), width: share(Math.abs(amount)), tone });
    at = next;
  });
  return out;
}

export interface LastClose { title: string; word: string; off: boolean; who: Person | null }
/** "Closed 18:12 · 5,000 short", and who closed it. A day before today is named. */
export function closeSays(b: OwnerBooks, now: Ms): LastClose | null {
  const c = lastClose(b.money);
  if (!c) return null;
  const by = dayRow(b.money, c.day);
  return { title: c.day === dayOf(now) ? `Closed ${hm(c.at)}` : `Closed · ${dayLabel(c.day)}`, word: gapWord(c.gap), off: c.gap !== 0, who: personOf(b, by && by.closedBy) || holdersOf(b, 'day.close')[0] || null };
}

export interface Owed { total: UGX; oldest: { name: string; owes: UGX; age: string; late: boolean } | null }
export function owedSays(b: Pick<OwnerBooks, 'money'>, now: Ms): Owed {
  const ws = owers(b.money, now), o = ws[0];
  return { total: owedTotal(ws), oldest: o ? { name: firstWord(o.c.name), owes: o.owes, age: ageWord(o.age), late: o.pastHold } : null };
}
/** To pay this month, and the part of it within the week. */
export function paySays(b: Pick<OwnerBooks, 'money'>, now: Ms): { total: UGX; week: UGX; by: string } {
  const today = dayOf(now), p = toPay(b.money, today), end = addDays(today, 6);
  return { total: p.total, week: p.items.filter((x) => x.due != null && x.due <= end).reduce((s, x) => s + x.amount, 0), by: `By ${dayLabel(end)}` };
}

/* ---- Orders ---- */
export interface Moving { o: OwnerOrder; mins: number; limit: number; who: Person | null }
/** The open orders stage by stage, the longest in its stage first. */
export function moving(b: Pick<OwnerBooks, 'orders' | 'limits' | 'people'>, now: Ms): Moving[] {
  const at = stages(b).map((s) => s.stage);
  return openOrders(b).map((o) => ({ o, mins: stageMins(o, now), limit: b.limits[o.stage] || 0, who: personOf(b, o.holder) }))
    .sort((x, y) => at.indexOf(x.o.stage) - at.indexOf(y.o.stage) || x.o.stageAt - y.o.stageAt);
}
/** The columns: 34 px for none, up to 88 for the most. */
export function columns(b: Pick<OwnerBooks, 'orders'>, now: Ms): { stage: string; word: string; n: number; h: number }[] {
  const all = [...stages(b), { stage: 'delivered', word: 'Delivered', n: deliveredToday(b, now).length }], top = Math.max(1, ...all.map((x) => x.n));
  return all.map((x) => ({ ...x, h: Math.round(34 + (54 * x.n) / top) }));
}
