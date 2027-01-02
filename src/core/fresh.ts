/*
 * When an open app reads its books again, one rule for every app (LINEUP X-7, 1 Jan 2027):
 *   · every so often while it is on the screen;
 *   · at once when the person comes back to it from their pocket or another app;
 *   · every 10 seconds while the page on show waits on someone (useWaits), so a yes given beside them shows
 *     while they stand there, and not up to a minute later.
 * Never while it is out of sight, and never twice within 3 seconds.
 */
import { useEffect } from 'preact/hooks';

/** Every app whose people hand work to each other reads this often: Accounts read every 90 seconds while the Buyer stood
 *  waiting for cash (LINEUP X-13). The Owner's only watches. */
export const EVERY = 45000;
const SOON = 10000, TWICE = 3000;
let pages = 0;

/** The page on show waits on someone else's answer. */
export function useWaits(on: boolean): void {
  useEffect(() => { if (!on) return undefined; pages += 1; return () => { pages -= 1; }; }, [on]);
}

/** Is it time to read again? */
export const due = (since: number, every: number, waits: boolean): boolean => since >= (waits ? Math.min(SOON, every) : every);

/** Starts it; what it returns stops it. */
export function keepFresh(read: () => unknown, every: number = EVERY): () => void {
  let last = Date.now();
  const seen = () => document.visibilityState === 'visible';
  const go = () => { last = Date.now(); void read(); };
  const tick = setInterval(() => { if (seen() && due(Date.now() - last, every, pages > 0)) go(); }, 2500);
  const back = () => { if (seen() && Date.now() - last > TWICE) go(); };
  document.addEventListener('visibilitychange', back);
  window.addEventListener('focus', back);
  return () => { clearInterval(tick); document.removeEventListener('visibilitychange', back); window.removeEventListener('focus', back); };
}
