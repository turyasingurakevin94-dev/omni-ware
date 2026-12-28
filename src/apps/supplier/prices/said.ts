/*
 * What this tab has said and is not with the server yet, over the store's `said`.
 *
 *   lastSaid('stock', (s) => s.priceId === 4)   the newest of that kind
 *   asIs(said, say)     the refused one, only while the figures are still its own: changed after, the slide is a new send
 *   send(say, words, old)                       a slide; what was refused before it is let go
 *   shownAgain(said, live)                      Try again keeps the card in its place while it goes
 */
import type { SaidNow } from '../../../core/supplier/hold.ts';
import { tabOf } from '../../../core/supplier/rules.ts';
import type { ItemAsk, Say } from '../../../core/supplier/types.ts';
import { drop, said, say } from '../shell/store.ts';

export type SaidOf<K extends Say['kind']> = SaidNow & { say: Extract<Say, { kind: K }> };
export const onPrices = (): SaidNow[] => said.value.filter((x) => tabOf(x.say) === 'prices');
export function saidOf<K extends Say['kind']>(kind: K): SaidOf<K>[] { return onPrices().filter((x): x is SaidOf<K> => x.say.kind === kind); }
export function lastSaid<K extends Say['kind']>(kind: K, is: (s: Extract<Say, { kind: K }>) => boolean): SaidOf<K> | null {
  return saidOf(kind).reverse().find((x) => is(x.say)) || null;
}

/** Refused, and trying again can help. */
export const canRetry = (x: SaidNow | null): x is SaidNow => !!x && x.state === 'refused' && !x.code;
export const asIs = (x: SaidNow | null, s: Say): SaidNow | null => (canRetry(x) && JSON.stringify(x.say) === JSON.stringify(s) ? x : null);

export function send(s: Say, words: string, old: SaidNow | null): void {
  if (old && old.state === 'refused') void drop(old.key);
  say(s, words);
}

const shown = new Map<string, unknown>();
/** The thing a refused answer is about: while it is sent again the day has already let it go, the card has not. */
export function shownAgain<T>(x: SaidNow | null, live: T | null): T | null {
  if (canRetry(x) && live) shown.set(x.key, live);
  return x && x.state === 'sending' && shown.has(x.key) ? (shown.get(x.key) as T) : live;
}

const asked = new Map<string, ItemAsk>();
/** An answer names the ask only by its ref; the item's name is kept from when it was on the screen. */
export const seeItem = (a: ItemAsk): void => { asked.set(a.ref, a); };
export const seenItem = (ref: string): ItemAsk | undefined => asked.get(ref);

/** Only on this phone: kept with no signal, or refused before and going again. What waits its Undo is drawn as sent (the board). */
export const notThere = (x: SaidNow): boolean => x.state === 'kept' || (x.state === 'sending' && shown.has(x.key));
