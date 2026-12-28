/*
 * Matching words to items and suppliers, for Sourcing (docs/spec/04-screens-sourcing-data.md §4c).
 * Ported from the old sourcing.html, each with its line; nothing here reads the clock or the books
 * beyond what it is given.
 *
 *   tokens(t) · near(a, b) · sameWords(a, b)      words of a name; one letter off; two searches that are one
 *   missGroups(b, now)                            the searches that found nothing, grouped (smWants)
 *   missShown(g)                                  a group worth a Needs-you row (smShown)
 *   closestItem(b, words)                         what we sell that comes closest (smClosest)
 *   itemPairs(b)                                  two items that may be one (itPairs)
 *   wrongAisle(b, item)                           an item filed away from where its kind lives (itAisle)
 *   supplierPairs(b)                              two suppliers that may be one (dTwins), the one to keep first
 *   sellsLike(name, b)                            who sells it or something like it (askSupDefaults' ranking, simplified)
 */
import type { Item, Miss, SourcingBooks, Supplier } from './types.ts';

const DAY_MS = 86400000;

/** sourcing.html:3343 smTokens: lower case, units joined to their number, small words out. */
export function tokens(t: string): string[] {
  return String(t || '').toLowerCase().replace(/[^a-z0-9.\s]/g, ' ').split(/\s+/).filter(Boolean)
    .map((w) => w.replace(/^(\d+(?:\.\d+)?)(mm|cm|m|ml|l|kg|g|in|inch|w|v|pc|pcs)$/, '$1'))
    .filter((w) => !/^(the|a|an|of|for|and|with|in|to)$/.test(w));
}

/** sourcing.html:3347 smNear: the same word, or one letter off (words of 4+ letters, no digits). */
export function near(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 1 || /\d/.test(a) || /\d/.test(b)) return false;
  let i = 0, j = 0, miss = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++miss > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return miss + (a.length - i) + (b.length - j) <= 1;
}

/** sourcing.html:3358 smSame: two searches for one thing (the same numbers, half the words shared). */
export function sameWords(a: string, b: string): boolean {
  const ta = tokens(a), tb = tokens(b);
  if (ta.join('') === tb.join('')) return true;
  const na = ta.filter((w) => /^\d/.test(w)).sort().join(' '), nb = tb.filter((w) => /^\d/.test(w)).sort().join(' ');
  if (na !== nb) return false;
  const shared = ta.filter((w) => tb.some((x) => near(w, x))).length;
  return shared >= 2 && shared / new Set(ta.concat(tb)).size >= 0.5;
}

export interface MissGroup {
  /** The words most searched ("rawl plug 6"), as typed. */
  label: string;
  key: string;
  misses: Miss[];
  norms: string[];
  /** Searches in the last 7 days, and how many people made them. */
  n7: number;
  people7: number;
  muted: boolean;
  taught: boolean;
  /** An item we sell whose name has every word: the search finds it already. */
  sold: Item | null;
  last: number;
}

const who = (m: Miss): string => (m.source === 'web' ? 'web' : m.source === 'agent' ? 'a:' + m.by : 'u:' + m.by);

