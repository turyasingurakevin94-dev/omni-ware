/*
 * Cash back from a trip (Today p3, states 3): Gave, each stop paid, what should come back; the slide books it all.
 * Differs: type it. Paid over: the same slide pays him back. An agent's cash is counted on the same sheet (Agent.tsx).
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { gapWord } from '../../../core/accounts/count.ts';
import { handOn } from '../../../core/accounts/hand.ts';
import { tripBack } from '../../../core/accounts/needs.ts';
import type { AccountsBooks, TripCash } from '../../../core/accounts/types.ts';
import { orderNo } from '../../../core/names.ts';
import { dayLabel, dayOf, whenShort } from '../../../core/time.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { fig } from '../../../ui/Money.tsx';
import { MoneySlide } from '../parts/moneySlide.tsx';
import { ThenNow } from '../parts/hand.tsx';
import { Told } from '../parts/glyph.tsx';
import type { Params } from '../shell/nav.ts';
import { books, now, retry, slideNow, waitingFor } from '../shell/store.ts';
import { AgentCount } from './Agent.tsx';
import { CountDock } from './CountDock.tsx';
import { NotSent, Say } from '../parts/say.tsx';
import { Frame, None, useSlide, Went } from './parts.tsx';
import { byRole, countedWord, firstOf, memberOf } from './rules.ts';

/** Each stop's shade; the bar and its square agree. */
const SHADE = ['#16203C', '#5A6A9C', '#A9B4D2', '#7E6A9C', '#C7A9C4'];
const shade = (i: number): string => SHADE[i % SHADE.length];
interface Shot { was: number; now: number; given: number; counted: number; over: number; gap: number; at: number }

export function TripSheet(p: { params: Params }): JSX.Element | null {
  const b = books.value;
  if (!b) return null;
  if (p.params.agent) return <AgentCount b={b} id={String(p.params.agent)} />;
  const t = b.trips.find((x) => x.id === p.params.trip && x.givenAt != null);
  return t ? <Count b={b} t={t} /> : <Frame title="Cash back"><None icon="wallet" title={`Nothing with ${firstOf(byRole(b, 'buyer'), 'the Buyer')}`} /></Frame>;
}

function Stops(p: { t: TripCash; paid: number; back: number; over: number; now: number }): JSX.Element {
  const { t } = p;
  return (
    <div class="ow-a-today-card trip">
      {p.over > 0
        ? <div class="three"><span><small>Gave</small><b class="mono">{fig(t.given)}</b></span><span><small>Paid</small><b class="mono">{fig(p.paid)}</b></span><span><small>Paid over</small><b class="mono warn">{fig(p.over)}</b></span></div>
        : <div class="gave"><span><b>Gave</b><small class="mono">{`${dayLabel(t.givenAt as number)} · ${whenShort(t.givenAt as number, p.now).slice(-5)}`}</small></span><strong class="mono">{fig(t.given)}</strong></div>}
      <span class="ow-a-today-bar thick" aria-hidden="true">{t.stops.map((s, i) => <i key={i} style={{ flexGrow: s.amount, background: shade(i) }} />)}{p.back > 0 && <i style={{ flexGrow: p.back, background: '#6FDCB0' }} />}</span>
      {t.stops.map((s, i) => (
        <div key={i} class="stop"><i style={{ background: shade(i) }} /><span><b>{s.supplier}</b>{s.orders.length > 0 && <small class="mono">{s.orders.map(orderNo).join(' · ')}</small>}</span><strong class="mono">{fig(-s.amount)}</strong></div>
      ))}
      {!p.over && <div class="paid"><b>{t.stops.length ? 'Paid' : 'Not used'}</b><strong class="mono">{fig(t.stops.length ? -p.paid : t.given)}</strong></div>}
    </div>
  );
}

