/*
 * Today's share of prices and the one WhatsApp message per supplier (docs/spec/04-screens-sourcing-data.md §4b).
 *
 *   share(b, now)                 today's share: how many a day, done, left, the rows due (todaysShare)
 *   dueFor(b, now, supplierId)    that supplier's rows in today's share, not confirmed yet
 *   repriced(b, priceId)          the supplier's own new figure for it waits on Moses: it is not asked about again
 *   message(…)                    the one message: the new asks, then "Are these prices still right?"
 *   moved(was, now)               a confirmed figure that moved: Price up / Price down / null (a check)
 */
import { dayOf } from '../time.ts';
import type { Ask, PriceRow, SourcingBooks, Supplier, UGX } from './types.ts';

const DAY_MS = 86400000;

/** A row confirmed today: dated today, by a confirm or a purchase (sourcing.html:1291 confirmedToday). */
export const confirmedToday = (r: PriceRow, now: number): boolean => r.day === dayOf(now) && (r.source === 'confirmed' || r.source === 'purchase');

/** Days since the row was last set; null when it never was (sourcing.html:1281 priceAgeDays). */
export function ageDays(r: PriceRow, now: number): number | null {
  if (!r.day) return null;
  return Math.max(0, Math.round((Date.parse(dayOf(now) + 'T00:00:00Z') - Date.parse(r.day + 'T00:00:00Z')) / DAY_MS));
}

export interface Share {
  /** Today's share: how many a day, or fewer when fewer are due. */
  perDay: number;
  done: number;
  left: number;
  /** Today's rows still to confirm, oldest first. */
  due: PriceRow[];
  /** Everything confirmed today. */
  doneRows: PriceRow[];
}

/**
 * sourcing.html:1292 todaysShare (and the 08:00 job, 0131:325, the same rule in SQL: spec §7 Q4):
 * rows someone buys, quotes or holds, older than `staleDays` (or never dated), strictly oldest first;
 * today's share is perDay less what was confirmed today. A row nobody needs costs nothing and waits.
 */
export function share(b: SourcingBooks, now: number): Share {
  const items = new Set(b.items.map((p) => p.id)), sups = new Set(b.suppliers.map((s) => s.id));
  const rows = b.prices.filter((r) => items.has(r.productId) && sups.has(r.supplierId));
  const doneRows = rows.filter((r) => confirmedToday(r, now));
  const due = rows.filter((r) => !confirmedToday(r, now) && r.inDemand)
    .map((r) => ({ r, age: ageDays(r, now) }))
    .filter((x) => x.age === null || x.age > b.staleDays)
    .sort((x, y) => (x.age === null ? -1 : y.age === null ? 1 : y.age - x.age) || x.r.id.localeCompare(y.r.id))
    .map((x) => x.r);
  const left = Math.max(0, b.perDay - doneRows.length);
  // Only what there is to do: with 3 prices due, the day is done at 3, never stuck at "3 of 6".
  const of = Math.min(b.perDay, doneRows.length + due.length);
  return { perDay: of, done: Math.min(doneRows.length, of), left, due: due.slice(0, left), doneRows };
}

export function dueFor(b: SourcingBooks, now: number, supplierId: string): PriceRow[] {
  return share(b, now).due.filter((r) => r.supplierId === supplierId && !repriced(b, r.id));
}

export const repriced = (b: SourcingBooks, priceId: string): boolean => b.said.some((x) => x.kind === 'price' && x.priceId === priceId);

/** A supplier is not asked the same thing again sooner than this. */
export const AGAIN_MS = 30 * 60 * 1000;

/** "pairs" for 20, "pc" kept as written: the unit as a supplier reads it. */
const qtyWord = (a: Ask): string => (a.qty ? ` We need ${a.qty}${a.unit ? ' ' + a.unit : ''}.` : '');
const n0 = (n: UGX): string => Math.round(n).toLocaleString('en-US');

/** The shop's name as a supplier reads it: without a bracketed note. */
export const plainShop = (shop: string): string => shop.replace(/\s*[([][^)\]]*[)\]]\s*/g, ' ').trim() || 'the shop';

/**
 * The one message per supplier (flow.md Job 1–2; sourcing.html:7275 for the prices part): every new ask
 * of theirs, then the prices due today. "Hello, this is Moses from Mukasa Hardware. Do you have …?"
 * The name is the person's display name; the shop's name drops a bracketed note (sourcing.html:1025).
 */
export function message(s: Supplier, asks: Ask[], prices: PriceRow[], me: string, shop: string): string {
  const shopName = plainShop(shop);
  const lines = [`Hello, this is ${me ? me.split(/\s+/)[0] + ' from ' : ''}${shopName}.`];
  // The sizes asked for are named, so the price that comes back is for the right ones (Kevin, 30 Dec 2026).
  asks.forEach((a) => lines.push(`Do you have ${a.name}${a.sizes && a.sizes.length ? ` (${a.sizes.join(', ')})` : ''}?${qtyWord(a)} Your price${a.sizes && a.sizes.length > 1 ? ' for each' : ''}?`));
  if (prices.length) {
    lines.push('Are these prices still right?');
    prices.forEach((r) => lines.push(`${r.item} · ${n0(r.cost)}`));
  }
  lines.push('Thank you.');
  return lines.join('\n');
}

/** A confirmed figure: up, down, or the same (a check, not a change: no owner's-log line, handover D8). */
export function moved(was: UGX, now: UGX): 'up' | 'down' | null {
  return now > was ? 'up' : now < was ? 'down' : null;
}
