/*
 * What the owner says, from the tap to the server (spec §7): the shared hold (src/core/hold.ts). A step-in, a switch and
 * a number wait 10 seconds with Undo; hiring, the goal and set-up go at once (their button was the question). With no
 * signal all of it is kept on this phone and sent once, with its key. Delete for good never comes here.
 */
import { Hold, type HoldNow, type HoldPorts } from '../hold.ts';
import { scopeOf } from './ops.ts';
import type { OwnerBooks, Say } from './types.ts';

export type SaidNow = HoldNow<Say>;
/** The numbers that have Undo; set-up's lines do not. */
const UNDO_KEYS = new Set(['priceReview', 'digestHour']);
/** Undo for 10 s first, or now. A person's day off is a switch. */
export const waits = (s: Say): boolean => s.do === 'stepIn' || s.do === 'setTask' || s.do === 'setMarkup' || s.do === 'setHold'
  || (s.do === 'setNumber' && UNDO_KEYS.has(s.set)) || (s.do === 'savePerson' && !!s.person.id && s.person.off !== undefined);

export class Says extends Hold<Say, OwnerBooks | null> {
  constructor(p: Omit<HoldPorts<Say, OwnerBooks | null>, 'scopeOf'>) { super({ ...p, scopeOf }); }
}
