/*
 * The Supplier app's rules, pure: what an answer says and comes to, who hears it, how long they have waited, and the
 * days to pay day. Screens never work a figure or a word out again. Words: docs/canvas/supplier-agent/tools/parts.py
 * says(), docs/audit/supplier/handover.md §2.
 */
import { money, paidShares } from '../money.ts';
import { unitsOf } from '../names.ts';
import { clock, daysApart } from '../time.ts';
import type { About, Ask, AskLine, Bill, Job, Payment, Pickup, Price, PriceAsk, PriceSaid, Say, SupplierDay, Waiting, Who, Why } from './types.ts';

/* ---- time ---- */
export const ms = (iso: string): number => Date.parse(iso);
/** "09:17". */
export const hm = (iso: string): string => clock(ms(iso)).padStart(5, '0');
export const minsSince = (iso: string, now: number): number => Math.max(0, Math.floor((now - ms(iso)) / 60000));
/** Past this many minutes the clock on an ask turns solid. */
export const SLOW_MIN = 20;
/** "24 Oct", from "Sat 24 Oct". */
export const shortDay = (label: string): string => label.replace(/^\S+ /, '');
/** To pay day: "in 7 days", "today", "late 3 days". */
export function dueIn(day: string, today: string): { words: string; late: boolean } {
  const n = daysApart(today, day), d = Math.abs(n) === 1 ? 'day' : 'days';
  return n === 0 ? { words: 'today', late: false } : n > 0 ? { words: `in ${n} ${d}`, late: false } : { words: `late ${-n} ${d}`, late: true };
}
/** How old a price is: "today", "10 days". */
export function ageWord(day: string, today: string): string {
  const n = Math.max(0, daysApart(day, today));
  return n === 0 ? 'today' : `${n} ${n === 1 ? 'day' : 'days'}`;
}

/** "Mukasa Hardware" → "Mukasa": who owes them, in one word. */
export const shopShort = (name: string): string => name.trim().split(/\s+/)[0] || 'The shop';
/** What the shop still has to pay them (Kevin, 1 Jan 2027: not "Telagon owes you"): "Telagon’s Balance". */
export const balanceOf = (shop: string): string => { const n = shopShort(shop); return `${n}${/s$/i.test(n) ? '’' : '’s'} Balance`; };

/** Their own number, as every screen shows it: "+256 7•• ••• •18". One already hidden stays as it is. */
export function maskPhone(p: string): string {
  if (p.includes('•')) return p;
  const n = p.replace(/\D/g, '').replace(/^(?:256|0)?(\d{9})$/, '$1');
  return n.length === 9 ? `+256 ${n[0]}•• ••• •${n.slice(-2)}` : p;
}

/* ---- a line and its answer ---- */
/** What they have set on a line. price null: rubbed out. */
export interface Draft { have: number; price: number | null; out: boolean }
export type Drafts = Record<string, Draft>;
export type Word = 'Yes' | 'Same' | 'Have it' | 'New price' | 'Price' | 'Short' | 'Out';

/** Every line starts at Yes; answered already (Change), at what was said. */
export function askDrafts(ask: Ask): Drafts {
  const said = new Map((ask.answered ? ask.answered.lines : []).map((l) => [l.itemId, l]));
  return Object.fromEntries(ask.lines.map((l) => {
    const a = said.get(l.item.id);
    return [l.item.id, a ? { have: a.have || l.qty, price: a.price, out: a.have === 0 } : { have: l.qty, price: l.price, out: false }];
  }));
}
/** The word a line stands at. Nothing left of it is Out; fewer is Short, at a new price too: the slide says both. */
export function wordOf(l: { qty: number; price: number }, d: Draft, still: 'Yes' | 'Same' = 'Yes'): Word {
  if (d.out || d.have === 0) return 'Out';
  if (d.have < l.qty) return 'Short';
  return d.price !== l.price ? 'New price' : still;
}

