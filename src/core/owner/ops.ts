/*
 * What a write does to the shop as the owner sees it: one place for the demo's server and for the screen, which shows a
 * thing said before the server has it (the Undo, "Not sent yet"). The real books do their own (§2).
 */
import { dataError } from '../datasource.ts';
import { firstWord, initials, looksHandle, phone9, tintFor } from '../names.ts';
import { dayOf, monthOf } from '../time.ts';
import type { Ms } from '../types.ts';
import type { Act, Json, Markup, NumberKey, OwnerBooks, PresetKey, Say } from './types.ts';
import { samePerson, willBe } from './words.ts';

const no = (m: string): never => { throw dataError('refused', m, '22023'); };
const num = (v: unknown): number => Number(v) || 0;

/** What answers what: things said on one scope go in order, and a new one answers what was refused there. */
export function scopeOf(s: Say): string {
  switch (s.do) {
    case 'stepIn': return 'act:' + s.actId;
    case 'setTask': return `task:${s.role}:${s.task}`;
    case 'setNumber': return 'set:' + s.set;
    case 'setMarkup': return 'set:markup';
    case 'setHold': return 'set:hold';
    case 'setGoal': return 'goal:' + monthOf(s.month);
    case 'setPayments': return 'set:payments';
    case 'setMyName': return 'me:name';
    case 'savePerson': return s.person.id ? `person:${s.person.id}:${Object.keys(s.person).filter((k) => k !== 'id').sort().join()}` : 'hire:' + (s.person.phone || s.person.name || '');
  }
}

/** A policy number an act set: stepping in on it moves the number too. */
function number(b: OwnerBooks, a: Act, v: Json): void {
  if (a.kind === 3) b.numbers.markup = v as unknown as Markup;
  else if (a.kind === 5 && v.days != null) b.numbers.hold = { days: num(v.days), on: v.on !== false };
  else if (a.kind === 32) b.numbers.prices = num(v.perDay);
}

/** It is done: `b` is changed in place. Throws the server's sentence when it is not allowed. */
export function apply(b: OwnerBooks, s: Say, at: Ms, answer = true): void {
  const set = (k: NumberKey) => { b.numbers.setBy = { ...b.numbers.setBy, [k]: b.me }; };
  switch (s.do) {
    case 'stepIn': {
      const a = b.log.acts.find((x) => x.id === s.actId);
      if (!a) return no('That decision is not in the log');
      if (a.step !== 'set') return no(a.instead || 'It can’t be put back');
      if (a.answered) return no(`Already ${a.answered.now}`);
      number(b, a, s.value || a.before || {});
      if (!answer) return;
      const me = b.people.find((p) => p.id === b.me);
      a.answered = { id: `${a.id}:answer`, at, by: me ? me.first : 'Owner', now: willBe(a, s.value) };
      const d = b.log.days.find((x) => x.day === a.day);
      if (d && a.why) d.standsOut = Math.max(0, d.standsOut - 1);
      return;
    }
    case 'setTask':
      b.off = b.off.filter((o) => !(o.role === s.role && o.task === s.task));
      if (!s.on) b.off.push({ role: s.role, task: s.task });
      return;
    case 'setNumber': return preset(b, s.set, s.value, set);
    case 'setMarkup':
      if (!(num(s.value.wholesaleValue) >= 0)) return no('A markup is a number, zero or more');
      b.numbers.markup = s.value; set('markup'); return;
    case 'setHold':
      if (!(s.value.days >= 1 && s.value.days <= 365)) return no('The hold is 1 to 365 days');
      b.numbers.hold = s.value; set('hold'); return;
    case 'setGoal':
      if (!(s.amount > 0)) return no('A goal is above 0');
      b.numbers.goals = { ...b.numbers.goals, [monthOf(s.month)]: Math.round(s.amount) };
      if (monthOf(s.month) === monthOf(dayOf(at))) set('goal');
      return;
    case 'setPayments':
      if (b.setup.mobile == null) return no('Add the keys on the desk');
      if (b.setup.mobile === 'test') return no('Test keys only');
      b.setup.mobile = s.on;
      return;
    case 'setMyName': {
      const me = b.people.find((p) => p.id === b.me), name = s.name.trim();
      if (name.length < 2 || name.length > 60 || looksHandle(name)) return no('Use your name, not your login');
      if (me) Object.assign(me, { name, first: firstWord(name), initials: initials(name) });
      return;
    }
    case 'savePerson': {
      const { id, ...p } = s.person;
      if (p.pay != null && !(p.pay >= 0)) return no('Pay is a figure, zero or more');
      const taken = p.phone && b.people.find((x) => !(id && samePerson(id)(x)) && phone9(x.phone) === phone9(p.phone as string));
      if (p.phone !== undefined && !phone9(p.phone)) return no('That phone number does not look right');
      if (taken) return no(`${taken.first} has that phone`);
      if (id) {
        const old = b.people.find(samePerson(id));
        if (!old) return no('They are not in the team any more');
        Object.assign(old, p);
        if (p.name) Object.assign(old, { first: firstWord(p.name), initials: initials(p.name) });
        return;
      }
      if (!p.name || !p.name.trim()) return no('Add a name');
      if (!p.role) return no('Pick a role');
      b.people.push({ id: 'new:' + (p.phone || p.name), userId: null, name: p.name.trim(), first: firstWord(p.name), initials: initials(p.name), tint: tintFor(p.name), role: p.role, phone: p.phone || '', pay: p.pay ?? null, per: 'monthly', off: false });
    }
  }
}

function preset(b: OwnerBooks, key: PresetKey, v: unknown, set: (k: NumberKey) => void): void {
  if (key === 'priceReview') {
    const n = num((v as Json).perDay);
    if (!(Number.isInteger(n) && n >= 1 && n <= 200)) return no('Prices a day is 1 to 200');
    b.numbers.prices = n; set('prices');
  } else if (key === 'digestHour') {
    if (!(Number.isInteger(v) && num(v) >= 0 && num(v) <= 23)) return no('The hour is 0 to 23');
    b.numbers.summary = num(v); set('summary');
  } else if (key === 'autoPrintReceipt') b.setup.autoPrintReceipt = !!v;
  else if (key === 'categories') {
    const l = v as OwnerBooks['setup']['categories'], names = l.map((x) => x.name.trim().toLowerCase());
    if (names.some((x) => !x)) return no('Every aisle has a name');
    if (new Set(names).size !== names.length) return no('There is an aisle with that name');
    b.setup.categories = l;
  } else if (String(v).length > 300) no('300 letters at most');
  else b.setup[key] = String(v);
}

/** The shop with this in it, before the server has it. The row it is about keeps its place until it is sent. */
export function ahead(b: OwnerBooks, s: Say, at: Ms): OwnerBooks {
  const c: OwnerBooks = { ...b, log: { days: b.log.days, acts: b.log.acts }, people: b.people.map((p) => ({ ...p })), off: [...b.off], numbers: { ...b.numbers }, setup: { ...b.setup } };
  try { apply(c, s, at, false); return c; } catch (_e) { return b; }
}
