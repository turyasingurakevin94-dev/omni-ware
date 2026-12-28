/*
 * The pieces the Suppliers screens share (Suppliers.dc.html):
 *   SupTile     a supplier's rounded-square mark (suppliers are not people: #F1EEE8, ink initials)
 *   FromChip    "From Peter · agent" with the asker's avatar (rules.ts fromWord)
 *   EyeLine     "Peter's app · Looking": what another app only shows (rules.ts seesWord)
 *   AskRow      the one supplier-asks row (BRIEF round 7): icon tile, item, quantity, From chip, eye line, status
 *   AskPill     the navy Ask pill and its states (pressed, sending, disabled, Try again)
 */
import type { JSX } from 'preact';
import { initials } from '../../../core/names.ts';
import { fromWord, leadAsker, seesWord, STAGE_WORD } from '../../../core/sourcing/rules.ts';
import type { Asker, Stage } from '../../../core/sourcing/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { dayOrTime, hm, type TheirAsk } from './rules.ts';
import './parts.css';

export function SupTile(p: { name: string; size?: 36 | 38 | 40 | 44; icon?: IconName; tone?: 'plain' | 'done' | 'warn' }): JSX.Element {
  return (
    <span aria-hidden="true" class={cx('ow-s-sup-tile', 's' + (p.size || 36), p.tone && p.tone !== 'plain' && p.tone)}>
      {p.icon ? <Icon name={p.icon} size={p.size && p.size >= 40 ? 20 : 18} stroke={2} /> : initials(p.name)}
    </span>
  );
}

export function FromChip(p: { x: Asker }): JSX.Element {
  const w = fromWord(p.x);
  return (
    <span class="ow-s-sup-from" aria-label={w.replace(' · ', ', ')}>
      <Avatar initials={p.x.initials} tint={p.x.tint} size={20} class="ow-s-sup-from-av" />
      {w}
    </span>
  );
}

/** The eye line: the stage word green once looking on (Looking, Found, Listed), amber while still Asked. */
export function EyeLine(p: { x: Asker; stage: Stage }): JSX.Element | null {
  const w = seesWord(p.x, p.stage);
  if (!w) return null;
  const i = w.lastIndexOf(' · '), word = w.slice(i + 3);
  return (
    <span class="ow-s-sup-eye" aria-label={`${w.slice(0, i)} shows ${word}, no push`}>
      <Icon name="eye" size={13} stroke={2} />{w.slice(0, i + 3)}<b class={p.stage === 'asked' ? 'warn' : undefined}>{word}</b>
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

export function AskRow(p: { r: TheirAsk; now: number; shows?: Stage }): JSX.Element {
  const a = p.r.ask, x = leadAsker(a), q = unitQty(a);
  return (
    <div class="ow-s-sup-ask" aria-label={a.name}>
      <span class="ow-s-sup-ask-ic"><SupTile name="" size={38} icon={p.r.how === 'priced' ? 'tag' : 'search'} /></span>
      <span class="ow-s-sup-ask-t">
        <span class="n">{a.name}</span>
        {q && <span class="mono q">{q}</span>}
      </span>
      <span class="ow-s-sup-ask-who">
        {x && <FromChip x={x} />}
        {x && <EyeLine x={x} stage={p.shows || p.r.shows} />}
      </span>
      <span class="ow-s-sup-ask-st"><span class="mono">{askLine(p.r, p.now)}</span></span>
    </div>
  );
}

/** The navy Ask pill: Ask, Ask again (disabled until 30 min), Try again, or the spinner while sending. */
export function AskPill(p: { word: string; label: string; state?: 'idle' | 'sending' | 'disabled'; on: () => void }): JSX.Element {
  if (p.state === 'sending') return <button type="button" class="ow-s-sup-pill sending" aria-label="Sending" aria-busy="true"><i aria-hidden="true" /></button>;
  if (p.state === 'disabled') return <button type="button" class="ow-s-sup-pill off" disabled aria-disabled="true" aria-label={p.label}>{p.word}</button>;
  return <button type="button" class="ow-s-sup-pill" aria-label={p.label} onClick={p.on}>{p.word}</button>;
}
