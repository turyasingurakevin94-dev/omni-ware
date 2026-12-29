/*
 * A decision in a list, and everything a tap on it can come to, in its own place (Today 1, 2; Log 1; ROUND2.md 1 to 3).
 *
 *   <Looks acts={looksWith(acts, justNow())} most={3} />   the ones that stand out, with Put back or Call; while Undo runs
 *                                                          the row is the navy bar; then who heard; then it leaves
 *   <Looks … compact />                                    the Log's: 1.5M for 1,500,000
 *   <Thin act={a} />                                       one line: time, what, the word, was over now · lead 'word' | 'face' | 'why'
 *   <StuckCard look={…} />  <OpenDayCard look={…} />        an order past its limit; a day not closed
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { firstWord, initials, orderNo, STAGE_WORD, tintFor } from '../../../core/names.ts';
import { figuresOf, hm, inRow, personOf, shortTitle, span, timeOf, type Look } from '../../../core/owner/rules.ts';
import type { Act, OwnerBooks, Person } from '../../../core/owner/types.ts';
import { doneWord, tells, willBe } from '../../../core/owner/words.ts';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { again, books, now, said, saidOn, say, undo, useClaim, went, wentOn } from '../shell/store.ts';
import { Bar, CallPill, Card, Chip, Pill, Rows, WasNow, Why } from './bits.tsx';
import { Face, Mark } from './glyph.tsx';
import { Band, SaidBar, Tell } from './say.tsx';
import './row.css';

/** Somebody who has left the team keeps their letters: the clock is only for what the shop did by itself. */
const faceOf = (a: Act, who: Person | null) => who || (a.who.role === 'auto' ? null : { initials: initials(a.who.name || '?'), tint: tintFor(a.who.name) });
const scope = (id: string): string => 'act:' + id;
/** The act the server has just put back, for looksWith. */
export const justNow = (): string | null => { const w = went.value; return w && w.say.do === 'stepIn' ? w.say.actId : null; };
/** One tap: as it was. */
export const putBack = (a: Act): void => say({ do: 'stepIn', actId: a.id, value: null }, doneWord(a, null));

function LookRow(p: { a: Act; b: OwnerBooks; compact?: boolean }): JSX.Element {
  const { a, b, compact } = p, x = saidOn(scope(a.id)), done = wentOn(scope(a.id));
  const who = a.who.role === 'auto' ? null : personOf(b, a.who.id), title = `${a.word} · ${shortTitle(a)}`, open = () => nav.push('log/act', { id: a.id });
  if (done) {
    const t = tells(b, done.say);
    return <div class="own-look"><Face who={faceOf(a, who)} /><div class="heard"><b>{title}<Chip tone="good" icon="check">{done.words}</Chip></b><Tell tells={t} done two /></div></div>;
  }
  const value = x && x.say.do === 'stepIn' ? willBe(a, x.say.value) : '', short = (s: string) => (compact ? inRow(s) : s);
  const mid = x && x.state === 'kept' && a.now ? <WasNow was={short(a.now)} now={short(value)} size={13} /> : a.was && a.now ? <WasNow was={short(a.was)} now={short(a.now)} size={13} /> : a.ref.orderNo && !compact ? <span class="own-look-m mono">{`${a.ref.orderNo}${a.amount ? ` · ${money(a.amount)}` : ''}`}</span> : null;
  const tag = x && x.state === 'refused' ? <Chip tone="bad">{a.now ? `Not saved · still ${short(a.now)}` : 'Not saved'}</Chip> : x && x.state === 'kept' ? <Chip tone="warn" icon="clock">Not sent yet</Chip> : a.why && <Why>{a.why.words}</Why>;
  const act = x && x.state === 'refused' ? <Pill icon="retry" onClick={() => { void again(x.key); }}>Try again</Pill>
    : x && x.state === 'kept' ? <Pill icon="undo" onClick={() => undo(x.key)}>Undo</Pill>
    : x ? <Pill busy label="Sending" />
    : a.step === 'set' ? <Pill icon="undo" onClick={() => putBack(a)}>Put back</Pill> : <CallPill who={who} />;
  return <div class={cx('own-look', compact && 'compact')}><Face who={faceOf(a, who)} /><button type="button" class="open" onClick={open}><b>{title}</b>{mid}{tag}</button>{act}</div>;
}
/** Each act's row says what was said on it, so the frame does not. */
function Claim(p: { id: string }): null { useClaim(scope(p.id)); return null; }

