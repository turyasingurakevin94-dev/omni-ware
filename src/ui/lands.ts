/*
 * A page that said "Not sent yet" turns by itself the moment the shop has the write, or refuses it (LINEUP St-41:
 * "Not sent yet" stayed on the gate long after the goods were in the books, until it was closed).
 *
 *   useLands(phase === 'kept', kept.value, (k) => k.kind === 'checkIn' && …, (refused) => …)
 * `then` is told once: null when it landed, else why the shop said no.
 */
import { useEffect } from 'preact/hooks';
import type { Kept } from '../core/outbox.ts';

/** What became of a waiting write: still waiting (undefined), landed (null), or the shop's reason. */
export function landed(list: readonly Kept[], mine: (k: Kept) => boolean): string | null | undefined {
  const l = list.filter(mine), no = l.find((k) => k.state === 'refused');
  return no ? no.reason || 'refused' : l.length ? undefined : null;
}

export function useLands(waiting: boolean, list: readonly Kept[], mine: (k: Kept) => boolean, then: (refused: string | null) => void): void {
  const now = waiting ? landed(list, mine) : undefined;
  useEffect(() => { if (now !== undefined) then(now); }, [now]);
}

/** The first thing a write was given (an order, a trip, a name). */
export const firstArg = (k: Kept): unknown => (Array.isArray(k.args) ? k.args[0] : undefined);
