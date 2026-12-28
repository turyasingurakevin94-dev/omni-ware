/*
 * The today area's screens, by route id (../shell/routes.ts): Today, its sheets (count a trip or an agent's cash, give
 * cash, give a refund, all that was done), and You. Boards: docs/canvas/accounts-agent/Today.dc.html, You.dc.html.
 */
import type { ScreenDef } from '../shell/nav.ts';
import { DoneSheet } from './Done.tsx';
import { GiveSheet } from './Give.tsx';
import { RefundSheet } from './Refund.tsx';
import { Today } from './Today.tsx';
import { TripSheet } from './Trip.tsx';
import { You } from './You.tsx';

export const screens: Record<string, ScreenDef> = {
  today: { view: Today },
  'today/trip': { view: TripSheet, tabBar: false },
  'today/give': { view: GiveSheet, tabBar: false },
  'today/refund': { view: RefundSheet, tabBar: false },
  'today/done': { view: DoneSheet, tabBar: false },
  'today/you': { view: You, tabBar: false },
};
