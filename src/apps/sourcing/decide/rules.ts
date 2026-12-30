/*
 * The decide area's own small rules (docs/canvas/sourcing-agent/BUILD.md: a pure rule a screen needs and
 * the core does not have lives in the area's rules.ts). Words and figures only; no state.
 *
 *   unitOne('tins') → 'tin'          the unit a price is for ("45,000 a tin")
 *   hm(ms) → '09:12'                 a time as the boards write it (leading zero)
 *   dayShort(ms, now)                '11:42' today, 'Tue' this week, else 'Sat 10 Oct'
 *   initialsOf('Kiseka Steel') → KS  a supplier's tile
 *   manager(b)                       the person who sets the markup (Ruth), by role
 *   theirAsks(b, now, sid)           the asks on a supplier's ask sheet: new ones in the message, then theirs on the move
 *   owed(b, sid)                     the asks a supplier was asked about and has not answered
 *   dropReason(a)                    the reason pre-picked on Drop
 */
import { sameUnit } from '../../../core/sourcing/packing.ts';
import { firstWord } from '../../../core/names.ts';
import { onTheMove, pricesIn, clients, stageOf, asksFor } from '../../../core/sourcing/rules.ts';
import type { Ask, Member, Quote, SourcingBooks } from '../../../core/sourcing/types.ts';
import { clock, dayLabel, dayOf, daysApart, weekday } from '../../../core/time.ts';

/** "tins" → "tin", "pcs" → "pc", "pairs" → "pair"; a unit of one or two letters ("m") as it is; empty → "pc". */
export function unitOne(u: string | null | undefined): string {
  const w = String(u || '').trim();
  if (!w) return 'pc';
  return w.length > 2 && /s$/i.test(w) && !/ss$/i.test(w) ? w.slice(0, -1) : w;
}

/** "9:12" → "09:12" (the boards keep the leading zero). */
export const hm = (ms: number): string => clock(ms).padStart(5, '0');

/** "11:42" today, "Tue" within the week, else "Sat 10 Oct". */
export function dayShort(ms: number, now: number): string {
  const d = dayOf(ms), today = dayOf(now);
  if (d === today) return hm(ms);
  const n = daysApart(d, today);
  return n > 0 && n < 7 ? weekday(ms) : dayLabel(ms);
}

export function initialsOf(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

/** The Manager (Ruth): she sets the markup and hears of a new item to price and a cost up (docs/decision-rights.md). */
export function manager(b: SourcingBooks): Member | null {
  return b.team.find((m) => m.role === 'manager') || null;
}
export const managerName = (b: SourcingBooks): string => { const m = manager(b); return m ? firstWord(m.name) : 'The Manager'; };

/** The asks on a supplier's ask sheet: the new ones their one message carries (and `about`, picked for them), then their other asks on the move. */
export function theirAsks(b: SourcingBooks, now: number, sid: string, about: string | null = null): { ask: Ask; isNew: boolean; quote: Quote | null }[] {
  const fresh = [...new Set([...(about ? [about] : []), ...asksFor(b, now, sid)])];
  const out = fresh.map((id) => b.asks.find((a) => a.id === id)).filter((a): a is Ask => !!a).map((ask) => ({ ask, isNew: true, quote: null as Quote | null }));
  onTheMove(b).forEach(({ ask }) => {
    if (fresh.includes(ask.id)) return;
    const quote = ask.quotes.find((q) => q.supplierId === sid && (q.askedAt != null || q.price != null)) || null;
    if (quote) out.push({ ask, isNew: false, quote });
  });
  return out;
}

/** The asks a supplier was asked about and has not answered (no price, not a No). */
export function owed(b: SourcingBooks, sid: string): Ask[] {
  return onTheMove(b).map((x) => x.ask).filter((a) => a.quotes.some((q) => q.supplierId === sid && q.askedAt != null && q.price == null && !q.no));
}

export const DROP_REASONS = ['Nobody asked for it', 'No supplier has it', 'Rivals sell it cheaper'] as const;

/** The reason Drop opens with: no client asked → Nobody asked for it; no price → No supplier has it; a rival cheaper. */
export function dropReason(a: Ask): string {
  if (!clients(a).length) return DROP_REASONS[0];
  const best = pricesIn(a)[0];
  if (!best) return DROP_REASONS[1];
  if (a.rival != null && sameUnit(a.rivalUnit || '', best.unit) && a.rival <= (best.price as number)) return DROP_REASONS[2];
  return DROP_REASONS[1];
}

/** The ask's quantity as the boards write it: "2 pcs", "20 pairs", '' when not said. */
export function qtyWord(a: Ask): string {
  return a.qty ? `${a.qty}${a.unit ? ' ' + a.unit : ''}` : '';
}

/** Stage, for the sheet rows: the asks a supplier still owes, by their stage. */
export const isOpen = (a: Ask): boolean => ['asked', 'looking', 'found', 'priced'].includes(stageOf(a));

/**
 * The packing a price line starts with (Price sheet): what a supplier already said for this size, theirs first,
 * else for the item. Nothing known: empty, and Moses says it. Never guessed from the ask's own unit.
 */
export function knownPacking(a: Ask, sid: string, i: number | null): { what: string; count: string; inside: string } {
  const qs = a.quotes.filter((q) => !q.no).sort((x, y) => Number(y.supplierId === sid) - Number(x.supplierId === sid));
  for (const q of qs) {
    const x = i != null && q.sizes && q.sizes[i] ? q.sizes[i] : q.price != null && !(q.sizes || []).some(Boolean) ? q : null;
    if (x && x.unit) return x.packUnit && x.packQty > 1 ? { what: x.packUnit, count: String(x.packQty), inside: x.unit } : { what: x.unit, count: '', inside: '' };
  }
  return { what: '', count: '', inside: '' };
}
