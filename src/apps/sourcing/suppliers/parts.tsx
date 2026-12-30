/*
 * The pieces the Suppliers screens share (Suppliers.dc.html):
 *   SupTile     a supplier's rounded-square mark (suppliers are not people: #F1EEE8, ink initials)
 *   TheirAskRow a supplier's ask as the one supplier-asks row (../parts/AskRow.tsx, ../parts/marks.tsx)
 *   AskPill     the navy Ask pill and its states (pressed, sending, disabled, Try again)
 */
import type { JSX } from 'preact';
import { initials } from '../../../core/names.ts';
import { leadAsker, STAGE_WORD } from '../../../core/sourcing/rules.ts';
import type { Stage } from '../../../core/sourcing/types.ts';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { AskRow } from '../parts/AskRow.tsx';
import { EyeLine, FromChip } from '../parts/marks.tsx';
import { dayOrTime, hm, type TheirAsk } from './rules.ts';
import './parts.css';

export function SupTile(p: { name: string; size?: 36 | 38 | 40 | 44; icon?: IconName; tone?: 'plain' | 'done' | 'warn' }): JSX.Element {
  return (
    <span aria-hidden="true" class={cx('ow-s-sup-tile', 's' + (p.size || 36), p.tone && p.tone !== 'plain' && p.tone)}>
      {p.icon ? <Icon name={p.icon} size={p.size && p.size >= 40 ? 20 : 18} stroke={2} /> : initials(p.name)}
    </span>
  );
}

const unitQty = (a: TheirAsk['ask']) => (a.qty ? `${a.qty}${a.unit ? ' ' + a.unit : ''}` : '');

/** The status line under an ask on a supplier's page. */
export function askLine(r: TheirAsk, now: number): string {
  if (r.how === 'new') return 'New ask · in this message';
  if (r.how === 'priced' && r.quote) return `${STAGE_WORD.priced} · ${fig(r.quote.price as number)} · ${dayOrTime(r.quote.answeredAt || r.ask.stageAt, now)}`;
  if (r.how === 'no') return STAGE_WORD.dropped;
  return r.quote && r.quote.askedAt != null ? `Asked · ${hm(r.quote.askedAt)}` : 'Asked';
}

/** A supplier's ask, drawn as the one supplier-asks row (parts/AskRow.tsx). */
export function TheirAskRow(p: { r: TheirAsk; now: number; shows?: Stage }): JSX.Element {
  const a = p.r.ask, x = leadAsker(a), q = unitQty(a);
  return (
    <AskRow icon={p.r.how === 'priced' ? 'tag' : 'search'} name={a.name} right={q ? <span class="mono q">{q}</span> : undefined} line={askLine(p.r, p.now)}
      marks={x && x.kind !== 'me' && <><FromChip x={x} /><EyeLine x={x} stage={p.shows || p.r.shows} /></>} />
  );
}

/** The navy Ask pill: Ask, Ask again (disabled until 30 min), Try again, or the spinner while sending. */
export function AskPill(p: { word: string; label: string; state?: 'idle' | 'sending' | 'disabled'; on: () => void }): JSX.Element {
  if (p.state === 'sending') return <button type="button" class="ow-s-sup-pill sending" aria-label="Sending" aria-busy="true"><i aria-hidden="true" /></button>;
  if (p.state === 'disabled') return <button type="button" class="ow-s-sup-pill off" disabled aria-disabled="true" aria-label={p.label}>{p.word}</button>;
  return <button type="button" class="ow-s-sup-pill" aria-label={p.label} onClick={p.on}>{p.word}</button>;
}
