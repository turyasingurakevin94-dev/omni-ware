/*
 * What the page leaves for its service worker: the door to the shop (portal.ts Door) and whose answers they are. A
 * worker cannot read localStorage, so it is kept in the Cache store beside it, and taken away on signing out.
 */
import type { Door } from '../../../core/supplier/portal.ts';
import type { SupplierSession } from '../../../core/supplier/types.ts';

export interface Me { door: Door; session: SupplierSession }
const BOX = 'ow-supplier-me', AT = '/ow-supplier-me';

export async function leaveDoor(me: Me | null): Promise<void> {
  if (typeof caches === 'undefined') return;
  const c = await caches.open(BOX);
  if (me) await c.put(AT, new Response(JSON.stringify(me))); else await c.delete(AT);
}
export async function readDoor(): Promise<Me | null> {
  const r = await (await caches.open(BOX)).match(AT);
  return r ? (await r.json()) as Me : null;
}

/** The worker's answers, in their own outbox: the page sends what the worker did not get to. */
export const pushBox = (s: SupplierSession): string => `push:${s.shopId}:${s.name}`;
