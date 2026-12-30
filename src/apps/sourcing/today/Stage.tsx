/*
 * An On the move stage (board Pipeline p1 "On the move · Looking · 2 asks"): the navy head with Back, the four
 * tiles (the open one ringed; another opens in place), then one block per ask in the stage: its name, how many,
 * who asked, and the rows that move it on (the waiting rows of the suppliers asked on it, its Needs-you row).
 * Last, "Listed this week  N ›". `stage: 'listed'` is that week's list (the hero's figure opens it).
 * `ask` scrolls to that ask.
 */
import { Calm } from '../../../ui/Calm.tsx';
import { useEffect } from 'preact/hooks';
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
import { AddSupplier, NeedView, WaitView } from './Rows.tsx';
import { asksWord } from './rules.ts';
import './stage.css';

const MOVE: string[] = ['asked', 'looking', 'found', 'priced'];

function Top(p: { title: string; sub: string }): JSX.Element {
  return (
    <header class="ow-s-stage-hero">
      <button type="button" class="ow-s-stage-back" aria-label="Back to Today" onClick={() => nav.back()}><Icon name="back" size={20} stroke={2.2} /></button>
      <span class="ow-s-stage-t"><span class="h">{p.title}</span><span class="mono s">{p.sub}</span></span>
    </header>
  );
}

function AskBlock(p: { b: SourcingBooks; a: Ask; n: number; focus: boolean }): JSX.Element {
  const { b, a, n } = p;
  const waits = waitingOn(b, n).filter((r) => r.asks.some((x) => x.id === a.id));
  const needs = needsYou(b, n).filter((r) => (r.kind === 'ask' ? r.asks.some((x) => x.id === a.id) : 'ask' in r && r.ask.id === a.id));
  return (
    <section class="ow-s-stage-ask" id={'ask-' + a.id} data-focus={p.focus ? 'true' : undefined} aria-label={a.name}>
      <div class="ow-s-stage-ask-h">
        <span class="name">{a.name}</span>
        {a.qty != null && <span class="mono qty">{`${a.qty}${a.unit ? ' ' + a.unit : ''}`}</span>}
        <span class="sp" />
        {a.askers.filter((x) => x.kind !== 'me').map((x) => <FromChip key={`${x.kind}:${x.by}:${x.orderId}`} x={x} />)}
      </div>
      {/* The sizes or colours asked for: what to ask the supplier about. None named: no line. */}
      {a.sizes && a.sizes.length > 0 && <div class="ow-s-stage-sizes" aria-label={`Asked for: ${a.sizes.join(', ')}`}>{a.sizes.map((x) => <span key={x}>{x}</span>)}</div>}
      {needs.map((r) => <NeedView key={r.key} b={b} r={r} />)}
      {/* With the item's card on the page, each supplier's line has its pen: no second row for the same job. */}
      {!needs.some((r) => r.kind === 'decide') && waits.map((r) => <WaitView key={r.key} b={b} r={r} ask={a.id} />)}
      {a.quotes.some((q) => q.askedAt != null || q.price != null) && !needs.some((r) => r.kind === 'decide') && <AddSupplier a={a} />}
      {!needs.length && !waits.length && <div class="ow-s-stage-none"><Mono>{a.seen ? `Seen at ${a.seenShop || 'a rival shop'} · nobody asked yet` : 'Nothing waits on you'}</Mono></div>}
    </section>
  );
}

/** "Listed this week  FN BO  2 ›": the faces of who asked for each. */
function ListedLink(p: { list: Ask[] }): JSX.Element {
  const faces = p.list.map((a) => a.askers.find((x) => x.kind !== 'me') || a.askers[0]).filter(Boolean).slice(0, 3);
  return (
    <button type="button" class="ow-s-stage-listed" aria-label={`Listed this week: ${p.list.length}, open`} onClick={() => nav.replace('today/stage', { stage: 'listed' })}>
      <span class="t">Listed this week</span>
      <span class="f">{faces.map((x, i) => <Avatar key={i} initials={x.initials} tint={x.tint} size={20} style={i ? { marginLeft: '2px' } : undefined} />)}</span>
      <b class="mono">{p.list.length}</b>
      <span class="chev" aria-hidden="true">›</span>
    </button>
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
  useEffect(() => {
    const el = focus && document.getElementById('ask-' + focus);
    if (el) el.scrollIntoView({ block: 'start' });
  }, [focus, !!b]);
  if (!b) return <main class="ow-s-stage-main" aria-busy="true" />;
  if (stage === 'listed' || !MOVE.includes(stage)) return <Listed b={b} n={n} />;
  const asks = onTheMove(b).filter((x) => x.stage === stage).map((x) => x.ask);
  return (
    <>
      <Top title={WORD.onMove} sub={`${STAGE_WORD[stage as MoveStage]} · ${asksWord(asks.length)}`} />
      <main class="ow-s-stage-main">
        <MoveTiles b={b} now={n} on={stage} go={(s) => nav.replace('today/stage', { stage: s })} />
        {asks.map((a) => <AskBlock key={a.id} b={b} a={a} n={n} focus={a.id === focus} />)}
        {!asks.length && <Calm title={{ asked: 'Nothing left to ask', looking: 'No supplier is looking', found: 'Nothing found to price', priced: 'Nothing waits to be listed' }[stage as MoveStage] || 'Nothing here now'} />}
        <ListedLink list={listedThisWeek(b, n)} />
      </main>
    </>
  );
}
