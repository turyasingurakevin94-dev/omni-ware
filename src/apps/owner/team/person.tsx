/*
 * One person (Team 2, 3): their pay, what they decided today, at work or off, and their role's jobs. A job switched off
 * keeps its place, and the note under its row says who asks for it now. Under them, what the board leaves to the end of the
 * page: the jobs not used today, their role, and a new sign-in link.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { phoneText } from '../../../core/names.ts';
import { scopeOf } from '../../../core/owner/ops.ts';
import { actsBy, actsOn, askers, decided, jobsOf, looks, meOf, onlyYou, personOf, type Job } from '../../../core/owner/rules.ts';
import { GROUPS, loginRole, ROLE_WORD, taskOf, type Group } from '../../../core/owner/tasks.ts';
import type { HireRole, OwnerBooks, Person, PersonRole, Say } from '../../../core/owner/types.ts';
import { holdersOf, perWord, tells } from '../../../core/owner/words.ts';
import { dayOf } from '../../../core/time.ts';
import { Chip, Pill, Segment, Wide } from '../parts/bits.tsx';
import { Face, Mark, type MarkName } from '../parts/glyph.tsx';
import { PersonTop } from '../parts/hero.tsx';
import { Switch } from '../parts/rule.tsx';
import { Band, Empty, Later, ShopBands, Tell, UndoRing } from '../parts/say.tsx';
import { Paper } from '../parts/step.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { again, books, drop, now, saidOn, say, undo, useClaim, wentOn } from '../shell/store.ts';
import { EditLine, RoleTiles, useClose } from './bits.tsx';
import { PayInput } from './pay.tsx';
import { LinkRow } from './link.tsx';
import { phoneBad } from './rules.ts';

/** Back to what it was while Undo runs is the Undo, not a second change. */
function flip(s: Say, words: string): void {
  const x = saidOn(scopeOf(s));
  if (x && (x.state === 'held' || x.state === 'kept')) { undo(x.key); return; }
  say(s, words);
}

const ICON: Record<Group, MarkName> = { Prices: 'tag', Credit: 'wallet', Orders: 'bill', Stock: 'box', Money: 'coins', Items: 'aisle', Customers: 'people', Team: 'team' };
const setTask = (p: Person, j: Job, on: boolean): Say => ({ do: 'setTask', role: loginRole(p.role), task: j.task, on });

/** Under the row of the job just switched: whose asks come to the owner now, Undo, and who hears. */
function Note(p: { b: OwnerBooks; who: Person; j: Job }): JSX.Element | null {
  const { b, j } = p, scope = `task:${loginRole(p.who.role)}:${j.task}`, x = saidOn(scope), went = wentOn(scope), me = meOf(b), ask = askers(b, j.task).slice(0, 3);
  if (went) return <div class="note went"><Tell tells={tells(b, went.say)} done /></div>;
  if (!x) return null;
  if (x.state === 'refused') return <div class="note no"><Band tone="bad" title={`Not saved · ${j.word} still ${j.on ? 'on' : 'off'}`} sub={x.why}><Pill onClick={() => { void again(x.key); }}>Try again</Pill><button type="button" class="own-x" aria-label="Close" onClick={() => { void drop(x.key); }}><Mark name="close" size={18} /></button></Band></div>;
  const alone = !j.on && onlyYou(b, j.task), words = alone ? 'Only you can now' : `${j.word} · ${j.on ? 'on' : 'off'}`, faces = alone && ask.length > 0 && me;
  return (
    <div class="note" role="status">
      <div>
        {faces ? <><span class="faces" role="img" aria-label={`${ask.map((a) => a.first).join(', ')} ask you`}>{ask.map((a) => <Face key={a.id} who={a} size={28} ring="var(--warn-soft)" />)}</span><Mark name="arrow" size={16} stroke={2.4} /><Face who={me} size={28} /></> : <b>{words}</b>}
        <i />{x.state === 'held' && <UndoRing light />}{x.state !== 'sending' && <Pill icon="undo" onClick={() => undo(x.key)}>Undo</Pill>}
      </div>
      <div>{faces ? <b>{words}</b> : <i />}{x.state === 'held' ? <Later who={x.who} /> : x.state === 'kept' ? <Chip tone="warn" icon="clock">Not sent yet</Chip> : <span class="own-tell"><Mark name="spin" size={13} />Sending</span>}</div>
    </div>
  );
}
function JobCell(p: { who: Person; j: Job }): JSX.Element {
  const { j } = p, scope = `task:${loginRole(p.who.role)}:${j.task}`, x = saidOn(scope);
  useClaim(scope);
  return <div class="job"><span><b>{j.word}</b>{j.on ? <small class="mono">{`${j.n} today`}</small> : <small class="off">Off</small>}</span><Switch label={j.word} on={j.on} busy={!!x && x.state === 'sending'} onChange={(on) => flip(setTask(p.who, j, on), `${j.word} ${on ? 'on' : 'off'}`)} /></div>;
}
function Jobs(p: { b: OwnerBooks; who: Person; word: Group; jobs: Job[] }): JSX.Element {
  const pairs = Array.from({ length: Math.ceil(p.jobs.length / 2) }, (_, i) => p.jobs.slice(i * 2, i * 2 + 2));
  return <section class="jobs"><h2><Mark name={ICON[p.word]} size={15} />{p.word}</h2>{pairs.map((l) => <div key={l[0].task} class="two">{l.map((j) => <JobCell key={j.task} who={p.who} j={j} />)}{l.map((j) => <Note key={'n' + j.task} b={p.b} who={p.who} j={j} />)}</div>)}</section>;
}
const grouped = (l: Job[]): { word: Group; jobs: Job[] }[] => GROUPS.map((word) => ({ word, jobs: l.filter((j) => taskOf(j.task).group === word) })).filter((g) => g.jobs.length);

