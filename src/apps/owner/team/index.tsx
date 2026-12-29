/*
 * Team & rules (docs/canvas/owner-agent/Team.dc.html, phones 1 to 8): who works here, the shop's numbers, set-up, and what
 * can't come back. One file a page; what only this tab works out is in rules.ts, its own parts in bits.tsx.
 */
import type { ScreenDef } from '../../../ui/stack.ts';
import { DeleteForGood } from './delete.tsx';
import { Goal } from './goal.tsx';
import { Hire } from './hire.tsx';
import { KeepPage } from './keep.tsx';
import { PersonPage } from './person.tsx';
import { Setup } from './setup.tsx';
import { Team } from './team.tsx';

export const screens: Record<string, ScreenDef> = {
  team: { view: Team }, 'team/person': { view: PersonPage }, 'team/hire': { view: Hire }, 'team/goal': { view: Goal },
  'team/setup': { view: Setup, tabBar: true }, 'team/keep': { view: KeepPage, tabBar: true }, 'team/delete': { view: DeleteForGood },
};
