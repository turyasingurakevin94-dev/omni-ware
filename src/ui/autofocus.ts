/*
 * autoFocus that works every time. The browser honours the attribute once per page, so the second field a person
 * opened had no cursor and what they typed went nowhere (LINEUP Sa-12). One hook for every app: a field drawn with
 * autoFocus takes the cursor when it appears.
 */
import { options, type VNode } from 'preact';

const seen = new WeakSet<Element>();
const before = options.diffed;
options.diffed = (v: VNode) => {
  if (before) before(v);
  const p = v.props as { autoFocus?: boolean } | null, el = (v as unknown as { __e?: HTMLElement }).__e;
  if (typeof v.type !== 'string' || !p || !p.autoFocus || !el || seen.has(el)) return;
  seen.add(el);
  requestAnimationFrame(() => { if (el.isConnected && document.activeElement !== el) el.focus(); });
};
