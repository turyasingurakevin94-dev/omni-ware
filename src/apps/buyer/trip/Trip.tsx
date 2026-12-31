/*
 * The red +: the trip. One screen id, three faces by where the trip stands
 * (model.viewOf): Plan (no trip on, or the cash ask waiting on Accounts),
 * On the trip (cash in hand, stops to do), Hand in (every stop done). The
 * last stop stays on On the trip while its Undo runs (TripOn phone 4), then
 * Hand in comes up. Stops done with no signal read as done (model.tripBooks).
 * Handed in, with nothing left to plan: the handed-in trip (Done), where the Store's check-in and Ruth's
 * answer show (R2Answers B-2).
 */
import type { JSX } from 'preact';
import { planStops } from '../../../core/buyer/rules.ts';
import { books, kept } from '../shell/store.ts';
import { justDone } from './after.ts';
import { Done } from './Done.tsx';
import { HandIn } from './HandIn.tsx';
import { tripBooks, viewOf } from './model.ts';
import { On } from './On.tsx';
import { Plan } from './Plan.tsx';

export function Trip(): JSX.Element {
  const raw = books.value;
  if (!raw) return <main class="ow-b-trip" aria-busy="true" />;
  const b = tripBooks(raw, kept.value), v = viewOf(b);
  // Line-up Bu-8: the handed-in trip shows only while nothing is left to plan; a new stop to buy opens the plan.
  if (v === 'plan') return raw.trip && raw.trip.state === 'in' && planStops(raw).length === 0 ? <Done params={{}} /> : <Plan b={raw} />;
  return v === 'on' || justDone.value ? <On b={b} /> : <HandIn b={b} />;
}
