/*
 * The today area (docs/canvas/sourcing-agent/BUILD.md): Today (`today`, its parts by `section`), an On the
 * move stage (`today/stage`, Pipeline p1) and Today's prices (`today/prices`, Prices p1).
 */
import type { ScreenDef } from '../shell/nav.ts';
import { TodaysPrices } from './Prices.tsx';
import { Stage } from './Stage.tsx';
import { Today } from './Today.tsx';

export const screens: Record<string, ScreenDef> = {
  today: { view: Today },
  'today/stage': { view: Stage },
  // Drawn as a sheet over Today (board Prices p1): the page draws Today under it, so no bar.
  'today/prices': { view: TodaysPrices, tabBar: false },
};
