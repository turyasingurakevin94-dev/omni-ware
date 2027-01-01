/*
 * A supplier's pushes (docs/audit/supplier/handover.md §1; spec 04 §5): what each kind opens, and what its button
 * says. Pure, so the page (native.ts), the service worker (../sw.ts) and the test use the same rules.
 *
 *   data   { kind, ref?, id?, about? }   ref: the ask; id: the pickup, bill or payment; about: what a question was on
 *          says: the words that were on the button. Said now only if the answer still reads the same
 *   button yes · same · ready            answered from the notification, with the same 10 s of Undo
 *          open · fewer                  opens the app there; Fewer with the figure ready to type
 */
import { answerSay, askDrafts, askGo, hears, names, needsReady, priceDrafts, pricesGo, pricesSay, readyDraft, readyGo, readySay } from '../../../core/supplier/rules.ts';
import type { Params } from '../../../ui/stack.ts';
import type { Say, SupplierDay } from '../../../core/supplier/types.ts';

export interface PushData { kind?: string; ref?: string; id?: string; about?: string; answer?: string; says?: string }
export interface Opens { id: string; params?: Params }

const HOME: Opens = { id: 'today' };
type To = (d: PushData, day: SupplierDay | null) => Opens;
const pickup: To = (d, day) => (day && !day.pickup ? HOME : { id: 'today/pickup', params: d.answer === 'fewer' ? { typing: true } : {} });
const ask: To = (_d, day) => (day && !day.ask ? HOME : { id: 'today/ask' });
const bill = (id: string | undefined): Opens => (id ? { id: 'money/bill', params: { id: Number(id) } } : { id: 'money' });
const paid = (id: string | undefined): Opens => (id ? { id: 'money/paid', params: { id } } : { id: 'money' });

export const PUSHES: Record<string, To> = {
  'supplier.ask': ask,
  'supplier.ask.changed': ask,
  'supplier.pickup': pickup,
  'supplier.collected': pickup,
  'supplier.checked_in': pickup,
  'supplier.goes_back': () => HOME,
  'supplier.prices.ask': () => ({ id: 'prices' }),
  'supplier.item.ask': (d, day) => (d.ref && (!day || day.itemAsks.some((a) => a.ref === d.ref)) ? { id: 'prices/item', params: { ref: d.ref } } : { id: 'prices' }),
  'supplier.price.decided': () => ({ id: 'prices' }),
  'supplier.bill': (d) => bill(d.id),
  'supplier.paid': (d) => paid(d.id),
  'supplier.question.decided': (d, day) => (d.about === 'pickup' ? pickup(d, day) : d.about === 'payment' ? paid(d.id) : d.about === 'bill' ? bill(d.id) : { id: 'money' }),
};
export const pushRoute = (d: PushData, day: SupplierDay | null): Opens => (PUSHES[d.kind || ''] || (() => HOME))(d, day);

/** The buttons a notification draws: the quick answer first. The words come from the day, never from here. */
export const QUICK: Record<string, { answer: string; other: { id: string; label: string } }> = {
  'supplier.ask': { answer: 'yes', other: { id: 'open', label: 'Open' } },
  'supplier.prices.ask': { answer: 'same', other: { id: 'open', label: 'Open' } },
  'supplier.pickup': { answer: 'ready', other: { id: 'fewer', label: 'Fewer' } },
};

export interface PushAnswer { say: Say; words: string; who: string }
/** What the quick button says: the slide's own words and answer. null: not asked any more, or it changed since the push. */
export function pushAnswer(d: PushData, day: SupplierDay): PushAnswer | null {
  const a = quickAnswer(d, day);
  return a && (!d.says || a.words === d.says || a.words.startsWith(d.says + ' · ')) ? a : null;
}
function quickAnswer(d: PushData, day: SupplierDay): PushAnswer | null {
  const q = QUICK[d.kind || ''];
  if (!q || d.answer !== q.answer) return null;
  const with_ = (say: Say, words: string): PushAnswer => ({ say, words, who: names(hears(day, say)) });
  if (d.kind === 'supplier.ask') {
    const a = day.ask;
    if (!a || a.answered || (d.ref && a.ref !== d.ref)) return null;
    return with_(answerSay(a, askDrafts(a)), askGo(a, askDrafts(a)).words);
  }
  if (d.kind === 'supplier.prices.ask') {
    const a = day.priceAsk;
    return a && (!d.ref || a.ref === d.ref) ? with_(pricesSay(a, priceDrafts(a)), pricesGo(a, priceDrafts(a)).words) : null;
  }
  const p = day.pickup;
  return needsReady(p) && (!d.id || p.id === d.id) ? with_(readySay(p, readyDraft(p)), readyGo(p, readyDraft(p)).words) : null;
}

/** The push as an address carries it (`#push=supplier.ask&ref=…`), and back. */
export function pushHash(d: PushData): string {
  const q = new URLSearchParams();
  (['ref', 'id', 'about', 'answer'] as const).forEach((k) => { if (d[k]) q.set(k, d[k] as string); });
  return `#push=${encodeURIComponent(d.kind || '')}${q.size ? '&' + q : ''}`;
}
export function readPush(hashOrSearch: string): PushData | null {
  const q = new URLSearchParams(hashOrSearch.replace(/^[#?]/, '')), kind = q.get('push'), g = (k: string) => q.get(k) || undefined;
  return kind ? { kind, ref: g('ref'), id: g('id'), about: g('about'), answer: g('answer') } : null;
}
/** A notification's data, whatever carried it: plain words only. */
export function pushData(raw: unknown): PushData {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, out: PushData = {};
  (['kind', 'ref', 'id', 'about', 'answer', 'says'] as const).forEach((k) => { if (o[k] != null && typeof o[k] !== 'object') out[k] = String(o[k]); });
  return out;
}
