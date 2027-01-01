/*
 * An answer being set, or going again, wherever it is drawn (Today, the order's page, the change page).
 *
 *   setLine(ask, shown, line, draft)   a line set; what was refused is let go first, so the next slide sends what is on the screen
 *   useTrying(s)                       refused once and going again: its page stays as it was while it does
 */
import { useRef } from 'preact/hooks';
import type { SaidNow } from '../../../core/supplier/hold.ts';
import type { Drafts } from '../../../core/supplier/rules.ts';
import type { Ask } from '../../../core/supplier/types.ts';
import { drop, saidOn, setDraft } from '../shell/store.ts';

export function setLine(ask: Ask, shown: Drafts, line: string, d: Drafts[string]): void {
  const s = saidOn('ask');
  if (s && s.state === 'sending') return;
  if (s && s.state === 'refused') { ask.lines.forEach((l) => setDraft(ask, l.item.id, shown[l.item.id])); void drop(s.key); }
  setDraft(ask, line, d);
}
export function useTrying(s: SaidNow | null): boolean {
  const key = useRef('');
  if (s && s.state === 'refused') key.current = s.key;
  return !!s && s.state === 'sending' && s.key === key.current;
}
/** Not sent, and trying again can help. */
export const isStuck = (s: SaidNow | null): boolean => !!s && s.state === 'refused' && !s.code;
