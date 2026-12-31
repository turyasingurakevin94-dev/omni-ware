/*
 * The capture area's own pure rules (BUILD.md: a rule only this area needs lives here). Nothing here
 * reads the clock or the books beyond what it is given; the shared ones stay in src/core/sourcing.
 *
 *   soldAsYouType(b, words)     the items we sell whose names hold every word typed (the last may be half typed)
 *   openAskFor(b, words)        the open ask these words would join (match.ts sameAsk: capture joins it)
 *   askName(words)              "pvc glue" → "PVC glue": the new ask's name, as the canvas writes it
 *   likeWhy(b, sid, words)      "sells PVC pipe": what a supplier on Who sells like it sells that is near the words
 *   weekBars(g, now)            Sun…Sat this week, each day's searches by Sales · Agent · Website
 *   missWho(b, m)               who made a search: their face and "Grace", "Peter · agent", "Website"
 *   missAskers(b, g)            the people (and the website) behind a group, with how many times each
 */
import { firstWord, initials } from '../../../core/names.ts';
import { sameAsk, tokens, near, type MissGroup } from '../../../core/sourcing/match.ts';
import { stageOf } from '../../../core/sourcing/rules.ts';
import { dayOf, weekday } from '../../../core/time.ts';
import type { Ask, Item, Miss, SourcingBooks, Tint } from '../../../core/sourcing/types.ts';

const DAY_MS = 86400000;

/** Word for word, as missGroups' "sold" (flow.md Job 3), with the last word allowed half typed. */
export function soldAsYouType(b: SourcingBooks, words: string, max = 3): Item[] {
  const tok = tokens(words);
  if (!tok.length) return [];
  const last = tok[tok.length - 1], whole = tok.slice(0, -1);
  // A name taught to an item (Same: "rawl plug 6" is Wall plug 6 mm) finds it, as the search in Sales does.
  const taught = new Set(b.names.filter((n) => tokens(n.word).join(' ') === tok.join(' ')).map((n) => n.productId));
  return b.items.filter((p) => {
    const pt = tokens(p.name);
    return taught.has(p.id) || whole.every((w) => pt.includes(w)) && pt.some((w) => w === last || (!/^\d/.test(last) && last.length >= 2 && w.startsWith(last)));
  }).sort((x, y) => y.stock - x.stock || x.name.localeCompare(y.name)).slice(0, max);
}

/** The item these words are already the name of (or a name taught to it): it needs no picking. */
export function itemNamed(b: SourcingBooks, words: string): Item | null {
  const w = tokens(words).join(' ');
  if (!w) return null;
  const taught = b.names.find((n) => tokens(n.word).join(' ') === w);
  return b.items.find((p) => tokens(p.name).join(' ') === w || !!taught && taught.productId === p.id) || null;
}

/** The open ask (not listed, not Not found) these words join; null: a new ask. */
export function openAskFor(b: SourcingBooks, words: string): Ask | null {
  if (tokens(words).length < 2) return null;
  return sameAsk(b.asks.filter((a) => !a.dropped && a.status !== 'listed' && stageOf(a) !== 'handed'), words);
}

const UNITS = new Set(['mm', 'cm', 'kg', 'ml', 'pc', 'pcs', 'in', 'ft', 'm', 'l', 'g', 'w', 'v']);
/** The name as typed, first letter up; a short word with no vowel (pvc, upvc is not) in capitals. */
export function askName(words: string): string {
  const w = words.trim().replace(/\s+/g, ' ').split(' ').map((x) => (x.length >= 2 && x.length <= 4 && /^[a-z]+$/i.test(x) && !/[aeiouy]/i.test(x) && !UNITS.has(x.toLowerCase()) ? x.toUpperCase() : x)).join(' ');
  return w ? w[0].toUpperCase() + w.slice(1) : '';
}

/** "sells Tile spacers 3 mm": the item of theirs nearest the words (by shared words), else the aisle most of theirs are in. */
export function likeWhy(b: SourcingBooks, sid: string, words: string): string {
  const want = tokens(words).filter((w) => !/^\d/.test(w) && w.length >= 3);
  const byItem = new Map(b.items.map((p) => [p.id, p]));
  let best: Item | null = null, hit = 0;
  const aisles: Record<string, number> = {};
  b.prices.filter((r) => r.supplierId === sid).forEach((r) => {
    const p = byItem.get(r.productId);
    if (!p) return;
    if (p.aisle) aisles[p.aisle] = (aisles[p.aisle] || 0) + 1;
    const h = want.filter((w) => tokens(p.name).some((x) => near(w, x))).length;
    if (h > hit) { hit = h; best = p; }
  });
  // Its kind, not its size: "sells PVC pipe" (Capture p4), not "PVC pipe 4 in".
  if (best) return `sells ${(best as Item).name.replace(/\s+\d[\d./]*\s*[a-z]{0,3}(\s.*)?$/i, '')}`;
  const top = Object.keys(aisles).sort((x, y) => aisles[y] - aisles[x])[0];
  // Nothing known of what they sell: no line at all. "a supplier" under 57 of 58 names said nothing (LINEUP So-1).
  return top ? `sells ${top.toLowerCase()}` : '';
}

export type MissKind = 'sales' | 'agent' | 'web';
const kindOf = (m: Miss): MissKind => (m.source === 'web' ? 'web' : m.source === 'agent' ? 'agent' : 'sales');

export interface Bar { day: string; today: boolean; sales: number; agent: number; web: number }
/** The week Sunday → Saturday the canvas draws (its last day is today's weekday when today is Saturday). */
export function weekBars(g: MissGroup, now: number): Bar[] {
  const d = new Date(dayOf(now) + 'T00:00:00Z'), sun = Date.parse(dayOf(now) + 'T00:00:00+03:00') - d.getUTCDay() * DAY_MS;
  return Array.from({ length: 7 }, (_, i) => {
    const from = sun + i * DAY_MS, to = from + DAY_MS;
    const here = g.misses.filter((m) => m.at >= from && m.at < to);
    const n = (k: MissKind) => here.filter((m) => kindOf(m) === k).length;
    return { day: weekday(from + 3600000), today: dayOf(from + 3600000) === dayOf(now), sales: n('sales'), agent: n('agent'), web: n('web') };
  });
}

export interface Who { key: string; kind: MissKind; name: string; word: string; initials: string; tint: Tint }
/** "Grace", "Peter · agent", "Website" and their face. */
export function missWho(b: SourcingBooks, m: Miss): Who {
  const k = kindOf(m);
  if (k === 'web') return { key: 'web', kind: k, name: 'The website', word: 'Website', initials: '', tint: 'n' };
  const p = k === 'agent' ? b.agents.find((x) => x.id === m.by) : b.team.find((x) => x.id === m.by);
  const name = p ? p.name : k === 'agent' ? 'An agent' : 'Sales';
  return { key: k + ':' + m.by, kind: k, name, word: k === 'agent' ? `${firstWord(name)} · agent` : firstWord(name), initials: p ? p.initials : initials(name), tint: p ? p.tint : 'n' };
}

/** Each asker behind a group (first to search first) and how many times they searched. */
export function missAskers(b: SourcingBooks, g: MissGroup): (Who & { n: number })[] {
  const out: (Who & { n: number })[] = [];
  g.misses.slice().sort((x, y) => x.at - y.at).forEach((m) => {
    const w = missWho(b, m), had = out.find((x) => x.key === w.key);
    if (had) had.n++; else out.push({ ...w, n: 1 });
  });
  return out;
}
