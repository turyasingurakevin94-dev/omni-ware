/*
 * The Supplier app's routes: one id per page and sheet of the approved canvas (docs/canvas/supplier-agent/, BUILD.md
 * there). The one place an id, the area (folder) that builds it, its kind and its boards are written.
 *
 *   tab     a tab root, with the bar (today, prices, money)
 *   pushed  a page of its tab, one step in; the bar stays
 *   sheet   opens over the page under it, no bar; most are the whole screen with a cross
 *   full    full screen before the app is open (Open, PIN)
 */
import type { RouteKind } from '../../../ui/stack.ts';

export type Area = 'signin' | 'today' | 'prices' | 'money' | 'you';
export interface Route { id: string; area: Area; kind: RouteKind; params: string; boards: string }
const r = (id: string, area: Area, kind: RouteKind, params: string, boards: string): Route => ({ id, area, kind, params, boards });

export const ROUTES: Route[] = [
  r('signin/open', 'signin', 'full', '', 'Today 1 (08:40) · states 1'),
  r('signin/pin', 'signin', 'full', '', 'Today 2 (08:41) · states 2'),

  r('today', 'today', 'tab', '', 'Today 3 (09:06) · 7 (17:10) · states 3 · Not needed, Asked again, Not today, Goes back to you'),
  r('today/ask', 'today', 'sheet', '', 'Order page 1 · After yes'),
  r('today/change', 'today', 'sheet', '{ item?, price?, have? }', 'Order page · Change or remove'),
  r('today/pickup', 'today', 'sheet', '{ ready?, typing? }', 'Order page · After yes · Paid · Fewer, None ready, Corrected, Kept as it was'),
  r('today/sold', 'today', 'sheet', '', 'Today-sold · one row per item'),

  r('prices', 'prices', 'tab', '', 'Prices 1 (09:21) · 4 (09:40) · states 1, 4 (Out) · One is Out'),
  r('prices/ask', 'prices', 'sheet', '{ priceId?, price? }', 'Prices 2 (09:22) · states 2'),
  r('prices/item', 'prices', 'sheet', '{ ref, price? }', 'Prices 3 (10:23) · states 3 · Out'),
  r('prices/price', 'prices', 'sheet', '{ priceId, from? }', 'Prices 4 · New price · From 20, cheaper'),
  r('prices/offer', 'prices', 'sheet', '{ ref? }', 'Prices 4 · Offer an item'),

  r('money', 'money', 'tab', '', 'Money 1 (15:00) · 4 (Katwe) · Late, Taken off, Commission · states 2 empty'),
  r('money/bill', 'money', 'sheet', '{ id }', 'Money 2 (15:01) · states 2 · Esther answers'),
  r('money/paid', 'money', 'sheet', '{ id }', 'Money 3 (Sat 24 Oct 10:20) · states 3 · Not right, on cash at the stall'),
  r('money/all', 'money', 'pushed', '', 'Small 3 (15:02) · states 3'),

  r('you', 'you', 'sheet', '', 'Small 2 (17:20) · states 2'),
];

export const TABS = ['today', 'prices', 'money'] as const;
export type Tab = (typeof TABS)[number];
export const route = (id: string): Route | undefined => ROUTES.find((x) => x.id === id);
