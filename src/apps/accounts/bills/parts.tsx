/*
 * What the bills screens share: the navy dock (its height told to the page, the bands and the toast), a route's
 * sheet over the dimmed page, a card of rows, and a write made
 * once the sheet under it has closed.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useRef } from 'preact/hooks';
import type { Supplier } from '../../../core/accounts/types.ts';
import { intlPhone } from '../../../core/buyer/rules.ts';
import { useDockHeight } from '../../../ui/Dock.tsx';
import '../../../ui/dock.css';
import { LightSheet, useDragClose } from '../../../ui/sheet.tsx';
import { cx } from '../../../ui/util.tsx';
import { Mark, Tile, type MarkName, type TileTone } from '../parts/glyph.tsx';
import { backTo, isSheet, nav, top } from '../shell/nav.ts';
import './bills.css';

/** Fixed to the foot (above the tab bar on the tab itself), or the last thing in a sheet. */
export function Foot(p: { inSheet?: boolean; bar?: boolean; children: ComponentChildren }): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  useDockHeight(ref, !!p.inSheet || !isSheet.value);
  return <div ref={ref} class={cx('ow-dock ow-a-bills-dock', p.inSheet && 'inline', p.bar && 'bar')}>{p.children}</div>;
}

export function RouteSheet(p: { title: string; sub?: string; foot?: ComponentChildren; children: ComponentChildren;
  /** A list that is searched keeps its height: the box never jumps from under the finger as the list shortens (LINEUP Ac-19). */
  tall?: boolean }): JSX.Element {
  const box = useRef<HTMLDivElement>(null), scrim = useRef<HTMLDivElement>(null), close = () => nav.back();
  useDragClose(box, close, scrim);
  return (
    <div class="ow-sheet-layer ow-a-bills-layer">
      <div ref={scrim} class="ow-scrim" aria-hidden="true" onClick={close} />
      <div ref={box} class={cx('ow-sheet ow-a-bills-sheet', p.tall && 'tall')} role="dialog" aria-modal="true" aria-label={p.title}>
        <LightSheet ground title={p.title} titleSize={20} sub={p.sub ? <span class="mono ow-a-bills-sub">{p.sub}</span> : undefined} onClose={close} pad="8px 16px 20px" gap={12}>{p.children}</LightSheet>
        {p.foot}
      </div>
    </div>
  );
}

/** Whose page it is: the way back, who they are and what they sell; the call, where a page asks for one. */
export function SupplierHead(p: { s: Supplier | null | undefined; call?: boolean }): JSX.Element {
  const { s } = p;
  return (
    <header class="ow-a-bills-sup">
      <button type="button" class="ow-a-bills-round" aria-label={backTo.value} onClick={() => nav.back()}><Mark name="back" size={20} /></button>
      <Tile letters={s ? s.initials : '?'} size={44} />
      <span class="ow-a-bills-lt"><h1>{s ? s.name : 'Supplier'}</h1><small class="mono">{s ? [s.sells, s.termsDays != null ? `${s.termsDays} days to pay` : ''].filter(Boolean).join(' · ') : ''}</small></span>
      {p.call && s && s.phone && <a class="ow-a-bills-round" href={`tel:+${intlPhone(s.phone)}`} aria-label={`Call ${s.name}`}><Mark name="phone" size={20} /></a>}
    </header>
  );
}

export const Rows = (p: { children: ComponentChildren }): JSX.Element => <div class="ow-a-bills-card">{p.children}</div>;

/** A 40 px lead, a name with a line under it, a figure with a line under it. */
export function Line(p: { icon?: MarkName; letters?: string; tone?: TileTone; title: string; sub?: string; right?: ComponentChildren; on?: () => void; label?: string }): JSX.Element {
  const body = <><Tile what={p.icon} letters={p.letters} tone={p.tone} /><span class="ow-a-bills-lt"><b>{p.title}</b>{p.sub && <small class="mono">{p.sub}</small>}</span>{p.right}</>;
  return p.on ? <button type="button" class="ow-a-bills-line" aria-label={p.label} onClick={p.on}>{body}</button> : <div class="ow-a-bills-line">{body}</div>;
}
export const Amount = (p: { v: string; under?: string; tone?: 'good' | 'warn' | 'late' }): JSX.Element => <span class="ow-a-bills-lv"><b class="mono">{p.v}</b>{p.under && <small class={p.tone}>{p.under}</small>}</span>;

export function Clear(p: { icon: MarkName; title: string; sub?: string }): JSX.Element {
  return <div class="ow-a-bills-clear"><Tile what={p.icon} tone="good" size={44} /><span class="ow-a-bills-lt"><b>{p.title}</b>{p.sub && <small class="mono">{p.sub}</small>}</span></div>;
}

export const NewBill = (): JSX.Element => <button type="button" class="ow-a-bills-soft" aria-label="New bill, by hand" onClick={() => nav.push('bills/new')}><Mark name="receipt" size={16} />New bill</button>;

/** Close the sheet, then do it on the page below: a tap sent from a page being left would lose its 10 s Undo. */
export function closeThen(go: () => void): void {
  const was = top.peek().key;
  const stop = top.subscribe((t) => { if (t.key !== was) queueMicrotask(() => { stop(); go(); }); });
  nav.back();
}
