/*
 * The Suppliers area (docs/canvas/sourcing-agent/Suppliers.dc.html, BUILD.md):
 *   suppliers        the list: To ask · Asked · Quiet, Ask on the row (WhatsApp, 2 taps), the search, New
 *   suppliers/one    one supplier (id): Call / WhatsApp, their asks, prices to confirm, prices by aisle, the ask dock
 *   suppliers/new    New supplier (words): a sheet; a phone already on the list opens that supplier instead
 *   suppliers/you    You: Prices a day, at a glance, my name in messages, who does what, Sign out
 */
import type { ScreenDef } from '../shell/nav.ts';
import { Suppliers } from './List.tsx';
import { NewSupplier } from './New.tsx';
import { One } from './One.tsx';
import { You } from './You.tsx';

export const screens: Record<string, ScreenDef> = {
  'suppliers': { view: Suppliers },
  'suppliers/one': { view: One, tabBar: false },
  'suppliers/new': { view: NewSupplier, tabBar: false },
  'suppliers/you': { view: You, tabBar: false },
};
