/*
 * A second tap of one double tap never lands on what came up under the finger. Warren's "Give cash" took its row
 * away and the next row's "Send" moved into the same place: a double tap gave the cash and sent a customer's bill
 * (LINEUP Ac-10). One guard for every app: a tap within 350 ms of the last, in the same place, on a different
 * control, is the same tap. The same control tapped quickly (a stepper, a keypad) is left alone, and so are two that do
 * the same thing and say so with one `data-more` (a card's + that becomes its stepper's +: two quick taps are 2).
 */
const MS = 350, NEAR = 24;
// Read at the tap, not at the next one: the page may have reused the button for something else by then.
const jobOf = (a: Element | null): string => (a && a.getAttribute('data-more')) || '';
let at = -1e9, x = 0, y = 0, on: Element | null = null, job = '';

if (typeof document !== 'undefined') document.addEventListener('click', (e) => {
  if (!e.isTrusted || e.detail === 0) return; // the keyboard, and the code's own clicks
  const t = e.target as Element, now = e.timeStamp;
  const ctl = (t.closest && t.closest('button, a, input, label, [role=button], [role=radio]')) || null;
  const again = now - at < MS && Math.abs(e.clientX - x) < NEAR && Math.abs(e.clientY - y) < NEAR && ctl !== on && !(job && jobOf(ctl) === job);
  if (again) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  at = now; x = e.clientX; y = e.clientY; on = ctl; job = jobOf(ctl);
}, true);