/** The slide's words, counted by answer: "Yes · all 2", "1 Yes · 1 New price", "All same · 3". */
export function says(words: string[]): string {
  const n = new Map<string, number>();
  words.forEach((w) => n.set(w, (n.get(w) || 0) + 1));
  const ps = [...n];
  if (ps.length !== 1) return ps.map(([w, c]) => `${c} ${w}`).join(' · ');
  const [w, c] = ps[0];
  return w === 'Same' ? `All same · ${c}` : c > 1 ? `${w} · all ${c}` : w;
}

/** What a slide can do now: go with these words, or not yet, with why. */
export interface Go { words: string; ok: boolean }
const go = (words: string): Go => ({ words, ok: true }), wait = (words: string): Go => ({ words, ok: false });

/* ---- an ask ---- */
const draftOf = (l: AskLine, d: Drafts): Draft => d[l.item.id] || { have: l.qty, price: l.price, out: false };
export const askWords = (ask: Ask, d: Drafts): Word[] => ask.lines.map((l) => wordOf(l, draftOf(l, d)));
/** Answered, and set to the same again: sending it would only tell the Buyer twice. */
function saidAlready(ask: Ask, d: Drafts): boolean {
  const said = new Map((ask.answered ? ask.answered.lines : []).map((l) => [l.itemId, l]));
  return !!ask.answered && ask.lines.every((l) => {
    const x = draftOf(l, d), was = said.get(l.item.id), have = x.out ? 0 : x.have;
    return !!was && was.have === have && (have === 0 || was.price === x.price);
  });
}
export function askGo(ask: Ask, d: Drafts): Go {
  if (ask.lines.some((l) => { const x = draftOf(l, d); return !x.out && x.have > 0 && !x.price; })) return wait('Type the price');
  if (saidAlready(ask, d)) return wait('Nothing changed');
  const ws = askWords(ask, d);
  if (ask.lines.length !== 1) {
    // Past 34 letters the slide would cut it: then Short alone, and the lines above say the price.
    const both = says(ws.map((w, i) => (w === 'Short' && draftOf(ask.lines[i], d).price !== ask.lines[i].price ? 'Short + new price' : w)));
    return go(both.length > 34 ? says(ws) : both);
  }
  const l = ask.lines[0], x = draftOf(l, d);
  return go(ws[0] === 'Yes' ? `Yes · ${l.qty}` : ws[0] === 'Short' ? `Short · ${x.have} of ${l.qty}${x.price === l.price ? '' : ` · ${money(x.price)}`}` : ws[0] === 'New price' ? `New price · ${money(x.price)}` : 'Out');
}
/** The order page's slide, in the supplier's own words (Kevin, 1 Jan 2027); a notification's short button keeps askGo's. */
export function orderGo(ask: Ask, d: Drafts): Go {
  const g = askGo(ask, d);
  if (!g.ok) return g;
  const ws = askWords(ask, d), i = ws.findIndex((w) => w !== 'Yes'), off = ws.filter((w) => w !== 'Yes').length;
  if (off === 0) return go('Yes, I have all, same price');
  if (ws.every((w) => w === 'Out')) return go('I have none');
  const l = ask.lines[i], x = draftOf(l, d);
  if (ws.every((w) => w === 'Yes' || w === 'New price')) return go(off > 1 ? 'Yes, at new prices' : 'Yes, at a new price');
  if (off > 1 || (ws[i] === 'Short' && x.price !== l.price)) return go('Yes, with changes');
  const with_ = `Yes, with ${x.have} ${unitsOf(x.have, l.item.unit)}`;
  return go(ws[i] === 'Out' ? 'Yes, without one' : with_.length > 28 ? 'Yes, with fewer' : with_);
}
/** Each line's sum: paid, its share of what was really paid (280,000 for 6 rolls is 280,000, never 6 × 46,667 = 280,002; LINEUP Su-9); else how many at the price. */
export const pickupSums = (k: Pickup): number[] => (k.paid ? paidShares(k.paid.amount, k.lines.map((l) => (l.collected ?? l.asked) * l.price)) : k.lines.map((l) => (l.collected ?? l.ready ?? l.asked) * l.price));
export const askTotal = (ask: Ask): number => ask.lines.reduce((t, l) => t + l.qty * l.price, 0);
/** What the answer comes to: Out counts nothing, a new price counts at the new one. */
export const answerTotal = (ask: Ask, d: Drafts): number => ask.lines.reduce((t, l) => {
  const x = draftOf(l, d);
  return x.out ? t : t + x.have * (x.price || 0);
}, 0);
export function answerSay(ask: Ask, d: Drafts): Say {
  return { kind: 'answer', ref: ask.ref, lines: ask.lines.map((l) => { const x = draftOf(l, d); return { itemId: l.item.id, have: x.out ? 0 : x.have, price: x.price || l.price }; }) };
}

