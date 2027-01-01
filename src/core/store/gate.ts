/*
 * The gate (docs/spec/04-screens-store.md §4.4; OU10–OU16, OU09, OU11): who collects, and what
 * waits there. Hand over is the gate's word only (WORD-02).
 *
 *   atTheGate(b, me, now)    ready to collect, what can go first (Not paid yet after it: it stays, OU13)
 *   isAgent(o)               an agent's pickup
 *   collector(o)             the name and phone prefilled from the order ("Walk-in · 0772 418 905")
 *   collectedToday(b, now)   "#0543 · collected 8:50"
 *   comingToTheGate(b, …)    what will reach the gate next: pickups packing or to pack (OU15)
 */
import { phoneText } from '../names.ts';
import { dayOf } from '../time.ts';
import type { Ms } from '../types.ts';
import type { YardBooks, YardOrder } from './types.ts';
import { isPickup, moneyHeld, ordersAt, stageOf } from './yard.ts';

export function isAgent(o: YardOrder): boolean {
  return o.deliveryMode === 'agent_pickup' || o.assignedDeliveryId === '__agent__' || !!o.originAgentId;
}

/** Ready to collect at the gate: what can go first, then what waits for its money; the oldest first in each. */
export function atTheGate(b: YardBooks, me: string | null, now: Ms): YardOrder[] {
  const list = ordersAt(b, 'ready', me, now);
  return [...list.filter((o) => !moneyHeld(o)), ...list.filter(moneyHeld)];
}

/** The name the gate hands it to, prefilled from the order (store.html:2416 handOver). */
export function collector(o: YardOrder): string {
  const ph = phoneText(o.client.phone);
  return ph ? `${o.client.name} · ${ph}` : o.client.name;
}

/** Collected at the gate today, the latest first. */
export function collectedToday(b: YardBooks, now: Ms): YardOrder[] {
  return b.orders.filter((o) => o.status === 'completed' && o.deliveredAt != null && dayOf(o.deliveredAt) === dayOf(now) && !o.counter
    && !!o.carrier && (o.carrier.kind === 'client' || o.carrier.kind === 'agent')).sort((x, y) => (y.deliveredAt ?? 0) - (x.deliveredAt ?? 0));
}

/** Pickups still in the yard, coming to the gate (OU15): packing first, then to pack. */
export function comingToTheGate(b: YardBooks, me: string | null, now: Ms): YardOrder[] {
  const rank = (o: YardOrder) => ['packing', 'for-you', 'to-pack'].indexOf(stageOf(o, b, me, now));
  return b.orders.filter((o) => isPickup(o, b.customers) && rank(o) >= 0).sort((x, y) => rank(x) - rank(y));
}
