/*
 * The Shelf's screens (docs/spec/04-screens-store-routes.md §2; canvas "The Shelf, rethought", Kevin 1 Jan 2027):
 * the wall of pictures (tab), one item, ten items to count, and the scanner Check-in opens.
 *
 * Every screen here draws its own "No signal" and "That did not save" (bars: false).
 */
import type { ScreenDef } from '../shell/nav.ts';
import { Item } from './Item.tsx';
import { Round } from './Round.tsx';
import { Scan } from './Scan.tsx';
import { Shelf } from './Shelf.tsx';

export const screens: Record<string, ScreenDef> = {
  shelf: { view: ({ params }) => <Shelf params={params} />, bars: false, tabBar: true },
  'shelf/item': { view: ({ params }) => <Item params={params} />, bars: false },
  'shelf/count': { view: ({ params }) => <Round params={params} />, bars: false },
  'shelf/scan': { view: ({ params }) => <Scan params={params} />, bars: false },
};
