/*
 * The Log (Log.png phones 1 to 8). `log` and `log/act` are started from the shared parts, to show them in use. Builder B:
 * finish them (more, As usual, another day, limits, who asked, the bill), then the other ids of the `log` area.
 */
import type { JSX } from 'preact';
import { askBehind, byPerson, decided, looks, looksWith, numberIn, personOf, priceAt, sameThing, shortTitle, strip, timeOf } from '../../../core/owner/rules.ts';
import { tells, willBe } from '../../../core/owner/words.ts';
import { money } from '../../../core/money.ts';
import { dayOf } from '../../../core/time.ts';
import type { ScreenDef } from '../../../ui/stack.ts';
import { CallRound, Card, Pill, Round, Rows, Sec, WasNow, Why } from '../parts/bits.tsx';
import { Face } from '../parts/glyph.tsx';
import { Strip } from '../parts/hero.tsx';
import { justNow, Looks, putBack, Thin } from '../parts/row.tsx';
import { Empty, ShopBands } from '../parts/say.tsx';
import { Earns, Paper, PriceTrack, Sides, StepDock, Thread, type StepItem } from '../parts/step.tsx';
import { Counts, DayStrip } from '../parts/strip.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, dayActs, now, saidOn, useClaim } from '../shell/store.ts';
import './log.css';

function Log(p: { params: Params }): JSX.Element | null {
  const b = books.value, today = dayOf(now.value), day = String(p.params.day || today);
  if (!b) return null;
  const acts = dayActs(day) || [], who = byPerson(b, decided(acts)), out = looksWith(acts, justNow());
  return (
    <main>
      <header class="ow-u-log-hero">
        <div><h1>Log</h1><b class="mono">{decided(acts).length}</b><span><i />stands out</span><Round dark icon="search" label="Search" onClick={() => nav.push('log/search')} /><Round dark icon="calendar" label="Another day" onClick={() => nav.push('log/days')} /></div>
        <DayStrip days={strip(b, now.value)} on={day} onPick={(d) => nav.replace('log', { day: d })} />
      </header>
      <div class="own-page">
        <ShopBands />
        <Counts label="Who decided" items={[{ id: null, word: 'All', n: decided(acts).length }, ...who.map((w) => ({ id: w.id, word: w.name, n: w.n }))]} on={null} onPick={(id) => { if (id != null) nav.push('log/person', { who: id, day }); }} />
        {out.length ? <Sec title="Worth a look" right={looks(acts).length} /> : <Empty icon="check" title="All as usual" sub={`${decided(acts).length} decided`} />}
        <Looks acts={out} most={5} compact />
      </div>
    </main>
  );
}

function Decision(p: { params: Params }): JSX.Element | null {
  const b = books.value, id = String(p.params.id), a = b && b.log.acts.find((x) => x.id === id), said = saidOn('act:' + id);
  useClaim('act:' + id);
  if (!b || !a) return <Paper><Strip title="Log" /><Empty icon="check" title="Not in the log" /></Paper>;
  const who = a.who.role === 'auto' ? null : personOf(b, a.who.id), item = b.items.find((x) => x.id === a.ref.product), ask = askBehind(b, a), back = !!a.answered, same = sameThing(b, a);
  const old = numberIn(a.kind, a.before), cur = numberIn(a.kind, a.after), cost = a.kind === 2 && item ? item.cost : null;
  const [was, is] = back ? [a.now, a.answered?.now || ''] : [a.was, a.now];
  const steps: StepItem[] = [...(ask ? [{ who: ask.by, at: ask.at, word: 'Asked', sub: ask.words }] : []), { who, at: a.at, word: `${who ? who.first : 'By itself'} · ${a.word}`, sub: a.was && a.now ? <WasNow was={a.was} now={a.now} size={13} /> : a.note }];
  if (a.answered) steps.push({ who: personOf(b, b.me), at: a.answered.at, word: `${a.answered.by} · Put back`, sub: <WasNow was={a.now || ''} now={a.answered.now} size={13} />, good: true });
  return (
    <Paper>
      <Strip title={a.title} sub={`${who ? who.first : 'By itself'} · ${a.word} ${timeOf(a)}`} lead={<Face who={who} size={44} />} right={<CallRound who={who} />} />
      {a.why && !back && <div><Why>{a.why.words}</Why></div>}
      {was && is && <Card><Sides was={was} now={is} back={back} />{cost && old != null && cur != null && <><div style={{ paddingTop: '12px' }}><PriceTrack cost={cost} was={priceAt(cost, old)} now={priceAt(cost, back ? old : cur)} back={back} /></div><Earns one="A bag" was={priceAt(cost, back ? cur : old) - cost} now={priceAt(cost, back ? old : cur) - cost} back={back} /></>}</Card>}
      <Thread steps={steps} />
      {same.length > 0 && <><Sec title={`${shortTitle(a).split(' ')[0]} today`} right={same.length} /><Rows>{same.map((x) => <Thin key={x.id} act={x} lead="word" />)}</Rows></>}
      {back ? null : a.step === 'set'
        ? <StepDock title="Goes back to" value={`${willBe(a, null)}${cost && old != null ? ` · ${money(priceAt(cost, old))}` : ''}`} tells={tells(b, { do: 'stepIn', actId: a.id, value: null })} icon="undo" go="Put back" onGo={() => putBack(a)} said={said}><Pill tone="ghost" icon="edit" onClick={() => nav.push('log/value', { id: a.id })}>Another value</Pill></StepDock>
        : who && <StepDock title="Can’t be put back" value={a.instead || ''} icon="call" go={`Call ${who.first}`} href={`tel:${who.phone.replace(/[^\d+]/g, '')}`}><Face who={who} size={44} ring="navy" /></StepDock>}
    </Paper>
  );
}

export const screens: Record<string, ScreenDef> = { log: { view: Log }, 'log/act': { view: Decision } };