function Pay(p: { b: OwnerBooks; who: Person; onDone: () => void }): JSX.Element {
  const { b, who } = p, [v, setV] = useState(''), n = Number(v), ok = v !== '' && n > 0 && n !== who.pay, s: Say = { do: 'savePerson', person: { id: who.id, pay: n } };
  const save = () => { if (!ok) return; say(s, 'Pay changed'); p.onDone(); };
  return (
    <div class="pay">
      <form onSubmit={(e) => { e.preventDefault(); save(); }}><PayInput per={who.per} was={who.pay} value={v} focus onInput={setV}><Pill tone="navy" off={!ok} onClick={save}>Save</Pill></PayInput></form>
      <Tell tells={ok ? tells(b, s) : { ...tells(b, s), words: `Pay · ${who.first}` }} />
    </div>
  );
}

function Fold(p: { word: string; right: ComponentChildren; open: boolean; onTap: () => void; children: ComponentChildren }): JSX.Element {
  return <><button type="button" class="fold" aria-expanded={p.open} onClick={p.onTap}><b>{p.word}</b><span>{p.right}</span><Mark name={p.open ? 'more' : 'chev'} size={15} /></button>{p.open && p.children}</>;
}
function RoleEdit(p: { b: OwnerBooks; who: Person; onDone: () => void }): JSX.Element {
  const { b, who } = p, [role, setRole] = useState<HireRole | null>(null), at: PersonRole = role || who.role, off = !role || role === who.role;
  const s: Say = { do: 'savePerson', person: { id: who.id, role: role || undefined } };
  return <div class="pay"><RoleTiles on={(at === 'worker' ? 'store' : at) as HireRole} onPick={setRole} />{!off && <Tell tells={tells(b, s)} />}<Wide off={off} onClick={() => { say(s, ROLE_WORD[at]); p.onDone(); }}>{off ? 'Pick another role' : `Make ${who.first} ${ROLE_WORD[at]}`}</Wide></div>;
}

/** A wrong number, put right: whose phone it is already is said before Save. */
function PhoneEdit(p: { b: OwnerBooks; who: Person; onDone: () => void }): JSX.Element {
  const { b, who } = p, [id] = useState(who.id), scope = `person:${id}:phone`; // the id it opened with: a first change gives them a record, and another id
  useClaim(scope);
  useClose(scope, true, p.onDone);
  return <EditLine label={`${who.first}’s phone`} value={who.phone} scope={scope} mode="tel" bad={(v) => phoneBad(b, v, who.id)} onSave={(phone) => say({ do: 'savePerson', person: { id, phone } }, 'Phone saved')} />;
}