/* ---- prices ---- */
export const priceDrafts = (a: PriceAsk): Drafts => Object.fromEntries(a.lines.map((l) => [String(l.priceId), { have: 1, price: l.price, out: false }]));
const priceDraft = (l: PriceAsk['lines'][number], d: Drafts): Draft => d[String(l.priceId)] || { have: 1, price: l.price, out: false };
export const pricesWords = (a: PriceAsk, d: Drafts): Word[] => a.lines.map((l) => wordOf({ qty: 1, price: l.price }, priceDraft(l, d), 'Same'));
export function pricesGo(a: PriceAsk, d: Drafts): Go {
  if (a.lines.some((l) => { const x = priceDraft(l, d); return !x.out && !x.price; })) return wait('Type the price');
  return go(says(pricesWords(a, d)));
}
export function pricesSay(a: PriceAsk, d: Drafts): Say {
  return { kind: 'prices', ref: a.ref, lines: a.lines.map((l): PriceSaid => { const x = priceDraft(l, d); return x.out ? { priceId: l.priceId, out: true } : { priceId: l.priceId, price: x.price || l.price }; }) };
}
/** Sourcing wants an item: its price, or Out. */
export function itemGo(d: { price: number | null; out: boolean }): Go {
  return d.out ? go('Out') : d.price ? go(`New price · ${money(d.price)}`) : wait('Price or Out?');
}
/** Their new price on this item that Sourcing has not answered yet: the sheet opens at it, and it is not sent twice. */
export const waitingPrice = (d: SupplierDay, p: Price): Waiting | null => d.waiting.find((w) => w.kind === 'price' && w.with.job === 'Sourcing' && !!w.item && w.item.id === p.item.id) || null;
/** A price they change themselves; `from` when it is cheaper for many, so from two up. `sent`: what waits with Sourcing. */
export function priceGo(p: Price, price: number | null, from: number | null = null, sent: Waiting | null = null): Go {
  if (from != null && from < 2) return wait('Type how many');
  if (!price) return wait('Type the price');
  if (sent && sent.price === price && (sent.from ?? null) === from) return wait('Nothing changed');
  if (from == null) return price === p.price ? wait('Nothing changed') : go(`New price · ${money(price)}`);
  return price < p.price ? go(`New price · ${money(price)} from ${from}`) : wait('Nothing changed');
}
/** The offer's slide: what is still missing, else "Offer · 45,000 a roll" or "Offer · 3 sizes". `need`: what the price rows lack. */
export function offerGo(name: string, priced: number, need: string | null, words: string, change = false): Go {
  return !name.trim() ? wait(priced ? 'What is it?' : 'Name and price') : !priced ? wait('Type the price') : need ? wait(need) : go(`${change ? 'Change' : 'Offer'} · ${words}`);
}
/** The list: saved today first, then Out, then the oldest price. What Sourcing is asking about is on the ask instead. */
export function priceList(d: SupplierDay): Price[] {
  const asked = new Set((d.priceAsk ? d.priceAsk.lines : []).map((l) => l.priceId));
  const rank = (p: Price): number => (p.saved ? 0 : p.out ? 1 : 2);
  return d.prices.filter((p) => !asked.has(p.priceId)).sort((a, b) => rank(a) - rank(b) || a.day.localeCompare(b.day));
}
export function priceCounts(d: SupplierDay): { all: number; have: number; out: number } {
  const out = d.prices.filter((p) => p.out).length;
  return { all: d.prices.length, have: d.prices.length - out, out };
}

