/*
 * Today's own small rules, pure: what stands on an ask after a refusal, a count being typed, the count cells, the hands
 * the goods went through, and which notices belong on the page. Everything said or added up is core/supplier/rules.ts.
 */
import type { SaidNow } from '../../../core/supplier/hold.ts';
import { ms, wordOf, type Draft, type Drafts, type ReadyDraft, type Word } from '../../../core/supplier/rules.ts';
import type { Ask, AskLine, Done, Item, Notice, Pickup, PickupLine, SupplierDay, Who } from '../../../core/supplier/types.ts';

/** Not sent, or going again: its card shows the answer as it was sent, because Try again sends that one. */
const stands = (s: SaidNow | null): s is SaidNow => !!s && !s.code && (s.state === 'refused' || s.state === 'sending');
export function shownDrafts(ask: Ask, s: SaidNow | null, d: Drafts): Drafts {
  if (!stands(s) || s.say.kind !== 'answer' || s.say.ref !== ask.ref) return d;
  const said = new Map(s.say.lines.map((l) => [l.itemId, l]));
  return Object.fromEntries(ask.lines.map((l): [string, Draft] => {
    const a = said.get(l.item.id);
    return [l.item.id, a ? { have: a.have || l.qty, price: a.price, out: a.have === 0 } : { have: l.qty, price: l.price, out: false }];
  }));
}
export const shownReady = (s: SaidNow | null, d: ReadyDraft): ReadyDraft => (stands(s) && s.say.kind === 'ready' ? Object.fromEntries(s.say.lines.map((l) => [l.itemId, l.qty])) : d);


/** What was said on each line, once it is in: Yes, Out, 40 of 60, or a new price. */
export interface Answered { line: AskLine; word: Word; have: number; price: number }
export function answeredLines(ask: Ask): Answered[] {
  const said = new Map((ask.answered ? ask.answered.lines : []).map((l) => [l.itemId, l]));
  return ask.lines.map((line) => {
    const { have, price } = said.get(line.item.id) || { have: line.qty, price: line.price };
    return { line, have, price, word: wordOf(line, { have, price, out: have === 0 }) };
  });
}

export interface Hand { who: Who | null; word: string; sub: string; n: number; tone: '' | 'good' | 'warn' }
/** The same goods in each hand, as far as they have gone. What was short stands where it arose; the shop's count agrees. */
export function hands(p: Pickup, l: PickupLine, me: string): Hand[] {
  const out: Hand[] = [{ who: p.by, word: 'Asked', sub: p.by.name, n: l.asked, tone: '' }];
  const add = (who: Who | null, word: string, n: number | undefined, same: string, good = false) => {
    if (n == null) return;
    const less = out[out.length - 1].n - n;
    out.push({ who, word, n, sub: less > 0 ? `Short · ${less}` : same, tone: less > 0 ? 'warn' : good && less === 0 ? 'good' : '' });
  };
  add(null, 'Ready', l.ready, me);
  add(p.by, 'Collected', l.collected, p.by.name);
  const last = out[out.length - 1].n;
  add(p.checkedBy || null, 'Checked in', l.checkedIn, l.checkedIn === last ? 'Agrees' : (p.checkedBy ? p.checkedBy.name : ''), true);
  return out;
}


/** A line they dropped: on the ask while it waits; else on its own for a day. */
export function notNeeded(d: SupplierDay): { inAsk: Notice[]; alone: Notice[] } {
  const a = d.ask, all = d.notices.filter((n) => n.kind === 'not_needed' && n.item && ms(n.at) >= ms(d.now) - 864e5 && !(a && a.lines.some((l) => l.item.id === n.item?.id)));
  const at = (n: Notice) => !!a && !a.answered && ms(n.at) >= ms(a.at);
  return { inAsk: all.filter(at), alone: all.filter((n) => !at(n)) };
}
/** Put off: until that day comes, or they are on their way after all. */
export const notToday = (d: SupplierDay): Notice[] => (d.pickup ? [] : d.notices.filter((n) => n.kind === 'not_today' && !!n.day && n.day > d.today));
export const goesBack = (d: SupplierDay): Notice[] => d.notices.filter((n) => n.kind === 'goes_back');

/** Sold today, one row per item however many sales: the dearest first, its sales newest first. Two things in one pickup are one sale. */
export interface SoldItem { item: Item; qty: number; amount: number; sales: Done[] }
export interface Sold { items: SoldItem[]; sales: number; total: number; later: number }
export function soldToday(done: Done[]): Sold {
  const by = new Map<string, SoldItem>();
  done.forEach((x) => {
    const key = `${x.item.id}|${x.item.unit}`, g = by.get(key) || { item: x.item, qty: 0, amount: 0, sales: [] };
    g.qty += x.qty; g.amount += x.amount; g.sales.unshift(x); by.set(key, g);
  });
  const sum = (l: Done[]) => l.reduce((t, x) => t + x.amount, 0);
  return { items: [...by.values()].sort((a, b) => b.amount - a.amount), sales: new Set(done.map((x) => x.pickupId)).size, total: sum(done), later: sum(done.filter((x) => x.how === 'Later')) };
}
