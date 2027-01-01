/*
 * The navy foot under everything they slide (parts.py foot, typed, quick, slide): the quick figures, who hears | the money, the
 * slide. One drawing, two places: under an ask card, or the dock at the edge of a sheet.
 *
 *   <Foot go={askGo(ask, d)} who={[DENIS]} total={2520000} onSend={…} said={saidOn('ask')} />            in a card
 *   <Foot dock go={…} who={…} total={2128000} was={2280000} onSend={…}>…</Foot>                          the dock; children go on top
 *   <Quick items={[…]} />             +1,000 +2,000 +3,000: one tap in place of typing
 *
 * `said` refused draws the slide as Try again, with the same key; the answer above it stays as they set it.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import type { SaidNow } from '../../../core/supplier/hold.ts';
import type { Go } from '../../../core/supplier/rules.ts';
import type { Who } from '../../../core/supplier/types.ts';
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

/** Quick figures, one tap each; `on` is the one that stands now. */
export function Quick(p: { items: { word: string; on: boolean; pick: () => void }[] }): JSX.Element | null {
  return p.items.length ? <div class="su-quick">{p.items.map((q) => <button type="button" key={q.word} class="mono" aria-pressed={q.on} onClick={q.pick}>{q.word}</button>)}</div> : null;
}
