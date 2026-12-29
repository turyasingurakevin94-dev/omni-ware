/* Today's own parts: the day leaf, a line that opens on the figure tapped, the lines once answered, the notices, the ring. */
import type { ComponentChildren, JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { wordOf, type Draft } from '../../../core/supplier/rules.ts';
import type { AskLine, Notice, PickupLine, Who } from '../../../core/supplier/types.ts';
import { dayLabel, weekday } from '../../../core/time.ts';
import { cx } from '../../../ui/util.tsx';
import { Chip, WasNow } from '../parts/bits.tsx';
import { Face, itemIcon, Mark, Tile } from '../parts/glyph.tsx';
import { Line } from '../parts/line.tsx';
import { WithWho } from '../parts/say.tsx';
import type { Answered } from './rules.ts';
import './today.css';

/** A day, as a page off the wall calendar. */
export function Leaf(p: { day: string }): JSX.Element {
  const l = dayLabel(p.day), [d, n, m] = l.split(' ');
  return <span class="ow-u-today-leaf"><span class="su-sr">{l}</span><i aria-hidden="true">{d}</i><b aria-hidden="true" class="mono">{n}</b><small aria-hidden="true">{m}</small></span>;
}

export type Box = 'qty' | 'price';
/** A line of the ask. A tap on 60 opens it at How many, anywhere else at Price: one tap less. */
export function AskLineRow(p: { l: AskLine; d: Draft; h: number; onOpen: (at: Box) => void; onPick: (out: boolean) => void }): JSX.Element {
  const at = useRef<Box>('price'), { l, d } = p;
  return (
    <div onClickCapture={(e) => { at.current = (e.target as Element).closest('[data-qty]') ? 'qty' : 'price'; }}>
      <Line item={l.item} h={p.h} word={wordOf(l, d)} onOpen={() => p.onOpen(at.current)} onPick={p.onPick} fig={<><span data-qty class="ow-u-today-qty">{d.have}</span>{` × ${money(d.price || l.price)}`}</>} />
    </div>
  );
}

/** White rows with a hairline between. */
export const Rows = (p: { children: ComponentChildren }): JSX.Element => <section class="su-card ow-u-today-rows">{p.children}</section>;

/** The answer line by line, when it was not Yes to all of it (states 4, success). */
export function AnsweredRow(p: { a: Answered; by: Who }): JSX.Element {
  const { line: l, word, have, price } = p.a, dearer = word !== 'Out' && price !== l.price;
  return (
    <div class="ow-u-today-said">
      <Tile icon={itemIcon(l.item)} tone={word === 'Out' ? 'plain' : 'blue'} size={44} />
      <span class="w"><b>{l.item.name}</b>{word === 'Short' ? <small class={cx('mono', dearer && 'short')}>{`${have} of ${l.qty}`}</small> : word !== 'New price' && <small class="mono">{l.qty}</small>}{dearer && <WasNow was={l.price} now={price} />}</span>
      {dearer ? <WithWho who={[p.by]} /> : word === 'Out' ? <Chip tone="out" icon="ban">Out</Chip> : word === 'Short' ? <Chip tone="warn" icon="minus">Short</Chip> : <Chip tone="good" icon="check">Yes</Chip>}
    </div>
  );
}

/** Out ends it: nothing is coming, so no track and no cash. When it was said, and what can still be done. */
export function Ended(p: { at: string; children?: ComponentChildren }): JSX.Element {
  return <div class="ow-u-today-ended"><i><Mark name="ban" size={18} stroke={2.4} /></i><span><b>Out</b><small class="mono">{p.at}</small></span>{p.children}</div>;
}
/** A line of a pickup with none of it ready. */
export function NoneRow(p: { l: PickupLine }): JSX.Element {
  return <div class="ow-u-today-said"><Tile icon={itemIcon(p.l.item)} tone="plain" size={44} /><span class="w"><b>{p.l.item.name}</b><small class="mono">{`0 of ${p.l.asked}`}</small></span><Chip tone="out" icon="ban">Out</Chip></div>;
}

/** Dropped from the ask. */
export function GoneLine(p: { n: Notice }): JSX.Element {
  return <div class="ow-u-today-gone"><Tile icon={itemIcon(p.n.item)} /><b>{p.n.item?.name}</b><Chip tone="blue" icon="ban">Not needed</Chip></div>;
}
export function NotTodayCard(p: { n: Notice; by: Who }): JSX.Element {
  const { n } = p, day = n.day as string;
  return <section class="su-card ow-u-today-told"><Face who={p.by} size={44} /><span class="w"><b class="big">{`Not today · ${weekday(day)}`}</b>{n.item && <small>{n.item.name}{n.qty ? ` · ${n.qty}` : ''}</small>}</span><Leaf day={day} /></section>;
}
export function GoesBackCard(p: { n: Notice }): JSX.Element {
  const { n } = p;
  return <section class="su-card ow-u-today-told"><Tile icon="back2" tone="warn" size={44} /><span class="w"><b>Goes back to you</b><small>{n.item ? `${n.item.name} · next trip` : 'next trip'}</small></span>{!!n.qty && <span class="n"><b class="mono">{n.qty}</b><small>{n.item?.unit}</small></span>}</section>;
}
/** What the shop answered to Not right (states 6, beside the phones). */
export function AnswerCard(p: { by: Who; good?: boolean; title: string; end: JSX.Element; children?: ComponentChildren }): JSX.Element {
  return <section class={cx('su-card ow-u-today-told', p.good && 'good')}><Face who={p.by} size={44} /><span class="w"><b class="big">{p.title}</b>{p.children}</span>{p.end}</section>;
}

/** What went, of what was asked: green, and amber for what was short. */
export function Ring(p: { v: number; of: number }): JSX.Element {
  const s = 104, w = 9, r = (s - w) / 2, c = 2 * Math.PI * r, part = p.of ? Math.min(1, p.v / p.of) : 1, full = part >= 1, went = part * c;
  return (
    <span class="ow-u-today-ring">
      <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} aria-hidden="true"><g fill="none" stroke-width={w} transform={`rotate(-90 ${s / 2} ${s / 2})`}>
        <circle cx={s / 2} cy={s / 2} r={r} class="went" stroke-dasharray={`${Math.max(0, went - (full ? 0 : 3)).toFixed(1)} ${c.toFixed(1)}`} />
        {!full && <circle cx={s / 2} cy={s / 2} r={r} class="short" stroke-dasharray={`${Math.max(0, c - went - 3).toFixed(1)} ${c.toFixed(1)}`} stroke-dashoffset={(-went).toFixed(1)} />}
      </g></svg>
      <span><b class="mono">{p.v}</b><small>{`of ${p.of}`}</small></span>
    </span>
  );
}
export const Chev = (): JSX.Element => <Mark name="chevron-right" size={17} stroke={2.2} class="ow-u-today-chev" />;
