/*
 * The Owner's screen stack: the shared one (src/ui/stack.ts) with its routes. Three tab roots, Today · Log · Team & rules;
 * no +, the owner watches.
 *
 *   nav.tab('log') · nav.push('log/act', { id: '28' }) · nav.replace('log', { day }) · nav.back() · nav.home()
 */
import { effect } from '@preact/signals';
import { createStack, type Entry, type Params, type ScreenDef } from '../../../ui/stack.ts';
import { route, type Tab } from './routes.ts';

export type { Params, ScreenDef, Tab };

const NAME: Record<string, string> = { today: 'Today', log: 'Log', team: 'Team & rules' };
const s = createStack({ key: 'ow-owner-view', home: 'today', kindOf: (id) => route(id)?.kind ?? null, nameOf: (e: Entry) => NAME[e.id] || null });

export const { nav, stack, top, under, isSheet, barTab, showTabBar, register, screen } = s;

// A sheet lies over the page, so closing it leaves the page where it was scrolled (the shared stack goes to the top).
let depth = s.stack.peek().length, at = 0, sheetOn = s.isSheet.peek();
if (typeof window !== 'undefined') {
  window.addEventListener('scroll', () => { if (!s.isSheet.peek()) at = window.scrollY; }, { passive: true });
  effect(() => {
    const n = s.stack.value.length, on = s.isSheet.value, back = sheetOn && !on && n < depth && n > 0;
    depth = n; sheetOn = on;
    if (back) { const y = at; requestAnimationFrame(() => window.scrollTo(0, y)); }
  });
}
