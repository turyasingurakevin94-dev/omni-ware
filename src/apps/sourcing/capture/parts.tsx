/*
 * The capture area's sheet and its rows, as the Capture board draws them (docs/canvas/sourcing-agent/Capture.dc.html):
 *
 *   <CaptureSheet label lead title sub onClose dock>…</CaptureSheet>   the dimmed page, the warm sheet from 104 px,
 *                                       its head (a 44 tile, the title 18, a mono line, the 44 ×), the body, the navy dock
 *   <Dock words>…buttons…</Dock>       the navy foot: one line of words, then the move(s)
 *   <Pick lead title sub on selected>   a row of the sheet: the 38 tile, the name, a mono line, a tick when picked
 *   <Head title n />                    a section's head: 17/700 and its count
 *   (the From chip, the face and the bell / eye lines: ../parts/marks.tsx)
 */
import type { ComponentChildren, JSX } from 'preact';
import { useRef } from 'preact/hooks';
import type { Item } from '../../../core/sourcing/types.ts';
import { AisleIcon, Icon, type IconName } from '../../../ui/icons.tsx';
import { useDragClose } from '../../../ui/sheet.tsx';
import { cx } from '../../../ui/util.tsx';

export function CaptureSheet(p: { label: string; lead: ComponentChildren; title: string; sub: string; onClose: () => void; dock?: ComponentChildren; children: ComponentChildren }): JSX.Element {
  const box = useRef<HTMLDivElement>(null), scrim = useRef<HTMLDivElement>(null);
  useDragClose(box, p.onClose, scrim, true);
  return (
    <div class="ow-s-capture-layer">
      <div ref={scrim} class="ow-s-capture-scrim" aria-hidden="true" onClick={p.onClose} />
      <div ref={box} class="ow-s-capture" role="dialog" aria-modal="true" aria-label={p.label}>
        <span class="ow-s-capture-grab" aria-hidden="true"><i /></span>
        <div class="ow-s-capture-head">
          {p.lead}
          <div class="ow-s-capture-ht"><h2>{p.title}</h2><span class="mono">{p.sub}</span></div>
          <button type="button" class="ow-x-tile" aria-label="Close" onClick={p.onClose}><Icon name="close" size={18} stroke={2} /></button>
        </div>
        <div class="ow-s-capture-body">{p.children}</div>
        <div class="ow-s-capture-gap" />
        {p.dock}
      </div>
    </div>
  );
}

export function Dock(p: { words: string; amber?: boolean; children: ComponentChildren }): JSX.Element {
  return (
    <div class="ow-s-capture-dock">
      <span class={cx('ow-s-capture-dock-w', p.amber && 'amber')}>{p.words}</span>
      <div class="ow-s-capture-dock-b">{p.children}</div>
    </div>
  );
}

/** The 38 tile of a row (an icon, or a supplier's two letters); `navy`: the sheet's own 44 tile. */
export function Tile(p: { icon?: IconName; letters?: string; navy?: boolean; tone?: 'good' | 'warn'; children?: ComponentChildren }): JSX.Element {
  return (
    <span aria-hidden="true" class={cx('ow-s-capture-tile', p.navy && 'navy', p.tone)}>
      {p.children || (p.icon ? <Icon name={p.icon} size={p.navy ? 22 : 20} stroke={2} /> : p.letters)}
    </span>
  );
}

/** An item's tile: the wall plug its own plug (Capture p1, p3), else its aisle's duotone. */
export function ItemTile(p: { item: Item }): JSX.Element {
  return /\b(wall ?plug|rawl ?plug|anchor)/i.test(p.item.name)
    ? <Tile icon="plug" />
    : <Tile><AisleIcon aisle={p.item.aisle} size={20} color="#1C2233" /></Tile>;
}

export interface PickProps {
  lead: ComponentChildren;
  title: string;
  sub?: ComponentChildren;
  /** Under the row, across: the bell or eye line, the From chips. */
  foot?: ComponentChildren;
  /** A tick, the 2 px navy ring. */
  selected?: boolean;
  on?: () => void;
  label?: string;
  /** Right of the name. */
  aside?: ComponentChildren;
  dashed?: boolean;
}

export function Pick(p: PickProps): JSX.Element {
  const inner = (
    <>
      <span class="ow-s-capture-row-l">{p.lead}</span>
      <span class="ow-s-capture-row-t">
        <span class="n">{p.title}</span>
        {p.selected && <span class="ow-s-capture-tick" aria-label="Selected"><Icon name="check" size={14} stroke={2.6} /></span>}
        {p.aside}
      </span>
      {p.sub != null && p.sub !== '' && <span class="ow-s-capture-row-s mono">{p.sub}</span>}
      {p.foot && <span class="ow-s-capture-row-f">{p.foot}</span>}
    </>
  );
  const cls = cx('ow-s-capture-row', p.selected && 'on', p.dashed && 'dashed');
  return p.on
    ? <button type="button" class={cls} aria-pressed={p.selected != null ? p.selected : undefined} aria-label={p.label} onClick={p.on}>{inner}</button>
    : <div class={cls} aria-label={p.label}>{inner}</div>;
}

export function Head(p: { title: string; n?: number }): JSX.Element {
  return <div class="ow-s-capture-sec"><span>{p.title}</span>{p.n != null && <b class="mono">{p.n}</b>}</div>;
}
