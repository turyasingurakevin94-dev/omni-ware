/* The Supplier's prices area: what Sourcing asks, and their own prices. Each route id it builds is added here (shell/routes.ts; BUILD.md). */
import type { ScreenDef } from '../../../ui/stack.ts';
import { AskSheet } from './AskSheet.tsx';
import { ItemSheet } from './ItemSheet.tsx';
import { OfferSheet } from './OfferSheet.tsx';
import { PriceSheet } from './PriceSheet.tsx';
import { PricesTab } from './Tab.tsx';
import './prices.css';

export const screens: Record<string, ScreenDef> = {
  // The whole list is this same page one step further (params.all): Back goes to the ask, and the bar stays.
  prices: { view: PricesTab, tabBar: true },
  'prices/ask': { view: AskSheet },
  'prices/item': { view: ItemSheet },
  'prices/price': { view: PriceSheet },
  'prices/offer': { view: OfferSheet },
};
