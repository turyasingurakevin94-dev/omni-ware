/*
 * Today's own small parts: the row's pill, the sheet over the dimmed page with its dock, and a slide's answers
 * (done, not done, kept on this phone, nothing there).
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useDockHeight } from '../../../ui/Dock.tsx';
import { LightSheet, useDragClose } from '../../../ui/sheet.tsx';
import { cx } from '../../../ui/util.tsx';
import { Mark, Tile, type MarkName } from '../parts/glyph.tsx';
import { nav, top } from '../shell/nav.ts';
import './sheet.css';

export type PillTone = 'navy' | 'soft' | 'line' | 'ghost';
export function Pill(p: { children?: ComponentChildren; tone?: PillTone; icon?: MarkName; tight?: boolean; off?: boolean; busy?: boolean; label?: string; on?: () => void }): JSX.Element {
  return (
    <button type="button" class={cx('ow-a-today-pill', p.tone, p.tight && 'tight', p.busy && 'busy')} aria-label={p.busy ? 'Sending' : p.label} disabled={p.off || p.busy} onClick={p.on}>
      {p.busy ? <span class="ow-spin" /> : <>{p.icon && <Mark name={p.icon} size={16} />}{p.children}</>}
    </button>
  );
}

export const NotSent = (): JSX.Element => <span class="ax-chip warn"><Mark name="clock" size={13} />Not sent yet</span>;

export interface FrameProps {
  title: string;
  sub?: string;
  lead?: ComponentChildren;
  /** The navy dock at the foot. */
  dock?: ComponentChildren;
  children?: ComponentChildren;
}

/** A sheet over the dimmed page (Today p3): the X first, then whose it is; the body scrolls, the dock stays. */
export function Frame(p: FrameProps): JSX.Element {
  const box = useRef<HTMLDivElement>(null), scrim = useRef<HTMLDivElement>(null), foot = useRef<HTMLDivElement>(null);
  const close = () => nav.back();
  useDragClose(box, close, scrim);
  useDockHeight(foot, !!p.dock);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <div class="ow-sheet-layer">
      <div ref={scrim} class="ow-scrim" aria-hidden="true" onClick={close} />
      <div ref={box} class="ow-sheet ow-a-today-sheet" role="dialog" aria-modal="true" aria-label={p.title}>
        <LightSheet ground class="ow-a-today-ls" title={p.title} titleSize={18} lead={p.lead} gap={12} pad="8px 16px 16px" onClose={close}
          sub={p.sub ? <span class="mono ow-a-today-sub">{p.sub}</span> : undefined}>
          {p.children}
        </LightSheet>
        {p.dock && <div ref={foot} class="ow-dock inline ow-a-today-dock">{p.dock}</div>}
      </div>
    </div>
  );
}

/** It went: green, what and when. The sheet closes by itself. */
export function Went(p: { title: string; sub: string; warn?: boolean }): JSX.Element {
  useEffect(() => {
    const key = top.peek().key, t = window.setTimeout(() => { if (top.peek().key === key) nav.back(); }, 2600);
    return () => clearTimeout(t);
  }, []);
  return (
    <div role="status" class="ow-a-today-card went"><Tile what="check" tone={p.warn ? 'warn' : 'good'} size={44} /><span class="ow-a-today-t"><b class={p.warn ? 'warn' : 'good'}>{p.title}</b><small class="mono">{p.sub}</small></span></div>
  );
}

export function Banner(p: { bad?: boolean; title: string; sub?: string }): JSX.Element {
  return (
    <div role={p.bad ? 'alert' : 'status'} class={cx('ow-a-today-banner', p.bad && 'bad')}><Mark name={p.bad ? 'warning' : 'offline'} size={20} /><span><b>{p.title}</b>{p.sub && <small>{p.sub}</small>}</span></div>
  );
}

export function None(p: { icon: MarkName; title: string }): JSX.Element {
  return <div class="ow-a-today-card none"><Tile what={p.icon} tone="good" size={44} /><b>{p.title}</b></div>;
}

/** What a slide came to: its error in the server's words, or done. What was typed stays. */
export function useSlide<T>(): { err: string | null; done: T | null; run: (send: () => Promise<{ kept: boolean }>, shot: T) => Promise<void> } {
  const [err, setErr] = useState<string | null>(null), [done, setDone] = useState<T | null>(null);
  return {
    err, done,
    run: async (send, shot) => {
      try { const r = await send(); setErr(null); if (!r.kept) setDone(shot); } catch (e) { setErr(String((e as Error).message || e)); }
    },
  };
}
