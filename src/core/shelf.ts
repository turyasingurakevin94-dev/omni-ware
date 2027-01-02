/*
 * What stands on the shelf: the books less what was packed for an order not billed yet (its stock leaves the
 * books with the bill). One rule for every app: the Store's Shelf said 88 and the Manager's decision 100 for the
 * same goods (LINEUP St-50). The server's twin is ow_held_gone (0142).
 */
export interface LeftLine { key: string; pickStatus?: string | null; pickedQty?: number | null }

/** Packed off the shelf on one order's lines: done or short, at what was picked. */
export const packedOff = (lines: LeftLine[], key: string): number =>
  lines.filter((l) => l.key === key && (l.pickStatus === 'done' || l.pickStatus === 'short')).reduce((n, l) => n + (Number(l.pickedQty) || 0), 0);

/** The shelf: `books` less what left it for `orders` (each not billed, not called off). */
export const shelfOf = (books: number, orders: { lines: LeftLine[] }[], key: string): number =>
  Math.max(0, books - orders.reduce((n, o) => n + packedOff(o.lines, key), 0));