function Count(p: { b: AccountsBooks; t: TripCash }): JSX.Element {
  const { b, t } = p, x = tripBack(t), who = memberOf(b, t.who), name = firstOf(who, 'The Buyer'), ruth = firstOf(byRole(b, 'manager'));
  const [typed, setTyped] = useState<string | null>(null), s = useSlide<Shot>();
  const cash = handOn(b, dayOf(now.value)).split.cash, kept = waitingFor('countTrip', (a) => a[0] === t.id);
  const counted = x.over ? 0 : typed != null ? Number(typed) || 0 : x.back, gap = x.over ? 0 : counted - x.back, after = cash - x.over + counted;
  const lead = (size: number) => (who ? <Avatar initials={who.initials} tint={who.tint} size={size} font={size < 30 ? 12 : undefined} /> : null);
  const at = t.handedInAt == null ? '' : ` · handed in ${whenShort(t.handedInAt, now.value)}`;
  const frame = { title: x.over ? `${name} paid over` : t.handedInAt == null || !t.stops.length ? `With ${name}` : `${name} is back`, sub: t.stops.length || t.handedInAt == null ? `Trip${at}` : 'Trip not started', lead: lead(44) };
  const pair = (v: Shot, good = false) => <div class="ow-a-today-pair"><ThenNow account="cash" was={v.was} now={v.now} good={good} /><ThenNow label={`With ${name}`} lead={lead(24)} was={v.given} now={0} /></div>;
  const shot: Shot = { was: cash, now: after, given: t.given, counted, over: x.over, gap, at: now.value };

  if (s.done || t.countedAt != null) {
    const d = s.done, g = d ? d.gap : (t.counted || 0) - x.back, title = x.over ? `Paid back ${fig(x.over)}` : countedWord(g);
    return (
      <Frame {...frame}>
        <Went warn={g !== 0} title={title} sub={`${fig(x.over || (t.counted ?? counted))} · ${whenShort(t.countedAt ?? now.value, now.value)}`} />
        {d && pair(d, g === 0)}
        <Told who={g && ruth ? `${name}, ${ruth}` : name} words={title} done={g === 0} />
      </Frame>
    );
  }
  if (t.handedInAt == null) return <Frame {...frame}><Stops t={t} {...x} back={t.stops.length ? x.back : 0} now={now.value} /></Frame>;
  if (kept && kept.state !== 'refused') {
    return (
      <Frame {...frame}>
        <Say title="Not sent yet" sub="Kept on this phone" />
        <div class="ow-a-today-card keptrow">{lead(40)}<span class="ow-a-today-t"><b>{frame.title}</b><small class="mono">{`${fig(x.over || Number(kept.args && (kept.args as unknown[])[1]))} · ${x.over ? 'Paid back' : 'Counted'}`}</small></span><NotSent /></div>
      </Frame>
    );
  }
  const bad = s.err || (kept ? kept.reason : null), err = bad ? { title: x.over ? 'Not paid. Nothing booked' : 'Not counted. Nothing booked', sub: bad } : null;
  // Refused after it was kept: the same write goes again, with its key; otherwise the slide as it stands.
  const commit = () => (kept ? retry(kept.id) : s.run(() => slideNow('trip:' + t.id, 'countTrip', t.id, counted, x.over > 0), shot));
  const dock = x.over ? (
    <>
      {err && <Say bad {...err} />}
      <div class="ow-a-today-over">{lead(36)}<span><small>Paid over</small><Told who={name} words={`Paid back ${fig(x.over)}`} navy /></span><strong class="mono">{fig(x.over)}</strong></div>
      {x.over > cash ? <MoneySlide label={`Only ${fig(cash)} in Cash`} state="blocked" onCommit={() => undefined} /> : <MoneySlide key="pay" label={err ? 'Try again' : `Pay ${name} ${fig(x.over)}`} sendWord="Sending" onCommit={commit} />}
    </>
  ) : (
    <CountDock label="Cash back" expected={x.back} typed={typed} onType={setTyped} err={err} onCommit={commit}
      told={<Told who={gap && ruth ? `${name}, ${ruth}` : name} words={gap ? gapWord(gap) : 'Counted'} navy />} />
  );
  return <Frame {...frame} dock={dock}><Stops t={t} {...x} now={now.value} />{typed !== '' && pair(shot)}</Frame>;
}
