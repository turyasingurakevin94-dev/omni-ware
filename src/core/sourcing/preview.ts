/*
 * A one-tap move's new state, shown at once (the boards' success states: the new figures under the toast).
 * The tap waits its 10 s with Undo before it is sent (src/core/held.ts); meanwhile every screen draws the
 * books as they will be once it goes. The change is the one the server makes, as the demo's own ops
 * write it (demo/ops.ts: the one place each write's effect on the books lives).
 *
 *   ahead(b, now, 'pricesSame', [sid])   a copy of the books with the move made, or null (it would be refused,
 *                                        or it changes nothing on screen: the books stay as they are)
 *
 * Plain TypeScript, no screen; the shell's store keeps the move in front of every fresh read until it is sent
 * or undone.
 */
import * as O from './demo/ops.ts';
import * as S from './demo/said.ts';
import type { Heard, ListForm, PriceCheck, PriceIn, WriteName } from './source.ts';
import type { SourcingBooks } from './types.ts';

type Run = (b: SourcingBooks, t: number, a: unknown[]) => unknown;
const s = (a: unknown[], i: number): string => String(a[i] ?? '');

const RUN: Partial<Record<WriteName, Run>> = {
  ask: (b, t, a) => O.ask(b, t, s(a, 0), (a[1] as string[]) || []),
  pricesIn: (b, t, a) => O.pricesIn(b, t, s(a, 0), a[1] as PriceIn[]),
  notFound: (b, t, a) => O.notFound(b, t, s(a, 0), s(a, 1)),
  pricesSame: (b, t, a) => O.pricesSame(b, t, s(a, 0)),
  pricesChecked: (b, t, a) => O.pricesChecked(b, t, s(a, 0), a[1] as PriceCheck[]),
  list: (b, t, a) => O.list(b, t, s(a, 0), a[1] as ListForm),
  drop: (b, t, a) => O.drop(b, t, s(a, 0), s(a, 1)),
  capture: (b, t, a) => O.capture(b, t, a[0] as Heard),
  missSame: (b, _t, a) => O.missSame(b, a[0] as string[], s(a, 1)),
  missAskFor: (b, t, a) => O.missAskFor(b, t, s(a, 0), a[1] as string[]),
  missNotOurs: (b, t, a) => O.missNotOurs(b, t, a[0] as string[]),
  keepApart: (b, _t, a) => { b.keptApart.push([s(a, 0), s(a, 1)]); },
  sameItem: (b, _t, a) => O.sameItem(b, s(a, 0), s(a, 1), (a[2] as string | null) ?? null),
  differentItems: (b, _t, a) => O.differentItems(b, s(a, 0), s(a, 1), (a[2] as string | null) ?? null),
  applyFix: (b, _t, a) => O.applyFix(b, s(a, 0)),
  decidePrice: (b, t, a) => S.decidePrice(b, t, a[0] as string[], a[1] === true),
  moveAisle: (b, _t, a) => O.moveAisle(b, s(a, 0), s(a, 1)),
};

/** The books with `kind(args)` made at `now` (a copy), or null when nothing would change or it would be refused. */
export function ahead(b: SourcingBooks, now: number, kind: WriteName, args: unknown[]): SourcingBooks | null {
  const run = RUN[kind];
  if (!run) return null;
  const c = structuredClone(b);
  try { run(c, now, args); } catch (_e) { return null; }
  return c;
}
