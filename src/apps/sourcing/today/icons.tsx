/*
 * The board's own marks that src/ui/icons.tsx does not have yet (24 box, round ends, the board's paths):
 * the four stage marks of On the move, the scales of a Decide row, Merge, Same item, Move to an aisle.
 * When another app needs one, it moves to src/ui/icons.tsx (a new shared icon is added there first).
 */
import type { JSX } from 'preact';
import type { MoveStage } from '../../../core/sourcing/types.ts';

const P = {
  asked: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  looking: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  found: '<path d="M5 12l5 5 9-10"/>',
  priced: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  scales: '<path d="M12 3v18M7 21h10M5 7h14"/><path d="M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
  same: '<rect x="3" y="3" width="11" height="11" rx="2"/><rect x="10" y="10" width="11" height="11" rx="2"/>',
  merge: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="12" r="2.5"/><path d="M6 8.5v7M8.3 7.2l7.4 3.6"/>',
  move: '<path d="M4 12h11M11 8l4 4-4 4"/><path d="M19 4v16"/>',
} as const;

export type LocalName = keyof typeof P;
export const STAGE_MARK: Record<MoveStage, LocalName> = { asked: 'asked', looking: 'looking', found: 'found', priced: 'priced' };

export function LocalIcon(p: { name: LocalName; size?: number; stroke?: number }): JSX.Element {
  return (
    <svg width={p.size || 20} height={p.size || 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={p.stroke || 2}
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: P[p.name] }} />
  );
}
