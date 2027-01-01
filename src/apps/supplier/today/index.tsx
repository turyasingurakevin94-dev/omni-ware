/* The Supplier's today area: the day: what is asked, who is coming, where it is. Each route id it builds is added here (shell/routes.ts; BUILD.md). */
import type { ScreenDef } from '../../../ui/stack.ts';
import { AskSheet, ChangeSheet } from './AskSheet.tsx';
import { PickupSheet } from './PickupSheet.tsx';
import { SoldPage } from './Sold.tsx';
import { Today } from './Today.tsx';

export const screens: Record<string, ScreenDef> = { today: { view: Today }, 'today/ask': { view: AskSheet }, 'today/change': { view: ChangeSheet }, 'today/pickup': { view: PickupSheet }, 'today/sold': { view: SoldPage } };
