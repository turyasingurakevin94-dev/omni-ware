/*
 * What the owner's screens say (spec §6). In hand, the close and what is owed are Accounts' rules, stuck and the pace
 * the shared ones (src/core/stuck.ts, src/core/pace.ts), what stands out the database's: nothing of theirs is copied.
 */
import { gapWord } from '../accounts/count.ts';
import { bookOf, handOn, notClosed } from '../accounts/hand.ts';
import { lastClosed } from '../accounts/needs.ts';
import { monthOfPay } from '../accounts/wages.ts';
import { ACCOUNTS, type AccountsBooks } from '../accounts/types.ts';
import { money } from '../money.ts';
import { firstWord, orderNo, STAGE_WORD } from '../names.ts';
import { onPace, pace } from '../pace.ts';
import { stuckIn } from '../stuck.ts';
import { addDays, at, clock, dayOf, daysApart, monthOf, weekday } from '../time.ts';
import type { Day, Ms, Stage, UGX } from '../types.ts';
import { GROUPS, kindGroup, loginRole, taskOf, TEAM_ORDER, type Group, type KindGroup } from './tasks.ts';
import type { Act, Json, LogDay, OwnerBooks, OwnerOrder, Person } from './types.ts';
import { holdersOf, isLimit, markupSide } from './words.ts';

export { onPace, pace };

/** good: a mint tick · look: the amber eye · none: a minus, nothing there yet. */
export type Tone = 'good' | 'look' | 'none';
export interface Verdict { word: string; sub: string; tone: Tone }

export const personOf = (b: Pick<OwnerBooks, 'people'>, id: string | null | undefined): Person | null => {
  // 'user:<login>' until their first change makes a staff record: the page open on them still finds them.
  const login = id && id.startsWith('user:') ? id.slice(5) : id;
  return id == null ? null : b.people.find((p) => p.id === id || p.userId === login) || null;
};
export const meOf = (b: OwnerBooks): Person | null => personOf(b, b.me);

/* ---- Money ---- */

/** The hour by which the day before is closed (spec §6). */
export const CLOSED_BY = 8;

/** The last working day, still not closed at 08:00; null when it is closed, or it is not 08:00 yet. */
export function openDay(m: AccountsBooks, now: Ms): Day | null {
  const today = dayOf(now), open = notClosed(m, today), day = open[open.length - 1];
  if (!day) return null;
  // Before 08:00 only yesterday's close is not late yet.
  return now < at(today, `${CLOSED_BY}:00`) && daysApart(day, today) <= 1 ? open[open.length - 2] || null : day;
}

export interface Close { day: Day; at: Ms; /** Signed; the biggest of the three accounts. */ gap: UGX; word: string }
/** The last close and its gap, any one account: two that cancel out still show. A trip's own gap is not the close's. */
export function lastClose(m: AccountsBooks): Close | null {
  const l = lastClosed(m);
  if (!l) return null;
  const off = ACCOUNTS.map((a) => m.lines.filter((x) => x.day === l.day && x.account === a && x.kind === 'gap' && !x.tripId).reduce((s, x) => s + x.amount, 0));
  const gap = off.reduce((x, y) => (Math.abs(y) > Math.abs(x) ? y : x), 0);
  return { day: l.day, at: l.at, gap, word: gapWord(gap) };
}

export function moneySays(b: Pick<OwnerBooks, 'money'>, now: Ms): Verdict & { day: Day | null; hand: UGX } {
  const m = b.money, hand = handOn(m, dayOf(now)).total, day = openDay(m, now), c = lastClose(m);
  if (!m.lines.length && !m.days.length) return { word: 'No money', sub: '0', tone: 'none', day: null, hand: 0 };
  if (day) return { word: 'Not closed', sub: money(hand), tone: 'look', day, hand };
  if (c && c.gap !== 0) return { word: c.word, sub: money(hand), tone: 'look', day: null, hand };
  return { word: 'All right', sub: money(hand), tone: 'good', day: null, hand };
}
/** What a day not closed should hold ("Friday's cash 2,147,000"). */
export const dayCash = (b: Pick<OwnerBooks, 'money'>, day: Day): UGX => bookOf(b.money, day).cash;

