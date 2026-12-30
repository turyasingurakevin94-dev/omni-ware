/*
 * Today (canvas "Sourcing app · all pages", Today · the home page; Kevin, 30 Dec 2026: "cards of different sizes,
 * different actions together … my eyes would hurt"). The four On the move tiles are the filter: tap one and its
 * asks are the list under it, each one short line of the same size. A line opens its stage page, where the work is.
 *
 * Nothing is shown twice. A supplier's prices (to ask, to enter, new ones they sent) are in Today's prices, whose
 * line carries the red count of new prices to answer; searches that found nothing and Clean-up are on their own
 * page, opened from You (today/clean).
 */
import type { JSX } from 'preact';
import { needsYou, onTheMove, tiles, WORD } from '../../../core/sourcing/rules.ts';
import type { Ask, MoveStage, SourcingBooks } from '../../../core/sourcing/types.ts';
import { leadAsker } from '../../../core/sourcing/rules.ts';
import { Calm } from '../../../ui/Calm.tsx';
import { Icon } from '../../../ui/icons.tsx';
import type { Params } from '../shell/nav.ts';
import { nav } from '../shell/nav.ts';
import { books, kept, now, online } from '../shell/store.ts';
import { Face } from '../parts/marks.tsx';
import { DoneCard } from './Done.tsx';
import { Hero, MoveTiles, PricesLine } from './Hero.tsx';
import { Lead } from './Row.tsx';
import { asksWord, askFact, askWho, EMPTY, firstStage } from './rules.ts';
import './today.css';

/** One ask, one line: who asked, its name, how many and where it is; the whole line opens it on its stage page. */
function Line(p: { a: Ask; stage: MoveStage }): JSX.Element {
  const { a } = p, x = leadAsker(a), sub = [askWho(a), askFact(a)].filter(Boolean).join(' · ');
  return (
    <button type="button" class="ow-s-today-line" data-row={'ask:' + a.id} aria-label={[a.name, sub, a.clientWaits ? WORD.clientWaits : ''].filter(Boolean).join(', ')}
      onClick={() => nav.push('today/stage', { stage: p.stage, ask: a.id })}>
      {x ? <Face face={{ initials: x.initials, tint: x.tint, web: x.kind === 'website' }} size={38} /> : <Lead icon="eye" />}
      <span class="t"><b>{a.name}</b><span class="mono">{sub || 'Nobody asked yet'}</span></span>
      {a.clientWaits && <span class="ow-s-today-warnchip">{WORD.clientWaits}</span>}
      <Icon name="chevron-right" size={18} stroke={2} />
    </button>
  );
}

/** Nothing on the move at all: what was done today, and whether anything still waits (their prices). */
function AllClear(p: { b: SourcingBooks; n: number }): JSX.Element {
  const waits = needsYou(p.b, p.n).some((r) => r.kind !== 'miss');
  return <DoneCard b={p.b} now={p.n} head={waits ? 'Nothing on the move' : WORD.nothingWaits} />;
}

export function Today(p: { params: Params }): JSX.Element {
  const b = books.value, n = now.value;
  if (!b) return <main class="ow-s-today-main" aria-busy="true" />;
  const t = tiles(b, n), all = t.reduce((c, x) => c + x.count, 0);
  const picked = t.find((x) => x.stage === p.params.stage), stage = picked ? picked.stage : firstStage(t);
  const asks = onTheMove(b).filter((x) => x.stage === stage).map((x) => x.ask);
  return (
    <>
      <Hero b={b} now={n} offline={!online.value} waiting={kept.value.filter((k) => k.state !== 'refused').length} />
      <main class="ow-s-today-main">
        <PricesLine b={b} now={n} />
        <h2 class="ow-s-today-head"><span>{WORD.onMove}</span><b class="mono">{asksWord(all)}</b></h2>
        <MoveTiles b={b} now={n} on={all ? stage : undefined} go={(s: MoveStage) => nav.replace('today', { stage: s })} />
        {!all ? <AllClear b={b} n={n} /> : asks.length ? asks.map((a) => <Line key={a.id} a={a} stage={stage} />) : <Calm title={EMPTY[stage]} />}
      </main>
    </>
  );
}
