/*
 * The owner's words on a step-in, a switch and a number, and who hears (handover.md §1 and §2; spec §3). The database
 * writes the push; these are the same words, so the bell line on screen says what the other phone will.
 */
import { firstWord, phoneText } from '../names.ts';
import { money } from '../money.ts';
import { monthName } from '../time.ts';
import type { UGX } from '../types.ts';
import { loginRole, ROLE_WORD, taskOf } from './tasks.ts';
import type { Act, Json, Markup, OwnerBooks, PayPer, Person, Say } from './types.ts';

const num = (v: unknown): number => Number(v) || 0;
export const pct = (n: number): string => `${Math.round(n * 100) / 100}%`;
export const days = (n: number): string => `${n} day${n === 1 ? '' : 's'}`;
export const hour = (h: number): string => `${String(h).padStart(2, '0')}:00`;
export const markupWord = (m: Markup | null): string => (!m || !(m.wholesaleValue > 0) ? 'None' : m.wholesaleType === 'fixed' ? money(m.wholesaleValue) : pct(m.wholesaleValue));

/** Kinds a limit is written by: Limit, and On credit (which gives one). */
export const isLimit = (kind: number): boolean => kind === 4 || kind === 6;

/** Which markup a decision was about ('wholesaleMarkup', 'retail' …): of those written, the one that changed (0203 ow_markup_word). */
export function markupSide(v: Json, other: Json | null): string {
  const all = ['wholesaleMarkup', 'retailMarkup', 'stockWholesaleMarkup', 'stockRetailMarkup', 'wholesale', 'retail'].filter((k) => k + 'Value' in v || k + 'Type' in v);
  return (other && all.find((k) => v[k + 'Value'] !== other[k + 'Value'] || v[k + 'Type'] !== other[k + 'Type'])) || all[0] || 'wholesaleMarkup';
}

/** A value in the role's own shape, short: "22%", "3,000,000", "Cash only", "21 days", "Off". `other`: what a markup was beside. */
export function valueWord(kind: number, v: Json, other: Json | null = null): string {
  if (kind === 2 || kind === 3) {
    const k = markupSide(v, other), n = v[k + 'Value'];
    return n == null ? 'Shop’s markup' : v[k + 'Type'] === 'fixed' ? money(num(n)) : pct(num(n));
  }
  if (isLimit(kind)) return v.limit != null && num(v.limit) > 0 ? money(num(v.limit)) : v.terms ? `${num(v.terms)} d` : 'Cash only';
  if (kind === 5) return v.days == null ? 'Stage limits' : v.on === false ? 'Off' : days(num(v.days));
  if (kind === 18) return v.held || v.status === 'held' ? 'Not yet' : 'Go ahead';
  if (kind === 19) return money(num(v.aim ?? v.amount));
  if (kind === 32) return String(num(v.perDay));
  return '';
}

/** What a tap makes it: the value it had, or the one set. */
export const willBe = (a: Act, value: Json | null): string => (value ? valueWord(a.kind, value, a.after) : a.was || (isLimit(a.kind) ? 'Cash only' : 'As it was'));
/** The green word on the row: "25% again", "Cash only again", "Set · 22%". */
export const doneWord = (a: Act, value: Json | null): string => (value ? `Set · ${willBe(a, value)}` : `${willBe(a, value)} again`);

const low = (w: string): string => w.slice(0, 1).toLowerCase() + w.slice(1);
/** What the others read: "Markup · Cement 50 kg · 25% again", "Limit · Nansana Hardware · cash only again". */
export function stepWords(a: Act, value: Json | null): string {
  const v = willBe(a, value);
  if (a.kind === 18) return `Restock · ${a.title} · ${v}`;
  const head = a.kind === 3 ? 'Shop’s markup' : a.kind === 5 ? (a.word === 'Stage limits' ? `Stage limits · ${a.title}` : 'Hold credit after') : a.kind === 32 ? 'Prices a day' : isLimit(a.kind) ? `Limit · ${a.title}` : `${a.word} · ${a.kind === 19 ? firstWord(a.title) : a.title}`;
  return `${head} · ${low(v)}${value ? '' : ' again'}`;
}

/** Who hears, and the words. `how`: 'bell' they get a push; 'eye' they see it next time; 'none' nobody. */
export interface Tells { who: string[]; words: string; how: 'bell' | 'eye' | 'none' }

