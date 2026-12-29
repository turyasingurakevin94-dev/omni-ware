/*
 * Undo 10 s (docs/spec/04-screens-store.md §4.8; store.html:991 heldWrite, 2074 flushHeld;
 * FLOW-02; GLOSSARY "Undo"). Every write that moves goods or reaches Ruth waits 10 s with
 * Undo, then goes; it goes at once when the app is put away or the screen changes. One held
 * write at a time: holding a second sends the first.
 *
 *   const h = new Held();
 *   h.hold({ label: 'Packed #0552', send: () => act('finishPack', 552, 1), undo: () => reopen() });
 *   h.undo();      Undo: nothing is sent, the screen goes back
 *   h.flush();     put away / the screen changed: it goes now
 *
 * Plain TypeScript, no screen: the shell shows `current` as the P28 toast with its Undo
 * (src/ui/toast.tsx) and calls flush on visibilitychange and on every screen change.
 * The send itself goes through the outbox (src/core/outbox.ts), so a held write that finds
 * no signal is kept on the phone like any other ("Not sent yet").
 */
import type { Ms } from './types.ts';

export const HOLD_MS = 10000;

export interface HeldWrite {
  /** What the toast says while it waits: "Packed #0552". */
  label: string;
  send: () => unknown;
  /** Put the screen back as it was. */
  undo?: () => void;
  /** The screen draws its own Undo (the Out area's end screens, OU05, OU12, OU22): no toast. */
  quiet?: boolean;
}

export interface HeldNow { label: string; until: Ms; quiet?: boolean }

type Timer = { set: (fn: () => void, ms: number) => unknown; clear: (t: unknown) => void; now: () => Ms };
const REAL: Timer = { set: (fn, ms) => setTimeout(fn, ms), clear: (t) => clearTimeout(t as ReturnType<typeof setTimeout>), now: () => Date.now() };

export class Held {
  private w: HeldWrite | null = null;
  private timer: unknown = null;
  private until = 0;
  private fns = new Set<(h: HeldNow | null) => void>();
  private t: Timer;
  private ms: number;

  constructor(ms: number = HOLD_MS, timer: Timer = REAL) {
    this.ms = ms;
    this.t = timer;
  }

  /** What waits now, or null. */
  get current(): HeldNow | null {
    return this.w ? { label: this.w.label, until: this.until, quiet: this.w.quiet } : null;
  }

  onChange(fn: (h: HeldNow | null) => void): () => void {
    this.fns.add(fn);
    return () => { this.fns.delete(fn); };
  }

  /** Hold a write for its 10 s. A write already waiting goes first. */
  hold(w: HeldWrite): void {
    this.flush();
    this.w = w;
    this.until = this.t.now() + this.ms;
    this.timer = this.t.set(() => { this.flush(); }, this.ms);
    this.tell();
  }

  /** Undo: the write never goes. */
  undo(): void {
    const w = this.w;
    if (!w) return;
    this.stop();
    if (w.undo) w.undo();
  }

  /** It goes now (its 10 s ran out, the app was put away, the screen changed). Returns the send's promise. */
  flush(): Promise<unknown> {
    const w = this.w;
    if (!w) return Promise.resolve();
    this.stop();
    return Promise.resolve().then(() => w.send());
  }

  private stop(): void {
    if (this.timer != null) this.t.clear(this.timer);
    this.timer = null;
    this.w = null;
    this.tell();
  }

  private tell(): void {
    const c = this.current;
    this.fns.forEach((fn) => fn(c));
  }
}

/** A held write as kept on the phone: what to send, what its Undo said, when it was tapped, and whether its request has left. */
export interface LeftWrite { id: string; kind: string; args: unknown[]; at: Ms; label?: string; gone?: boolean }

