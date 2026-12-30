/*
 * The Suppliers tab's own rules (docs/canvas/sourcing-agent/Suppliers.dc.html). Pure: built on the core's
 * rules (asksFor, waitingOn, dueFor, supplierPairs), never worked out again.
 *
 *   supplierRows(b, now)       one row per supplier: To ask · Asked · Quiet, its lines, in the board's order
 *   findRows(rows, b, q)       the search: a supplier's name or an item they price
 *   theirAsks(b, now, sid)     the asks on a supplier's page: in this message, asked, priced
 *   inMessage(b, now, sid)     what their one WhatsApp message carries now (new asks, prices due)
 *   aisleTiles(b, sid)         their prices by aisle ("6 · Steel")
 *   phoneTwin(b, phone)        a supplier who has this phone already (New supplier)
 */
import { phone9 } from '../../../core/names.ts';
import { supplierPairs } from '../../../core/sourcing/match.ts';
import { ageDays, dueFor } from '../../../core/sourcing/prices.ts';
import { asksFor, stageOf, waitingOn } from '../../../core/sourcing/rules.ts';
import type { Ask, PriceRow, Quote, SourcingBooks, Stage, Supplier } from '../../../core/sourcing/types.ts';
import { clock, dayOf, weekday } from '../../../core/time.ts';

export type Group = 'toask' | 'asked' | 'quiet';
export const GROUP_WORD: Record<Group, string> = { toask: 'To ask', asked: 'Asked', quiet: 'Quiet' };

/** "09:12": two-digit hours, as the canvas writes times. */
export const hm = (ms: number): string => clock(ms).padStart(5, '0');

/** "09:12" today, else the weekday ("Tue"), as "Priced · 92,000 · Tue". */
export const dayOrTime = (ms: number, now: number): string => (dayOf(ms) === dayOf(now) ? hm(ms) : weekday(ms));

/** What one supplier's WhatsApp message carries now: the new asks Today shows for them, and their prices due (once a day). */
export function inMessage(b: SourcingBooks, now: number, sid: string): { asks: Ask[]; prices: PriceRow[] } {
  const ids = asksFor(b, now, sid);
  return { asks: b.asks.filter((a) => ids.includes(a.id)), prices: b.pricesAsked[sid] ? [] : dueFor(b, now, sid) };
}