/* ---- Orders ---- */

export const LIVE_STAGES: Stage[] = ['checking', 'buying', 'packing', 'road'];
export const openOrders = (b: Pick<OwnerBooks, 'orders'>): OwnerOrder[] => b.orders.filter((o) => LIVE_STAGES.includes(o.stage));
export const stuckOrders = (b: Pick<OwnerBooks, 'orders' | 'limits'>, now: Ms) => stuckIn(openOrders(b), b.limits, now);
export const stages = (b: Pick<OwnerBooks, 'orders'>): { stage: Stage; word: string; n: number }[] => LIVE_STAGES.map((stage) => ({ stage, word: STAGE_WORD[stage], n: b.orders.filter((o) => o.stage === stage).length }));
export const deliveredToday = (b: Pick<OwnerBooks, 'orders'>, now: Ms): OwnerOrder[] => b.orders.filter((o) => o.stage === 'delivered' && o.deliveredAt != null && dayOf(o.deliveredAt) === dayOf(now)).sort((x, y) => x.id - y.id);

export function ordersSay(b: Pick<OwnerBooks, 'orders' | 'limits'>, now: Ms): Verdict & { stuck: number; open: number } {
  const open = openOrders(b).length, stuck = stuckOrders(b, now).length;
  if (!open && !b.orders.length) return { word: 'No orders', sub: '0 open', tone: 'none', stuck, open };
  return { word: stuck ? `${stuck} stuck` : 'Moving', sub: `${open} open`, tone: stuck ? 'look' : 'good', stuck, open };
}

