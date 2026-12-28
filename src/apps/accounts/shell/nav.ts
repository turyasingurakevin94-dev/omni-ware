/*
 * Accounts' screen stack: the shared one (src/ui/stack.ts) with Accounts' routes.
 * Four tab roots, Today · Owed · Bills · Cash book; the red + opens `plus` (shell/App.tsx).
 *
 *   nav.tab('owed')                      the stack becomes [its root]
 *   nav.push('owed/one', { customer })   a page or a sheet on top
 *   nav.replace('cash', { day })         swap the top (a tab's own filter or day too)
 *   nav.back()                           the one below (the phone's Back does the same)
 *   nav.home()                           "Back to Today"
 */
import { createStack, type Entry, type Params, type ScreenDef } from '../../../ui/stack.ts';
import { route, type Tab } from './routes.ts';

export type { Params, ScreenDef, Tab };

const NAME: Record<string, string> = {
  today: 'Today', owed: 'Owed', bills: 'Bills', cash: 'Cash book', 'owed/one': 'the customer', 'bills/supplier': 'the supplier', 'bills/wages': 'Wages', 'cash/close': 'the count',
};

const s = createStack({
  key: 'ow-accounts-view',
  home: 'today',
  kindOf: (id) => route(id)?.kind ?? null,
  nameOf: (e: Entry) => NAME[e.id] || null,
});

export const { nav, stack, top, under, isSheet, barTab, showTabBar, backTo, register, addScreens, screen } = s;
