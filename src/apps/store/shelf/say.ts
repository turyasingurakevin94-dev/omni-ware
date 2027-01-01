/*
 * What the Shelf says of an item, once: the same words on its tile, in the search and on its own page.
 *
 *   faceOf(b, it, at)   the figure, or the word in its place ("Count it", "Counted", "~11:30"), and its pill
 *   subOf(b, it, at)    the line under its name on its own page
 *   newsOf(b, it, at)   what the Manager or the Buyer decided about it in the last two hours
 *   lastOf(b, it, at)   the last thing that moved it
 *
 * Blind (spec §4.5): an item due for a count never shows its figure; one counted and waiting with the Manager that
 * was due shows "Counted", so a colleague cannot read it off either.
 */
import { counted, firstWord, orderNo, unitsOf } from '../../../core/names.ts';
import { clock, dayLabel, dayOf } from '../../../core/time.ts';
import { countStale, daysSince, recountAsked, recountOf, waitingWith } from '../../../core/store/counts.ts';
import { askedFor, shortFor } from '../../../core/store/restock.ts';
import { dueNow, lastDecided, lookOf, moved, onShelf, openReports, orderIn, packedFor, weekOut } from '../../../core/store/shelf.ts';
import type { ShelfItem, YardBooks } from '../../../core/store/types.ts';
import { buyerName, managerName } from '../shell/who.ts';
import { foundFor } from './found.ts';
import { movedWords, whenSaid } from './parts.tsx';

export type Tone = 'out' | 'low' | 'info';
export interface ItemFace { n: number | null; word: string; pill: { tone: Tone; text: string } | null }

export function faceOf(b: YardBooks, it: ShelfItem, at: number): ItemFace {
  const n = onShelf(b, it.key), look = lookOf(b, it, at);
  if (dueNow(b, it, at)) return { n: null, word: 'Count it', pill: { tone: 'info', text: 'Count due' } };
  if (waitingWith(b, it.key)) return { n: countStale(it, at) ? null : n, word: 'Counted', pill: { tone: 'info', text: `With ${managerName()}` } };
  if (foundFor(it.key)) return { n, word: '', pill: { tone: 'low', text: 'To report' } };
  if (look === 'reported') return { n, word: '', pill: { tone: 'info', text: `With ${managerName()}` } };
  const inn = orderIn(b, it.key)[0];
  if (n <= 0 && inn) {
    const today = inn.due != null && dayOf(inn.due) === dayOf(at);
    return { n: null, word: today ? `~${clock(inn.due as number)}` : 'Order in', pill: { tone: 'info', text: today ? 'Coming today' : 'On its way' } };
  }
  if (look === 'out') return { n, word: '', pill: { tone: 'out', text: 'Out' } };
  if (look === 'short') return { n, word: '', pill: { tone: n > 0 ? 'low' : 'out', text: n > 0 ? 'Not enough' : 'Out' } };
  return { n, word: '', pill: look === 'low' ? { tone: 'low', text: 'Low' } : null };
}

const name = (s: string): string => s.trim() || 'Walk-in';

/** "Kato wants 2 · #0552": the first order short of it. */
export function wantedBy(b: YardBooks, it: ShelfItem): string | null {
  const ids = shortFor(b, it.key, onShelf(b, it.key)), o = ids.length ? b.orders.find((x) => x.id === ids[0]) : null;
  if (!o) return null;
  const q = o.lines.filter((l) => l.key === it.key && !l.dropped).reduce((s, l) => s + l.qty, 0);
  return `${firstWord(name(o.client.name))} wants ${q} · ${orderNo(o.id)}${ids.length > 1 ? ` · ${counted(ids.length, 'order')}` : ''}`;
}

/** "about 8 go out a week", or ''. */
export function weekWords(b: YardBooks, it: ShelfItem, at: number): string {
  const w = Math.round(weekOut(b, it.key, at));
  return w >= 1 ? `about ${w} ${w === 1 ? 'goes' : 'go'} out a week` : '';
}

