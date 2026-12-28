/* The owed area's screens, by route id (../shell/routes.ts): the list, one customer, Take payment, Ask Ruth. */
import type { ScreenDef } from '../shell/nav.ts';
import { Limit } from './Limit.tsx';
import { One } from './One.tsx';
import { Owed } from './Owed.tsx';
import { Take } from './Take.tsx';

export const screens: Record<string, ScreenDef> = {
  owed: { view: Owed },
  'owed/one': { view: One, tabBar: false, bars: false },
  'owed/take': { view: Take, tabBar: false, bars: false },
  'owed/limit': { view: Limit, tabBar: false, bars: false },
};
