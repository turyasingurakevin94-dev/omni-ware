/*
 * What is said, and where it is (parts.py gets, held, error, offline, done): who hears before, who has it after, and
 * the one "Not sent" and the one "Not sent yet".
 *
 *   <Gets who={[DENIS, MOSES]} />      the bell, the faces, the names: before it is sent · onNavy in a foot
 *   <WithWho who={[DENIS]} />          the one phrase for waiting: "With Denis"
 *   <NotSent said={x} />               red: "Not sent · Your answer is kept"; the slide under it says Try again
 *   <NotSentYet said={x} lead={…} sub="2,520,000" />   amber, and the answer kept on this phone with its Undo
 *   <NothingWaits />                   the one empty card, with a tick
 */
import type { ComponentChildren, JSX } from 'preact';
import type { SaidNow } from '../../../core/supplier/hold.ts';
import { names } from '../../../core/supplier/rules.ts';
import type { Who } from '../../../core/supplier/types.ts';
import { cx } from '../../../ui/util.tsx';
import { undo } from '../shell/store.ts';
import { Pill } from './bits.tsx';
import { Face, Mark, Tile, type MarkName } from './glyph.tsx';
import './parts.css';

export function Gets(p: { who: Who[]; onNavy?: boolean }): JSX.Element {
  return <span class={cx('su-gets', p.onNavy && 'navy')}><Mark name="bell" size={15} /><span class="faces">{p.who.map((w) => <Face key={w.name} who={w} size={26} />)}</span><span class="su-sr">To </span>{names(p.who)}</span>;
}

export function WithWho(p: { who: Who[] }): JSX.Element {
  return <span class="su-with"><span>{p.who.map((w) => <Face key={w.name} who={w} size={22} />)}</span>With {names(p.who)}</span>;
}

/** One band: what is wrong, and one line under it. */
export function Band(p: { tone: 'bad' | 'warn'; icon: MarkName; title: string; sub?: string; children?: ComponentChildren }): JSX.Element {
  return <div class={cx('su-band', p.tone)} role={p.tone === 'bad' ? 'alert' : 'status'}><Mark name={p.icon} size={20} /><span class="w"><b>{p.title}</b>{p.sub && <span>{p.sub}</span>}</span>{p.children}</div>;
}
/** The server did not take it. When it is not asked any more (a code), the reason in its own words. */
export function NotSent(p: { said?: SaidNow | null }): JSX.Element {
  return <Band tone="bad" icon="warning" title="Not sent" sub={p.said && p.said.code ? p.said.why : 'Your answer is kept'} />;
}

/** No signal, on the page of the thing itself: the band alone, its Undo beside it. */
export const Waits = (p: { said: SaidNow | null }): JSX.Element | null => (p.said && p.said.state === 'kept' ? <Band tone="warn" icon="offline" title="Not sent yet" sub="Sends itself when signal is back"><Pill icon="revert" line onClick={() => { undo((p.said as SaidNow).key); }}>Undo</Pill></Band> : null);
/** No signal: the band, then what they said (its own lead and line), with Undo until it goes. */
export function NotSentYet(p: { said: SaidNow; lead: ComponentChildren; title?: string; sub?: ComponentChildren }): JSX.Element {
  return (
    <>
      <Band tone="warn" icon="offline" title="Not sent yet" sub="Sends itself when signal is back" />
      <div class="su-card su-kept">{p.lead}<span class="w"><b>{p.title || p.said.words}</b>{p.sub && <span>{p.sub}</span>}</span><Pill icon="revert" line onClick={() => { undo(p.said.key); }}>Undo</Pill></div>
    </>
  );
}
export const NoSignal = (p: { sub?: string }): JSX.Element => <Band tone="warn" icon="offline" title="No signal" sub={p.sub} />;

export function NothingWaits(): JSX.Element {
  return <EmptyCard icon="check" title="Nothing waits" />;
}
/** An empty part of a page: its picture and its few words. */
export function EmptyCard(p: { icon: MarkName; title: string; children?: ComponentChildren }): JSX.Element {
  return <div class="su-card su-empty"><Tile icon={p.icon} tone="good" size={40} /><b>{p.title}</b>{p.children}</div>;
}
