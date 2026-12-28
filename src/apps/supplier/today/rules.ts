/*
 * Today's own small rules, pure: what stands on an ask after a refusal, a count being typed, the count cells, the hands
 * the goods went through, and which notices belong on the page. Everything said or added up is core/supplier/rules.ts.
 */
import type { SaidNow } from '../../../core/supplier/hold.ts';
import { ms, wordOf, type Draft, type Drafts, type ReadyDraft, type Word } from '../../../core/supplier/rules.ts';
import type { Ask, AskLine, Notice, Pickup, PickupLine, SupplierDay, Who } from '../../../core/supplier/types.ts';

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

/** A count typed: never more than was asked. '' is rubbed out; a typed 0 stays. */
export function typeCount(value: string, key: string, most: number): string {
  if (key === 'del') return value.slice(0, -1);
  const t = (value + key).replace(/^0+(?=\d)/, '').slice(0, 7);
  return Number(t) > most ? String(most) : t;
}

/** What was said on each line, once it is in: Yes, Out, 40 of 60, or a new price. */
export interface Answered { line: AskLine; word: Word; have: number; price: number }
export function answeredLines(ask: Ask): Answered[] {
  const said = new Map((ask.answered ? ask.answered.lines : []).map((l) => [l.itemId, l]));
  return ask.lines.map((line) => {
    const { have, price } = said.get(line.item.id) || { have: line.qty, price: line.price };
    return { line, have, price, word: wordOf(line, { have, price, out: have === 0 }) };
  });
}

/** Cells to count by: one a piece while they fit in `most`, else one for several. A short count always shows one empty. */
export function cellsOf(have: number, asked: number, most: number): { all: number; full: number } {
  const per = Math.max(1, Math.ceil(asked / most)), all = Math.max(1, Math.ceil(asked / per));
  return { all, full: have >= asked ? all : have <= 0 ? 0 : Math.min(all - 1, Math.max(1, Math.round(have / per))) };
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

export type Stage = 'coming' | 'ready' | 'collected' | 'checkedIn';
export const stageOf = (p: Pickup): Stage => (p.steps.checkedIn ? 'checkedIn' : p.steps.collected ? 'collected' : p.steps.ready ? 'ready' : 'coming');

/** A line they dropped: on the ask while it waits; else on its own for a day. */
export function notNeeded(d: SupplierDay): { inAsk: Notice[]; alone: Notice[] } {
  const a = d.ask, all = d.notices.filter((n) => n.kind === 'not_needed' && n.item && ms(n.at) >= ms(d.now) - 864e5 && !(a && a.lines.some((l) => l.item.id === n.item?.id)));
  const at = (n: Notice) => !!a && !a.answered && ms(n.at) >= ms(a.at);
  return { inAsk: all.filter(at), alone: all.filter((n) => !at(n)) };
}
/** Put off: until that day comes, or they are on their way after all. */
export const notToday = (d: SupplierDay): Notice[] => (d.pickup ? [] : d.notices.filter((n) => n.kind === 'not_today' && !!n.day && n.day > d.today));
export const goesBack = (d: SupplierDay): Notice[] => d.notices.filter((n) => n.kind === 'goes_back');
