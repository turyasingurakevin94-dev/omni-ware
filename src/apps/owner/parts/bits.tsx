/*
 * The small parts every tab uses (kit.py pill, chip, sec, bar, card, seg; ROUND2.md's rules on them).
 *
 *   <Pill icon="undo" onClick={…}>Put back</Pill>          outlined: a log, not a list of jobs · tones navy white ghost
 *   <Pill busy label="Sending" />                          the spinner alone
 *   <CallPill who={ruth} />                                Call Ruth · Add number · Calling (never a push: the phone itself rings)
 *   <Why>200,000 refunded</Why>                            why it stands out: amber, with its flag
 *   <Sec title="Worth a look" right="7" on={…} />          the count opens a page: a 44 px target
 *   <Rows>…</Rows>  <Card>…</Card>  <More n={4} on={…} />   <WasNow was="25%" now="20%" />  <Bar parts={[[.6, 'navy']]} tick={.55} />
 *   <Segment items={[…]} on={…} />  <Wide>Save November</Wide>
 */
import type { ComponentChildren, JSX } from 'preact';
import { toChildArray } from 'preact';
import { useState } from 'preact/hooks';
import type { Person } from '../../../core/owner/types.ts';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { Mark, type MarkName } from './glyph.tsx';
import './parts.css';

export type PillTone = 'line' | 'navy' | 'white' | 'ghost';
export function Pill(p: { tone?: PillTone; icon?: MarkName; onClick?: () => void; off?: boolean; busy?: boolean; label?: string; children?: ComponentChildren }): JSX.Element {
  return (
    <button type="button" class={cx('own-pill', p.busy ? 'busy' : p.off ? 'off' : p.tone || 'line')} disabled={p.off || p.busy} aria-label={p.label} aria-busy={p.busy || undefined} onClick={(e) => { e.stopPropagation(); if (p.onClick) p.onClick(); }}>
      {(p.busy || p.icon) && <Mark name={p.busy ? 'spin' : (p.icon as MarkName)} size={16} />}{p.children}
    </button>
  );
}

const digits = (s: string): string => s.replace(/[^\d+]/g, '');
/** Their page, open at the phone: Save comes back here. */
export const addNumber = (who: Person): void => nav.push('team/person', { id: who.id, open: 'phone' });
/** An owner's own login has no record to keep a number on (0204 owner_save_login). */
export const canAdd = (who: Person): boolean => !(who.id.startsWith('user:') && (who.role === 'owner' || who.role === 'admin'));
/** The phone's own call. With no number yet, the way to add one. */
export function CallPill(p: { who: Person | null; tone?: 'line' | 'ghost'; onCalled?: () => void }): JSX.Element | null {
  const [busy, setBusy] = useState(false), tel = p.who ? digits(p.who.phone) : '';
  if (!p.who) return null;
  if (!tel) { const who = p.who; return canAdd(who) ? <Pill tone={p.tone} icon="plus" label={`Add ${who.first}’s number`} onClick={() => addNumber(who)}>Add number</Pill> : <Pill off icon="mobile">No number</Pill>; }
  return (
    <a class={cx('own-pill', busy ? 'busy' : p.tone || 'line')} href={'tel:' + tel}
      onClick={(e) => { e.stopPropagation(); setBusy(true); setTimeout(() => { setBusy(false); if (p.onCalled) p.onCalled(); }, 1200); }}>
      <Mark name={busy ? 'spin' : 'call'} size={16} />{busy ? 'Calling' : `Call ${p.who.first}`}
    </a>
  );
}

export function Round(p: { icon: MarkName; label: string; dark?: boolean; onClick?: () => void; href?: string }): JSX.Element {
  const c = cx('own-round', p.dark && 'dark'), i = <Mark name={p.icon} size={20} />;
  return p.href ? <a class={c} aria-label={p.label} href={p.href}>{i}</a> : <button type="button" class={c} aria-label={p.label} onClick={p.onClick}>{i}</button>;
}
/** Call as a round button, in a head. */
export const CallRound = (p: { who: Person | null; dark?: boolean }): JSX.Element | null => (p.who && digits(p.who.phone) ? <Round icon="call" label={`Call ${p.who.first}`} dark={p.dark} href={'tel:' + digits(p.who.phone)} /> : null);

