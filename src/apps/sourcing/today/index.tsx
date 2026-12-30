/*
 * The today area (docs/canvas/sourcing-agent/BUILD.md): Today (`today`, its open stage by `stage`), an On the
 * move stage (`today/stage`, Pipeline p1), Clean-up (`today/clean`) and Today's prices (`today/prices`, Prices p1).
 */
import type { ScreenDef } from '../shell/nav.ts';
import { Clean } from './Clean.tsx';
import { TodaysPrices } from './Prices.tsx';
import { Stage } from './Stage.tsx';
import { Today } from './Today.tsx';

export const screens: Record<string, ScreenDef> = {
  today: { view: Today },
  'today/stage': { view: Stage },
  'today/clean': { view: Clean },
  // A sheet over Today (board Prices p1): the shell draws Today under it.
  'today/prices': { view: TodaysPrices, tabBar: false },
};
