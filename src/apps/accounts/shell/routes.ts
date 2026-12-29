/*
 * The Accounts app's routes: one id per page and sheet of the approved canvas (docs/canvas/accounts-agent/,
 * BUILD.md there). The one place an id, its area (the folder that builds it), its kind and its boards are written.
 *
 *   tab     a tab root, with the bar (today, owed, bills, cash)
 *   pushed  a page on screen, the navy hero with a back arrow; Back walks the stack
 *   sheet   rises over the dimmed page under it
 *   full    full screen, no bar (sign-in)
 */
import type { RouteKind } from '../../../ui/stack.ts';

export type Area = 'shell' | 'today' | 'owed' | 'plus' | 'bills' | 'cash';
export interface Route { id: string; area: Area; kind: RouteKind; params: string; boards: string }

const r = (id: string, area: Area, kind: RouteKind, params: string, boards: string): Route => ({ id, area, kind, params, boards });

export const ROUTES: Route[] = [
  r('shell/sign-in', 'shell', 'full', '', 'Gate (the shared src/ui/Gate.tsx)'),

  r('today', 'today', 'tab', '', 'Today p1 (09:40) · p2 (14:42) · p4 (16:45) · states 1'),
  r('today/trip', 'today', 'sheet', '{ trip }', 'Today p3 (Count, 14:45) · Differs · paid over · states 3'),
  r('today/give', 'today', 'sheet', '{ trip }', 'Today: Denis asks for cash (11:30), another amount or account'),
  r('today/refund', 'today', 'sheet', '{ id }', 'Today: Give refund (15:05) · states 2'),
  r('today/done', 'today', 'sheet', '', 'Today p4 (Done today · 15, all of it)'),
  r('today/you', 'today', 'sheet', '', 'You (16:45) · behind (08:02) · sign out, its states'),

  r('owed', 'owed', 'tab', '{ filter?: all|late|promised }', 'Owed p1 (09:40)'),
  r('owed/one', 'owed', 'pushed', '{ customer, bill? }', 'Owed p2 (Kyaligonza, 09:42) · a bill, opened (14:05)'),
  r('owed/take', 'owed', 'sheet', '{ customer, bill? }', 'Owed p3 (Take payment, 15:40)'),
  r('owed/limit', 'owed', 'sheet', '{ customer }', 'Owed p4 (Ask Ruth, 11:30)'),

  r('plus', 'plus', 'sheet', '{ kind?, more? }', 'Plus p1 (Money out, 10:10) · More · Other in'),
  r('plus/customer', 'plus', 'sheet', '{ customer?, bill? }', 'Plus p2 (Customer, 15:40) · another amount (15:10)'),
  r('plus/move', 'plus', 'sheet', '{ from, to }', 'Plus p3 (Bank the cash, 16:40) · Mobile to Bank · Bank to Cash'),
  r('plus/asset', 'plus', 'sheet', '', 'Plus p4 (Asset, 16:50)'),
  r('plus/sold', 'plus', 'sheet', '', 'Plus: Asset sold opens'),
  r('plus/loan', 'plus', 'sheet', '', 'Plus: Loan opens'),

  r('bills', 'bills', 'tab', '', 'Bills p1 (09:40) · p4 (after paying, 10:20)'),
  r('bills/supplier', 'bills', 'pushed', '{ id, delivery?, question? }', 'Bills p2 (Nakawa, 12:10) · a supplier says it is not right (supplier-shop-side, Accounts 2 and 3)'),
  r('bills/new', 'bills', 'sheet', '{ supplier?, owesUs? }', 'Bills: New bill, by hand · They owe us'),
  r('bills/wages', 'bills', 'pushed', '{ month?, person? }', 'Bills p3 (Wages, a day off, 12:20)'),
  r('bills/later', 'bills', 'sheet', '', 'Bills: Later · 5, opened; tick one to pay it now (Rent alone)'),

  r('cash', 'cash', 'tab', '{ day?, account?, line? }', 'Cash p1 (The book, 16:45) · a line, put right'),
  r('cash/close', 'cash', 'pushed', '{ day? }', 'Cash p2 (The close, 18:05) · p4 (A day not closed, 08:02)'),
  r('cash/closed', 'cash', 'pushed', '{ day?, just?, again? }', 'Cash p3 (Closed, 18:12) · open a closed day again'),
  r('cash/opening', 'cash', 'sheet', '', 'Cash: the opening balance, the first day'),
];

export const TABS = ['today', 'owed', 'bills', 'cash'] as const;
export type Tab = (typeof TABS)[number];

export function route(id: string): Route | undefined {
  return ROUTES.find((x) => x.id === id);
}
