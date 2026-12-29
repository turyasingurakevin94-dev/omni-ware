/*
 * The owner gets one push a day, the evening summary (owner.digest); it opens Today. Pure, so a node test can require it.
 */
import type { Params } from './nav.ts';

export type PushData = Record<string, string | undefined>;
export interface Opens { id: string; params?: Params }

/** owner.digest, and any push this app does not know: Today, where everything worth a look is. */
export function pushRoute(_d: PushData): Opens { return { id: 'today' }; }

/** The demo's own way to tap one: ?demo&push=owner.digest */
export function readPush(search: string): PushData | null {
  const kind = new URLSearchParams(search.replace(/^[?#]/, '')).get('push');
  return kind ? { kind } : null;
}
