/*
 * The shift (docs/spec/04-screens-store.md §4.6): Pass the yard and Close the yard.
 *
 *   mates(b, me)                   who can take the yard: a colleague with a Store login who is not
 *                                  away (store.html:6193 mates); the rest listed, locked
 *   passPlan(b, me, now)           what moves to them: this person's packs (their name on the order,
 *                                  the picks kept, Q19: every order they hold in Packing), the jobs
 *                                  left, the asks with Ruth (her answers follow them), the bays
 *   passPayload(plan, to)          W22's payload (data §3)
 *   yardPass(b, now)               who has the yard today, once it is passed (TD32, "The yard is yours")
 *   closeChecks(b, me, now, set)   from 17:30: nothing half done · 
 *                                  what stays on its bay tonight · what waits on Ruth carries over.
 *                                  The slide is off until every red one is sorted (TD28)
 *   closePayload(b, me, now, set)  W23's payload
 *
 * Words: "Pass the yard" / "End my shift" (WORD-02), never "Hand over" (that is the gate).
 */
import { dayOf } from '../time.ts';
import type { Ms } from '../types.ts';
import { jobsLeft, readyJobs, yardJobs, type Job } from './jobs.ts';
import { roundsOf } from './keys.ts';
import type { CloseYard, PassYard } from './source.ts';
import type { StoreAsk, StoreReturn, YardBooks, YardOrder, YardPerson } from './types.ts';
import { ordersAt, stageOf } from './yard.ts';
import { withRuth } from './ruth.ts';

/** The yard opens (TD17 "Tomorrow · 7:30"). */
export const YARD_OPENS = '7:30';

export interface Mate { p: YardPerson; can: boolean; why: 'on' | 'away' }

/** Who can hold the yard after the holder: the colleagues with a Store login, those on before those away. A driver has no
 * yard app, so he is not listed (LINEUP St-40). */
export function mates(b: YardBooks, me: string | null): Mate[] {
  return b.people.filter((p) => p.id !== me && p.role === 'store' && p.userId)
    .map((p): Mate => ({ p, can: !p.away, why: p.away ? 'away' : 'on' })).sort((x, y) => Number(y.can) - Number(x.can));
}

export interface PassPlan {
  /** "7 jobs" (jobs.ts jobsLeft). */
  jobs: number;
  /** "4 asks · she knows": everything with Ruth or waiting on her. */
  asks: number;
  /** The orders this person holds in Packing: their name moves to the colleague (Q19). */
  orders: YardOrder[];
  bays: number[];
  /** The tiles: the jobs that move with the yard (a pack, a return, a count…), not the shared queue to pack and not a draft on this phone. */
  moves: Job[];
}

export function passPlan(b: YardBooks, me: string | null, now: Ms): PassPlan {
  const all = yardJobs(b, me, now);
  const orders = b.orders.filter((o) => o.status === 'preparing' && !!me && o.assignedWorkerId === me && o.pickingStatus !== 'done');
  return {
    jobs: jobsLeft(all),
    asks: withRuth(b, me, now).filter((x) => x.state !== 'answered').length,
    orders,
    bays: orders.map((o) => o.bay).filter((x): x is number => x != null),
    moves: readyJobs(all).filter((j) => j.kind !== 'pack' && j.kind !== 'report' && j.kind !== 'close'),
  };
}

export function passPayload(plan: PassPlan, to: YardPerson): PassYard {
  return { toStaffId: to.id, toUserId: to.userId, toName: to.name, orders: plan.orders.map((o) => o.id), waiting: plan.asks, bays: plan.bays };
}

/** Who has the yard today: the last pass of the day, read the same on every yard phone. It is theirs from the slide:
 * the jobs moved then, so nobody taps to take it (LINEUP St-44). Null: not passed today. */
export function yardPass(b: YardBooks, now: Ms): { ask: StoreAsk; to: string | null } | null {
  const ask = b.asks.filter((a) => a.kind === 'handover' && dayOf(a.createdAt) === dayOf(now)).sort((x, y) => y.createdAt - x.createdAt)[0];
  return ask ? { ask, to: ask.payload.toStaffId != null ? String(ask.payload.toStaffId) : null } : null;
}

