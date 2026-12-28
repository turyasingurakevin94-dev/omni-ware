/* The plus area's screens, by route id (../shell/routes.ts): the red +, one sheet with a face for each kind of money. */
import type { ScreenDef } from '../shell/nav.ts';
import { Asset, Sold } from './Asset.tsx';
import { Customer } from './Customer.tsx';
import { Loan } from './Loan.tsx';
import { Money } from './Money.tsx';
import { Move } from './Move.tsx';

export const screens: Record<string, ScreenDef> = {
  plus: { view: Money, tabBar: false },
  'plus/customer': { view: Customer, tabBar: false },
  'plus/move': { view: Move, tabBar: false },
  'plus/asset': { view: Asset, tabBar: false },
  'plus/sold': { view: Sold, tabBar: false },
  'plus/loan': { view: Loan, tabBar: false },
};