export type ChipTone = 'plain' | 'good' | 'warn' | 'bad';
export const Chip = (p: { tone?: ChipTone; icon?: MarkName; children: ComponentChildren }): JSX.Element => <span class={cx('own-chip', p.tone)}>{p.icon && <Mark name={p.icon} size={13} />}{p.children}</span>;
export const Why = (p: { icon?: MarkName; children: ComponentChildren }): JSX.Element => <Chip tone="warn" icon={p.icon || 'flag'}>{p.children}</Chip>;

const counts = (v: ComponentChildren): string | undefined => (typeof v === 'string' && !/\d/.test(v) ? undefined : 'mono');
export function Sec(p: { title: string; right?: ComponentChildren; on?: () => void; label?: string }): JSX.Element {
  return (
    <div class="own-sec"><h2>{p.title}</h2>
      {p.on ? <button type="button" aria-label={p.label || `${p.title}, open`} onClick={p.on}><span class={counts(p.right)}>{p.right}</span><Mark name="chev" size={16} stroke={2.2} /></button> : p.right != null && <span class={counts(p.right)}>{p.right}</span>}
    </div>
  );
}
export const Card = (p: { class?: string; children: ComponentChildren }): JSX.Element => <div class={cx('own-card', p.class)}>{p.children}</div>;
/** Rows with a hairline between, in one white card. */
export const Rows = (p: { class?: string; children: ComponentChildren }): JSX.Element => <div class={cx('own-rows', p.class)}>{toChildArray(p.children).map((c, i) => <div key={i}>{c}</div>)}</div>;
export const More = (p: { n: number; on: () => void }): JSX.Element | null => (p.n > 0 ? <button type="button" class="own-more" onClick={p.on}>{p.n} more<Mark name="more" size={16} stroke={2.2} /></button> : null);

const figure = (s: string): boolean => /^[−-]?\d/.test(s);
/** The old value struck, the new one beside it. A word is in the text face, a figure in mono. */
export function WasNow(p: { was: string; now: string; size?: number; onNavy?: boolean }): JSX.Element {
  const s = p.size || 14;
  return (
    <span class={cx('own-was', p.onNavy && 'on')} style={{ fontSize: `${s}px` }}>
      <s class={figure(p.was) ? 'mono' : undefined} style={{ fontSize: `${Math.max(12, s - 1)}px` }}>{p.was}</s><Mark name="arrow" size={13} stroke={2.4} /><b class={figure(p.now) ? 'mono' : undefined}>{p.now}</b>
    </span>
  );
}

const FILL = { navy: 'var(--navy)', amber: 'var(--amber-on-navy)', dash: 'var(--dash)', good: 'var(--good)', white: '#FFFFFF', mobile: '#8E9BC4', bank: '#4F5E92' } as const;
/** Shares of a whole, 0 to 1, each its colour; `tick`: the amber mark at the even pace. */
export function Bar(p: { parts: [number, keyof typeof FILL][]; h?: number; tick?: number; dark?: boolean }): JSX.Element {
  return (
    <span class={cx('own-bar', p.dark && 'dark')} aria-hidden="true" style={{ height: `${p.h || 8}px` }}>
      <span>{p.parts.map(([v, c], i) => <i key={i} style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, background: FILL[c] }} />)}</span>
      {p.tick != null && <em style={{ left: `${Math.min(1, p.tick) * 100}%` }} />}
    </span>
  );
}
export const EvenPace = (): JSX.Element => <span class="own-pace"><i />even pace</span>;

export function Segment<T extends string>(p: { label: string; items: { id: T; word: string; icon?: MarkName }[]; on: T; dark?: boolean; busy?: boolean; onPick: (id: T) => void }): JSX.Element {
  return (
    <div class={cx('own-seg', p.dark && 'dark')} role="radiogroup" aria-label={p.label}>
      {p.items.map((x) => { const on = x.id === p.on; return <button type="button" key={x.id} role="radio" aria-checked={on} disabled={p.busy} onClick={() => { if (!on) p.onPick(x.id); }}>{on && (p.busy || x.icon) && <Mark name={p.busy ? 'spin' : (x.icon as MarkName)} size={17} />}{x.word}</button>; })}
    </div>
  );
}

/** The one button at the foot of a paper page. `green`: it opens WhatsApp. */
export function Wide(p: { icon?: MarkName; green?: boolean; off?: boolean; busy?: boolean; onClick: () => void; children: ComponentChildren }): JSX.Element {
  return <button type="button" class={cx('own-wide', p.green && 'green')} disabled={p.off || p.busy} aria-busy={p.busy || undefined} onClick={p.onClick}>{(p.busy || p.icon) && <Mark name={p.busy ? 'spin' : (p.icon as MarkName)} size={19} />}{p.children}</button>;
}
