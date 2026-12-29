/*
 * The Buyer's ask on Today, answered where it stands (phone 3 and its states): every line starts at Yes, one slide.
 * Said, the card gives way to the track with Change; not sent, it comes back as they set it, with Try again.
 */
import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import type { SaidNow } from '../../../core/supplier/hold.ts';
import { answerSay, answerTotal, askGo, askWords, hears, hm, minsSince, type Drafts } from '../../../core/supplier/rules.ts';
import type { Ask, SupplierDay } from '../../../core/supplier/types.ts';
import { AskCard, AskHead, askSub, askTitle } from '../parts/ask.tsx';
import { Pill, WasNow } from '../parts/bits.tsx';
import { Foot } from '../parts/foot.tsx';
import { Face, itemIcon, Tile } from '../parts/glyph.tsx';
import { NotSent, NotSentYet } from '../parts/say.tsx';
import { Chain, MoneyLine, Steps } from '../parts/steps.tsx';
import { nav } from '../shell/nav.ts';
import { draftsOf, drop, now, saidOn, say, setDraft } from '../shell/store.ts';
import { AnsweredRow, AskLineRow, Ended, GoneLine, Rows } from './bits.tsx';
import { answeredLines, notNeeded, shownDrafts } from './rules.ts';

/** A line set. What was refused is let go first: the next slide sends what is on the screen now. */
export function setLine(ask: Ask, shown: Drafts, line: string, d: Drafts[string]): void {
  const s = saidOn('ask');
  if (s && s.state === 'sending') return;
  if (s && s.state === 'refused') { ask.lines.forEach((l) => setDraft(ask, l.item.id, shown[l.item.id])); void drop(s.key); }
  setDraft(ask, line, d);
}
/** Refused once and going again: its card stays while it does. */
export function useTrying(s: SaidNow | null): boolean {
  const key = useRef('');
  if (s && s.state === 'refused') key.current = s.key;
  return !!s && s.state === 'sending' && s.key === key.current;
}

/** No signal: the answer as it waits here. One new price is named by its item; anything else by the slide's words. */
function Kept(p: { ask: Ask; s: SaidNow }): JSX.Element {
  const all = answeredLines(p.ask), diff = all.filter((x) => x.word !== 'Yes'), one = diff.length === 1 && diff[0].word === 'New price' ? diff[0] : null;
  if (one) return <NotSentYet said={p.s} lead={<Tile icon={itemIcon(one.line.item)} tone="blue" size={44} />} title={one.line.item.name} sub={<WasNow was={one.line.price} now={one.price} />} />;
  return <NotSentYet said={p.s} lead={<Face who={p.ask.by} size={44} />} sub={<span class="mono">{money(all.reduce((t, x) => t + x.have * x.price, 0))}</span>} />;
}

export function AskOnToday(p: { d: SupplierDay; ask: Ask }): JSX.Element {
  const { d, ask } = p, s = saidOn('ask'), trying = useTrying(s);
  if (s && s.state === 'kept') return <Kept ask={ask} s={s} />;
  // A change that did not go is shown as set, with Try again: never the old answer as if it had.
  const stuck = !!s && s.state === 'refused' && !s.code;
  if (ask.answered && !trying && !stuck) {
    const lines = answeredLines(ask), none = lines.every((x) => x.word === 'Out');
    const change = ask.answered.canChange && <Pill line icon="edit" onClick={() => nav.push('today/ask')}>Change</Pill>;
    return (
      <>
        {s && s.state === 'refused' && <NotSent said={s} />}
        {lines.some((x) => x.word !== 'Yes') && <Rows>{lines.map((a) => <AnsweredRow key={a.line.item.id} a={a} by={ask.by} />)}{none && <Ended at={hm(ask.answered.at)}>{change}</Ended>}</Rows>}
        {!none && <Chain>
          <Steps done={1} times={[hm(ask.answered.at)]} />
          {change && <div class="ow-u-today-change"><span>{`Until ${ask.by.name} sets off`}</span>{change}</div>}
        </Chain>}
      </>
    );
  }
  const x = shownDrafts(ask, s, draftsOf(ask)), a = answerSay(ask, x), go = askGo(ask, x);
  return (
    <>
      {s && s.state === 'refused' && <NotSent said={s} />}
      <AskCard head={<AskHead who={ask.by} title={askTitle(ask.by, ask.again)} sub={askSub(ask.by, ask.lines.length, 'item')} mins={minsSince(ask.at, now.value)} />}
        foot={<Foot go={go} who={hears(d, a)} total={go.ok || trying ? answerTotal(ask, x) : null} said={s} onSend={() => { say(a, go.words); }} />}>
        {ask.lines.map((l) => <AskLineRow key={l.item.id} l={l} d={x[l.item.id]} h={78} onOpen={(at) => nav.push('today/ask', { item: l.item.id, at })} onPick={(out) => { setLine(ask, x, l.item.id, { ...x[l.item.id], out }); if (ask.answered) nav.push('today/ask'); }} />)}
        {notNeeded(d).inAsk.map((n) => <GoneLine key={n.at} n={n} />)}
      </AskCard>
      {!s && !askWords(ask, x).every((w) => w === 'Out') && <Chain><Steps done={0} />{ask.pays === 'cash' && <MoneyLine words={`${ask.by.name} pays cash`} when="when collected" />}</Chain>}
    </>
  );
}