export function PersonPage(p: { params: Params }): JSX.Element | null {
  const b = books.value, who = b && personOf(b, String(p.params.id)), [open, setOpen] = useState(String(p.params.open || '')), rest = useRef<{ role: string; tasks: Set<string>; order: string[] } | null>(null);
  if (!b) return null;
  if (!who) return <Paper><header class="ow-u-team-title"><h1>Team & rules</h1><button type="button" class="own-round" aria-label="Close" onClick={() => nav.back()}><Mark name="close" size={20} /></button></header><Empty icon="people" title="Not in the team any more" /></Paper>;
  const j = jobsOf(b, who, now.value), all = [...j.groups.flatMap((g) => g.jobs), ...j.rest];
  // A job stays where it was when the page opened, whatever its switch says.
  if (!rest.current || rest.current.role !== who.role) rest.current = { role: who.role, tasks: new Set(j.rest.map((x) => x.task)), order: all.map((x) => x.task) };
  const still = rest.current.tasks, order = rest.current.order;
  // Off sorts first in jobsOf: without this the switch would move from under the thumb, and the next tap hit another job.
  all.sort((x, y) => order.indexOf(x.task) - order.indexOf(y.task));
  const used = all.filter((x) => !still.has(x.task)), idle = all.filter((x) => still.has(x.task));
  const acts = actsBy(b, actsOn(b, dayOf(now.value)), who.id), out = looks(acts).length, payer = holdersOf(b, 'payroll.run')[0], many = b.people.filter((x) => loginRole(x.role) === loginRole(who.role));
  const toggle = (k: string) => setOpen(open === k ? '' : k), day = saidOn(`person:${who.id}:off`);
  const setOff = (off: boolean) => flip({ do: 'savePerson', person: { id: who.id, off } }, off ? 'Off today' : 'At work');
  return (
    <main class="ow-u-team-person">
      <PersonTop who={who}>
        <div class="figs">
          <button type="button" aria-label={`Pay ${perWord(who.per)}, ${who.pay ? money(who.pay) : 'none'}. Change it`} aria-expanded={open === 'pay'} onClick={() => toggle('pay')}><span>Pay {perWord(who.per)}<Mark name="edit" size={13} /></span><b class="mono">{who.pay ? money(who.pay) : '0'}</b><small>{payer ? `${payer.first} hears` : 'Nobody is told'}</small></button>
          <div><span>Decided</span><b class="mono">{decided(acts).length}</b><small>today</small></div>
          <div><span>Stand out</span><b class={out ? 'mono out' : 'mono'}>{out}</b><small>today</small></div>
        </div>
        <Segment label="Today" dark items={[{ id: 'in', word: 'At work', icon: 'check' }, { id: 'off', word: 'Off today', icon: 'moon' }]} on={who.off ? 'off' : 'in'} busy={!!day && day.state === 'sending'} onPick={(v) => setOff(v === 'off')} />
      </PersonTop>
      <div class="body">
        <ShopBands />
        {open === 'pay' && <Pay b={b} who={who} onDone={() => setOpen('')} />}
        {many.length > 1 && used.length + idle.length > 0 && <p class="shared"><span class="faces">{many.slice(0, 5).map((x) => <Face key={x.id} who={x} size={24} ring="var(--ground)" />)}</span>{`One switch for all ${many.length}`}</p>}
        {grouped(used).map((g) => <Jobs key={g.word} b={b} who={who} {...g} />)}
        {idle.length > 0 && <Fold word="Not used today" right={<span class="mono">{idle.length}</span>} open={open === 'rest' || used.length === 0} onTap={() => toggle('rest')}>{grouped(idle).map((g) => <Jobs key={g.word} b={b} who={who} {...g} />)}</Fold>}
        <Fold word="Phone" right={<span class="mono">{who.phone ? phoneText(who.phone) : 'No number'}</span>} open={open === 'phone'} onTap={() => toggle('phone')}><PhoneEdit b={b} who={who} onDone={() => (p.params.open === 'phone' ? nav.back() : setOpen(''))} /></Fold>
        <Fold word="Role" right={ROLE_WORD[who.role]} open={open === 'role'} onTap={() => toggle('role')}><RoleEdit b={b} who={who} onDone={() => setOpen('')} /></Fold>
        <LinkRow who={who} />
      </div>
    </main>
  );
}