/** "1 new ask · 2 prices" (the dock's words, and the row's state line). */
export function messageWords(m: { asks: Ask[]; prices: PriceRow[] }): string {
  const a = m.asks.length, p = m.prices.length;
  return [a ? `${a} new ask${a === 1 ? '' : 's'}` : '', p ? `${p} price${p === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
}

export interface SupRow {
  s: Supplier;
  group: Group;
  prices: number;
  /** The second line ("14 prices · Asked · 09:12"), and a third when the row has one ("Cement 50 kg · 41 d"). */
  line: string;
  more: string | null;
  /** Asked: when they were first asked and not yet answered in the app. */
  askedAt: number | null;
  /** The busier supplier this one may be (Same phone as Kiseka Steel): merged from Today's Clean-up. */
  twinOf: Supplier | null;
}

const countWord = (n: number) => `${n} price${n === 1 ? '' : 's'}`;

/** Every supplier, To ask first (by name), then Asked (newest first), then Quiet, the look-alikes last. */
export function supplierRows(b: SourcingBooks, now: number): SupRow[] {
  const waits = waitingOn(b, now), pairs = supplierPairs(b);
  const rows = b.suppliers.map((s): SupRow => {
    const n = b.prices.filter((r) => r.supplierId === s.id).length;
    const m = inMessage(b, now, s.id), w = waits.find((x) => x.supplierId === s.id);
    const pair = pairs.find((p) => p.fold.id === s.id);
    const twinOf = pair ? pair.keep : null;
    if (m.asks.length || m.prices.length) {
      const things = [...m.asks.map((a) => `${a.name} · new ask`), ...m.prices.map((r) => { const d = ageDays(r, now); return d == null ? r.item : `${r.item} · ${d} d`; })];
      return { s, group: 'toask', prices: n, line: countWord(n), more: things[0] + (things.length > 1 ? ` +${things.length - 1}` : ''), askedAt: null, twinOf };
    }
    if (w) return { s, group: 'asked', prices: n, line: `${countWord(n)} · Asked · ${hm(w.askedAt)}`, more: null, askedAt: w.askedAt, twinOf };
    if (twinOf) {
      const why = pair && pair.why.includes('same phone') ? 'Same phone as' : 'Same name as';
      return { s, group: 'quiet', prices: n, line: countWord(n), more: `${why} ${twinOf.name}`, askedAt: null, twinOf };
    }
    return { s, group: 'quiet', prices: n, line: `${countWord(n)} · Nothing today`, more: null, askedAt: null, twinOf };
  });
  const rank: Record<Group, number> = { toask: 0, asked: 1, quiet: 2 };
  return rows.sort((x, y) => rank[x.group] - rank[y.group]
    || (x.group === 'asked' ? (y.askedAt || 0) - (x.askedAt || 0) || y.prices - x.prices : 0)
    || (x.twinOf ? 1 : 0) - (y.twinOf ? 1 : 0)
    || x.s.name.localeCompare(y.s.name));
}

/** The search: a supplier's name, place or phone, or an item they price. */
export function findRows(rows: SupRow[], b: SourcingBooks, q: string): SupRow[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return rows;
  const digits = q.replace(/\D/g, '');
  const has = (t: string) => words.every((w) => t.toLowerCase().includes(w));
  return rows.filter((r) => has(`${r.s.name} ${r.s.place}`) || (digits.length >= 4 && r.s.phone.replace(/\D/g, '').includes(digits))
    || b.prices.some((p) => p.supplierId === r.s.id && has(p.item)));
}

export interface TheirAsk {
  ask: Ask;
  /** new: in this message, not asked yet · asked · priced · no (they do not have it). */
  how: 'new' | 'asked' | 'priced' | 'no';
  quote: Quote | null;
  /** The stage the asker's app shows after this page's action (the eye line). */
  shows: Stage;
}

/** The open asks a supplier is on: those in their next message, then those asked or priced (Suppliers p2, "Their asks"). */
export function theirAsks(b: SourcingBooks, now: number, sid: string): TheirAsk[] {
  const fresh = asksFor(b, now, sid);
  const open = b.asks.filter((a) => { const st = stageOf(a); return st !== 'listed' && st !== 'dropped' && st !== 'handed'; });
  const out: TheirAsk[] = [];
  open.forEach((a) => {
    const q = a.quotes.find((x) => x.supplierId === sid) || null;
    const st = stageOf(a);
    if (fresh.includes(a.id)) { out.push({ ask: a, how: 'new', quote: q, shows: st === 'asked' ? 'looking' : st }); return; }
    if (!q) return;
    if (q.no) out.push({ ask: a, how: 'no', quote: q, shows: st });
    else if (q.price != null && q.price > 0) out.push({ ask: a, how: 'priced', quote: q, shows: st });
    else if (q.askedAt != null) out.push({ ask: a, how: 'asked', quote: q, shows: st });
  });
  const rank = { new: 0, asked: 1, priced: 2, no: 3 };
  return out.sort((x, y) => rank[x.how] - rank[y.how]);
}

/** "Steel" for "Doors & locks" → "Doors": the aisle's first word, as the tiles say it. */
export const aisleWord = (aisle: string): string => (aisle || 'Other').split(/\s*&\s*|\s+/)[0];

/** A supplier's prices by aisle, the biggest first. */
export function aisleTiles(b: SourcingBooks, sid: string): { aisle: string; rows: PriceRow[] }[] {
  const byItem = new Map(b.items.map((p) => [p.id, p.aisle]));
  const groups = new Map<string, PriceRow[]>();
  b.prices.filter((r) => r.supplierId === sid).forEach((r) => {
    const a = byItem.get(r.productId) || 'Other';
    groups.set(a, [...(groups.get(a) || []), r]);
  });
  return [...groups.entries()].map(([aisle, rows]) => ({ aisle, rows: rows.sort((x, y) => x.item.localeCompare(y.item)) }))
    .sort((x, y) => y.rows.length - x.rows.length || x.aisle.localeCompare(y.aisle));
}

/** A supplier who already has this phone (the last nine digits), or this exact name. */
export function twinFor(b: SourcingBooks, name: string, phone: string): { s: Supplier; why: 'phone' | 'name' } | null {
  const p = phone9(phone);
  const byPhone = p ? b.suppliers.filter((s) => phone9(s.phone) === p) : [];
  if (byPhone.length) {
    // The busier one (the one a merge kept).
    const count = (id: string) => b.prices.filter((r) => r.supplierId === id).length;
    return { s: byPhone.sort((x, y) => count(y.id) - count(x.id))[0], why: 'phone' };
  }
  const n = name.trim().toLowerCase();
  const byName = n ? b.suppliers.find((s) => s.name.trim().toLowerCase() === n) : null;
  return byName ? { s: byName, why: 'name' } : null;
}

/** Ask again opens this long after the ask (the DISABLED state: "Ask again opens at 09:42"). */
export { AGAIN_MS } from '../../../core/sourcing/prices.ts';

/** Rows on one page of the list. */
export const PAGE = 10;

/** One page of a list, kept inside what there is (a row can leave while its page is open). `from`–`to` as people count. */
export function pageOf<T>(rows: T[], page: number): { rows: T[]; page: number; pages: number; from: number; to: number } {
  const pages = Math.max(1, Math.ceil(rows.length / PAGE)), at = Math.min(Math.max(0, page), pages - 1), start = at * PAGE;
  const cut = rows.slice(start, start + PAGE);
  return { rows: cut, page: at, pages, from: cut.length ? start + 1 : 0, to: start + cut.length };
}
