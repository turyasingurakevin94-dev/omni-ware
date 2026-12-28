/*
 * The decide area (docs/canvas/sourcing-agent/BUILD.md): the sheets and the end screen.
 *
 *   decide/ask     { supplier }          the one message to a supplier (Today p2)
 *   decide/price   { supplier, ask? }    what they answered, typed in (Pipeline p2, Prices p3)
 *   decide/list    { ask, hold }         List it (Decide p2 = Pipeline p3)
 *   decide/drop    { ask }               Drop · Not found, with a reason
 *   decide/merge   { keep, fold }        two suppliers that may be one (Clean p1)
 *   decide/end     { kind, id? }         Listed · handed · Done for today · Not found (Decide p3, p4, Prices p4)
 */
import type { ScreenDef } from '../shell/nav.ts';
import { AskSheet } from './Ask.tsx';
import { DropSheet } from './Drop.tsx';
import { End } from './End.tsx';
import { ListSheet } from './List.tsx';
import { MergeSheet } from './Merge.tsx';
import { PriceSheet } from './Price.tsx';

export const screens: Record<string, ScreenDef> = {
  'decide/ask': { view: AskSheet, tabBar: false, bars: false },
  'decide/price': { view: PriceSheet, tabBar: false, bars: false },
  'decide/list': { view: ListSheet, tabBar: false, bars: false },
  'decide/drop': { view: DropSheet, tabBar: false, bars: false },
  'decide/merge': { view: MergeSheet, tabBar: false, bars: false },
  'decide/end': { view: End, tabBar: false },
};
