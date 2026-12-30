/*
 * The one supplier-asks row (BRIEF round 7): the ask sheet (Today p2), the price sheet (Prices p3) and a
 * supplier's page (Suppliers p2, p3) draw an ask the same way.
 *
 *   <AskRow icon="search" name="Crane filler 20 L" right={<span class="mono q">2 tins</span>}
 *           marks={<><FromChip x={x} /><EyeLine x={x} stage="asked" /></>} isNew />
 *
 * The 38 px icon tile, the name and what sits right of it; under it, on one line, the From chip, the eye line and
 * the mono words. An ask Moses started himself carries no From chip: the caller leaves it out (kind 'me').
 * `isNew`: a new ask, in this message: a green dot on the icon's corner (Kevin, 30 Dec 2026), no words.
 * With `on` the row is a button.
 */
import type { ComponentChildren, JSX } from 'preact';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import './askrow.css';

export function AskRow(p: { icon: IconName; name: string; right?: ComponentChildren; marks?: ComponentChildren; line?: string; isNew?: boolean; on?: () => void; label?: string }): JSX.Element {
  // Nothing under the name: the name sits level with the icon.
  const solo = !p.marks && !p.line;
  const inner = (
    <>
      <span class="ow-s-askrow-i"><Icon name={p.icon} size={20} stroke={2} />{p.isNew && <i role="img" aria-label="New ask, in this message" />}</span>
      <span class="ow-s-askrow-t"><span class="n">{p.name}</span>{p.right != null && <span class="r">{p.right}</span>}</span>
      {/* One line under the name (Kevin, 30 Dec 2026): the chip, then the mono words; they wrap only when both do not fit. */}
      {(p.marks || p.line) && <span class="ow-s-askrow-m">{p.marks}{p.line && <span class="ow-s-askrow-l mono">{p.line}</span>}</span>}
    </>
  );
  return p.on
    ? <button type="button" class={solo ? 'ow-s-askrow solo' : 'ow-s-askrow'} aria-label={p.label || p.name} onClick={p.on}>{inner}</button>
    : <div class={solo ? 'ow-s-askrow solo' : 'ow-s-askrow'} aria-label={p.label || p.name}>{inner}</div>;
}