export function Looks(p: { acts: Act[]; most?: number; compact?: boolean; children?: JSX.Element | null }): JSX.Element | null {
  const b = books.value, acts = p.acts.slice(0, p.most ?? p.acts.length);
  if (!b || !acts.length) return null;
  // A bar stands between the cards, where its row stood.
  const groups: (Act | Act[])[] = [], held = (a: Act) => said.value.some((x) => x.state === 'held' && x.say.do === 'stepIn' && x.say.actId === a.id);
  acts.forEach((a) => { const g = groups[groups.length - 1]; if (held(a)) groups.push(a); else if (Array.isArray(g)) g.push(a); else groups.push([a]); });
  return (
    <>
      {acts.map((a) => <Claim key={a.id} id={a.id} />)}
      {groups.map((g, i) => {
        if (Array.isArray(g)) return <Rows key={g[0].id} class="looks">{g.map((a) => <LookRow key={a.id} a={a} b={b} compact={p.compact} />)}{i === groups.length - 1 ? p.children : null}</Rows>;
        const x = saidOn(scope(g.id));
        return x && <SaidBar key={'bar:' + g.id} said={x} />;
      })}
    </>
  );
}

/** `lead`: 'thing' the item or customer over the word (a person's list); 'word' the word over who and which order (all about one thing); 'why' the reason under it. */
export function Thin(p: { act: Act; lead?: 'thing' | 'word' | 'why'; face?: boolean }): JSX.Element {
  const a = p.act, b = books.value, f = figuresOf(a), who = b && a.who.role !== 'auto' ? personOf(b, a.who.id) : null, name = who ? who.first : a.who.role === 'auto' ? 'By itself' : firstWord(a.who.name);
  const ref = a.ref.orderNo && <span class="mono">{a.ref.orderNo}</span>, note = a.note && !a.why ? a.note : null;
  return (
    <button type="button" class={cx('own-thin', p.lead === 'why' && 'why')} onClick={() => nav.push('log/act', { id: a.id })}>
      <time class="mono">{timeOf(a)}</time>{p.face && <Face who={faceOf(a, who)} size={28} />}
      <span>
        <b>{p.lead === 'word' ? a.word : p.lead === 'why' ? `${a.word} · ${shortTitle(a)}` : a.title}</b>
        {p.lead === 'why' && a.why ? <Why>{a.why.words}</Why> : p.lead === 'word' ? <small>{name}{ref ? <> · {ref}</> : note ? ` · ${note}` : null}</small> : <small>{a.word}{ref ? <> · {ref}</> : null}</small>}
      </span>
      <em class="mono">{f.was && <s>{f.was}</s>}{f.struck ? <s class="big">{f.now}</s> : <b>{f.now}</b>}</em><Mark name="chev" size={16} stroke={2.2} />
    </button>
  );
}

const Called = (p: { at: number | null; words: string }): JSX.Element => (p.at ? <em class="called">{`Called ${hm(p.at)}`}</em> : <span>{p.words}</span>);
/** From a day over, the time in the stage and the time over are the same words: said once. */
const DAY = 1440;
/** An order past its stage's limit: the limit and what is over it, in one bar. */
export function StuckCard(p: { look: Extract<Look, { kind: 'order' }> }): JSX.Element {
  const { o, mins, limit, over, call } = p.look, [called, setCalled] = useState<number | null>(null);
  return (
    <Card class="own-stuck">
      <div><Face who={call} size={40} /><p><b><span class="mono">{orderNo(o.id)}</span> {firstWord(o.customer)}</b><Called at={called} words={`${STAGE_WORD[o.stage]}${call ? ` · ${call.first}` : ''}`} /></p><CallPill who={call} onCalled={() => setCalled(now.value)} /></div>
      <Bar parts={[[limit / mins, 'dash'], [over / mins, 'amber']]} />
      <div><small class="mono">{over < DAY ? `${span(mins)} · limit ${span(limit)}` : `Limit ${span(limit)}`}</small><Why icon="clock">{`Stuck · ${span(over)} over`}</Why></div>
    </Card>
  );
}
export function OpenDayCard(p: { look: Extract<Look, { kind: 'day' }> }): JSX.Element {
  const { day, cash, call } = p.look, name = new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }), [called, setCalled] = useState<number | null>(null);
  return (
    <Card class="own-stuck">
      <div><span class="leaf" aria-hidden="true"><i>{name.slice(0, 3)}</i><b class="mono">{Number(day.slice(8))}</b></span><p><b>{`${name}’s cash`}</b><small class="mono">{money(cash)}</small>{called ? <Called at={called} words="" /> : <Why icon="clock">Due 08:00</Why>}</p><CallPill who={call} onCalled={() => setCalled(now.value)} /></div>
    </Card>
  );
}
export const CallFailed = (): JSX.Element => <Band tone="bad" title="Call didn’t start" />;
