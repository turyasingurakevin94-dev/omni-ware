/*
 * A figure typed with the phone's own keyboard (Kevin, 1 Jan 2027: no on-screen number pads, in any app). The screen
 * draws the figure as it always did, its commas, its size, its caret; this is the real field, laid over it unseen. A tap on
 * the figure opens the phone's number keyboard.
 *
 *   <span class="ow-typeon">{fig(v)}<TypeOver label="Amount" value={typed} onChange={setTyped} /></span>
 *
 * auto      the screen was opened to type this: the keyboard comes up by itself
 * replace   the figure standing there is replaced by the first digit, not added to
 * code      a PIN, a code or a phone number: a 0 in front is a digit like the others
 * decimal   a percent: one dot, two figures after it
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { cx } from './util.tsx';
import './typeover.css';

export interface TypeOverProps {
  label: string;
  /** The digits typed; '' is nothing. */
  value: string;
  onChange: (digits: string) => void;
  /** The most digits it takes; one more is not taken. */
  max?: number;
  auto?: boolean;
  replace?: boolean;
  code?: boolean;
  decimal?: boolean;
  /** Never shown or kept by the phone (a PIN). */
  secret?: boolean;
  disabled?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  class?: string;
}

/** What a person typed or pasted, as digits: "36,500" is 36500. Past the most it takes, what stood stays. */
export function digitsTyped(raw: string, was: string, o: { max?: number; code?: boolean; decimal?: boolean } = {}): string {
  let v = raw.replace(o.decimal ? /[^\d.]/g : /\D/g, '');
  if (o.decimal) {
    v = v.replace(/^\./, '0.');
    const at = v.indexOf('.');
    if (at >= 0) v = v.slice(0, at + 1) + v.slice(at + 1).replace(/\./g, '').slice(0, 2);
  }
  if (!o.code) v = v.replace(/^0+(?=\d)/, '');
  return v.length > (o.max || 9) ? was : v;
}

export function TypeOver(p: TypeOverProps): JSX.Element {
  /** replace: from the tap until the first digit the field is empty, whatever the figure drawn says. */
  const [fresh, setFresh] = useState(!!p.replace), shown = fresh ? '' : p.value;
  const end = (el: HTMLInputElement) => { const n = el.value.length; if (el.selectionStart !== n || el.selectionEnd !== n) el.setSelectionRange(n, n); };
  const el = useRef<HTMLInputElement>(null), now = useRef(shown);
  now.current = shown;
  // The keyboard takes half the screen, and a dock with its slide sits on it: the figure being typed comes out from under them.
  useEffect(() => {
    const show = () => requestAnimationFrame(() => {
      const e = el.current;
      if (!e || document.activeElement !== e) return;
      const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.bottom - 4);
      if (at !== e) e.scrollIntoView({ block: 'nearest' });
    });
    window.addEventListener('resize', show);
    return () => window.removeEventListener('resize', show);
  }, []);
  return (
    <input ref={el} class={cx('ow-typeover', p.class)} type={p.secret ? 'password' : 'text'} inputMode={p.decimal ? 'decimal' : 'numeric'} enterKeyHint="done"
      autoComplete={p.secret ? 'one-time-code' : 'off'} autoCorrect="off" spellcheck={false} autoFocus={p.auto} disabled={p.disabled} aria-label={p.label} value={shown}
      onFocus={(e) => { if (p.replace) setFresh(true); end(e.currentTarget); if (p.onFocus) p.onFocus(); }}
      onBlur={p.onBlur}
      // The caret is not seen: it stays at the end, where the drawn one is.
      onSelect={(e) => end(e.currentTarget)}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      onInput={(e) => {
        const v = digitsTyped(e.currentTarget.value, shown, p);
        e.currentTarget.value = v;
        if (fresh) { if (!v) return; setFresh(false); }
        if (v !== p.value || fresh) p.onChange(v);
        // The screen may not take it (a fifth digit of a code): the field goes back to what the figure says.
        setTimeout(() => { if (el.current && el.current.value !== now.current) el.current.value = now.current; }, 0);
      }} />
  );
}