/** The ask for more that still stands: sent, or said yes to and not here yet. */
export function asked(b: YardBooks, it: ShelfItem): { text: string; qty: string } | null {
  const a = askedFor(b, it.key);
  if (!a || (a.status !== 'sent' && a.status !== 'accepted')) return null;
  // Once goods came after the answer, "on the next trip" is no longer true (LINEUP F1-5).
  if (a.status === 'accepted' && b.log.some((r) => r.key === it.key && r.delta > 0 && r.at > (a.decidedAt ?? a.createdAt))) return null;
  const q = Number(a.payload.qty) || 0, ans = String(a.payload.answer || '').split(' · ').pop();
  return { text: a.status === 'sent' ? `${buyerName()} is asked` : `${buyerName()} has it${ans ? ` · ${ans}` : ''}`, qty: q ? `about ${q} ${unitsOf(q, String(a.payload.unit || it.unit))}` : '' };
}

const countedWhen = (it: ShelfItem, at: number): string => {
  if (it.countedAt == null) return 'never counted';
  const d = daysSince(it.countedAt, at);
  return d <= 0 ? 'counted today' : d <= 21 ? `counted ${counted(d, 'day')} ago` : `last counted ${dayLabel(it.countedAt)}`;
};

export function subOf(b: YardBooks, it: ShelfItem, at: number): string {
  const n = onShelf(b, it.key), r = openReports(b, it.key)[0], inn = orderIn(b, it.key)[0];
  if (waitingWith(b, it.key)) return `${managerName()} is checking the count`;
  if (recountAsked(it, b.counts)) { const c = recountOf(b, it.key); return `${managerName()} asked again${c ? ` · counted ${whenSaid(c.createdAt, at)}` : ''}`; }
  if (dueNow(b, it, at)) return countedWhen(it, at);
  if (r) return `${r.qty} ${r.why} · ${managerName()} decides`;
  if (n <= 0 && inn) return `${inn.qty} ${unitsOf(inn.qty, inn.unit)} for ${name(inn.order.client.name)} · ${orderNo(inn.order.id)}`;
  const a = asked(b, it), look = lookOf(b, it, at);
  if (a && (look === 'out' || look === 'low' || look === 'short')) return `${a.text}${a.qty ? ` · ${a.qty}` : ''}`;
  const w = wantedBy(b, it);
  if (w) return w;
  if (n <= 0) return weekWords(b, it, at) || 'none on the shelf';
  const last = newsOf(b, it, at);
  if (last && last.kind === 'count' && last.was !== n) return `on the shelf · it said ${last.was} before`;
  return `on the shelf · ${countedWhen(it, at)}`;
}

const RECENT = 2 * 3600e3;
export interface News { id: string; kind: 'count' | 'off' | 'kept' | 'more'; text: string; was: number }

export function newsOf(b: YardBooks, it: ShelfItem, at: number): News | null {
  const c = lastDecided(b, it.key), fresh = (t: number | null): boolean => t != null && at - t < RECENT;
  if (c && c.count.status === 'accepted' && c.count.countedBy === b.me.userId && fresh(c.count.decidedAt)) return { id: c.count.id, kind: 'count', text: `${managerName()} took your count`, was: c.line.system };
  const r = b.reports.filter((x) => x.key === it.key && fresh(x.decidedAt)).sort((x, y) => (y.decidedAt || 0) - (x.decidedAt || 0))[0];
  if (r) return { id: r.id, kind: r.status === 'written_off' ? 'off' : 'kept', was: 0, text: r.status === 'written_off' ? `${managerName()} took the ${r.qty} ${r.note || r.why} off the shelf` : `${managerName()} kept the ${r.qty} · put them back` };
  const a = askedFor(b, it.key);
  if (a && a.status === 'accepted' && fresh(a.decidedAt) && asked(b, it)) return { id: a.id, kind: 'more', was: 0, text: `${buyerName()}: ${String(a.payload.answer || 'on the list to buy')}` };
  return null;
}

export function lastOf(b: YardBooks, it: ShelfItem, at: number): string | null {
  const p = packedFor(b, it.key)[0];
  if (p) return `${p.qty} packed for ${firstWord(name(p.order.client.name))}${p.order.pickingDoneAt ? ` · ${whenSaid(p.order.pickingDoneAt, at).replace('today ', '')}` : ` · ${orderNo(p.order.id)}`}`;
  const m = moved(b, it.key, at)[0];
  return m ? `${movedWords(m, at, managerName())[0]} · ${whenSaid(m.at, at).replace('today ', '')}` : null;
}
