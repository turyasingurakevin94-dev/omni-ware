/*
 * An order's time in its stage against the shop's limit for it (spec 04-screens-manager §6). The Manager's Watch and the
 * Owner's Orders tile are this one rule; it was src/core/manager/watch.ts until both needed it (29 Dec 2026).
 */
import type { Ms } from './types.ts';

/** Minutes by the books' own stage (saved_quotes.status), as app_settings.presets.orderStageLimits keeps them. */
export type LiveStatus = 'draft' | 'awaiting_goods' | 'preparing' | 'pending_delivery';
export type StageLimits = Partial<Record<LiveStatus | 'completed' | 'cancelled', number>>;

/** The suggested stage limits in minutes (manager.html:1639), used until the shop sets its own. */
export const SUGGESTED_LIMITS: StageLimits = { draft: 120, awaiting_goods: 1440, preparing: 120, pending_delivery: 240 };

export function limitsOf(s: { stageLimits: StageLimits }): StageLimits {
  const own = Object.values(s.stageLimits).some((v) => Number(v) > 0);
  return own ? s.stageLimits : SUGGESTED_LIMITS;
}

/** Minutes in its stage now. */
export function stageMins(o: { stageAt: Ms }, now: Ms): number {
  return Math.max(0, (now - o.stageAt) / 60000);
}

/** Stuck: longer in its stage than the stage's limit. Oldest first. `live` are the orders on the move. */
export function stuckIn<O extends { stage: string; stageAt: Ms }>(live: O[], limits: Partial<Record<string, number>>, now: Ms): { o: O; mins: number; limit: number; over: number }[] {
  return live
    .map((o) => ({ o, mins: stageMins(o, now), limit: Number(limits[o.stage]) || 0 }))
    .filter((x) => x.limit > 0 && x.mins > x.limit)
    .map((x) => ({ ...x, over: x.mins - x.limit }))
    .sort((x, y) => x.o.stageAt - y.o.stageAt);
}
