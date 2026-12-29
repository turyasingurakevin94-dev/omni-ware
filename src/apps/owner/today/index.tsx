/*
 * The Owner's Today (docs/canvas/owner-agent/Today.png): the page, the two a tile opens, and the owner's own sheet.
 */
import type { ScreenDef } from '../../../ui/stack.ts';
import { Money } from './Money.tsx';
import { Orders } from './Orders.tsx';
import { Today } from './Today.tsx';
import { You } from './You.tsx';

export const screens: Record<string, ScreenDef> = { today: { view: Today }, 'today/money': { view: Money }, 'today/orders': { view: Orders }, 'today/you': { view: You } };
