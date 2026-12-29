/*
 * The small parts of what a supplier said in their app (board docs/canvas/supplier-shop-side, Buyer), used on
 * Today, the Not found sheet, Replies and the trip:
 *
 *   <TheirApp word="Namanve" at={ms} />      the phone, who or "Their app", and when
 *   <OfBar have={40} asked={60} tone="warn" />   the bar and "40 of 60": green when they have it all, else amber
 *   <WasNow was={24000} now={27000} />        the new price beside the old (the old grey, never struck: BUY-13)
 */
import type { JSX } from 'preact';
import type { Ms } from '../../../core/types.ts';
import { whenShort } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { barW, cx } from '../../../ui/util.tsx';
import { now } from '../shell/store.ts';
import './said.css';

/** The board's phone: a handset with its button; not in src/ui/icons.tsx. */
function Handset(): JSX.Element {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" />
    </svg>
  );
}

export function TheirApp(p: { word: string; at?: Ms | null }): JSX.Element {
  return <span class="ow-b-said-app"><Handset /><span>{p.word}{p.at != null && <>{p.word ? ' · ' : ''}<span class="mono">{whenShort(p.at, now.value)}</span></>}</span></span>;
}

export function OfBar(p: { have: number; asked: number; tone?: 'warn' | 'good'; label?: string }): JSX.Element {
  const tone = p.tone || (p.have >= p.asked ? 'good' : 'warn');
  return (
    <span class="ow-b-said-of" role="img" aria-label={`${p.label ? p.label + ' ' : ''}${p.have} of ${p.asked}`}>
      <span class="track"><i class={tone} style={{ width: barW(p.asked > 0 ? (p.have / p.asked) * 100 : 0) }} /></span>
      <span class="mono">{`${p.have} of ${p.asked}`}</span>
    </span>
  );
}

export function WasNow(p: { was: number; now: number; class?: string }): JSX.Element {
  return <span class={cx('mono ow-b-said-price', p.class)} aria-label={`Was ${fig(p.was)}, now ${fig(p.now)}`}><span>{fig(p.was)}</span> → <b>{fig(p.now)}</b></span>;
}

/** "Ready 56 of 60" at a stop. */
export function ReadyBar(p: { have: number; asked: number }): JSX.Element {
  return <span class={cx('ow-b-said-ready', p.have < p.asked && 'short')}><b>{p.have > 0 ? 'Ready' : 'Out'}</b><OfBar have={p.have} asked={p.asked} label="Ready" /></span>;
}
