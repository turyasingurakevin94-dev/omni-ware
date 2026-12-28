/*
 * The Supplier's screen stack: the shared one (src/ui/stack.ts) with its routes. Three tab roots, Today · Prices ·
 * Money; no +, a supplier starts nothing.
 *
 *   nav.tab('money') · nav.push('money/bill', { id }) · nav.back() · nav.home()
 */
import { createStack, type Params, type ScreenDef } from '../../../ui/stack.ts';
import { route, type Tab } from './routes.ts';

export type { Params, ScreenDef, Tab };

const s = createStack({ key: 'ow-supplier-view', home: 'today', keepUnder: true, kindOf: (id) => route(id)?.kind ?? null });

export const { nav, stack, top, under, isSheet, barTab, showTabBar, register, screen } = s;