/** sourcing.html:3373 smWants: the misses grouped by what they meant, newest first. */
export function missGroups(b: SourcingBooks, now: number): MissGroup[] {
  const list = b.misses.slice().sort((x, y) => y.at - x.at);
  const groups: { misses: Miss[]; norms: string[] }[] = [];
  list.forEach((m) => {
    const g = groups.find((x) => x.norms.some((n) => sameWords(n, m.norm)));
    if (g) { g.misses.push(m); if (!g.norms.includes(m.norm)) g.norms.push(m.norm); } else groups.push({ misses: [m], norms: [m.norm] });
  });
  const taught = new Set(b.names.map((n) => n.word));
  return groups.map((g) => {
    const count: Record<string, number> = {};
    g.misses.forEach((m) => { count[m.norm] = (count[m.norm] || 0) + 1; });
    const top = Object.keys(count).sort((x, y) => count[y] - count[x] || x.length - y.length)[0];
    const typed = g.misses.find((m) => m.norm === top);
    const recent = g.misses.filter((m) => m.at >= now - 7 * DAY_MS);
    const mute = b.mutes.filter((x) => x.words.some((w) => g.norms.includes(w))).sort((x, y) => y.at - x.at)[0];
    const afterMute = mute ? g.misses.filter((m) => m.at > mute.at).length : 0;
    const tok = tokens(top), nums = tok.filter((w) => /^\d/.test(w));
    // Word for word (flow.md Job 3): sourcing.html:3386 let one letter off count (smNear), which hid
    // "rawl plug 6" as sold because "rawl" is one letter from "wall" (spec §7 Q6).
    const sold = b.items.find((p) => { const pt = tokens(p.name); return tok.every((w) => pt.includes(w)) && nums.every((n) => pt.includes(n)); }) || null;
    return {
      key: top, label: typed ? typed.words : top, misses: g.misses, norms: g.norms, n7: recent.length,
      people7: new Set(recent.map(who)).size, muted: !!mute && afterMute < 10, taught: g.norms.every((n) => taught.has(n)), sold, last: g.misses[0].at,
    };
  });
}

/** sourcing.html:3392 smShown: not set aside, not taught, not sold already, and searched 3 times or by 2 people this week. */
export const missShown = (g: MissGroup): boolean => !g.muted && !g.taught && !g.sold && (g.n7 >= 3 || g.people7 >= 2);

/** sourcing.html:3394 smClosest: most words in common, the same numbers first; null when nothing comes close. */
export function closestItem(b: SourcingBooks, words: string): Item | null {
  const tok = tokens(words), nums = tok.filter((x) => /^\d/.test(x));
  const scored = b.items.map((p) => {
    const pt = tokens(p.name);
    const sh = tok.filter((x) => pt.some((y) => near(x, y))).length;
    return { p, s: sh * 2 + (nums.length && nums.every((x) => pt.includes(x)) ? 1 : 0) - (pt.some((y) => /^\d/.test(y)) && !nums.some((x) => pt.includes(x)) ? 0.5 : 0) };
  }).filter((x) => x.s >= 2).sort((x, y) => y.s - x.s);
  return scored.length ? scored[0].p : null;
}

/* ---- two items that may be one (sourcing.html:3668–3720) ---- */
const itTokens = (name: string): string[] => tokens(String(name || '').replace(/\bm(\d+(?:\.\d+)?)\b/gi, '$1'));
interface Words { p: Item; words: string[]; nums: string }
function itSame(x: Words, y: Words): boolean {
  const [sh, lo] = x.words.length <= y.words.length ? [x.words, y.words] : [y.words, x.words];
  if (!sh.length || lo.length - sh.length > 3) return false;
  if (sh.length < 2 && !(x.nums && sh[0].length >= 5)) return false;
  return sh.every((w) => lo.some((v) => v === w || near(w, v) || (w.length >= 4 && v.startsWith(w))));
}

export interface ItemPair { a: Item; b: Item; /** The Buyer's flag, when Denis sent it. */ fixId: string | null; by: string | null; note: string }

