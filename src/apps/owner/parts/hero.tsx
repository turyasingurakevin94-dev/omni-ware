/*
 * The navy top of Today, and of a page a tile opened (today_parts.py hero, goal, opened; kit.py verdict, ring).
 *
 *   <Hero title="Good evening, Joseph"><Goal /><Verdicts items={…} /></Hero>      the greeting, the day, Live, their face
 *   <SheetTop title="Money" sub="Sat 17 Oct · 19:05">…</SheetTop>                 a page a tile opened: grabber, title, cross
 *   <PersonTop who={ruth}>…</PersonTop>                                           a person's page: face 56, Call, cross
 *   <Strip title="Ruth · 17" sub="Sat 17 Oct" lead={<Face …/>} right={…} back />   the head of a page on paper
 */
import type { ComponentChildren, JSX } from 'preact';
import { money } from '../../../core/money.ts';
import { meOf, ring, type Tone } from '../../../core/owner/rules.ts';
import { ROLE_WORD } from '../../../core/owner/tasks.ts';
import type { Person } from '../../../core/owner/types.ts';
import { dayLabel, dayOf, monthName, monthOf } from '../../../core/time.ts';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { books, now, online, reading } from '../shell/store.ts';
import { CallRound, EvenPace, Round } from './bits.tsx';
import { Face, Mark, type MarkName } from './glyph.tsx';
import './hero.css';

export function Live(): JSX.Element {
  const on = online.value;
  return <span class={cx('own-live', !on && 'no')}><i />{on ? 'Live' : 'No signal'}</span>;
}
export function Hero(p: { title: string; children?: ComponentChildren }): JSX.Element {
  const b = books.value, me = b && meOf(b);
  return (
    <header class="own-hero">
      <div class="own-hello">
        <div><h1>{p.title}</h1><p>{dayLabel(now.value)}<Live /></p></div>
        <button type="button" aria-label="You" onClick={() => nav.push('today/you')}><Face who={me || { initials: '', tint: 'me' }} size={44} ring="navy" /></button>
      </div>
      {p.children}
    </header>
  );
}

/** A share as an arc; `pace`: the amber tick across it. */
export function Ring(p: { pct: number; pace?: number | null; size?: number; stroke?: number; children?: ComponentChildren }): JSX.Element {
  const s = p.size || 90, w = p.stroke || 10, r = (s - w) / 2, C = Math.PI * (s - w), a = p.pace == null ? 0 : 2 * Math.PI * p.pace - Math.PI / 2;
  const at = (q: number) => `${(s / 2 + q * Math.cos(a)).toFixed(1)} ${(s / 2 + q * Math.sin(a)).toFixed(1)}`;
  return (
    <span class="own-ring" style={{ width: `${s}px`, height: `${s}px` }}>
      <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} fill="none" aria-hidden="true">
        <circle cx={s / 2} cy={s / 2} r={r} stroke="rgba(255,255,255,.12)" stroke-width={w} />
        {p.pct > 0 && <circle cx={s / 2} cy={s / 2} r={r} stroke="#FFFFFF" stroke-width={w} stroke-linecap="round" stroke-dasharray={`${(C * Math.min(1, p.pct)).toFixed(1)} ${C.toFixed(1)}`} transform={`rotate(-90 ${s / 2} ${s / 2})`} />}
        {p.pace != null && <path d={`M${at(r - w / 2 - 2)}L${at(r + w / 2 + 1)}`} stroke="var(--amber-on-navy)" stroke-width="3" stroke-linecap="round" />}
      </svg>
      <span>{p.children}</span>
    </span>
  );
}
/** The month against its goal. The ring opens this month's goal; with none yet it is empty, and the line says so. */
export function Goal(): JSX.Element | null {
  const b = books.value;
  if (!b) return null;
  const g = ring(b, now.value), behind = g.ahead < 0;
  return (
    <div class="own-goal">
      <button type="button" aria-label={g.goal ? `${monthName(dayOf(now.value))}’s goal, ${money(g.goal)}. Change it` : 'Set a goal'} onClick={() => nav.push('team/goal', { month: monthOf(dayOf(now.value)) })}><Ring pct={g.pct} pace={g.goal ? g.pace : null}><b>{g.goal ? `${Math.round(g.pct * 100)}%` : '–'}</b><small>of goal</small></Ring></button>
      <div>
        <span class="own-eyebrow">{`Shop · ${monthName(dayOf(now.value))}`}</span>
        <Big n={g.sold} size={28} />
        {g.goal ? <p><span class="mono">{`of ${money(g.goal)}`}</span><EvenPace /></p> : <p><button type="button" onClick={() => nav.push('team/goal', {})}>Set a goal</button></p>}
        {g.goal && <p class="own-ahead"><span class={behind ? 'behind' : undefined}><Mark name={behind ? 'down' : 'up'} size={13} stroke={2.6} /><b class="mono">{money(Math.abs(g.ahead))}</b>{behind ? 'behind' : 'ahead'}</span><span>{`${g.daysLeft} days left`}</span></p>}
      </div>
    </div>
  );
}
export const Big = (p: { n: number; size?: number }): JSX.Element => { const s = p.size || 38; return <b class="own-big mono" style={{ fontSize: `${s}px` }}><small style={{ fontSize: `${Math.max(12, Math.round(s * 0.42))}px` }}>UGX</small>{money(p.n)}</b>; };

const VT: Record<Tone, MarkName> = { good: 'check', look: 'eye', none: 'minus' };
export interface VerdictItem { name: string; word: string; sub: string; tone: Tone; on: () => void }
/** The three answers: Money, Orders, Decided. While the first figures are read they say so. */
export function Verdicts(p: { items: VerdictItem[] }): JSX.Element {
  const wait = !books.value && reading.value;
  return (
    <div class="own-verdicts">
      {p.items.map((v) => <button type="button" key={v.name} class={wait ? 'none' : v.tone} onClick={v.on}><span><i><Mark name={wait ? 'spin' : VT[v.tone]} size={14} stroke={2.6} /></i>{v.name}</span><b>{wait ? 'Reading' : v.word}</b><small class="mono">{wait ? '' : v.sub}</small></button>)}
    </div>
  );
}

export function SheetTop(p: { title: string; sub?: string; children?: ComponentChildren }): JSX.Element {
  return <header class="own-top"><div class="in"><span aria-hidden="true" class="grab" /><div class="own-strip"><div><h1>{p.title}</h1>{p.sub && <p class="mono">{p.sub}</p>}</div><Round icon="close" label="Close" dark onClick={() => nav.back()} /></div>{p.children}</div></header>;
}
export function PersonTop(p: { who: Person; children?: ComponentChildren }): JSX.Element {
  return <header class="own-top person"><div class="in"><span aria-hidden="true" class="grab" /><div class="own-strip"><Face who={p.who} size={56} ring="navy" /><div><h1>{p.who.name}</h1><p>{ROLE_WORD[p.who.role]}</p></div><CallRound who={p.who} dark /><Round icon="close" label="Close" dark onClick={() => nav.back()} /></div>{p.children}</div></header>;
}
export function Strip(p: { title: string; sub?: string; lead?: ComponentChildren; right?: ComponentChildren; back?: boolean }): JSX.Element {
  return <header class="own-strip"><Round icon={p.back ? 'back' : 'close'} label={p.back ? 'Back' : 'Close'} onClick={() => nav.back()} />{p.lead}<div><h1>{p.title}</h1>{p.sub && <p class="mono">{p.sub}</p>}</div>{p.right}</header>;
}
