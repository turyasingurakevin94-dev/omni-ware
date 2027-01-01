/*
 * The Shelf's words for an item, and the small pieces its screens share:
 *
 *   unitWord, shortName, whenSaid      "cartons"; "Iron sheet G28"; "today 10:30", "Thu 16:10"
 *   movedWords, minus                  one row of what moved ("Order #0552 · Kato", "packed · Sat 17 Oct"); "−40"
 *   NoSignal                           the amber strip "No signal · 2 not sent yet · Try again"
 *   Undo                               "Undo 9 s" while a send waits its 10 s
 *
 * No money anywhere.
 */
import { buyerName } from '../shell/who.ts';
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { firstWord, unitsOf } from '../../../core/names.ts';
import { clock, dayLabel, dayOf, weekday } from '../../../core/time.ts';
import type { Ms } from '../../../core/types.ts';
import type { Moved as Row } from '../../../core/store/shelf.ts';
import { Icon } from '../../../ui/icons.tsx';
import { books, flush, held, kept, online, undoHeld } from '../shell/store.ts';
import './parts.css';

const UNIT: Record<string, [string, string]> = { pc: ['piece', 'pieces'], ctn: ['carton', 'cartons'], bag: ['bag', 'bags'], tin: ['tin', 'tins'], box: ['box', 'boxes'], pair: ['pair', 'pairs'], kg: ['kg', 'kg'], bundle: ['bundle', 'bundles'] };
/** "piece", "cartons". */
export const unitWord = (u: string, n = 1): string => (UNIT[u] ? UNIT[u][n === 1 ? 0 : 1] : unitsOf(n, u));
/** "Iron sheet G28 · 3m" → "Iron sheet G28"; "Wheelbarrow, heavy duty" → "Wheelbarrow". */
export const shortName = (name: string): string => name.split(' · ')[0].split(', ')[0];
/** "today 10:30", "Thu 15 Oct", "Thu 16:10" (this week). */
export function whenSaid(at: Ms, now: Ms, time = true): string {
  if (dayOf(at) === dayOf(now)) return `today ${clock(at)}`;
  return now - at < 6 * 864e5 && time ? `${weekday(at)} ${clock(at)}` : dayLabel(at);
}

const ago = (at: Ms, now: Ms): string => (now - at < 3600e3 ? 'just now' : whenSaid(at, now));
export const minus = (n: number): string => (n < 0 ? `−${-n}` : n > 0 ? `+${n}` : '0');

/** One row's words: what, and when (WORD-09: "Order #0552 · Kato"). */
export function movedWords(r: Row, now: Ms, ruth: string): [string, string] {
  const when = whenSaid(r.at, now);
  switch (r.kind) {
    case 'out': return [r.note, `out · ${when}`];
    case 'packed': { const [o, w, bay] = r.note.split(' · '); return [`${o} · ${w}`, `packed · ${dayLabel(r.at)}${bay ? ' · ' + bay : ''}`]; }
    case 'in': return [r.note, `in · ${dayLabel(r.at)}`];
    case 'count': {
      const aisle = /^Aisle (\w)/.exec(r.note);
      const asked = r.asked != null ? `blind · ${clock(r.asked)} · ` : '';
      return aisle ? [`Counted · aisle ${aisle[1]} · ${firstWord(r.who)}`, `${ruth} accepted · ${whenSaid(r.at, now)}`]
        : [`Counted · ${firstWord(r.who)} · ${ruth} accepted`, `${asked}${ago(r.at, now)}`];
    }
    case 'writeoff': return [`Written off · ${r.note} · ${ruth}`, `${ago(r.at, now)} · you reported ${r.asked != null ? clock(r.asked) : ''}`];
    case 'kept': return [`Report · kept on the shelf · ${ruth}`, `${ago(r.at, now)} · you reported ${r.asked != null ? clock(r.asked) : ''}`];
    // The answer's first part and when (SH32): "next trip" is the banner's, it already says it.
    case 'ask': return [`Asked for more · ${buyerName()}`, `${r.note ? r.note.split(' · ')[0] : 'Sent'} · ${ago(r.at, now)}`];
    default: return [r.note, when];
  }
}


/** Nothing while the phone has signal and nothing waits. */
export function NoSignal(): JSX.Element | null {
  const b = books.value, off = !online.value, n = kept.value.filter((k) => k.state !== 'refused').length;
  if (!off && !n) return null;
  return (
    <div role="status" class="sh-nosig">
      <Icon name="offline" size={20} stroke={2.2} />
      <span>{off ? 'No signal' : 'Not sent yet'}{n > 0 ? <>{' · '}<span class="mono">{n}</span>{off ? ' not sent yet' : ' waiting'}</> : b ? <>{' · saved '}<span class="mono">{clock(b.at)}</span></> : null}</span>
      <button type="button" onClick={() => { void flush(); }}>Try again</button>
    </div>
  );
}

/** While a send waits its 10 s: it takes it back. */
export function Undo(p: { class?: string; icon?: boolean }): JSX.Element | null {
  const h = held.value, [, tick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t); }, []);
  if (!h) return null;
  return <button type="button" class={p.class || 'sh-undo'} onClick={undoHeld}>{p.icon && <Icon name="undo" size={18} stroke={2.2} />}Undo <span class="mono">{`${Math.max(1, Math.ceil((h.until - Date.now()) / 1000))}s`}</span></button>;
}
