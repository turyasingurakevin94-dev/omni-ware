/*
 * One decision, opened (Log 3, 5, 6, 7): what it was and is, as the thing it is about reads best (a price on its scale, a
 * limit with what is used of it, a bill with where its money went, else its figure), how it came about, and the one way
 * on: Put back, or Call. Every kind (handover.md §1) opens here; what the log does not hold is left out, never guessed.
 */
import type { ComponentChildren, JSX } from 'preact';
import { money } from '../../../core/money.ts';
import { firstWord, orderNo } from '../../../core/names.ts';
import { askBehind, figuresOf, sameThing, timeOf } from '../../../core/owner/rules.ts';
import type { Act, OwnerBooks } from '../../../core/owner/types.ts';
import { isLimit, tells, willBe } from '../../../core/owner/words.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import type { Ms } from '../../../core/types.ts';
import { cx } from '../../../ui/util.tsx';
import { Bar, CallRound, Card, Chip, More, Pill, Rows, Sec, WasNow, Why } from '../parts/bits.tsx';
import { Face } from '../parts/glyph.tsx';
import { Strip } from '../parts/hero.tsx';
import { putBack, Thin } from '../parts/row.tsx';
import { Empty, Tell } from '../parts/say.tsx';
import { Earns, Paper, PriceTrack, Sides, StepDock, Thread, type StepItem } from '../parts/step.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, now, saidOn, useClaim, wentOn } from '../shell/store.ts';
import { CallDock, useKept } from './bits.tsx';
import { amountBeside, amountWord, billOr, callFor, choiceOf, figureHead, goneOf, limitUse, plainName, priced, priceWith, trail, whoOf, type Gone, type Priced, type Use } from './rules.ts';

