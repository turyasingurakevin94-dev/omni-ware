/* Team & rules itself (Team 1): the people, the five numbers and who set each, Save a copy, and the two ways on. */
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { scopeOf } from '../../../core/owner/ops.ts';
import { goalOf, personOf, staffOf, teamCards, wages } from '../../../core/owner/rules.ts';
import type { OwnerBooks } from '../../../core/owner/types.ts';
import { tells } from '../../../core/owner/words.ts';
import { Card, Chip, Pill, Rows, Sec } from '../parts/bits.tsx';
import { Mark, Tile, type MarkName } from '../parts/glyph.tsx';
import { NumberRow, PickNumber, TeamCard } from '../parts/rule.tsx';
import { Band, Later, ShopBands, Tell } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { again, books, drop, saidOn, say, undo, useClaim, wentOn } from '../shell/store.ts';
import { CopyRow } from './bits.tsx';
import { FigureInput } from './pay.tsx';
import { cardRows, numberBad, numbersOf, type Num } from './rules.ts';

const ICON: Record<Num['key'], MarkName> = { prices: 'tag', markup: 'percent', hold: 'lock', summary: 'moon' };
const UNIT: Record<Num['key'], string> = { prices: 'A day', markup: 'Percent', hold: 'Days', summary: '' };

/** Opened where it stands: the value is the Set, with Undo. `was`: what it was before the tap. */
function Open(p: { b: OwnerBooks; n: Num; was: string; onClose: () => void }): JSX.Element {
  const { b, n, was } = p, scope = scopeOf(n.say(n.at || 0)), x = saidOn(scope), went = wentOn(scope), t = tells(b, n.say(n.at || 0)), [typed, setTyped] = useState<string | null>(null), v = Number(typed), bad = typed ? numberBad(n, v) : null, ok = !!typed && !bad && v !== n.at;
  useClaim(scope);
  const pick = (v: number) => {
    // Changed again while Undo runs: the first never goes, so they hear once.
    if (x && x.state !== 'refused' && !undo(x.key)) return;
    if (n.wordOf(v) !== (x && x.state !== 'refused' ? was : n.word)) say(n.say(v), n.wordOf(v));
  };
  const set = () => { if (ok) { pick(v); setTyped(null); } };
  const moving = x && x.state !== 'refused', line = !x ? went ? <Tell tells={tells(b, went.say)} done /> : t.how === 'none' ? null : <Tell tells={{ ...t, words: n.name }} />
    : x.state === 'refused' ? <Band tone="bad" title={`Not saved · still ${n.word}`} sub={x.why}><Pill onClick={() => { void again(x.key); }}>Try again</Pill></Band>
    : <div class="line">{x.state === 'held' ? <Later who={x.who} /> : x.state === 'kept' ? <Chip tone="warn" icon="clock">Not sent yet</Chip> : <span class="own-tell"><Mark name="spin" size={13} />Sending</span>}<i />{x.state !== 'sending' && <Pill icon="undo" onClick={() => undo(x.key)}>Undo</Pill>}</div>;
  return (
    <div class="open">
      <PickNumber icon={ICON[n.key]} name={n.name} now={moving && was !== n.word ? was : n.word} next={moving && was !== n.word ? n.word : null} opts={n.opts} on={n.at ?? -1} off={!!x && x.state === 'sending'} onPick={(o) => { setTyped(null); pick(o); }}>
        {n.most != null && !moving && (typed == null ? <Pill icon="edit" onClick={() => setTyped('')}>Another value</Pill>
          : <form class="ow-u-team-another" onSubmit={(e) => { e.preventDefault(); set(); }}><label class="own-field"><Mark name={ICON[n.key]} size={20} /><span><small>{bad || UNIT[n.key]}</small><FigureInput label={`${n.name}, another value`} value={typed} focus onInput={setTyped} /></span><Pill tone="navy" off={!ok} onClick={set}>Set</Pill></label></form>)}
        {line}
      </PickNumber>
      <button type="button" class="shut" aria-label={`Close ${n.name}`} onClick={() => { if (x && x.state === 'refused') void drop(x.key); p.onClose(); }} />
    </div>
  );
}

export function Team(p: { params: Params }): JSX.Element | null {
  const b = books.value, [open, setOpen] = useState(p.params.open ? String(p.params.open) : ''), was = useRef<Record<string, string>>({});
  if (!b) return null;
  const goal = goalOf(b), staff = staffOf(b), nums = numbersOf(b), toGoal = () => nav.push('team/goal', {});
  // What each number was before the tap: the books already have the new one in them.
  nums.forEach((n) => { const x = saidOn(scopeOf(n.say(n.at || 0))); if (!x || x.state === 'refused') was.current[n.key] = n.word; });
  return (
    <main class="ow-u-team">
      <header><h1>Team & rules</h1><Pill tone="navy" icon="plus" onClick={() => nav.push('team/hire')}>Hire</Pill></header>
      <ShopBands />
      {staff.length > 0 ? <>
        <p><b>{staff.length === 1 ? '1 person' : `${staff.length} people`}</b><span><span class="mono">{money(wages(b))}</span> a month</span></p>
        <div class="people">{cardRows(teamCards({ people: staff })).map((r, i) => <div class="cards" key={i}>{r.map((c) => <TeamCard key={c.word} {...c} />)}</div>)}</div>
      </> : <Card><div class="nobody"><Tile icon="people" size={38} /><b>Only you so far</b></div></Card>}
      <section>
        <Sec title="Numbers" right="Set by" />
        <Rows>
          {goal ? <NumberRow icon="target" name="Shop’s goal" value={money(goal)} by={personOf(b, b.numbers.setBy.goal)} on={toGoal} /> : <div class="nobody"><Tile icon="target" size={34} /><b>No goal yet</b><Pill onClick={toGoal}>Set</Pill></div>}
          {nums.map((n) => (n.key === open ? <Open key={n.key} b={b} n={n} was={was.current[n.key] || n.word} onClose={() => setOpen('')} /> : <NumberRow key={n.key} icon={ICON[n.key]} name={n.name} value={n.word} by={personOf(b, b.numbers.setBy[n.key])} on={() => setOpen(n.key)} />))}
        </Rows>
      </section>
      <CopyRow />
      <div class="halves"><button type="button" onClick={() => nav.push('team/setup')}><Mark name="sliders" size={18} />Set-up</button><button type="button" onClick={() => nav.push('team/keep')}><Mark name="trash" size={18} />Delete or restore</button></div>
    </main>
  );
}
