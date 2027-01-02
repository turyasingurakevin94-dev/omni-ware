/*
 * A quick second tap never lands on something else (LINEUP E2-1). A tap often takes its own row away, and the next row
 * slides up under the finger: Warren's "Give cash" left and "Send" stood in its place, so a double tap would have opened
 * the customer's bill on WhatsApp. For a moment after a tap, the same spot answers only the button that was tapped.
 *
 *   oneTap()    every app (watchKeyboard starts it)
 * The same button again (a stepper's +, a keyboard press) is never held back.
 */
const QUICK = 350, NEAR = 30;

export interface Tap { at: number; x: number; y: number; el: unknown; says: string }

/** Is this the second half of a double tap, on a button that was not the one tapped? */
export const strayTap = (was: Tap | null, now: Tap): boolean =>
  !!was && now.at - was.at < QUICK && Math.abs(now.x - was.x) < NEAR && Math.abs(now.y - was.y) < NEAR && (now.el !== was.el || now.says !== was.says);

const BUTTON = 'button, a, [role="button"], [role="option"], [role="radio"], label, input, textarea, select';
/** Its words without its figures: "Undo 7" is still "Undo 6". */
const words = (el: Element | null): string => (el ? String(el.textContent || '').replace(/[\d\s,.]+/g, '') : '');

export function oneTap(doc: Document = document): void {
  let was: Tap | null = null, said = '';
  doc.addEventListener('click', (e) => {
    // A key press, or a script: no finger to slip.
    if (!e.isTrusted || !e.detail) return;
    const el = (e.target as Element).closest ? (e.target as Element).closest(BUTTON) : null;
    const now: Tap = { at: e.timeStamp, x: e.clientX, y: e.clientY, el, says: words(el) };
    if (el && was && strayTap({ ...was, says: said }, now)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    was = now; said = now.says;
  }, true);
}
