/*
 * The page under a capture sheet. `capture` is a sheet route, so the shell draws Today under it itself;
 * `capture/miss` is a pushed route in shell/routes.ts while the board draws it as a sheet over Today
 * (Capture p3, p4; BRIEF round 7: anything opened on top is a sheet), so it draws the page under it here
 * until the route's kind is 'sheet'. Then this draws nothing.
 */
import type { JSX } from 'preact';
import { isSheet, screen, stack } from '../shell/nav.ts';

export function Under(): JSX.Element | null {
  if (isSheet.value) return null;
  const list = stack.value, e = list.length > 1 ? list[list.length - 2] : null;
  const s = e && screen(e.id);
  if (!e || !s) return null;
  const V = s.view;
  return <div class="ow-s-capture-under" aria-hidden="true"><V key={e.key} params={e.params as never} /></div>;
}
