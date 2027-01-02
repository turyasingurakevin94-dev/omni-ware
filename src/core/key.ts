/*
 * The key a money write carries (docs/spec/06-offline-sync-push.md §7b): made on the phone, the same one every
 * time the same slide is sent, so money sent twice is booked once (ow_key_seen, 0197).
 */
export function newKey(): string {
  const c = typeof crypto === 'undefined' ? null : crypto;
  return c && c.randomUUID ? c.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

/** A new row's own id, named at the tap: sent again after a lost answer it finds itself (0242). None on a phone that cannot make one. */
export const rowId = (): string | undefined => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : undefined);

/** The same args, the new row in args[at[kind]] named once: a write sent again after a lost answer finds its own row, not a second. */
export function named(at: Record<string, number>, kind: string, args: unknown[]): unknown[] {
  const i = at[kind], x = args[i] as { id?: string } | undefined, id = i === undefined || !x || x.id ? undefined : rowId();
  return id ? args.map((a, n) => (n === i ? { ...x, id } : a)) : args;
}

/** A short, stable mark of what a slide says: another amount or other lines are another slide, with another key. */
export function sigOf(v: unknown): string {
  const s = JSON.stringify(v);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