export type CheckTone = 'ok' | 'todo' | 'stays' | 'carries';
export interface CloseCheck { kind: 'half' | 'bay' | 'ruth'; tone: CheckTone; orders: YardOrder[]; at?: Ms | null; what?: string; n?: number }

/** Returns Ruth decided today: back on the shelf (good) or set aside (damaged). */
export function returnsToPutAway(b: YardBooks, now: Ms): StoreReturn[] {
  return b.returns.filter((r) => r.status === 'accepted' && r.decidedAt != null && dayOf(r.decidedAt) === dayOf(now));
}

export function closeChecks(b: YardBooks, me: string | null, now: Ms): CloseCheck[] {
  const half = ordersAt(b, 'packing', me, now);
  const back = roundsOf(b.trips.filter((t) => !t.voided && !t.yardCheckedAt && t.status === 'collected'));
  const out: CloseCheck[] = [{ kind: 'half', tone: half.length || back.length ? 'todo' : 'ok', orders: half }];
  ordersAt(b, 'packed', me, now).forEach((o) => out.push({ kind: 'bay', tone: 'stays', orders: [o] }));
  const counts = b.counts.filter((c) => c.status === 'sent');
  const ruth = withRuth(b, me, now).filter((x) => x.state === 'with-ruth' && x.kind !== 'unpaid');
  // One ask with Ruth is named ("Aisle C count" when it is the count); more are counted ("3 asks"); n is all that carries over (TD16).
  const last = counts.slice().sort((x, y) => y.createdAt - x.createdAt)[0];
  const named = ruth.length === 1 && last && ruth[0].kind === 'count' ? `${last.aisle.replace(/^Aisle (\w+) · .*$/, 'Aisle $1').replace(/^Spot count · /, '')} count` : `${ruth.length} asks`;
  if (ruth.length) out.push({ kind: 'ruth', tone: 'carries', orders: [], at: ruth.length === 1 ? ruth[0].at : last ? last.createdAt : ruth[0].at, what: named, n: ruth.length });
  return out;
}

/** The slide is off until every red check is sorted (TD28). */
export const canClose = (c: CloseCheck[]): boolean => c.every((x) => x.tone !== 'todo');
export const checksDone = (c: CloseCheck[]): number => c.filter((x) => x.tone !== 'todo').length;

/** The day's figures on the close sheet: out (delivered today), in (trips and deliveries checked in), back (returns put away). */
export function closeFigures(b: YardBooks, me: string | null, now: Ms): { out: number; in: number; back: number } {
  const today = dayOf(now);
  const out = b.orders.filter((o) => o.deliveredAt != null && dayOf(o.deliveredAt) === today && !o.counter).length;
  const inn = roundsOf(b.trips.filter((t) => t.yardCheckedAt != null && dayOf(t.yardCheckedAt) === today && (!me || t.runnerId !== me))).length;
  return { out, in: inn, back: returnsToPutAway(b, now).length };
}

/** Each bay tonight, and the gate: the order that stays there, or free. */
export function baysTonight(b: YardBooks, me: string | null, now: Ms): { bay: number | null; order: YardOrder | null }[] {
  const packed = b.orders.filter((o) => stageOf(o, b, me, now) === 'packed');
  const gate = b.orders.find((o) => stageOf(o, b, me, now) === 'ready') || null;
  const bays = Array.from({ length: Math.max(1, Math.min(12, b.bays || 4)) }, (_, i) => i + 1);
  return [...bays.map((n) => ({ bay: n, order: packed.find((o) => o.bay === n) || null })), { bay: null, order: gate }];
}

export function closePayload(b: YardBooks, me: string | null, now: Ms): CloseYard {
  const f = closeFigures(b, me, now);
  return { out: f.out, trips: f.in, carries: ordersAt(b, 'packed', me, now).map((o) => String(o.id)) };
}