const SHORT = 10, CHIP = 26, CELLS = 31, SAME = 5;
const mono = (s: string): string | undefined => (/^[−-]?[\d#]/.test(s) ? 'mono' : undefined);

/** Was and Now side by side; a long word (a stage, a name) one over the other. */
function Change(p: { was: string; now: string; back: boolean }): JSX.Element {
  if (Math.max(p.was.length, p.now.length) <= SHORT) return <Sides was={p.was} now={p.now} back={p.back} />;
  return <div class={cx('ow-u-log-change', p.back && 'back')}><div><span>Was</span><s class={mono(p.was)}>{p.was}</s></div><div><span>Now</span><b class={mono(p.now)}>{p.now}</b></div></div>;
}
/** The price on its scale: `was` the old mark (null: gone), `now` the new one; what one earns, `from` before. */
export function PriceCard(p: { x: Priced; was: number | null; now: number; from: number | null; back?: boolean }): JSX.Element {
  const { x } = p;
  return <><PriceTrack cost={x.cost} was={p.was ?? p.now} now={p.now} back={p.back} />{p.from != null && <Earns one={`A ${x.unit}`} was={p.from - x.cost} now={p.now - x.cost} back={p.back} />}</>;
}
/** What is used of a limit, and the days they have to pay. */
export function UseCard(p: { u: Use }): JSX.Element {
  const { u } = p, over = u.left < 0;
  return (
    <div class="ow-u-log-use">
      <div class="two"><p><span>On credit now</span><b class="mono">{money(u.used)}</b></p><p><span>{over ? 'Over' : 'Left'}</span><b class={cx('mono', over && 'over')}>{money(Math.abs(u.left))}</b></p></div>
      <Bar h={12} parts={over ? [[u.limit / u.used, 'navy'], [-u.left / u.used, 'amber']] : [[u.used / u.limit, 'navy']]} />
      {u.days != null && u.due && <div class="days">{u.days <= CELLS && <div aria-hidden="true">{Array.from({ length: u.days }, (_, i) => <i key={i} />)}</div>}<p><span>{`From ${dayLabel(u.from)}`}</span><b>{`${u.days} day${u.days === 1 ? '' : 's'} · ${dayLabel(u.due)}`}</b></p></div>}
    </div>
  );
}
const Key = (p: { amber?: boolean; word: string; n: number }): JSX.Element => <p><i class={p.amber ? 'amber' : undefined} /><span>{p.word}</span><b class="mono">{money(p.n)}</b></p>;
function GoneCard(p: { a: Act; g: Gone; note: ComponentChildren }): JSX.Element {
  const { a, g } = p;
  return (
    <Card class="ow-u-log-figure">
      <header><div><span>{a.ref.orderNo ? `${billOr(a)} ${a.ref.orderNo}` : a.word}</span><s class="mono">{money(g.total)}</s></div>{p.note}</header>
      {g.paid > 0 && <><Bar h={12} parts={[[g.paid / g.total, 'amber'], [g.never / g.total, 'dash']]} /><div class="keys"><Key amber word={g.paidWord} n={g.paid} />{g.never > 0 && <Key word="Never paid" n={g.never} />}</div></>}
      {g.owed && <footer><span>{`${firstWord(a.title)} owed · ${timeOf(a)}`}</span><WasNow was={money(g.owed.was)} now={money(g.owed.now)} size={15} /></footer>}
    </Card>
  );
}
/** A decision with no before: its one figure, and the amount when that says more. */
function FigureCard(p: { a: Act; note: ComponentChildren }): JSX.Element | null {
  const { a } = p, f = figuresOf(a), big = f.now, beside = a.now ? amountBeside(a) : null;
  if (!big) return null;
  const text = big.replace(/ · /g, '\n');
  return <Card class="ow-u-log-figure"><header><div><span>{figureHead(a)}</span>{f.struck ? <s class={mono(big)}>{big}</s> : <b class={mono(big)}>{text}</b>}</div>{p.note}</header>{beside != null && <footer><span>{amountWord(a)}</span><b class="mono">{money(beside)}</b></footer>}</Card>;
}

/** Said on it here and not with the server yet, or already: what it has become. */
function answerOf(b: OwnerBooks, a: Act): { now: string; at: Ms; by: string; value: Act['after'] | null; back: boolean } | null {
  const x = saidOn('act:' + a.id), me = b.people.find((p) => p.id === b.me), old = willBe(a, null);
  if (x && x.state !== 'refused' && x.say.do === 'stepIn') { const v = willBe(a, x.say.value); return { now: v, at: x.at, by: me ? me.first : 'You', value: x.say.value || a.before, back: v === old }; }
  if (!a.answered) return null;
  const w = wentOn('act:' + a.id), value = w && w.say.do === 'stepIn' ? w.say.value || a.before : a.answered.now === old ? a.before : null;
  return { now: a.answered.now, at: a.answered.at, by: firstWord(a.answered.by), value, back: a.answered.now === old };
}

export function Decision(p: { params: Params }): JSX.Element | null {
  const b = books.value, id = String(p.params.id), a = b && b.log.acts.find((x) => x.id === id), said = saidOn('act:' + id), went = wentOn('act:' + id), all = useKept(p.params, 'same', false);
  useClaim('act:' + id);
  if (!b) return null;
  if (!a) return <Paper><Strip title="Log" /><Empty icon="log" title="Not on this phone" sub="find its day"><Pill icon="calendar" onClick={() => nav.replace('log/days')}>Days</Pill></Empty></Paper>;
  const who = whoOf(b, a), ans = answerOf(b, a), today = dayOf(now.value), order = a.ref.orderNo || (a.ref.order != null ? orderNo(a.ref.order) : null);
  const was = ans ? a.now : a.was, is = ans ? ans.now : a.now, changed = !!was && !!is, x = priced(b, a), gone = changed ? null : goneOf(b, a), use = limitUse(b, a, ans ? Number((ans.value || {}).limit) || null : undefined);
  const story = trail(b, a), ask = askBehind(b, story.find((s) => s.kind !== 25) || a), noteAs = a.note && a.note.length <= CHIP && !changed ? <Chip icon={a.kind === 9 || a.kind === 10 ? 'swap' : undefined}>{a.note}</Chip> : null, note = a.note && !noteAs ? a.note : null;
  const beside = changed && !ans ? amountBeside(a) : null, figure = gone ? <GoneCard a={a} g={gone} note={noteAs} /> : !changed && figuresOf(a).now ? <FigureCard a={a} note={noteAs} /> : null;

  // Its order is said once: over its amount, or as a chip.
  const ofOrder = !!order && !gone && !(figure && figureHead(a).includes(order));

  const step = (s: Act): StepItem => {
    const w = whoOf(b, s), f = figuresOf(s), mine = s.id === a.id;
    return { who: w.face, at: s.at, word: ans && mine ? `${w.name} · ${s.word}` : s.word, sub: ans && mine && a.was && a.now ? <WasNow was={a.was} now={a.now} size={13} /> : mine ? note || (figure ? null : a.note) : s.note, right: story.length ? (f.struck ? <s>{f.now}</s> : f.now) : null };
  };
  const steps: StepItem[] = [
    ...(ask ? [{ who: ask.by, at: ask.at, word: 'Asked', sub: (ask.words !== a.note && ask.words) || ask.note || null }] : []), ...(story.length ? story : [a]).map(step),
    ...(ans ? [{ who: b.people.find((y) => y.id === b.me) || null, at: ans.at, word: `${ans.by} · ${ans.back ? 'Put back' : 'Changed'}`, sub: was ? <WasNow was={was} now={ans.now} size={13} /> : ans.now, good: true }] : []),
  ];
  const told = steps.length > 1 || !!note || (!changed && !figure), same = story.length ? [] : sameThing(b, a), few = all.value ? same : same.slice(0, SAME), chips = (a.why && !ans) || (a.kind === 6 && order && a.word === 'On credit') || a.day !== today || ofOrder;
  const nowPrice = x && ans ? priceWith(x.cost, ans.value) : x && x.now, wasPrice = x && (ans ? (ans.back ? null : x.now) : x.was), call = callFor(b, a), choice = choiceOf(b, a);

  return (
    <Paper>
      <div class="ow-u-log-act">
        <Strip title={a.title || a.word} sub={`${who.name} · ${a.word} ${timeOf(a)}`} lead={<Face who={who.face} size={44} />} right={a.step === 'set' || ans ? <CallRound who={who.person && who.person.id !== b.me ? who.person : null} /> : null} />
        {chips && <div class="chips">{a.why && !ans && <Why>{a.why.words}</Why>}{order && a.kind === 6 && a.word === 'On credit' ? <Chip icon="truck">{`${order} stays on credit`}</Chip> : ofOrder ? <Chip icon="receipt">{`${billOr(a)} ${order}`}</Chip> : null}{a.day !== today && <Chip icon="calendar">{dayLabel(a.day)}</Chip>}</div>}
        {changed && (
          <Card>
            <Change was={was as string} now={is as string} back={!!ans} />
            {x && nowPrice != null && <div class="scale"><PriceCard x={x} was={wasPrice} now={nowPrice} from={ans ? x.now : x.was} back={!!ans} /></div>}
            {use && <UseCard u={use} />}
            {beside != null && <footer class="ow-u-log-beside"><span>{amountWord(a)}</span><b class="mono">{money(beside)}</b></footer>}
          </Card>
        )}
        {figure}
        {!changed && use && <Card><UseCard u={use} /></Card>}
        {went && <div class="told"><Tell tells={tells(b, went.say)} done two /></div>}
        {told && <Thread steps={steps} />}
        {same.length > 0 && <><Sec title={`${plainName(a)} ${a.day === today ? 'today' : 'that day'}`} right={same.length} /><Rows>{few.map((y) => <Thin key={y.id} act={y} lead="word" />)}<More n={same.length - few.length} on={() => { all.value = true; }} /></Rows></>}
        {a.step === 'set' && (!ans || said)
          ? <StepDock title="Goes back to" value={`${willBe(a, null)}${x && x.was != null ? ` · ${money(x.was)}` : ''}`} tells={tells(b, { do: 'stepIn', actId: a.id, value: null })} icon="undo" go="Put back" onGo={() => putBack(a)} said={said}>{choice && <Pill tone="ghost" icon="edit" onClick={() => nav.push('log/value', { id: a.id })}>Another value</Pill>}</StepDock>
          : a.step !== 'set' && !ans && <CallDock title="Can’t be put back" value={a.instead || (isLimit(a.kind) ? 'Ask for a new limit' : 'It is done')} who={call} />}
      </div>
    </Paper>
  );
}
