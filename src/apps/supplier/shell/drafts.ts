/*
 * What they have set on an ask and not sent, kept on the phone: a page the phone closed and opened again comes back as
 * they left it, never at Yes. Kept by the ask's own ref, so an ask that changed starts clean; let go when it is not
 * asked any more, and at sign out. The sample day keeps nothing.
 */
import type { Draft, Drafts } from '../../../core/supplier/rules.ts';

export type Kept = Record<string, Drafts>;
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const KEY = 'ow_sup_drafts';

const isDraft = (d: unknown): d is Draft => {
  const x = d as Draft | null;
  return !!x && typeof x.have === 'number' && typeof x.out === 'boolean' && (x.price === null || typeof x.price === 'number');
};
const isDrafts = (v: unknown): v is Drafts => !!v && typeof v === 'object' && Object.values(v).every(isDraft);

/** What this login left. Another's, or anything unreadable, is nothing. */
export function readDrafts(store: Store | null, who: string): Kept {
  try {
    const v = JSON.parse((store && store.getItem(KEY)) || 'null') as { who?: string; set?: Record<string, unknown> } | null;
    if (!v || v.who !== who || !v.set) return {};
    return Object.fromEntries(Object.entries(v.set).filter((e): e is [string, Drafts] => isDrafts(e[1])));
  } catch (_e) { return {}; }
}
export function writeDrafts(store: Store | null, who: string, set: Kept): void {
  if (!store) return;
  try { if (Object.keys(set).length) store.setItem(KEY, JSON.stringify({ who, set })); else store.removeItem(KEY); } catch (_e) { /* private mode: this visit only */ }
}
/** Only what is still asked. The same object when nothing goes. */
export function onlyAsked(set: Kept, refs: string[]): Kept {
  const keep = Object.entries(set).filter(([ref]) => refs.includes(ref));
  return keep.length === Object.keys(set).length ? set : Object.fromEntries(keep);
}
