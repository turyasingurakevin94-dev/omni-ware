/*
 * The decide area's parts: the sheet over the dimmed page (Today p2, Pipeline p2–p3, Prices p3, Clean p1),
 * its navy foot, its section head, the two-way radio and a pushed person's row.
 *
 *   <Sheet label="Kiseka Steel, one message" tile="KS" title="Kiseka Steel" sub="0772 318 400 · WhatsApp" foot={…}>…</Sheet>
 *   <Foot words="1 new ask · 2 prices"><Button kind="white" …>Ask on WhatsApp</Button></Foot>
 *   (the From chip, the eye and bell lines, the supplier-asks row and backThen: ../parts/)
 *   <Seg value on items />                    a two-way radio on the tile ground ("a tin | a carton", "Same | New price")
 *
 * A sheet is the top of the stack (routes.ts kind 'sheet'): the shell draws the page under it, this draws the
 * scrim and the sheet; the scrim, the ×, Escape and a pull down go back.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { Asker } from '../../../core/sourcing/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { Notice } from '../../../ui/Notice.tsx';
import { sheet, useDragClose } from '../../../ui/sheet.tsx';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { flush, kept, online } from '../shell/store.ts';
import './decide.css';

export interface SheetProps {
  label: string;
  /** The 44 px tile: a supplier's letters, or an icon. */
  tile: string | { icon: IconName };
  title: string;
  sub?: string;
  /** Beside the × (the ask sheet's call button). */
  extra?: ComponentChildren;
  foot: ComponentChildren;
  /** Taller from the start (the List sheet: min 612 of 780). */
  tall?: boolean;
  children: ComponentChildren;
}

export function Sheet(p: SheetProps): JSX.Element {
  const box = useRef<HTMLDivElement>(null), scrim = useRef<HTMLDivElement>(null);
  useDragClose(box, () => nav.back(), scrim);
  useEffect(() => {
    // A popup over this sheet closes alone.
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !sheet.isOpen) nav.back(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <div class="ow-s-decide-layer">
      <div ref={scrim} class="ow-s-decide-scrim" aria-hidden="true" onClick={() => nav.back()} />
      <div ref={box} class={cx('ow-s-decide-sheet', p.tall && 'tall')} role="dialog" aria-modal="true" aria-label={p.label}>
        <span aria-hidden="true" class="ow-s-decide-grab"><i /></span>
        <div class="ow-s-decide-head">
          <span aria-hidden="true" class="ow-s-decide-tile">{typeof p.tile === 'string' ? p.tile : <Icon name={p.tile.icon} size={22} stroke={2} />}</span>
          <div class="ow-s-decide-ht">
            <span class="ow-s-decide-title">{p.title}</span>
            {p.sub && <span class="mono ow-s-decide-sub">{p.sub}</span>}
          </div>
          {p.extra}
          <button type="button" class="ow-x-tile" aria-label="Close" onClick={() => nav.back()}><Icon name="close" size={16} stroke={2.2} /></button>
        </div>
        <div class="ow-s-decide-body"><Offline />{p.children}</div>
        <div class="ow-s-decide-foot">{p.foot}</div>
      </div>
    </div>
  );
}

/** The amber band inside a sheet (the shell's is under it): no signal, or writes kept on this phone. */
function Offline(): JSX.Element | null {
  const waits = kept.value.filter((k) => k.state !== 'refused').length;
  if (online.value && !waits) return null;
  return (
    <Notice kind="offline" action={{ label: 'Try again', on: () => { void flush(); } }}>
      {waits ? <>Not sent yet · Kept on this phone · <b class="mono">{waits}</b></> : 'No signal'}
    </Notice>
  );
}

/** The navy foot: the words that say what the one move does, then the move. */
export function Foot(p: { words?: ComponentChildren; /** Closer to what is above it, and lower (Kevin, 30 Dec 2026: "reduce this space"). */ tight?: boolean; children: ComponentChildren }): JSX.Element {
  return (
    <div class={cx('ow-s-decide-navy', p.tight && 'tight')}>
      {p.words != null && <span class="ow-s-decide-words">{p.words}</span>}
      {p.children}
    </div>
  );
}

/** A section's head inside a sheet: "Their asks · 2". */
export function Head(p: { title: string; count?: number | string; right?: ComponentChildren }): JSX.Element {
  return (
    <div class="ow-s-decide-sec">
      <span>{p.title}</span>
      {p.right}
      {p.count != null && <b class="mono">{p.count}</b>}
    </div>
  );
}

/** A two-way radio on the tile ground: the chosen one navy. `wide`: each half fills (Prices p3's Same | New price). */
export function Seg<T extends string>(p: { label: string; value: T; items: { id: T; word: string; off?: boolean }[]; on: (v: T) => void; wide?: boolean; small?: boolean }): JSX.Element {
  return (
    <div role="radiogroup" aria-label={p.label} class={cx('ow-s-decide-seg', p.wide && 'wide', p.small && 'small')}>
      {p.items.map((x) => (
        <button key={x.id} type="button" role="radio" aria-checked={p.value === x.id} class={cx(p.value === x.id && 'on')} disabled={x.off} onClick={() => p.on(x.id)}>{x.word}</button>
      ))}
    </div>
  );
}

/** A pushed person (Decide p3, p4, Prices p4): face, "Ruth · Manager", what it is about, the push's word. */
export function PushRow(p: { initials: string; tint: Asker['tint']; who: string; sub: string; word: string }): JSX.Element {
  return (
    <div class="ow-s-decide-push">
      <Avatar initials={p.initials} tint={p.tint} size={36} />
      <span class="t"><b>{p.who}</b><span>{p.sub}</span></span>
      <span role="note" aria-label={`Push to ${p.who.split(' · ')[0]}: ${p.word}`} class="w"><Icon name="bell" size={12} stroke={2} /><b>{p.word}</b></span>
    </div>
  );
}

/** One more supplier for an ask (+ Supplier): ask them, or type the price already in hand. The two sheets swap in place. */
export function AskOrHave(p: { value: 'ask' | 'have'; supplier: string; ask: string; canAsk: boolean }): JSX.Element {
  return <Seg label="Ask them, or type their price" wide value={p.value} items={[{ id: 'ask', word: p.canAsk ? 'Ask on WhatsApp' : 'No phone yet', off: !p.canAsk }, { id: 'have', word: 'I have their price' }]}
    on={(v) => { if (v !== p.value) nav.replace(v === 'ask' ? 'decide/ask' : 'decide/price', { supplier: p.supplier, ask: p.ask, add: 1 }); }} />;
}

const focused = new WeakSet<HTMLElement>();
/** A ref that focuses a field the first time it is drawn (autofocus only works on page load). */
export function focusFirst(el: HTMLElement | null): void {
  if (el && !focused.has(el)) { focused.add(el); el.focus(); }
}
