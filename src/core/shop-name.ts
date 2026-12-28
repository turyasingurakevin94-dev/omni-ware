/*
 * The shop's name on the screens before the books are open (sign in, opening, no signal): the shop last
 * signed in to on this phone, kept after sign-out, or "Omni-Ware" on a phone nobody has signed in on.
 * On ?demo the sample shop's name lives in memory only: it is never kept, and the phone's own is not shown.
 */
const KEY = 'ow-shop-name';
const demo = typeof location !== 'undefined' && /[?&]demo(&|=|$)/.test(location.search);
let here: string | null = null;

/** Signed in: this shop's name is the one to show next time. */
export function keepShopName(name: string): void {
  here = name || null;
  if (demo || !name) return;
  try { localStorage.setItem(KEY, name); } catch (_e) { /* storage refused: known until the app closes */ }
}

export function lastShopName(): string {
  if (here) return here;
  try { if (!demo) here = localStorage.getItem(KEY); } catch (_e) { /* nothing kept */ }
  return here || 'Omni-Ware';
}
