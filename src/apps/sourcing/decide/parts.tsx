/*
 * The decide area's parts: the sheet over the dimmed page (Today p2, Pipeline p2–p3, Prices p3, Clean p1),
 * its navy foot, and the small marks every row of an ask carries (the From chip, the eye line, the bell line).
 *
 *   <Sheet label="Kiseka Steel, one message" tile="KS" title="Kiseka Steel" sub="0772 318 400 · WhatsApp" foot={…}>…</Sheet>
 *   <Foot words="1 new ask · 2 prices"><Button kind="white" …>Ask on WhatsApp</Button></Foot>
 *   <FromChip x={asker} />                    "From Peter · agent", the avatar first
 *   <Sees kind="eye" who="Peter’s app" word="Looking" />   what another app only shows; kind "bell": a real push
 *   <Seg value on items />                    a two-way radio on the tile ground ("a tin | a carton", "Same | New price")
 *
 * A sheet is the top of the stack (routes.ts kind 'sheet'): the shell draws the page under it, this draws the
 * scrim and the sheet; the scrim, the ×, Escape and a pull down go back.
 */
import { effect } from '@preact/signals';
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { fromWord } from '../../../core/sourcing/rules.ts';
import type { Asker } from '../../../core/sourcing/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { Notice } from '../../../ui/Notice.tsx';
import { useDragClose } from '../../../ui/sheet.tsx';
import { cx } from '../../../ui/util.tsx';
import { nav, top } from '../shell/nav.ts';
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
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') nav.back(); };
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
export function Foot(p: { words?: ComponentChildren; children: ComponentChildren }): JSX.Element {
  return (
    <div class="ow-s-decide-navy">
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

/** The From chip: the asker's face and "From Grace · #0550". */
export function FromChip(p: { x: Asker; onNavy?: boolean }): JSX.Element {
  const w = fromWord(p.x);
  return (
    <span class={cx('ow-s-decide-from', p.onNavy && 'navy')} aria-label={w.replace(' · ', ', ')}>
      {p.x.kind === 'website' ? <i aria-hidden="true" class="ow-s-decide-globe"><Icon name="link" size={12} stroke={2} /></i> : <Avatar initials={p.x.initials} tint={p.x.tint} size={20} />}
      {w}
    </span>
  );
}

const INK = { good: '#0F6B43', ink: '#1C2233', mint: '#6FDCB0' } as const;

/** What another app shows (eye) or a real push (bell): "Peter’s app · Looking", "Grace · Found". */
export function Sees(p: { kind: 'eye' | 'bell'; who: string; word: string; tone?: keyof typeof INK; wrap?: boolean }): JSX.Element {
  const label = p.kind === 'eye' ? `${p.who} shows ${p.word}, no push` : `Push to ${p.who}: ${p.word}`;
  return (
    <span role="note" aria-label={label} class={cx('ow-s-decide-sees', p.wrap && 'wrap')}>
      <Icon name={p.kind} size={12} stroke={2} />{`${p.who} · `}<b style={{ color: INK[p.tone || 'good'] }}>{p.word}</b>
    </span>
  );
}

/** A two-way radio on the tile ground: the chosen one navy. `wide`: each half fills (Prices p3's Same | New price). */
export function Seg<T extends string>(p: { label: string; value: T; items: { id: T; word: string }[]; on: (v: T) => void; wide?: boolean; small?: boolean }): JSX.Element {
  return (
    <div role="radiogroup" aria-label={p.label} class={cx('ow-s-decide-seg', p.wide && 'wide', p.small && 'small')}>
      {p.items.map((x) => (
        <button key={x.id} type="button" role="radio" aria-checked={p.value === x.id} class={cx(p.value === x.id && 'on')} onClick={() => p.on(x.id)}>{x.word}</button>
      ))}
    </div>
  );
}

/** An ask's row in a sheet (Today p2, Prices p3): its icon, name, what is on the right, the From chip and eye line, a mono line. */
export function AskRow(p: { icon: IconName; name: string; right?: ComponentChildren; marks?: ComponentChildren; line?: string; on?: () => void; label?: string }): JSX.Element {
  const inner = (
    <>
      <span aria-hidden="true" class="ow-s-decide-ai"><Icon name={p.icon} size={20} stroke={2} /></span>
      <span class="ow-s-decide-at"><span class="n">{p.name}</span>{p.right != null && <span class="r">{p.right}</span>}</span>
      {p.marks && <span class="ow-s-decide-am">{p.marks}</span>}
      {p.line && <span class="ow-s-decide-al mono">{p.line}</span>}
    </>
  );
  return p.on
    ? <button type="button" class="ow-s-decide-ask" aria-label={p.label || p.name} onClick={p.on}>{inner}</button>
    : <div class="ow-s-decide-ask" aria-label={p.label || p.name}>{inner}</div>;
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

/**
 * Close the sheet, then run `fn` on the page under it: a tap with Undo is made there, so the shell's
 * "leaving the screen sends it at once" does not send it the moment the sheet goes (Back is the phone's own, async).
 */
export function backThen(fn: () => void): void {
  const k = top.peek().key;
  let done = false;
  const stop = effect(() => {
    if (top.value.key === k || done) return;
    done = true;
    queueMicrotask(() => { stop(); fn(); });
  });
  nav.back();
}

const focused = new WeakSet<HTMLElement>();
/** A ref that focuses a field the first time it is drawn (autofocus only works on page load). */
export function focusFirst(el: HTMLElement | null): void {
  if (el && !focused.has(el)) { focused.add(el); el.focus(); }
}