/** "40 min", "2 h 40", "1 day 3 h", "141 days": a stage's time and its limit. The hours matter only in the first days. */
export function span(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  if (m < 60) return `${m} min`;
  if (m >= 1440) {
    const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
    return `${d} day${d === 1 ? '' : 's'}${h && d < 3 ? ` ${h} h` : ''}`;
  }
  return m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m / 60} h`;
}

/* ---- Decided ---- */

/** Listed, not counted (§1): a counter sale and a promise. */
export const COUNTED = (a: Pick<Act, 'kind'>): boolean => a.kind !== 0 && a.kind !== 36 && a.kind !== 37;
export const actsOn = (b: Pick<OwnerBooks, 'log'>, day: Day): Act[] => b.log.acts.filter((a) => a.day === day);
/** Put back, it does not stand out any more. */
export const standsOut = (a: Act): boolean => !!a.why && !a.answered;
/** The ones that stand out, the biggest first. */
export const looks = (acts: Act[]): Act[] => acts.filter(standsOut).sort((x, y) => y.score - x.score || y.at - x.at);
export const asUsual = (acts: Act[]): Act[] => acts.filter((a) => !standsOut(a));
export const decided = (acts: Act[]): Act[] => acts.filter(COUNTED);

/** When the last evening summary before today went: the last working day's hour. */
export function lastSummary(b: Pick<OwnerBooks, 'numbers'>, now: Ms): Ms {
  const y = addDays(dayOf(now), -1), sunday = new Date(y + 'T00:00:00Z').getUTCDay() === 0;
  return at(sunday ? addDays(y, -1) : y, `${b.numbers.summary}:00`);
}
/** Today's, and what stands out from after that summary: no summary told of it, and the owner looks in the morning (OWN-005). */
export const freshActs = (b: Pick<OwnerBooks, 'log' | 'numbers'>, now: Ms): Act[] => {
  const today = dayOf(now), from = lastSummary(b, now);
  return b.log.acts.filter((a) => a.day === today || (a.day < today && a.at >= from && standsOut(a)));
};
/** The day of the log Decided opens: today's, or the last with something fresh when today has nothing to look at. */
export const lookDay = (b: Pick<OwnerBooks, 'log' | 'numbers'>, now: Ms): Day => {
  const out = looks(freshActs(b, now)).map((a) => a.day).sort();
  return out[out.length - 1] || dayOf(now);
};

export function decidedSays(b: Pick<OwnerBooks, 'log' | 'numbers'>, now: Ms): Verdict & { n: number; out: number } {
  const acts = freshActs(b, now), n = decided(acts).length, out = looks(acts).length;
  if (!n) return { word: 'None', sub: '0', tone: 'none', n, out };
  // Last evening's that no summary told are in the count: the tile says where they are from, or it disagrees with the log's own day (LINEUP Ow-4).
  const before = looks(acts).filter((a) => a.day < dayOf(now));
  if (before.length) return { word: `${out} ${out === 1 ? 'stands' : 'stand'} out`, sub: before.length === out ? `from ${weekday(before[0].day)}` : `${before.length} from ${weekday(before[0].day)}`, tone: 'look', n, out };
  return out ? { word: `${out} ${out === 1 ? 'stands' : 'stand'} out`, sub: `of ${n}`, tone: 'look', n, out } : { word: 'All as usual', sub: n < 10 ? `${n} so far` : `${n} decided`, tone: 'good', n, out };
}

/** Who decided how many, the most first, the shop's own runs last. `id` '' is "By itself". */
export interface By { id: string; person: Person | null; name: string; n: number }
export function byPerson(b: Pick<OwnerBooks, 'people'>, acts: Act[]): By[] {
  const m = new Map<string, By>();
  acts.forEach((a) => {
    const auto = a.who.role === 'auto', p = auto ? null : personOf(b, a.who.id), id = auto ? '' : p ? p.id : a.who.id || a.who.name;
    const x = m.get(id) || { id, person: p, name: auto ? 'By itself' : p ? p.first : a.who.name, n: 0 };
    x.n += 1; m.set(id, x);
  });
  return [...m.values()].sort((x, y) => (x.id === '' ? 1 : y.id === '' ? -1 : y.n - x.n));
}
export const actsBy = (b: Pick<OwnerBooks, 'people'>, acts: Act[], id: string): Act[] => acts.filter((a) => (a.who.role === 'auto' ? id === '' : id !== '' && (a.who.id === id || (personOf(b, a.who.id) || { id: a.who.id }).id === id)));
/** A person's decisions by what they were about: "Prices 6". Only those with some, in the list's order. */
export const byKind = (acts: Act[]): { word: KindGroup; n: number }[] => (GROUPS as KindGroup[]).map((word) => ({ word, n: acts.filter((a) => kindGroup(a.kind) === word).length })).filter((x) => x.n > 0);

/** The strip's days: the last six the shop worked or that have decisions, today last. */
export function strip(b: Pick<OwnerBooks, 'log'>, now: Ms, n = 6): LogDay[] {
  const today = dayOf(now), sunday = (d: Day) => new Date(d + 'T00:00:00Z').getUTCDay() === 0;
  const live = decided(actsOn(b, today));
  return Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
    .map((day): LogDay => (day === today ? { day, decided: live.length, standsOut: looks(live).length } : b.log.days.find((d) => d.day === day) || { day, decided: 0, standsOut: 0 }))
    .filter((d) => d.day === today || !sunday(d.day) || d.decided > 0).slice(-n);
}

/* ---- Worth a look ---- */

export type Look = { kind: 'day'; day: Day; cash: UGX; call: Person | null } | { kind: 'order'; o: OwnerOrder; mins: number; limit: number; over: number; call: Person | null } | { kind: 'act'; act: Act };
export const TOP = 3;
/** Everything worth a look: a day not closed and stuck orders first, then the acts by score. Today shows the first three. */
export function worthALook(b: OwnerBooks, now: Ms): Look[] {
  const day = moneySays(b, now).day, close = holdersOf(b, 'day.close')[0] || null;
  return [
    ...(day ? [{ kind: 'day' as const, day, cash: dayCash(b, day), call: close }] : []),
    ...stuckOrders(b, now).map((x) => ({ kind: 'order' as const, ...x, call: personOf(b, x.o.holder) })),
    ...looks(freshActs(b, now)).map((act) => ({ kind: 'act' as const, act })),
  ];
}

/* ---- The goal ---- */

/** The shop's goal for a month ('2026-10'): the owner's own; for this month, with none set, what Ruth gave the sellers. */
export function goalOf(b: Pick<OwnerBooks, 'numbers' | 'sales' | 'at'>, month: string = monthOf(dayOf(b.at))): UGX | null {
  const own = b.numbers.goals[month];
  if (own) return own;
  const shared = month === monthOf(dayOf(b.at)) ? b.sales.sellers.reduce((s, x) => s + (x.goal || 0), 0) : 0;
  return shared || null;
}
export function ring(b: Pick<OwnerBooks, 'numbers' | 'sales' | 'at'>, now: Ms): { sold: UGX; goal: UGX | null; pct: number; pace: number; ahead: UGX; daysLeft: number } {
  const goal = goalOf(b), p = onPace(b.sales.sold, goal, now);
  return { sold: b.sales.sold, goal, pct: p.pct, pace: p.pacePct, ahead: goal ? p.ahead : 0, daysLeft: pace(now).daysLeft };
}
/** Each seller against their own goal; what no seller has is the counter's. */
export function shares(b: Pick<OwnerBooks, 'numbers' | 'sales' | 'at' | 'people'>): { people: { person: Person | null; sold: UGX; goal: UGX | null; pct: number }[]; counter: { sold: UGX; goal: UGX } } {
  const goal = goalOf(b) || 0, given = b.sales.sellers.reduce((s, x) => s + (x.goal || 0), 0);
  return { people: b.sales.sellers.map((s) => ({ person: personOf(b, s.id), sold: s.sold, goal: s.goal, pct: s.goal ? s.sold / s.goal : 0 })), counter: { sold: b.sales.counter, goal: Math.max(0, goal - given) } };
}
/** "What it takes a day": the new goal over its month against what this month has made a day so far. */
export function takesADay(b: Pick<OwnerBooks, 'sales'>, month: Day, amount: UGX, now: Ms): { need: UGX; soFar: UGX; more: UGX } {
  const of = daysApart(month, addDays(month, 32).slice(0, 8) + '01'), need = Math.round(amount / of), soFar = Math.round(b.sales.sold / pace(now).day);
  return { need, soFar, more: need - soFar };
}

/* ---- The team ---- */

export const teamCards = (b: Pick<OwnerBooks, 'people'>): { word: string; people: Person[] }[] => TEAM_ORDER.map((t) => ({ word: t.word, people: b.people.filter((p) => t.roles.includes(p.role)) })).filter((t) => t.people.length);
export const staffOf = (b: Pick<OwnerBooks, 'people'>): Person[] => b.people.filter((p) => p.role !== 'owner' && p.role !== 'admin');
export const wages = (b: Pick<OwnerBooks, 'people'>): UGX => staffOf(b).reduce((s, p) => s + monthOfPay(p.pay || 0, p.per), 0);

export interface Job { task: string; word: string; on: boolean; /** Decided under it today. */ n: number }
/** A person's jobs: those used today (or switched off) by group, then the rest under "Not used today". */
export function jobsOf(b: OwnerBooks, p: Person, now: Ms): { groups: { word: Group; jobs: Job[] }[]; rest: Job[] } {
  const role = loginRole(p.role), mine = actsBy(b, actsOn(b, dayOf(now)), p.id);
  const all = b.tasks.filter((t) => t.role === role).map((t): Job => ({ task: t.task, word: taskOf(t.task).word, on: !b.off.some((o) => o.role === role && o.task === t.task), n: mine.filter((a) => a.task === t.task).length }));
  const order = Object.keys(TASK_ORDER), at_ = (j: Job) => { const i = order.indexOf(j.task); return i < 0 ? 999 : i; };
  const used = all.filter((j) => j.n > 0 || !j.on).sort((x, y) => at_(x) - at_(y));
  return { groups: GROUPS.map((word) => ({ word, jobs: used.filter((j) => taskOf(j.task).group === word) })).filter((g) => g.jobs.length), rest: all.filter((j) => j.n === 0 && j.on).sort((x, y) => at_(x) - at_(y)) };
}
/** The board's order of a manager's jobs (Team p2). */
const TASK_ORDER: Record<string, true> = Object.fromEntries(['price.approve', 'markup.set', 'credit.release', 'credit.set', 'invoice.void', 'order.cancel', 'credit_note.raise', 'pick.settle', 'agent.change', 'stock.writeoff', 'trip.difference', 'restock.hold'].map((t) => [t, true]));

/** Only you can now: nobody left in the team holds it. */
export const onlyYou = (b: Pick<OwnerBooks, 'people' | 'tasks' | 'off'>, task: string): boolean => holdersOf(b, task).length === 0;
/** Whose asks would come to the owner then. */
export const askers = (b: Pick<OwnerBooks, 'people'>, task: string): Person[] => taskOf(task).asks.flatMap((r) => b.people.filter((p) => loginRole(p.role) === r));

/* ---- One decision ---- */

const num = (v: unknown): number => Number(v) || 0;
/** The number in an act's before or after: 25 for "25%", 1500000 for a limit; null with none. */
export function numberIn(kind: number, v: Json | null, other: Json | null = null): number | null {
  if (!v) return null;
  const x = kind === 2 || kind === 3 ? v[markupSide(v, other) + 'Value'] : isLimit(kind) ? v.limit : kind === 5 ? v.days : kind === 32 ? v.perDay : kind === 19 ? v.aim ?? v.amount : null;
  return x == null ? null : num(x);
}
/** What it was set to, as a number: from the log, else from its own word (an order on credit keeps no limit of its own). */
export const numberNow = (a: Act): number | null => numberIn(a.kind, a.after, a.before) ?? (a.now && /^[\d,.]+%?( · \d+ d)?$/.test(a.now) ? Number(a.now.split(' · ')[0].replace(/[,%]/g, '')) : null);
/** Another value, in the shape the role's function takes. Limits keep the days they had. null: this kind takes no other value. */
export function valueFor(a: Act, n: number): Json | null {
  // The side that was changed: the retail markup of an item is not its wholesale one.
  if (a.kind === 2) { const k = markupSide(a.after || {}, a.before); return { [k + 'Type']: 'percent', [k + 'Value']: n }; }
  if (a.kind === 3) { const k = a.after ? markupSide(a.after, a.before) : 'wholesale'; return { ...(a.after || {}), [k + 'Type']: 'percent', [k + 'Value']: n }; }
  // Cash only has no days. Days it does not know are left out, and the server keeps those the customer has.
  if (isLimit(a.kind)) return n <= 0 ? { limit: null, terms: null } : { limit: n, ...(a.after && 'terms' in a.after ? { terms: a.after.terms } : {}) };
  if (a.kind === 5 && a.task === 'credit.set') return { ...(a.after || {}), days: n };
  if (a.kind === 32) return { perDay: n };
  if (a.kind === 19) return { ...(a.after || {}), aim: n };
  return null;
}
/** What a bag sells at: the cost with its markup on, as the shop prices it. */
export const priceAt = (cost: UGX, percent: number): UGX => Math.round(cost * (1 + percent / 100));
/** "Kato", "Nansana": a customer by the first word in a row with little room; an item, a day and a person whole. */
export const shortTitle = (a: Act): string => (a.ref.customer && !a.ref.product ? firstWord(a.title) : a.title);
/** 1500000 → "1.5M", only inside a row (ROUND2.md 6): never where the exact figure is acted on. */
export const inRow = (v: string): string => { const n = Number(v.replace(/,/g, '')); return n >= 1e6 && n % 1e5 === 0 ? `${n / 1e6}M` : v; };
/** The right of a line: the old value over the new one, or the amount; struck when it was taken away (not when the Manager kept it). */
export function figuresOf(a: Act): { was: string | null; now: string; struck: boolean } {
  const n = a.amount == null ? '' : money(a.amount);
  if (a.was && a.now) return { was: a.was, now: a.now, struck: false };
  if ((a.kind === 9 || a.kind === 10) && !a.word.startsWith('Kept')) return { was: null, now: n, struck: true };
  if (a.kind === 25 && a.word === 'Refund given') return { was: null, now: `−${n}`, struck: false };
  return { was: null, now: a.now || n, struck: false };
}
/** What stands out, with the one just put back kept in its place while the row says who heard (`justNow`: its id). */
export const looksWith = (acts: Act[], justNow: string | null): Act[] => acts.filter((a) => standsOut(a) || (!!a.why && a.id === justNow)).sort((x, y) => y.score - x.score || y.at - x.at);
/** The other decisions about the same thing that day, newest first ("Cement today"). */
export const sameThing = (b: Pick<OwnerBooks, 'log'>, a: Act): Act[] => b.log.acts.filter((x) => x.id !== a.id && x.day === a.day && x.answers !== a.id && ((a.ref.product && x.ref.product === a.ref.product) || (a.ref.customer && x.ref.customer === a.ref.customer)));

/** Who asked for it, when and in what words ("Asked 14:05 · Same as #0544"): Accounts' books hold the asks. An ask is behind the first decision after it, never a later one (LINEUP Ow-7). */
export function askBehind(b: Pick<OwnerBooks, 'money' | 'people' | 'log'>, a: Act): { at: Ms; by: Person | null; words: string; note: string } | null {
  const last = <T extends { at: Ms }>(l: T[], same: (x: Act) => boolean): T | undefined => {
    const x = l.filter((y) => y.at <= a.at).sort((y, z) => z.at - y.at)[0];
    return x && !b.log.acts.some((y) => y.id !== a.id && y.at >= x.at && y.at < a.at && same(y)) ? x : undefined;
  };
  const bill = [9, 10, 11].includes(a.kind) && a.ref.order != null ? last(b.money.billAsks.filter((x) => x.orderId === a.ref.order), (y) => y.kind === a.kind && y.ref.order === a.ref.order) : undefined;
  if (bill) return { at: bill.at, by: personOf(b, bill.by), words: bill.reason || bill.note || '', note: (bill.reason && bill.note) || '' };
  const limit = isLimit(a.kind) && a.ref.customer ? last(b.money.limitAsks.filter((x) => x.customerId === a.ref.customer && dayOf(x.at) === a.day), (y) => isLimit(y.kind) && y.ref.customer === a.ref.customer) : undefined;
  return limit ? { at: limit.at, by: personOf(b, limit.by), words: limit.why, note: '' } : null;
}

/** One letter finds too much. */
export const MIN_FIND = 2;
/** The decisions that name it, newest first, by order: "Kato", "cement", "#0545" or "545". */
export function find(acts: Act[], q: string): { order: string | null; acts: Act[] }[] {
  const w = q.trim().toLowerCase(), digits = w.replace(/^#?0*/, '');
  if (w.length < MIN_FIND) return [];
  // A word is found from its start: "Kato" is the customer, never Ruth Nakato.
  const hit = (a: Act) => [a.title, a.ref.orderNo, a.word, a.who.name].some((s) => (' ' + (s || '').toLowerCase()).includes(' ' + w)) || (/^#?\d+$/.test(w) && a.ref.order != null && String(a.ref.order) === digits);
  const out: { order: string | null; acts: Act[] }[] = [];
  acts.filter(hit).sort((x, y) => y.at - x.at).forEach((a) => {
    const order = a.ref.order != null ? a.ref.orderNo || orderNo(a.ref.order) : null, g = order ? out.find((x) => x.order === order) : null;
    if (g) g.acts.push(a); else out.push({ order, acts: [a] });
  });
  return out;
}
/** "09:41": two figures for the hour, so a column of times lines up (the canvas's). */
export const hm = (at_: Ms): string => clock(at_).padStart(5, '0');
export const timeOf = (a: Pick<Act, 'at'>): string => hm(a.at);
