/*
 * The Owner app's routes: one id per page and sheet of the approved canvas (docs/canvas/owner-agent/, BUILD.md there).
 * The one place an id, the area (folder) that builds it, its kind and its boards are written.
 *
 *   tab     a tab root, with the bar (today, log, team)
 *   pushed  a page of its tab, one step in; the bar stays
 *   sheet   opens over the page under it, no bar, with a cross
 *   full    before the app is open (Sign in)
 */
import type { RouteKind } from '../../../ui/stack.ts';

export type Area = 'shell' | 'today' | 'log' | 'team';
export interface Route { id: string; area: Area; kind: RouteKind; params: string; boards: string }
const r = (id: string, area: Area, kind: RouteKind, params: string, boards: string): Route => ({ id, area, kind, params, boards });

export const ROUTES: Route[] = [
  r('shell/sign-in', 'shell', 'full', '', 'the shared gate'),
  r('shell/you', 'shell', 'sheet', '', 'the face in the hero: alerts, sign out'),

  r('today', 'today', 'tab', '', 'Today 1, 2 (19:05) · 3 (09:40) · 4 (08:02) · No signal'),
  r('today/money', 'today', 'sheet', '', 'Today 5 (19:05)'),
  r('today/orders', 'today', 'sheet', '', 'Today 6 (19:05)'),
  r('today/you', 'today', 'sheet', '', 'Today 8 · the face in the hero: alerts, sign out'),

  r('log', 'log', 'tab', '{ day? }', 'Log 1 (19:05)'),
  r('log/person', 'log', 'pushed', '{ who, day?, kind? }', 'Log 2 · Ruth’s 17'),
  r('log/act', 'log', 'sheet', '{ id }', 'Log 3 (28) · 5 (just set) · 6 (25, can’t be put back) · 7 (3, a limit)'),
  r('log/value', 'log', 'sheet', '{ id, value? }', 'Log 4 · Another value'),
  r('log/search', 'log', 'pushed', '{ q? }', 'Log 8 · Kato'),
  r('log/days', 'log', 'sheet', '', 'Log 1 · Another day (the calendar)'),

  r('team', 'team', 'tab', '{ open? }', 'Team 1 · a number opens in its row'),
  r('team/person', 'team', 'sheet', '{ id }', 'Team 2 · Ruth · 3 · Void, switched off'),
  r('team/hire', 'team', 'sheet', '', 'Team 4'),
  r('team/goal', 'team', 'sheet', '{ month? }', 'Team 5 · November’s goal'),
  r('team/setup', 'team', 'pushed', '', 'Team 6 · the receipt, the aisles'),
  r('team/keep', 'team', 'pushed', '', 'Team 7 · Delete or restore'),
  r('team/delete', 'team', 'sheet', '{ kind?, id? }', 'Team 8 · Delete for good'),
];

export const TABS = ['today', 'log', 'team'] as const;
export type Tab = (typeof TABS)[number];
export const route = (id: string): Route | undefined => ROUTES.find((x) => x.id === id);
