/* The bills area's screens, by route id (../shell/routes.ts). */
import type { ScreenDef } from '../shell/nav.ts';
import { Bills } from './Home.tsx';
import { Later } from './Later.tsx';
import { NewBill } from './New.tsx';
import { Supplier } from './Supplier.tsx';
import { Wages } from './Wages.tsx';

export const screens: Record<string, ScreenDef> = {
  bills: { view: Bills },
  'bills/supplier': { view: Supplier },
  'bills/new': { view: NewBill, tabBar: false },
  'bills/wages': { view: Wages },
  'bills/later': { view: Later, tabBar: false },
};
