/*
 * Sourcing's screen stack: the shared one (src/ui/stack.ts) with Sourcing's routes.
 * Two tab roots, Today · Suppliers; the red + opens `capture` (shell/App.tsx).
 *
 *   nav.tab('suppliers')                 the stack becomes [its root]
 *   nav.push('suppliers/one', { id })    a page or a sheet on top
 *   nav.back()                           the one below (the phone's Back does the same)
 *   nav.replace('decide/end', { … })     swap the top (an end screen)
 *   nav.home()                           "Back to Today"
 */
import { createStack, type Entry, type Params, type ScreenDef } from '../../../ui/stack.ts';
import { route, type Tab } from './routes.ts';

export type { Params, ScreenDef, Tab };

const NAME: Record<string, (p: Params) => string> = {
  today: () => 'Today', suppliers: () => 'Suppliers', 'today/stage': () => 'On the move', 'today/prices': () => 'Today’s prices', 'today/clean': () => 'Clean-up',
  'suppliers/one': () => 'the supplier', 'capture/miss': () => 'Found nothing',
};

const s = createStack({
  key: 'ow-sourcing-view',
  home: 'today',
  kindOf: (id) => route(id)?.kind ?? null,
  nameOf: (e: Entry) => (NAME[e.id] ? NAME[e.id](e.params) : null),
});

export const { nav, stack, top, under, isSheet, barTab, showTabBar, backTo, register, addScreens, screen } = s;
