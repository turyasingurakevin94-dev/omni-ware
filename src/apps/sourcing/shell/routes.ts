/*
 * The Sourcing app's routes: one id per page of the approved canvas (docs/canvas/sourcing-agent/,
 * docs/canvas/sourcing-agent/BUILD.md). The one place an id, its area (the folder that builds it),
 * its kind and its boards are written.
 *
 *   tab     a tab root, with the bar (today, suppliers)
 *   pushed  a page on screen, the navy hero with a back arrow; Back walks the stack
 *   sheet   rises over the dimmed page under it (BRIEF round 7: an ask, a price, List, Capture …)
 *   full    full screen, no bar (sign-in)
 */
import type { RouteKind } from '../../../ui/stack.ts';

export type Area = 'shell' | 'today' | 'decide' | 'capture' | 'suppliers';
export interface Route { id: string; area: Area; kind: RouteKind; params: string; boards: string }

const r = (id: string, area: Area, kind: RouteKind, params: string, boards: string): Route => ({ id, area, kind, params, boards });

export const ROUTES: Route[] = [
  r('shell/sign-in', 'shell', 'full', '', 'Gate (the shared src/ui/Gate.tsx)'),

  r('today', 'today', 'tab', '{ stage? }', 'canvas "Sourcing app · all pages": Today · the home page'),
  r('today/stage', 'today', 'pushed', '{ stage, ask? }', 'Pipeline p1 (On the move · Looking)'),
  r('today/clean', 'today', 'pushed', '{ row? }', 'canvas "Sourcing app · all pages": Clean-up · from your page'),
  r('today/prices', 'today', 'sheet', '{ row? }', 'Prices p1 (Today’s prices · 2 of 6)'),

  r('decide/ask', 'decide', 'sheet', '{ supplier }', 'Today p2 (the ask sheet) · Suppliers p2 dock'),
  r('decide/price', 'decide', 'sheet', '{ supplier, ask? }', 'Pipeline p2 (Price · Owino) · Prices p3 (Kiseka’s prices)'),
  r('decide/list', 'decide', 'sheet', '{ ask, hold } | { offer }', 'Decide p2 · Pipeline p3 (the List sheet)'),
  r('decide/drop', 'decide', 'sheet', '{ ask }', 'Today p3 Drop (slide, with a reason)'),
  r('decide/merge', 'decide', 'sheet', '{ keep, fold }', 'Clean p1 (Merge Kiseka Steel and Kiseka Steels)'),
  r('decide/end', 'decide', 'pushed', '{ kind: listed|handed|prices|dropped, id? }', 'Decide p3 (Listed) · Decide p4 (Found · handed to Denis) · Prices p4 (Done for today)'),

  r('capture', 'capture', 'sheet', '{ words? }', 'Capture p1 (we sell it: Send to Sales) · p2 (seen at a shop: Start the ask)'),
  r('capture/miss', 'capture', 'sheet', '{ key }', 'Capture p3 (Found nothing · rawl plug 6) · p4 (pvc glue)'),

  r('suppliers', 'suppliers', 'tab', '{ filter? }', 'Suppliers p1'),
  r('suppliers/one', 'suppliers', 'pushed', '{ id }', 'Suppliers p2 (Kiseka Steel)'),
  r('suppliers/new', 'suppliers', 'sheet', '{ words? }', 'Suppliers p3 (New supplier)'),
  r('suppliers/you', 'suppliers', 'pushed', '', 'Suppliers p4 (You · Prices a day)'),
];

export const TABS = ['today', 'suppliers'] as const;
export type Tab = (typeof TABS)[number];

export function route(id: string): Route | undefined {
  return ROUTES.find((x) => x.id === id);
}
