/*
 * An On the move stage (board Pipeline p1 "On the move · Looking · 2 asks"): the navy head with Back, the four
 * tiles (the open one ringed; another opens in place), then one card per ask in the stage: its name, how many and
 * who asked on top, and inside it the rows that move it on. The first card is open, the rest folded.
 * `stage: 'listed'` is the week's list (the hero's figure opens it; it is not repeated at the foot of every stage).
 * `ask` scrolls to that ask.
 */
import { Calm } from '../../../ui/Calm.tsx';
import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { listedThisWeek, needsYou, onTheMove, STAGE_WORD, waitingOn, WORD } from '../../../core/sourcing/rules.ts';
import type { Ask, MoveStage, SourcingBooks } from '../../../core/sourcing/types.ts';
import { when } from '../../../core/time.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { MoveTiles } from './Hero.tsx';
import { FromChip } from '../parts/marks.tsx';
import { Mono } from './Row.tsx';
import { AddSupplier, CardNeed, WaitView } from './Rows.tsx';
import { asksWord, askFact, askWho, EMPTY } from './rules.ts';
import './stage.css';

const MOVE: string[] = ['asked', 'looking', 'found', 'priced'];

export function Top(p: { title: string; sub: string; back?: string }): JSX.Element {
  return (
    <header class="ow-s-stage-hero">
      <button type="button" class="ow-s-stage-back" aria-label={p.back || 'Back to Today'} onClick={() => nav.back()}><Icon name="back" size={20} stroke={2.2} /></button>
      <span class="ow-s-stage-t"><span class="h">{p.title}</span><span class="mono s">{p.sub}</span></span>
    </header>
  );
}

/** An item's card: its name, how many and who asked on top; a tap on that folds what is under it (Kevin, 30 Dec 2026). Folded, it keeps one fact. */
function AskBlock(p: { b: SourcingBooks; a: Ask; n: number; open: boolean; onFold: () => void }): JSX.Element {
  const { b, a, n, open } = p;
  const waits = waitingOn(b, n).filter((r) => r.asks.some((x) => x.id === a.id));
  const needs = needsYou(b, n).filter((r) => (r.kind === 'ask' ? r.asks.some((x) => x.id === a.id) : 'ask' in r && r.ask.id === a.id));
  const decides = needs.some((r) => r.kind === 'decide'), from = a.askers.filter((x) => x.kind !== 'me');
  const qty = a.qty != null ? `${a.qty}${a.unit ? ' ' + a.unit : ''}` : '', fact = askFact(a);
  return (
    <section class="ow-s-stage-ask" id={'ask-' + a.id} aria-label={a.name}>
      <button type="button" class="ow-s-stage-ask-h" aria-expanded={open} onClick={p.onFold}>
        <span class="t">
          <span class="l"><span class="name">{a.name}</span>{qty && <span class="mono qty">{qty}</span>}</span>
          <span class="l under">
            {from.length ? from.map((x) => <FromChip key={`${x.kind}:${x.by}:${x.orderId}`} x={x} />) : <Mono>{askWho({ ...a, qty: null }) || 'Your own ask'}</Mono>}
            {!open && (a.clientWaits ? <span class="ow-s-today-warnchip">{WORD.clientWaits}</span> : fact && <Mono>{fact}</Mono>)}
          </span>
        </span>
        <span class="fold" aria-hidden="true"><Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} stroke={2.2} /></span>
      </button>
      {open && (
        <div class="in">
          {/* The sizes or colours asked for: what to ask the supplier about. None named: no line. */}
          {a.sizes && a.sizes.length > 0 && <div class="ow-s-stage-sizes" aria-label={`Asked for: ${a.sizes.join(', ')}`}>{a.sizes.map((x) => <span key={x}>{x}</span>)}</div>}
          {needs.map((r) => <CardNeed key={r.key} b={b} r={r} a={a} />)}
          {/* With the item's decisions on the card, each supplier's line has its pen: no second row for the same job. */}
          {!decides && waits.map((r) => <WaitView key={r.key} b={b} r={r} ask={a.id} />)}
          {!decides && a.quotes.some((q) => q.askedAt != null || q.price != null) && <AddSupplier a={a} />}
          {!needs.length && !waits.length && <div class="ow-s-stage-none"><Mono>Nothing waits on you</Mono></div>}
        </div>
      )}
    </section>
  );
}

function Listed(p: { b: SourcingBooks; n: number }): JSX.Element {
  const list = listedThisWeek(p.b, p.n);
  return (
    <>
      <Top title="Listed this week" sub={asksWord(list.length)} />
      <main class="ow-s-stage-main">
        {!list.length && <Calm icon="tag" title="Nothing listed yet this week" sub="An ask lands here when you list it" />}
        <div class="ow-s-stage-week" role="list" hidden={!list.length}>
          {list.map((a) => {
            const x = a.askers.find((y) => y.kind !== 'me') || a.askers[0];
            return (
              <div key={a.id} class="row" role="listitem">
                {x ? <Avatar initials={x.initials} tint={x.tint} size={26} /> : <span />}
                <span class="name">{a.name}</span>
                <span class="mono at">{a.listedAt ? when(a.listedAt, p.n).replace(/ \d+:\d+$/, '') : ''}</span>
              </div>
            );
          })}
        </div>
      </main>
    </>
  );
}

export function Stage(p: { params: Params }): JSX.Element {
  const b = books.value, n = now.value;
  const stage = String(p.params.stage || 'looking');
  const focus = p.params.ask ? String(p.params.ask) : null;
  const [folds, setFolds] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const el = focus && document.getElementById('ask-' + focus);
    if (el) el.scrollIntoView({ block: 'start' });
  }, [focus, !!b]);
  if (!b) return <main class="ow-s-stage-main" aria-busy="true" />;
  if (stage === 'listed' || !MOVE.includes(stage)) return <Listed b={b} n={n} />;
  const asks = onTheMove(b).filter((x) => x.stage === stage).map((x) => x.ask);
  // The first card open, the rest folded; opened for one ask, that one.
  const first = asks.some((a) => a.id === focus) ? focus : asks[0] && asks[0].id;
  const isOpen = (id: string): boolean => (id in folds ? folds[id] : id === first);
  return (
    <>
      <Top title={WORD.onMove} sub={`${STAGE_WORD[stage as MoveStage]} · ${asksWord(asks.length)}`} />
      <main class="ow-s-stage-main">
        <MoveTiles b={b} now={n} on={stage} go={(s) => nav.replace('today/stage', { stage: s })} />
        {asks.map((a) => <AskBlock key={a.id} b={b} a={a} n={n} open={isOpen(a.id)} onFold={() => setFolds({ ...folds, [a.id]: !isOpen(a.id) })} />)}
        {!asks.length && <Calm title={EMPTY[stage as MoveStage]} />}
      </main>
    </>
  );
}
