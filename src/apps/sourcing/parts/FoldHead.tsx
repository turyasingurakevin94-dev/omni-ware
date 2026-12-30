/*
 * A section's head that folds what is under it (canvas "Sourcing app · all pages", Kevin, 30 Dec 2026):
 * Today's prices (To ask · Waiting on others · Done), a supplier's page, and a search that found nothing.
 *
 *   <Fold title="To ask" n={2}>…rows…</Fold>            open from the start
 *   <Fold title="Done" n={1} shut>…rows…</Fold>         closed from the start
 */
import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../../../ui/icons.tsx';
import './foldhead.css';

export function Fold(p: { title: string; n: number; shut?: boolean; children: ComponentChildren }): JSX.Element {
  const [open, setOpen] = useState(!p.shut);
  return (
    <>
      <h2 class="ow-s-fold">
        <button type="button" aria-expanded={open} aria-label={`${p.title}: ${p.n}`} onClick={() => setOpen(!open)}>
          <span>{p.title}</span><b class="mono">{p.n}</b><Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} stroke={2.2} />
        </button>
      </h2>
      {open && p.children}
    </>
  );
}
