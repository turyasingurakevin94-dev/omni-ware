/*
 * The sizes, or colours, a client asked for: no price (Kevin, 30 Dec 2026: an ask must be able to say its sizes,
 * because a price is of one size). One part for every place an ask is made: Sourcing's red + (A client asked) and
 * the Sales asks (Ask Moses, an item not found while selling, the counter).
 *
 *   [ 3 in ×  4 in ×  Size, colour… ]      a comma or Enter ends one ("1/2 in" keeps its space); × takes it off
 *
 * Optional: a client who only said "hinges" leaves it empty, and the sizes are typed with the supplier's price.
 */
import type { JSX } from 'preact';
import { cleanSize, sizeAt } from '../core/sourcing/sizes.ts';
import { Icon } from './icons.tsx';
import './sizechips.css';

/** The list with what is still being typed: a size typed and not ended still counts. */
export const withDraft = (sizes: readonly string[], draft: string): string[] => draft.split(',').map(cleanSize).reduce<string[]>((l, x) => (x && sizeAt(l, x) < 0 ? [...l, x] : l), [...sizes]);

/** `navy`: on a navy card (the Sales "Ask Moses to stock it" cards). */
export function SizeChips(p: { sizes: string[]; draft: string; navy?: boolean; on: (sizes: string[], draft: string) => void }): JSX.Element {
  return (
    <div class={p.navy ? 'ow-sizechips navy' : 'ow-sizechips'}>
      {p.sizes.map((x, i) => (
        <button key={x} type="button" aria-label={`${x}: take it off`} onClick={() => p.on(p.sizes.filter((_s, n) => n !== i), p.draft)}>{x}<Icon name="close" size={12} stroke={2.4} /></button>
      ))}
      <input autoComplete="off" maxLength={40} enterKeyHint="done" placeholder={p.sizes.length ? 'another…' : 'Size, colour… · optional'} aria-label="Sizes or colours they asked for, optional" value={p.draft}
        onInput={(e) => { const v = (e.target as HTMLInputElement).value; if (v.includes(',')) p.on(withDraft(p.sizes, v), ''); else p.on(p.sizes, v); }}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); p.on(withDraft(p.sizes, p.draft), ''); } else if (e.key === 'Backspace' && !p.draft && p.sizes.length) p.on(p.sizes.slice(0, -1), ''); }}
        onBlur={() => { if (p.draft.trim()) p.on(withDraft(p.sizes, p.draft), ''); }} />
    </div>
  );
}
