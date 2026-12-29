/*
 * The one card for every ask (parts.py ask_card, face_head, clock): who waits, how long, the lines, the navy foot.
 *
 *   <AskCard head={<AskHead who={ask.by} title="Denis asks" sub="Buyer · 2 items" mins={1} />} foot={<Foot … />}>{lines}</AskCard>
 *   <AskHead … onClose={() => nav.back()} />     opened: the cross, a smaller face
 *   askTitle(who, again) · askSub(who, n, 'item', '…')
 */
import { toChildArray, type ComponentChildren, type JSX } from 'preact';
import { counted } from '../../../core/names.ts';
import { SLOW_MIN } from '../../../core/supplier/rules.ts';
import type { Who } from '../../../core/supplier/types.ts';
import { cx } from '../../../ui/util.tsx';
import { Round } from './bits.tsx';
import { Face, Mark } from './glyph.tsx';
import './parts.css';

export const askTitle = (who: Who, again = false): string => `${who.name} asks${again ? ' again' : ''}`;
export const askSub = (who: Who, n: number, word: string): string => `${who.job} · ${counted(n, word)}`;

/** How long they have waited; past 20 minutes it is solid. */
export const Waited = (p: { mins: number }): JSX.Element => <span class={cx('su-waited', p.mins >= SLOW_MIN && 'slow')}><Mark name="clock" size={16} stroke={2.3} />{p.mins ? `${p.mins} min` : 'now'}</span>;

export function AskHead(p: { who: Who; title: string; sub: string; mins?: number; onClose?: () => void }): JSX.Element {
  return (
    <div class="su-askhead">
      {p.onClose && <Round icon="close" label="Close" onClick={p.onClose} />}
      <Face who={p.who} size={p.onClose ? 44 : 48} />
      <div class="w"><h2 class={p.title.length < 12 ? undefined : 'long'}>{p.title}</h2><p>{p.sub}</p></div>
      {p.mins != null && <Waited mins={p.mins} />}
    </div>
  );
}
export function AskCard(p: { head: JSX.Element; foot?: ComponentChildren; children: ComponentChildren }): JSX.Element {
  return <section class="su-ask"><div class="in">{p.head}<div class="lines">{toChildArray(p.children).map((c, i) => <div key={i}>{c}</div>)}</div></div>{p.foot}</section>;
}
/** A line still coming. */
export const LineBones = (): JSX.Element => <div class="su-bones" aria-hidden="true"><i /><span><i /><i /></span><i /></div>;