/* ---- quick figures ---- */
export interface Quick { word: string; value: number }
/** Dearer by a round step: +1,000 → 25,000. */
export const quickUp = (price: number): Quick[] => [1000, 2000, 3000].map((x) => ({ word: `+${money(x)}`, value: price + x }));
/** Cheaper for many: −500 → 17,500. */
export const quickDown = (price: number): Quick[] => [500, 1000, 1500].filter((x) => x < price).map((x) => ({ word: `−${money(x)}`, value: price - x }));

/* ---- the pickup ---- */
export type ReadyDraft = Record<string, number>;
/** Starts at all of it, or at what they said. */
export const readyDraft = (p: Pickup): ReadyDraft => Object.fromEntries(p.lines.map((l) => [l.item.id, l.ready ?? l.asked]));
const readyOf = (p: Pickup, d: ReadyDraft): number => p.lines.reduce((t, l) => t + (d[l.item.id] ?? l.asked), 0);
export const askedOf = (p: Pickup): number => p.lines.reduce((t, l) => t + l.asked, 0);
export function readyGo(p: Pickup, d: ReadyDraft): Go {
  const v = readyOf(p, d), of = askedOf(p);
  return go(v === 0 ? 'Out' : v < of ? `Ready · ${v} of ${of}` : `Ready · ${of}`);
}
/** The same, in the order page's words. */
export function readySlide(p: Pickup, d: ReadyDraft): Go {
  const v = readyOf(p, d), of = askedOf(p);
  return go(v === of ? 'It is ready' : v === 0 ? 'I have none' : p.lines.length > 1 ? 'Ready, but not all' : `Ready, ${v} of ${of}`);
}
export const readySay = (p: Pickup, d: ReadyDraft): Say => ({ kind: 'ready', pickupId: p.id, lines: p.lines.map((l) => ({ itemId: l.item.id, qty: d[l.item.id] ?? l.asked })) });
/** They said none of it is ready, and it was not collected all the same: nothing is coming, whatever was said before. */
export const noneReady = (p: Pickup): boolean => !!p.steps.ready && !p.steps.collected && !p.steps.checkedIn && p.lines.length > 0 && p.lines.every((l) => l.ready === 0);
/** On the way and not told yet what is ready. */
export const needsReady = (p: Pickup | null): p is Pickup => !!p && !!p.steps.coming && !p.steps.ready && !p.steps.collected;

/* ---- who hears ---- */
/** Everyone an answer goes to. The Buyer hears an order's answer; Sourcing too when a price on it is new (§4). */
export function hears(d: SupplierDay, s: Say): Who[] {
  switch (s.kind) {
    case 'answer': {
      const ask = d.ask, by = ask ? ask.by : d.team.Buyer;
      const fresh = !!ask && s.lines.some((x) => { const l = ask.lines.find((y) => y.item.id === x.itemId); return !!l && x.have > 0 && x.price !== l.price; });
      return fresh ? [by, d.team.Sourcing] : [by];
    }
    case 'ready': return [d.pickup ? d.pickup.by : d.team.Buyer];
    case 'question': return [questionTo(d, s.about, s.id)];
    default: return [d.team.Sourcing];
  }
}
export const names = (w: Who[]): string => w.map((x) => x.name).join(', ');
/** Once the server has it, never before: "Denis has it", "Denis, Moses have it". */
export const hasIt = (who: string): string => `${who} ha${who.includes(',') ? 've' : 's'} it`;
/** S11: goods, and cash paid at the stall, are the Buyer's; a bill, any other payment and goods left are Accounts'. */
export function questionTo(d: SupplierDay, about: About, id: string): Who {
  if (about === 'pickup') return d.pickup ? d.pickup.by : d.team.Buyer;
  const p = about === 'payment' ? d.money.paid.find((x) => x.id === id) : null;
  return p && p.by.job === 'Buyer' ? p.by : d.team.Accounts;
}