/** sourcing.html:3686 itPairs: the Buyer's flags first, then pairs whose words and sizes match; never a pair judged already. */
export function itemPairs(b: SourcingBooks): ItemPair[] {
  const judged = new Set(b.twins.map((x) => x.a + '|' + x.b));
  const byId = new Map(b.items.map((p) => [p.id, p]));
  const out = new Map<string, ItemPair>();
  const weight = (p: Item) => (p.stock > 0 ? 1e6 : 0) + b.prices.filter((r) => r.productId === p.id).length;
  const add = (pa: Item | undefined, pb: Item | undefined, flag: Partial<ItemPair> | null) => {
    if (!pa || !pb || pa.id === pb.id) return;
    const [a, c] = pa.id < pb.id ? [pa, pb] : [pb, pa], k = a.id + '|' + c.id;
    if (judged.has(k)) return;
    // `a` is the one kept: the item the shop already works with (on the shelf, then on the price list).
    const w = weight(c) > weight(a) ? [c, a] : [a, c], x = out.get(k) || { a: w[0], b: w[1], fixId: null, by: null, note: '' };
    if (flag) Object.assign(x, flag);
    out.set(k, x);
  };
  b.fixes.forEach((h) => h.fixes.filter((f) => f.field === 'same').forEach((f) => add(byId.get(String(f.productId)), byId.get(String(f.otherId)), { fixId: h.id, by: h.by, note: f.note || '' })));
  const groups: Record<string, Words[]> = {};
  b.items.forEach((p) => {
    const t = itTokens(p.name), nums = t.filter((w) => /^\d/.test(w)).sort().join(' '), words = t.filter((w) => !/^\d/.test(w));
    if (words.length) (groups[nums] = groups[nums] || []).push({ p, words, nums });
  });
  Object.values(groups).forEach((list) => {
    if (list.length > 600) return;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (itSame(list[i], list[j])) add(list[i].p, list[j].p, null);
  });
  return [...out.values()].sort((m, n) => (n.fixId ? 1 : 0) - (m.fixId ? 1 : 0) || (n.a.stock + n.b.stock) - (m.a.stock + m.b.stock) || m.a.name.localeCompare(n.a.name));
}

/** sourcing.html:3711 IT_PLAIN: words that say nothing about what kind of item it is. */
const PLAIN = new Set(['white', 'black', 'grey', 'gray', 'silver', 'brown', 'blue', 'green', 'steel', 'metal', 'heavy', 'light', 'small', 'large', 'medium', 'inch', 'size', 'type', 'with', 'pack', 'piece', 'pieces', 'normal', 'plain']);
const kin = (name: string): string[] => itTokens(name).filter((w) => !/^\d/.test(w) && w.length >= 4 && !PLAIN.has(w));

/**
 * sourcing.html:3713 itAisle: wrong when 4 or more items like it have an aisle, 60% of them one aisle,
 * and this one is elsewhere (with at most one like it here). "12 of 14 like it are in Fixings".
 */
export function wrongAisle(b: SourcingBooks, p: Item): { to: string; n: number; total: number } | null {
  const words = kin(p.name);
  if (!words.length) return null;
  const n: Record<string, number> = {}, cur = p.aisle.trim().toLowerCase();
  let total = 0;
  b.items.forEach((q) => {
    if (q.id === p.id || !q.aisle.trim()) return;
    if (!kin(q.name).some((w) => words.some((v) => v === w || near(v, w)))) return;
    n[q.aisle] = (n[q.aisle] || 0) + 1; total++;
  });
  if (total < 4) return null;
  const top = Object.keys(n).sort((x, y) => n[y] - n[x])[0];
  if (!top || top.toLowerCase() === cur || n[top] / total < 0.6) return null;
  const here = Object.keys(n).filter((k) => k.toLowerCase() === cur).reduce((a, k) => a + n[k], 0);
  return here > 1 ? null : { to: top, n: n[top], total };
}

