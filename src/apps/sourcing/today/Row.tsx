/*
 * Today's one row (board Today: the Needs-you row, the waiting row, the clean-up row, the Decide row), and its
 * bits: the lead tile, the From chip, the eye line (what another app only shows) and the bell line (a push).
 *
 *   <Row k="ask:s-nakawa" lead={<Lead text="NC" />} title="Nakawa Cement Depot" sub="Cement 50 kg · 41 d"
 *        pills={[{ word: 'Ask', label: 'Ask Nakawa … on WhatsApp', on }]} on={openSheet} />
 *
 * The row's body (behind the pills) opens its detail; the pills act in place. While a write runs the row says
 * Sending… (the pill spins); a refusal turns the tile amber with the reason and Try again; a write kept on the
 * phone shows "Not sent yet · Kept on this phone" (BUILD.md "Rules").
 */
import type { ComponentChildren, JSX } from 'preact';
import type { Asker } from '../../../core/sourcing/types.ts';
import { fromWord } from '../../../core/sourcing/rules.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { cx } from '../../../ui/util.tsx';
import { rowState } from './actions.ts';
import { LocalIcon, type LocalName } from './icons.tsx';
import './row.css';

export type LeadTone = 'plain' | 'decide' | 'good' | 'warn' | 'quiet';

/** The 38 px rounded-square tile: a supplier's two letters, or an icon. */
export function Lead(p: { text?: string; icon?: IconName; local?: LocalName; tone?: LeadTone; size?: number }): JSX.Element {
  return (
    <span aria-hidden="true" class={cx('ow-s-today-lead', p.tone && p.tone !== 'plain' && p.tone)} style={p.size ? { width: `${p.size}px`, height: `${p.size}px` } : undefined}>
      {p.text ? p.text : p.local ? <LocalIcon name={p.local} size={20} /> : p.icon ? <Icon name={p.icon} size={20} stroke={2} /> : null}
    </span>
  );
}

/** "From Grace · #0550" with Grace's face; the order number in mono. */
export function FromChip(p: { asker: Asker; word?: string }): JSX.Element {
  const w = p.word || fromWord(p.asker), m = /^(.*· )(#\d+)$/.exec(w);
  return (
    <span class="ow-s-today-from" aria-label={w.replace('·', ',')}>
      <Avatar initials={p.asker.initials} tint={p.asker.tint} size={20} />
      {m ? <>{m[1]}<span class="mono">{m[2]}</span></> : w}
    </span>
  );
}

/** "Denis’s app · Looking" (eye: shown only) or "🔔 Grace · Listed" (bell: a push). */
export function Seen(p: { bell?: boolean; who: string; word: string; tone?: 'good' | 'warn' }): JSX.Element {
  return (
    <span class="ow-s-today-seen" role="note" aria-label={p.bell ? `Push to ${p.who}: ${p.word}` : `${p.who} shows ${p.word}, no push`}>
      <Icon name={p.bell ? 'bell' : 'eye'} size={13} stroke={2} />
      {`${p.who} · `}<b class={p.tone === 'warn' ? 'warn' : undefined}>{p.word}</b>
    </span>
  );
}

/** A mono line inside a row ("0 clients · seen at a rival shop · Wed"). */
export const Mono = (p: { children: ComponentChildren; strong?: boolean }): JSX.Element => <span class={cx('mono ow-s-today-mono', p.strong && 'strong')}>{p.children}</span>;

export interface PillDef { word: string; label: string; on: () => void; outline?: boolean }

export function Pill(p: PillDef & { sending?: boolean }): JSX.Element {
  return (
    <button type="button" class={cx('ow-s-today-pill', p.outline && 'outline', p.sending && 'sending')} aria-label={p.sending ? 'Sending' : p.label}
      aria-busy={p.sending ? 'true' : undefined} disabled={p.sending}
      onClick={(e) => { e.stopPropagation(); p.on(); }}>
      {p.sending ? <i class="ow-s-today-spin" aria-hidden="true" /> : p.word}
    </button>
  );
}

export interface RowProps {
  /** The row's key (rowState). */
  k: string;
  lead: JSX.Element;
  title: string;
  /** Right of the title (a count). */
  aside?: ComponentChildren;
  sub?: ComponentChildren;
  /** Full-width lines under (chips, eye and bell lines, figures). */
  lines?: ComponentChildren[];
  pills?: PillDef[];
  /** The body opens the detail. */
  on?: () => void;
  onLabel?: string;
  label?: string;
}

export function Row(p: RowProps): JSX.Element {
  const st = rowState.value[p.k];
  const sending = st && st.state === 'sending', err = st && st.state === 'error', kept = st && st.state === 'kept';
  const pills = err && st.retry ? [{ word: 'Try again', label: 'Try again', on: st.retry }] : kept ? [] : p.pills || [];
  const lines = (p.lines || []).filter(Boolean);
  return (
    <div class={cx('ow-s-today-row', err && 'err')} aria-label={p.label}>
      <span class="ow-s-today-row-lead">{err ? <Lead icon="warning" tone="warn" /> : kept ? <Lead icon="offline" tone="warn" /> : p.lead}</span>
      <span class="ow-s-today-row-t">
        {p.on ? <button type="button" class="ow-s-today-row-name" aria-label={p.onLabel || p.title} onClick={p.on}>{p.title}</button>
          : <span class="ow-s-today-row-name">{p.title}</span>}
        {p.aside}
      </span>
      <span class="ow-s-today-row-sub">
        {sending ? <Mono>Sending…</Mono> : err ? <span class="ow-s-today-row-why">{st.msg || 'Not saved'}</span> : p.sub}
      </span>
      {pills.length > 0 && (
        <span class="ow-s-today-row-pills">
          {pills.map((x, i) => <Pill key={x.word} {...x} sending={sending && i === 0} />)}
        </span>
      )}
      {lines.map((l, i) => <span key={i} class="ow-s-today-row-line">{l}</span>)}
      {kept && <span class="ow-s-today-row-line"><span class="ow-s-today-kept">Not sent yet · Kept on this phone</span></span>}
    </div>
  );
}

/** A section head: bold 17 px, its count on the right; the red dot on Needs you. */
export function Head(p: { title: string; n?: number; dot?: boolean; id?: string }): JSX.Element {
  return (
    <h2 class="ow-s-today-head" id={p.id}>
      {p.dot && <i aria-hidden="true" />}
      <span>{p.title}</span>
      {p.n != null && <b class="mono">{p.n}</b>}
    </h2>
  );
}

/** A folded section: "Waiting on others  3 ›" (one or two to a line). */
export function Fold(p: { title: string; n: number; on: () => void; wide?: boolean }): JSX.Element {
  return (
    <button type="button" class={cx('ow-s-today-fold', p.wide && 'wide')} aria-label={`${p.title}: ${p.n}, open`} onClick={p.on}>
      <span>{p.title}</span><b class="mono">{p.n}</b><span class="chev" aria-hidden="true">›</span>
    </button>
  );
}