/** Everyone in the team whose role holds a task and has it on. */
export const holdersOf = (b: Pick<OwnerBooks, 'people' | 'tasks' | 'off'>, task: string): Person[] => {
  const roles = new Set(b.tasks.filter((t) => t.task === task && !b.off.some((o) => o.role === t.role && o.task === task)).map((t) => t.role));
  return b.people.filter((p) => roles.has(loginRole(p.role)));
};
const byRole = (b: Pick<OwnerBooks, 'people'>, role: string): Person[] => b.people.filter((p) => loginRole(p.role) === role);
const firsts = (ps: Pick<Person, 'first'>[]): string[] => [...new Set(ps.map((p) => p.first))];

/** "650,000 a month": what pay is by. */
export const perWord = (per: PayPer): string => (per === 'weekly' ? 'a week' : per === 'daily' ? 'a day' : 'a month');

/** Who a change is about: by their record, or by the login they were known by before they had one ('user:<login>'). */
export const samePerson = (id: string) => (x: Pick<Person, 'id' | 'userId'>): boolean => x.id === id || (!!x.userId && `user:${x.userId}` === id);

export function tells(b: OwnerBooks, s: Say): Tells {
  // Before 0203 nobody is told. After it, only who has a login: a push reaches nobody else, nor the one who did it.
  const bell = (who: string[], words: string): Tells => (who.length && b.ready !== false ? { who, words, how: 'bell' } : { who: [], words, how: 'none' });
  const reach = (ps: Person[]): string[] => firsts(ps.filter((p) => p.userId && p.id !== b.me));
  switch (s.do) {
    case 'stepIn': {
      const a = b.log.acts.find((x) => x.id === s.actId);
      return a ? bell(a.heard.map((h) => firstWord(h.name)), stepWords(a, s.value)) : bell([], '');
    }
    case 'setTask': return bell(reach(byRole(b, s.role)), `${taskOf(s.task).word} · ${s.on ? 'on' : 'off'} for you`);
    case 'setMarkup': return bell(reach(holdersOf(b, 'markup.set')), `Shop’s markup · ${valueWord(3, s.value as unknown as Json, null)}`);
    case 'setHold': return bell(reach(holdersOf(b, 'credit.set')), `Hold credit after · ${valueWord(5, s.value)}`);
    case 'setGoal': return bell(reach(holdersOf(b, 'goal.set')), `Shop’s goal · ${monthName(s.month)} · ${money(s.amount)}`);
    case 'setNumber':
      // The Buyer holds the job too, but the prices a day are Sourcing's.
      if (s.set === 'priceReview') return bell(reach(holdersOf(b, 'price.confirm').filter((p) => loginRole(p.role) === 'sourcing')), `Prices a day · ${num((s.value as Json).perDay)}`);
      if (s.set === 'categories') return { who: firsts([...byRole(b, 'store'), ...byRole(b, 'sourcing')]), words: 'Aisles', how: 'eye' };
      if (s.set === 'digestHour') return { who: [], words: `Evening summary · ${hour(num(s.value))}`, how: 'none' };
      return { who: [], words: 'The desk prints it', how: 'none' };
    case 'setPayments': return { who: ['Agents'], words: `Mobile payments · ${s.on ? 'on' : 'off'}`, how: 'eye' };
    case 'setMyName': return { who: [], words: `Your name · ${s.name}`, how: 'none' };
    case 'savePerson': {
      const p = s.person, old = p.id ? b.people.find(samePerson(p.id)) : null, managers = byRole(b, 'manager');
      if (!old) return { who: firsts([...byRole(b, 'accounts'), ...managers]), words: `Hired · ${firstWord(p.name || '')}`, how: 'eye' };
      if (p.pay !== undefined) return bell(reach(holdersOf(b, 'payroll.run')), `Pay · ${old.first} · ${!p.pay ? 'none' : `${money(p.pay as UGX)} ${perWord(old.per)}`}`);
      if (p.phone !== undefined) return { who: [], words: `Phone · ${old.first} · ${phoneText(p.phone)}`, how: 'none' };
      if (p.off !== undefined) return bell(reach([old, ...managers]), `${p.off ? 'Off today' : 'At work'} · ${old.first}`);
      if (p.role) return bell(reach([old, ...managers]), `Role · ${old.first} · ${ROLE_WORD[p.role]}`);
      return { who: [], words: `${old.first} · saved`, how: 'none' };
    }
  }
}