/* ---- Not right: its reasons (docs/canvas/supplier-agent/tools/why.py) ---- */
export interface Reason { why: Why; word: string; says: string; icon: 'scale' | 'coins' | 'tag' | 'calendar' | 'box' | 'bank' }
const R = {
  many: { why: 'how_many', word: 'How many', says: 'how many', icon: 'scale' },
  much: { why: 'how_much', word: 'How much', says: 'how much', icon: 'coins' },
  price: { why: 'price', word: 'Price', says: 'price', icon: 'tag' },
  day: { why: 'pay_day', word: 'Pay day', says: 'pay day', icon: 'calendar' },
  item: { why: 'item', word: 'Item', says: 'item', icon: 'box' },
  bank: { why: 'not_in_bank', word: 'Not in the bank', says: 'not in the bank', icon: 'bank' },
} satisfies Record<string, Reason>;
export const CASH_WHY: Reason[] = [R.much, R.many];
export const BILL_WHY: Reason[] = [R.many, R.price, R.day, R.item];
export const PAID_WHY: Reason[] = [R.bank, R.much];
export const leftWhy = (sold: number): Reason[] => [{ ...R.many, why: 'sold', says: `sold ${sold}` }, R.price, R.day];
export const takenWhy = (amount: number): Reason[] => [{ ...R.much, why: 'taken_off', says: `taken off ${money(amount)}` }, R.many];
export const billWhy = (b: Bill): Reason[] => (b.takenOff ? takenWhy(b.takenOff.amount) : BILL_WHY);
/** Cash at the stall is questioned like the pickup; not in the bank only when it went to one. */
export const paymentWhy = (p: Payment): Reason[] => (p.by.job === 'Buyer' ? CASH_WHY : p.how === 'Bank' ? PAID_WHY : [R.much]);
export const notRight = (r: Reason): string => `Not right · ${r.says}`;

/* ---- the tabs ---- */
export function badges(d: SupplierDay): { today: number; prices: number; money: number } {
  return { today: (d.ask && !d.ask.answered ? 1 : 0) + (needsReady(d.pickup) ? 1 : 0), prices: (d.priceAsk ? 1 : 0) + d.itemAsks.length, money: 0 };
}
/** The tab an answer belongs to: its own page draws "Not sent"; on another tab the frame does. */
export function tabOf(s: Say): 'today' | 'prices' | 'money' {
  if (s.kind === 'answer' || s.kind === 'ready') return 'today';
  return s.kind === 'question' ? (s.about === 'pickup' ? 'today' : 'money') : 'prices';
}

/** A face's letters: the canvas's people keep theirs; anyone else, their name's first two. */
const FACE: Partial<Record<string, string>> = { Denis: 'DO', Moses: 'ML', Esther: 'EA', Musa: 'MK', Ruth: 'RN' };
const TINT: Record<Job, 't3' | 't4' | 't6' | 'n' | 'me'> = { Buyer: 't4', Sourcing: 'n', Accounts: 'me', Store: 't6', Manager: 't3' };
export const faceOf = (w: Who): { initials: string; tint: (typeof TINT)[Job] } => ({ initials: FACE[w.name] || w.name.slice(0, 2).toUpperCase(), tint: TINT[w.job] });
