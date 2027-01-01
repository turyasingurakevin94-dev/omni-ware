/*
 * The small things every board uses (kit.py): the pill, the round button, the chip, the section head, the money pair.
 *
 *   <Pill icon="tag" line onClick={…}>Offer</Pill>     44 px · navy unless line or soft
 *   <Round icon="close" label="Close" onClick={…} />   44 px · dark (on navy) or white
 *   <Chip tone="good" icon="check">Agrees</Chip>       24 px, not a button
 *   <Sec title="Paid to you">…</Sec>
 *   <WasNow was={24000} now={27000} />                 24,000 struck → 27,000
 */
import type { ComponentChildren, JSX } from 'preact';
import { money } from '../../../core/money.ts';
import { cx } from '../../../ui/util.tsx';
import { Mark, type MarkName } from './glyph.tsx';
import './parts.css';

export function Pill(p: { icon?: MarkName; line?: boolean; soft?: boolean; busy?: boolean; disabled?: boolean; label?: string; class?: string; onClick: () => void; children: ComponentChildren }): JSX.Element {
  return <button type="button" class={cx('su-pill', p.line && 'line', p.soft && 'soft', p.class)} aria-label={p.label} disabled={p.disabled || p.busy} onClick={p.onClick}>{(p.busy || p.icon) && <Mark name={p.busy ? 'spin' : (p.icon as MarkName)} size={16} />}{p.children}</button>;
}
export function Round(p: { icon: MarkName; label: string; dark?: boolean; plain?: boolean; onClick: () => void }): JSX.Element {
  return <button type="button" class={cx('su-round', p.dark && 'dark', p.plain && 'plain')} aria-label={p.label} onClick={p.onClick}><Mark name={p.icon} size={20} /></button>;
}
/** The shop's own line (S12): never a person's number. */
export function Call(p: { phone: string; name: string; plain?: boolean }): JSX.Element {
  return <a class={cx('su-round', p.plain ? 'plain' : 'dark')} href={`tel:${p.phone.replace(/[^\d+]/g, '')}`} aria-label={`Call ${p.name}`}><Mark name="phone" size={20} /></a>;
}
export function Chip(p: { tone?: 'good' | 'warn' | 'blue' | 'out'; icon?: MarkName; children: ComponentChildren }): JSX.Element {
  return <span class={cx('su-chip', p.tone)}>{p.icon && <Mark name={p.icon} size={13} />}{p.children}</span>;
}
export function Sec(p: { title: ComponentChildren; children?: ComponentChildren }): JSX.Element {
  return <div class="su-sec"><h2>{p.title}</h2>{p.children}</div>;
}
export const Struck = (p: { v: number }): JSX.Element => <s class="su-struck mono"><span class="su-sr">was </span>{money(p.v)}</s>;
export const WasNow = (p: { was: number; now: number }): JSX.Element => <span class="su-wasnow"><Struck v={p.was} /><b class="mono"><span aria-hidden="true">→ </span>{money(p.now)}</b></span>;
