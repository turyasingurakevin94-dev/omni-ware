/*
 * Close the sheet, then run `fn` on the page under it. A tap's 10 s Undo is held on the page it was made on
 * (shell/store.ts tap: leaving the screen sends it at once), so a one-tap move from a sheet is made once the
 * sheet has gone. nav.back() goes through the phone's history, so the stack moves a moment later; if it never
 * does (no history), `fn` runs after 1.2 s all the same.
 */
import { effect } from '@preact/signals';
import { nav, top } from '../shell/nav.ts';

export function backThen(fn: () => void): void {
  const from = top.peek().key;
  let done = false, stop: (() => void) | null = null;
  const run = () => { if (done) return; done = true; if (stop) stop(); clearTimeout(timer); fn(); };
  const timer = setTimeout(run, 1200);
  nav.back();
  stop = effect(() => { if (top.value.key !== from) queueMicrotask(run); });
}