const PHOTO = 'ow-photo:';
const isPhoto = (v: unknown): v is Blob => typeof Blob !== 'undefined' && v instanceof Blob;
const some = (v: unknown, is: (x: unknown) => boolean): boolean => is(v) || (!!v && typeof v === 'object' && !isPhoto(v) && Object.values(v as object).some((x) => some(x, is)));
const over = (v: unknown, fn: (x: unknown) => unknown): unknown => {
  const w = fn(v);
  if (w !== v || !v || typeof v !== 'object' || isPhoto(v)) return w;
  return Array.isArray(v) ? v.map((x) => over(x, fn)) : Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, over(x, fn)]));
};
const toText = (b: Blob): Promise<string> => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(PHOTO + String(r.result)); r.onerror = () => no(r.error);
  r.readAsDataURL(b);
});
const toPhoto = (t: string): Blob => {
  const [head, body] = t.slice(PHOTO.length).split(','), raw = atob(body), a = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i);
  return new Blob([a], { type: (/data:([^;,]+)/.exec(head) || [])[1] || 'image/jpeg' });
};

/**
 * The held writes of one login, kept on this phone until they are answered. A reload, or the phone closing the
 * app inside the 10 s, stops a request half way: without this the tap was lost after the screen had shown it done.
 * The app sends what is left when it opens again (sendAll). localStorage, because it is written before the tap
 * returns; a photo is written as text a moment later.
 */
export class HeldLeft {
  private key: string;
  private dropped = new Set<string>();
  constructor(app: string, userId: string) { this.key = `ow-held:${app}:${userId}`; }
  all(): LeftWrite[] {
    try { const l = JSON.parse(localStorage.getItem(this.key) || '[]'); return Array.isArray(l) ? l : []; } catch (_e) { return []; }
  }
  add(kind: string, args: unknown[], at: Ms, label?: string): string {
    const id = `${at.toString(36)}-${Math.random().toString(36).slice(2, 8)}`, w: LeftWrite = { id, kind, args, at, ...(label ? { label } : {}) };
    if (!some(args, isPhoto)) this.put([...this.all(), w]);
    else void this.addPhotos(w);
    return id;
  }
  /** Its request is leaving the phone: from now on it may have been taken, even with no answer. */
  going(id: string): void { this.put(this.all().map((w) => (w.id === id ? { ...w, gone: true } : w))); }
  drop(id: string): void { this.dropped.add(id); this.put(this.all().filter((w) => w.id !== id)); }

  /**
   * Send what the last visit left, oldest first. `once`: the kinds the server would do twice; one of those whose
   * request had already left is not sent again. `refused` hears only of a write that had never left (one already
   * taken is refused too, and that is quiet).
   */
  async sendAll(run: (kind: string, args: unknown[]) => Promise<unknown>, once: string[] = [], refused?: (w: LeftWrite, e: unknown) => void): Promise<void> {
    for (const w of this.all()) {
      if (!(w.gone && once.includes(w.kind))) {
        this.going(w.id);
        const args = over(w.args, (v) => (typeof v === 'string' && v.startsWith(PHOTO) ? toPhoto(v) : v)) as unknown[];
        try { await run(w.kind, args); } catch (e) { if (!w.gone && refused) refused(w, e); }
      }
      this.drop(w.id);
    }
  }

  private async addPhotos(w: LeftWrite): Promise<void> {
    const photos: Blob[] = [], text = new Map<Blob, string>();
    over(w.args, (v) => { if (isPhoto(v)) photos.push(v); return v; });
    try { for (const b of photos) text.set(b, await toText(b)); } catch (_e) { return; }
    if (!this.dropped.has(w.id)) this.put([...this.all(), { ...w, args: over(w.args, (v) => (isPhoto(v) ? text.get(v) : v)) as unknown[] }]);
  }
  private put(l: LeftWrite[]): void {
    try { if (l.length) localStorage.setItem(this.key, JSON.stringify(l)); else localStorage.removeItem(this.key); } catch (_e) { /* private mode, or full: as before */ }
  }
}
