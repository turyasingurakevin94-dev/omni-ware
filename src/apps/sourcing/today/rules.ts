/*
 * Today's own small rules (pure; the day's rules are src/core/sourcing/rules.ts and are never worked out here):
 *
 *   weekBars(b, now)        the hero's six days, Mo–Sa: how many listed each day
 *   priceWord(price, unit)  "45,000 a tin" ("85,000" for a piece)
 *   quoteBars(a)            a Decide row's bars: every supplier asked, cheapest first, "No reply" last
 *   priceLine(rows)         a waiting row's prices: "Y12 42,000 · Y10 31,000" (one price: its full name)
 *   doneSuppliers(b, now)   Today's prices · Done: the suppliers confirmed today, newest-asked first
 *   askWords(r)             a Needs-you ask row's second line ("1 new ask · 2 prices", "Cement 50 kg · 41 d")
 *   firstStage(tiles)       the stage Today opens on: the first that needs him, else the first with something in it
 *   askWho(a) · askFact(a)  an ask's own words on its row ("15 pcs · Denis") and the one fact that says where it is ("best 85,000")
 */
import { ageDays, share } from '../../../core/sourcing/prices.ts';
import { firstWord } from '../../../core/names.ts';
import { leadAsker, listedThisWeek, pricesIn, weekStart, type NeedRow } from '../../../core/sourcing/rules.ts';
import { weekday } from '../../../core/time.ts';
import type { Ask, MoveStage, PriceRow, SourcingBooks, UGX } from '../../../core/sourcing/types.ts';
import { fig } from '../../../ui/Money.tsx';

const DAY_MS = 86400000;
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/** The hero's week: Monday to Saturday, how many asks were listed each day, and which day is today. */
export function weekBars(b: SourcingBooks, now: number): { day: string; n: number; today: boolean }[] {
  const from = weekStart(now), list = listedThisWeek(b, now);
  const todayIx = Math.floor((now - from) / DAY_MS);
  return DAYS.map((day, i) => ({
    day, today: i === todayIx,
    n: list.filter((a) => Math.floor(((a.listedAt || 0) - from) / DAY_MS) === i).length,
  }));
}

/** A supplier's price as the row says it: "45,000 a tin"; a piece needs no word. */
export function priceWord(price: UGX, unit: string): string {
  const u = (unit || '').trim().toLowerCase();
  return !u || u === 'pc' || u === 'pcs' || u === 'piece' ? fig(price) : `${fig(price)} a ${unit.replace(/s$/, '')}`;
}

export interface QuoteBar { supplierId: string; price: UGX | null; word: string; best: boolean; pct: number; /** They said they do not have it. */ no?: boolean }

/** Every supplier asked on the ask: the priced ones cheapest first, then "No price yet", then "Does not have it". */
export function quoteBars(a: Ask): QuoteBar[] {
  const priced = pricesIn(a);
  const top = Math.max(...priced.map((q) => q.price as number), 1);
  const out: QuoteBar[] = priced.map((q, i) => ({ supplierId: q.supplierId, price: q.price, word: priceWord(q.price as number, q.unit), best: i === 0, pct: ((q.price as number) / top) * 100 }));
  a.quotes.filter((q) => q.askedAt != null && !q.no && !(q.price && q.price > 0)).forEach((q) => out.push({ supplierId: q.supplierId, price: null, word: 'No price yet', best: false, pct: 0 }));
  // They do not have it: the line stays, so its pen can take a price if they get it later (board "A pen on each supplier line").
  a.quotes.filter((q) => q.askedAt != null && q.no).forEach((q) => out.push({ supplierId: q.supplierId, price: null, word: 'Does not have it', best: false, pct: 0, no: true }));
  return out;
}

/** The prices asked of a supplier on one line: each item's first word and figure; one price keeps its full name. */
export function priceLine(rows: PriceRow[]): string {
  if (rows.length === 1) return `${rows[0].item} ${fig(rows[0].cost)}`;
  return rows.map((r) => `${r.item.split(/\s+/)[0]} ${fig(r.cost)}`).join(' · ');
}

/** "Cement 50 kg · 41 d": one due price, with how old it is. */
export function ageLine(r: PriceRow, now: number): string {
  const d = ageDays(r, now);
  return d == null ? r.item : `${r.item} · ${d} d`;
}

/** The Needs-you ask row's second line: what the one message carries. */
export function askWords(r: Extract<NeedRow, { kind: 'ask' }>, now: number): string {
  const n = r.asks.length, m = r.prices.length;
  if (n && m) return `${n} new ask${n === 1 ? '' : 's'} · ${m} price${m === 1 ? '' : 's'}`;
  if (m === 1) return ageLine(r.prices[0], now);
  if (m) return `${m} prices`;
  return n === 1 ? r.asks[0].name : `${n} new asks`;
}

/** Today's prices · Done: one row per supplier confirmed today, and their rows. */
export function doneSuppliers(b: SourcingBooks, now: number): { supplierId: string; rows: PriceRow[] }[] {
  const out = new Map<string, PriceRow[]>();
  share(b, now).doneRows.forEach((r) => out.set(r.supplierId, [...(out.get(r.supplierId) || []), r]));
  return [...out.entries()].map(([supplierId, rows]) => ({ supplierId, rows }))
    .sort((x, y) => (b.pricesAsked[y.supplierId] || 0) - (b.pricesAsked[x.supplierId] || 0));
}

/** "1 ask", "5 asks". */
export const asksWord = (c: number): string => `${c} ${c === 1 ? 'ask' : 'asks'}`;

/** A stage with nothing in it. */
export const EMPTY: Record<MoveStage, string> = { asked: 'Nothing left to ask', looking: 'No supplier is looking', found: 'Nothing found to price', priced: 'Nothing waits to be listed' };

/** The stage Today opens on: the first with something that needs him, else the first with an ask in it. */
export function firstStage(t: { stage: MoveStage; count: number; need: number }[]): MoveStage {
  return (t.find((x) => x.need > 0) || t.find((x) => x.count > 0) || t[0]).stage;
}

/** How many, and who asked: "15 pcs · Denis"; seen at a shop with nobody asking: "Seen at Mukwano · Wed". */
export function askWho(a: Ask): string {
  const x = leadAsker(a), qty = a.qty != null ? `${a.qty}${a.unit ? ' ' + a.unit : ''}` : '';
  const who = x && x.kind !== 'me' ? (x.kind === 'website' ? 'the website' : firstWord(x.name)) : x && x.client ? x.client : '';
  return [qty, who || (a.seen ? `Seen at ${a.seenShop || 'a shop'} · ${weekday(a.createdAt)}` : '')].filter(Boolean).join(' · ');
}

/** The one fact that says where it is: "2 asked", "best 85,000", "210,000", or nothing yet. */
export function askFact(a: Ask): string {
  const p = pricesIn(a), out = a.quotes.filter((q) => q.askedAt != null && !q.no).length;
  if (p.length) return `${p.length > 1 ? 'best ' : ''}${priceWord(p[0].price as number, p[0].unit)}`;
  return out ? `${out} asked` : '';
}

/** A push names its row: it is brought into view. */
export function showRow(row: unknown): void {
  const el = typeof row === 'string' ? [...document.querySelectorAll<HTMLElement>('[data-row]')].find((x) => x.dataset.row === row) : null;
  if (el) el.scrollIntoView({ block: 'center' });
}