/* ---- two suppliers that may be one (sourcing.html:6560–6625) ---- */
/** sourcing.html:6582 dSupKey (with 6522 dStem): "Kiseka Steels" and "Kiseka Steel" are one key. */
const supKey = (name: string): string => String(name || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
  .filter(Boolean).map((w) => (w.length > 3 ? w.replace(/(es|s)$/, '') : w)).join(' ');
/** sourcing.html:6583 dPhones: the number's last nine digits (0772 318 400 and 256772318400 are one). */
const phones = (s: Supplier): string[] => [s.phone].map((p) => p.replace(/\D/g, '').slice(-9)).filter((p) => p.length === 9);

export interface SupplierPair { keep: Supplier; fold: Supplier; why: ('same name' | 'names match' | 'same phone')[]; keepPrices: number; foldPrices: number }

/** sourcing.html:6615 dTwins: the same name or the same phone, not kept apart; the busier one kept (dKeepOrder: prices here). */
export function supplierPairs(b: SourcingBooks): SupplierPair[] {
  const count = (id: string) => b.prices.filter((p) => p.supplierId === id).length;
  const apart = (x: string, y: string) => b.keptApart.some(([p, q]) => (p === x && q === y) || (p === y && q === x));
  const out: SupplierPair[] = [];
  const s = b.suppliers;
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
    const why: SupplierPair['why'] = [];
    const ka = supKey(s[i].name), kb = supKey(s[j].name);
    if (ka && ka === kb) why.push(s[i].name.trim().toLowerCase() === s[j].name.trim().toLowerCase() ? 'same name' : 'names match');
    if (phones(s[i]).some((p) => phones(s[j]).includes(p))) why.push('same phone');
    if (!why.length || apart(s[i].id, s[j].id)) continue;
    const ci = count(s[i].id), cj = count(s[j].id);
    const [keep, fold] = ci !== cj ? (ci > cj ? [s[i], s[j]] : [s[j], s[i]]) : s[i].id <= s[j].id ? [s[i], s[j]] : [s[j], s[i]];
    out.push({ keep, fold, why, keepPrices: count(keep.id), foldPrices: count(fold.id) });
  }
  return out;
}

/**
 * Who sells it or something like it, best first (the Ask pill's supplier): suppliers pricing items
 * that share a word with it, then those pricing items in the aisle of the closest item. sourcing.html:2780
 * askSupDefaults ranks by more (the market run, past asks); this is its core, written once here.
 */
export function sellsLike(name: string, b: SourcingBooks, aisle: string | null = null): string[] {
  const want = tokens(name).filter((w) => !/^\d/.test(w) && w.length >= 3);
  const byItem = new Map(b.items.map((p) => [p.id, p]));
  const close = aisle || closestItem(b, name)?.aisle || '';
  const score = new Map<string, number>();
  b.prices.forEach((r) => {
    const p = byItem.get(r.productId);
    if (!p) return;
    const words = tokens(p.name);
    const hit = want.filter((w) => words.some((x) => near(w, x))).length;
    const s = hit * 2 + (close && p.aisle === close ? 1 : 0);
    if (s > 0) score.set(r.supplierId, Math.max(score.get(r.supplierId) || 0, s));
  });
  return [...score.entries()].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([id]) => id);
}

/**
 * sourcing.html:1138 findLeadByText: a new ask joins an open one when 60% of its words are in that
 * ask's name ("plug" in "plugs"). The open one with the most words wins. Two rules the old one lacked:
 * a word inside another counts from 3 letters ("rawl plug" joined "Crane filler 20 L", for the "l" of 20 L),
 * and two sizes are never one ask ("butterfly hinge 3 in" is not the 4 in).
 */
export function sameAsk<T extends { name: string }>(open: T[], words: string): T | null {
  const size = (w: string) => /^\d/.test(w);
  const want = tokens(words), nums = want.filter(size), names = want.filter((w) => !size(w));
  if (!names.length) return null;
  const like = (x: string, y: string) => near(x, y) || (Math.min(x.length, y.length) >= 3 && (x.includes(y) || y.includes(x)));
  const scored = open.map((a) => {
    const hay = tokens(a.name), theirs = hay.filter(size);
    if (nums.length && theirs.length && !nums.every((n) => theirs.includes(n))) return { a, hit: 0 };
    return { a, hit: names.filter((t) => hay.some((h) => !size(h) && like(h, t))).length / names.length };
  }).filter((x) => x.hit >= 0.6).sort((x, y) => y.hit - x.hit);
  return scored.length ? scored[0].a : null;
}
