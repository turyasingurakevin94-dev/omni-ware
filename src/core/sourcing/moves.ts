/*
 * The day's moves, as this phone keeps them (the books keep a confirmed price's day, not its time or the figure
 * it replaced, and no time for a clean-up move). One rule makes each from the books as they stood just before
 * the write, so every screen says the same:
 *
 *   moveOf(b, now, kind, args)   the move a write makes, or null (a write that is not a price check or a clean-up)
 *   movesToday(list, now)        today's, newest first (a day's moves go at midnight)
 *   priceWord(m)                 "All same · 2 prices" · "Same · Cement 50 kg" · "New price · Y12 42,000 → 43,500"
 *   checkWord(m)                 the one word of it: All same · Same · New price
 *   lastCheck(list, sid)         a supplier's latest check today
 *   priceUps(list)               every price that went up today ("1 price up", Ruth's Cost up rows)
 *
 * Used by: the shell's store (records a move once its write is sent), the demo's day (the moves before the
 * phone opened), Today's Clean-up · Done, Today's prices · Done and Done for today (Prices p4, Clean p2–p4).
 */
import { firstWord } from '../names.ts';
import { dayOf } from '../time.ts';
import type { UGX } from '../types.ts';
import { dueFor } from './prices.ts';
import type { PriceCheck, WriteName } from './source.ts';
import type { SourcingBooks } from './types.ts';

export interface PriceMoveRow { priceId: string; item: string; was: UGX; now: UGX }
/** A supplier's due prices checked: All same (pricesSame) or each Same / New price (pricesChecked). */
export interface PriceMove { kind: 'prices'; key: string; at: number; supplierId: string; same: boolean; rows: PriceMoveRow[] }
/** A clean-up move (Clean p2–p4 Done): "Merged · Kiseka Steel" · "16 prices · 2 asks" · eye "Denis’s app · Same item". */
export interface CleanMove { kind: 'clean'; key: string; at: number; title: string; sub: string; eye?: { who: string; word: string } }
export type DayMove = PriceMove | CleanMove;

const n0 = (n: UGX): string => Math.round(n).toLocaleString('en-US');
const nameOf = (b: SourcingBooks, id: string | null): string => (id && (b.team.find((m) => m.id === id) || b.agents.find((a) => a.id === id))?.name) || '';

/** The move `kind(args)` makes on `b` at `now`, worked out before the write changes the books. */
export function moveOf(b: SourcingBooks, now: number, kind: WriteName, args: unknown[]): DayMove | null {
  const s = (i: number): string => String(args[i] ?? '');
  const key = `${kind}:${args.map((x) => (typeof x === 'string' ? x : '')).join(':')}:${now}`;
  if (kind === 'pricesSame' || kind === 'pricesChecked') {
    const due = dueFor(b, now, s(0));
    const checks = kind === 'pricesChecked' ? (args[1] as PriceCheck[] || []) : due.map((r) => ({ priceId: r.id, price: null }));
    const rows = checks.map((c) => {
      const r = due.find((x) => x.id === c.priceId);
      return r ? { priceId: r.id, item: r.item, was: r.cost, now: c.price != null ? c.price : r.cost } : null;
    }).filter((x): x is PriceMoveRow => !!x);
    return rows.length ? { kind: 'prices', key, at: now, supplierId: s(0), same: kind === 'pricesSame', rows } : null;
  }
  if (kind === 'decidePrice' && args[1] === true) {
    const ids = args[0] as string[], said = b.said.filter((x) => ids.includes(x.id) && x.priceId && x.price != null);
    const rows = said.map((x) => ({ priceId: x.priceId as string, item: x.item, was: x.was ?? (x.price as number), now: x.price as number }));
    return rows.length ? { kind: 'prices', key, at: now, supplierId: said[0].supplierId, same: said.every((x) => x.kind === 'still'), rows } : null;
  }
  const fixer = (fixId: string | null): { who: string; word: string } | undefined => {
    const f = fixId ? b.fixes.find((x) => x.id === fixId) : null;
    const n = f ? firstWord(nameOf(b, f.by)) : '';
    return n ? { who: `${n}’s app`, word: '' } : undefined;
  };
  const item = (id: string) => b.items.find((p) => p.id === id);
  const sup = (id: string) => b.suppliers.find((x) => x.id === id);
  if (kind === 'merge') {
    const keep = sup(s(0)), fold = sup(s(1));
    if (!keep || !fold) return null;
    const prices = b.prices.filter((r) => r.supplierId === keep.id || r.supplierId === fold.id).length;
    const asks = b.asks.filter((a) => a.quotes.some((q) => q.supplierId === keep.id || q.supplierId === fold.id)).length;
    return { kind: 'clean', key, at: now, title: `Merged · ${keep.name}`, sub: `${prices} prices · ${asks} ${asks === 1 ? 'ask' : 'asks'}` };
  }
  if (kind === 'keepApart') {
    const x = sup(s(0)), y = sup(s(1));
    return x && y ? { kind: 'clean', key, at: now, title: `Different · ${x.name}`, sub: y.name } : null;
  }
  if (kind === 'sameItem' || kind === 'differentItems') {
    const keep = item(s(0)), other = item(s(1)), word = kind === 'sameItem' ? 'Same item' : 'Different';
    if (!keep || !other) return null;
    const eye = fixer(args[2] == null ? null : s(2));
    return { kind: 'clean', key, at: now, title: `${word} · ${keep.name}`, sub: kind === 'sameItem' ? '' : other.name, eye: eye && { ...eye, word } };
  }
  if (kind === 'applyFix') {
    const f = b.fixes.find((x) => x.id === s(0)), sp = f && sup(f.supplierId);
    if (!f || !sp) return null;
    const eye = fixer(f.id);
    return { kind: 'clean', key, at: now, title: `Applied · ${sp.name}`, sub: '', eye: eye && { ...eye, word: 'Applied' } };
  }
  if (kind === 'moveAisle') {
    const p = item(s(0));
    return p ? { kind: 'clean', key, at: now, title: `In ${s(1)} · ${p.name}`, sub: `${p.stock} on the shelf` } : null;
  }
  return null;
}

/** Today's moves, newest first. */
export function movesToday<T extends DayMove>(list: T[], now: number): T[] {
  const d = dayOf(now);
  return list.filter((m) => dayOf(m.at) === d).sort((x, y) => y.at - x.at);
}

/** What a supplier's check said, in one line. */
export function priceWord(m: PriceMove): string {
  const moved = m.rows.filter((r) => r.now !== r.was);
  if (moved.length) return `New price · ${moved.map((r) => `${r.item.split(/\s+/)[0]} ${n0(r.was)} → ${n0(r.now)}`).join(' · ')}`;
  if (m.rows.length === 1) return `Same · ${m.rows[0].item}`;
  return `${m.same ? 'All same' : 'Same'} · ${m.rows.length} prices`;
}

/** The one word of a check: "All same · 09:15" on Today's prices · Done. */
export function checkWord(m: PriceMove): string {
  return m.rows.some((r) => r.now !== r.was) ? 'New price' : m.same ? 'All same' : 'Same';
}

/** A supplier's latest check in these moves (newest first), or null. */
export function lastCheck(list: DayMove[], supplierId: string): PriceMove | null {
  return list.find((m): m is PriceMove => m.kind === 'prices' && m.supplierId === supplierId) || null;
}

/** Every price that went up in these moves (Ruth is pushed Cost up for each). */
export function priceUps(list: DayMove[]): PriceMoveRow[] {
  return list.flatMap((m) => (m.kind === 'prices' ? m.rows.filter((r) => r.now > r.was) : []));
}
