/*
 * Ten items to count (canvas "The Shelf, rethought", Counting; rules: core/store/counts.ts toCountIn).
 *
 *   groups(b, at)        the aisles with items to count, the longest not counted first
 *   onItsWay(key)        counted on this phone and not in the books yet (kept with no signal, or sent this minute)
 *   draftOf / keepDraft  the ten under way, kept on this phone for the day; gone once they are sent, so the next ten
 *                        starts blind (LINEUP E-8-2)
 */
import { aisleLetter, toCountIn } from '../../../core/store/counts.ts';
import { onShelf } from '../../../core/store/shelf.ts';
import type { CountSend } from '../../../core/store/source.ts';
import type { ShelfItem, YardBooks } from '../../../core/store/types.ts';
import { isDemo, kept } from '../shell/store.ts';

const justSent = new Map<string, number>();
export const markSent = (keys: string[]): void => keys.forEach((k) => justSent.set(k, Date.now()));
export const unmarkSent = (keys: string[]): void => keys.forEach((k) => justSent.delete(k));

const inSend = (c: CountSend | undefined, key: string): boolean => !!c && ((c.lines || []).some((l) => l.key === key) || (c.missing || []).some((l) => l.key === key));
/** The count inside a write this phone keeps, if it is one. */
const sentCount = (kind: string, args: unknown): CountSend | undefined => (kind === 'sendCount' ? (args as CountSend[])[0] : kind === 'replaceCount' ? (args as [string, CountSend])[1] : undefined);
export function onItsWay(key: string): boolean {
  if (Date.now() - (justSent.get(key) || 0) < 60e3) return true;
  return kept.value.some((k) => k.state !== 'refused' && inSend(sentCount(k.kind, k.args), key));
}

export interface Group { aisle: string | null; letter: string; items: ShelfItem[]; since: number | null }

export function groups(b: YardBooks, at: number): Group[] {
  const shelf = (k: string): number => onShelf(b, k);
  const due = (aisle: string | null): ShelfItem[] => toCountIn(b, at, aisle, shelf, onItsWay);
  return [...b.aisles, null].map((aisle) => ({ aisle, letter: aisleLetter(b, aisle), items: due(aisle), since: null as number | null })).filter((g) => g.items.length)
    .map((g) => ({ ...g, since: g.items.some((x) => x.countedAt == null) ? null : Math.min(...g.items.map((x) => x.countedAt as number)) }))
    .sort((x, y) => (x.since ?? 0) - (y.since ?? 0) || y.items.length - x.items.length);
}

export type Got = (number | null)[] | 'missing';
export interface Draft { keys: string[]; got: Record<string, Got> }
const KEEP = (aisle: string | null): string => `ow-store-ten:${aisle || ''}`;

export function draftOf(aisle: string | null): Draft | null {
  if (isDemo) return null;
  // A count is one day's job: what was kept on another day is not today's shelf.
  try { const k = JSON.parse(localStorage.getItem(KEEP(aisle)) || 'null') as (Draft & { day?: string }) | null; return k && k.day === new Date().toDateString() && Array.isArray(k.keys) && k.got ? { keys: k.keys, got: k.got } : null; } catch (_e) { return null; }
}
export function keepDraft(aisle: string | null, d: Draft | null): void {
  if (isDemo) return;
  try { if (d) localStorage.setItem(KEEP(aisle), JSON.stringify({ day: new Date().toDateString(), ...d })); else localStorage.removeItem(KEEP(aisle)); } catch (_e) { /* private mode: kept for this visit */ }
}
