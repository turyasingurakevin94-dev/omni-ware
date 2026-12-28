/* The cash area's screens, by route id (../shell/routes.ts): the Cash book, the close, the closed day, the first day. */
import type { ScreenDef } from '../shell/nav.ts';
import { Book } from './Book.tsx';
import { Close } from './Close.tsx';
import { Closed } from './Closed.tsx';
import { Opening } from './Opening.tsx';

export const screens: Record<string, ScreenDef> = {
  cash: { view: Book },
  // These draw their own "Not sent yet" on the dock, so the shell's band stays away.
  'cash/close': { view: Close, bars: false },
  'cash/closed': { view: Closed, bars: false },
  'cash/opening': { view: Opening, tabBar: false },
};
