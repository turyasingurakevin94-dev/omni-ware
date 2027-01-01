/*
 * The navy foot under everything they slide (parts.py foot, typed, quick, slide): the pad, who hears | the money, the
 * slide. One drawing, two places: under an ask card, or the dock at the edge of a sheet.
 *
 *   <Foot go={askGo(ask, d)} who={[DENIS]} total={2520000} onSend={…} said={saidOn('ask')} />            in a card
 *   <Foot dock go={…} who={…} total={2128000} was={2280000} onSend={…}>…</Foot>                          the dock; children go on top
 *   <Pad onKey={…} quick={[…]} />     +1,000 +2,000 +3,000 over the keys; type('27', '000') → '27000'
 *
 * `said` refused draws the slide as Try again, with the same key; the answer above it stays as they set it.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import type { SaidNow } from '../../../core/supplier/hold.ts';
import type { Go } from '../../../core/supplier/rules.ts';
import type { Who } from '../../../core/supplier/types.ts';
import { Icon } from '../../../ui/icons.tsx';
import { Slide } from '../../../ui/Slide.tsx';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { again } from '../shell/store.ts';
import { askForPushes } from '../shell/native.ts';
import { Struck } from './bits.tsx';
import { Gets } from './say.tsx';
import './foot.css';

export interface FootProps {
  go: Go;
  /** None: the page above says who and how much, and the foot is the slide alone. */
  who: Who[];
  total?: number | null;
  /** The money before, struck beside it: only with one name (the pickup); two names leave no room at 360 px. */
  was?: number | null;
  /** "Total for 20 pcs", in place of Total. */
  label?: string;
  /** The lines are still coming. */
  loading?: boolean;
  said?: SaidNow | null;
  dock?: boolean;
  onSend: () => void;
  children?: ComponentChildren;
}

export function Foot(p: FootProps): JSX.Element {
  const box = useRef<HTMLDivElement>(null), said = p.said, no = !!said && said.state === 'refused' && !said.code, busy = !!said && said.state === 'sending';
  // The page above leaves the dock's height; the frame's bands and toast sit on it (shell.css).
  useLayoutEffect(() => {
    const el = box.current;
    if (!p.dock || !el) return undefined;
    const o = new ResizeObserver(() => document.documentElement.style.setProperty('--dock-h', `${el.offsetHeight}px`));
    o.observe(el);
    return () => { o.disconnect(); document.documentElement.style.removeProperty('--dock-h'); };
  }, [p.dock]);
  const ask = !p.loading && p.go.ok && !no && !busy;
  return (
    <div ref={box} class={cx('su-foot', p.dock && 'dock', no && 'again')}>
      {p.children}
      {((ask && p.who.length > 0) || p.total != null) && (
        <div class="row">{ask ? <Gets who={p.who} onNavy /> : <span />}{p.total != null && <span class="sum"><small>{p.label || 'Total'}</small><span>{p.was != null && <Struck v={p.was} />}<b class="mono">{money(p.total)}</b></span></span>}</div>
      )}
      <Slide label={p.loading ? 'Loading' : no ? 'Try again' : p.go.words} state={busy ? 'sending' : p.loading || (!p.go.ok && !no) ? 'blocked' : 'ready'} sendWord="Sending"
        onCommit={() => { if (no) return again((said as SaidNow).key); p.onSend(); void askForPushes(); return undefined; }}
        onHint={() => toast.show('Slide the red button across', { kind: 'warn' })} />
    </div>
  );
}

/** A key pressed on a figure being typed: digits, 000, or 'del'. No figure starts with 0, or runs past 9 digits. */
export function type(value: string, key: string): string {
  if (key === 'del') return value.slice(0, -1);
  return (value + key).replace(/^0+/, '').slice(0, 9);
}
export interface PadProps {
  onKey: (key: string) => void;
  /** Quick figures on top; `on` is the one that stands now. */
  quick?: { word: string; on: boolean; pick: () => void }[];
  /** Only the quick figures. */
  bare?: boolean;
  /** In place of 000 (the PIN's eye). */
  corner?: { icon: JSX.Element; label: string; on: () => void };
}
export function Pad(p: PadProps): JSX.Element {
  const key = (k: string) => <button type="button" key={k} class="mono" onClick={() => p.onKey(k)}>{k}</button>;
  return (
    <div class="su-pad">
      {p.quick && p.quick.length > 0 && <div class="quick">{p.quick.map((q) => <button type="button" key={q.word} class="mono" aria-pressed={q.on} onClick={q.pick}>{q.word}</button>)}</div>}
      {!p.bare && <div class="keys">
        {[...'123456789'].map(key)}
        {p.corner ? <button type="button" aria-label={p.corner.label} onClick={p.corner.on}>{p.corner.icon}</button> : key('000')}
        {key('0')}
        <button type="button" aria-label="Rub out" onClick={() => p.onKey('del')}><Icon name="backspace" size={22} stroke={2} /></button>
      </div>}
    </div>
  );
}
