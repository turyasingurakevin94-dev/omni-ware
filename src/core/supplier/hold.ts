/*
 * What a supplier says, from the slide to the server (S8, S9). It waits 10 seconds with Undo, then goes through the
 * one outbox; leaving the app sends it at once; with no signal it is kept on the phone and goes by itself later.
 *
 *   const a = new Answers({ send, store, left, now });
 *   await a.start();                        what the last visit left goes now, with the key it had
 *   a.say(say, 'Yes · all 2', 'Denis')      held 10 s
 *   a.undo(key)                             never goes (also one kept with no signal)
 *   a.leave()                               the app was put away
 *   a.retry(key)                            Try again, the same key: never done twice
 *   a.unsent                                signing out waits for this to be false
 *
 * Built on Held and HeldLeft (core/held.ts) and Outbox (core/outbox.ts); nothing of theirs is copied here.
 */
import { newKey } from '../accounts/keys.ts';
import { dataError, isDataError } from '../datasource.ts';
import { Held, type HeldLeft } from '../held.ts';
import { Outbox, type Kept, type OutboxStore } from '../outbox.ts';
import type { Said, Say, SupplierDay } from './types.ts';

/** held: Undo is up · sending · kept: no signal, "Not sent yet" · refused: "Not sent", its reason in `why`. */
export type SaidState = 'held' | 'sending' | 'kept' | 'refused';
export interface SaidNow {
  key: string;
  say: Say;
  /** The slide's words, and who gets it: "Yes · all 2", "Denis". */
  words: string;
  who: string;
  at: number;
  state: SaidState;
  /** The Undo runs out (held only). */
  until: number;
  why: string;
  /** gone, changed, moved, decided (S10): trying again cannot help. '' for anything else. */
  code: string;
}
interface Args { said: Said; words: string; who: string; at: number; code?: string }
type Left = Pick<HeldLeft, 'all' | 'add' | 'drop'>;

export interface AnswersPorts {
  send(s: Said): Promise<SupplierDay>;
  store: OutboxStore;
  /** What was tapped but not answered yet, kept past a reload. null: the demo, tests. */
  left: Left | null;
  now(): number;
  held?: Held;
  readsOk?: () => boolean;
}

/** Answers on one thing go in order; others pass. */
export function scopeOf(s: Said | Say): string {
  switch (s.kind) {
    case 'answer': return 'ask';
    case 'prices': return 'prices';
    case 'price': case 'stock': return `price:${s.priceId}`;
    case 'item': return `item:${s.ref}`;
    case 'offer': return `offer:${s.name}`;
    case 'ready': return `pickup:${s.pickupId}`;
    case 'question': return `not:${s.about}:${s.id}`;
  }
}

export class Answers {
  private p: AnswersPorts;
  private held: Held;
  private box: Outbox;
  private kept: Kept[] = [];
  /** Waiting their 10 s, on their way, or refused at the first try. */
  private mine: SaidNow[] = [];
  private leftIds = new Map<string, string>();
  private fns = new Set<(l: SaidNow[]) => void>();
  private dayFns = new Set<(d: SupplierDay, s: SaidNow) => void>();

  constructor(p: AnswersPorts) {
    this.p = p;
    this.held = p.held || new Held();
    // A login that ran out keeps the answer on the phone: it goes after they sign in again.
    // Refused for good (a code): it is kept with the answer, so a reload still knows asking again cannot help.
    const send = (_kind: string, a: unknown) => p.send((a as Args).said).catch((e) => { if (isDataError(e) && e.kind === 'refused') (a as Args).code = e.code; throw isDataError(e) && e.kind === 'signed-out' ? dataError('offline', e.message) : e; });
    this.box = new Outbox(p.store, send, p.now, { scopeOf: (_k, a) => scopeOf((a as Args).said), readsOk: p.readsOk });
    this.box.onChange((l) => { this.kept = l; this.tell(); });
    this.box.onSent((id, day) => { const k = this.kept.find((x) => x.id === id); if (k) this.went(this.ofKept(k), day as SupplierDay); });
  }

  /** Everything said and not with the server, oldest first. */
  get list(): SaidNow[] {
    return [...this.kept.map((k) => this.ofKept(k)), ...this.mine].sort((a, b) => a.at - b.at);
  }
  /** Anything that would be lost by signing out. */
  get unsent(): boolean { return this.list.some((x) => !(x.state === 'refused' && x.code)); }
  onChange(fn: (l: SaidNow[]) => void): () => void { this.fns.add(fn); return () => { this.fns.delete(fn); }; }
  /** The server has it: the day after it. */
  onSent(fn: (d: SupplierDay, s: SaidNow) => void): () => void { this.dayFns.add(fn); return () => { this.dayFns.delete(fn); }; }

  async start(): Promise<void> {
    this.kept = await this.box.items();
    const inBox = new Set(this.kept.map((k) => (k.args as Args).said.key));
    for (const w of this.p.left ? this.p.left.all() : []) {
      const a = w.args[0] as Args;
      if (inBox.has(a.said.key)) { this.p.left?.drop(w.id); continue; }
      this.leftIds.set(a.said.key, w.id);
      await this.send(a);
    }
    this.tell();
    await this.box.flush();
  }

  /** Say it. One held at a time: a second sends the first. Returns its key. */
  say(say: Say, words: string, who: string): string {
    const said = { ...say, key: newKey() } as Said, a: Args = { said, words, who, at: this.p.now() };
    // Said again on the same thing: what was refused there is answered by this one.
    this.mine.filter((x) => x.state === 'refused' && scopeOf(x.say) === scopeOf(say)).forEach((x) => this.forget(x.key));
    this.kept.filter((k) => k.state === 'refused' && scopeOf((k.args as Args).said) === scopeOf(say)).forEach((k) => { void this.box.discard(k.id); });
    if (this.p.left) this.leftIds.set(said.key, this.p.left.add('say', [a], a.at));
    this.held.hold({ label: words, send: () => this.send(a), undo: () => this.forget(said.key) });
    this.put({ key: said.key, say, words, who, at: a.at, state: 'held', until: this.held.current ? this.held.current.until : a.at, why: '', code: '' });
    return said.key;
  }

  /** Undo, while it is held or kept here. False: it is already on its way. */
  undo(key: string): boolean {
    const x = this.list.find((y) => y.key === key);
    if (!x || x.state === 'sending') return false;
    if (x.state === 'held') { this.held.undo(); return true; }
    void this.drop(key);
    return true;
  }

  /** The app is put away, or closed: what is held goes at once. */
  leave(): Promise<unknown> { return this.held.flush(); }

  async flush(): Promise<void> { await this.box.flush(); }

  /** Try again, with the key it had. */
  async retry(key: string): Promise<void> {
    const k = this.kept.find((x) => (x.args as Args).said.key === key);
    if (k) { await this.box.retry(k.id); await this.box.flush(); return; }
    const x = this.mine.find((y) => y.key === key);
    if (x) await this.send({ said: { ...x.say, key } as Said, words: x.words, who: x.who, at: x.at });
  }

  /** Let a refused or kept answer go. */
  async drop(key: string): Promise<void> {
    const k = this.kept.find((x) => (x.args as Args).said.key === key);
    if (k) await this.box.discard(k.id);
    this.forget(key);
  }

  private async send(a: Args): Promise<void> {
    const key = a.said.key, { key: _k, ...say } = a.said;
    const x: SaidNow = { key, say: say as Say, words: a.words, who: a.who, at: a.at, state: 'sending', until: 0, why: '', code: '' };
    this.put(x);
    let r: { kept: true } | { kept: false; value: SupplierDay };
    try { r = await this.box.run<SupplierDay>('say', a); } catch (e) {
      const code = isDataError(e) ? e.code : '';
      this.put({ ...x, state: 'refused', why: String((e as Error).message || e), code });
      // Not asked any more: the next open must not send it again.
      if (code) this.dropLeft(key);
      return;
    }
    this.forget(key);
    if (!r.kept) this.went(x, r.value);
  }

  private ofKept(k: Kept): SaidNow {
    const a = k.args as Args, { key, ...say } = a.said;
    return { key, say: say as Say, words: a.words, who: a.who, at: a.at, state: k.state, until: 0, why: k.reason, code: k.state === 'refused' ? a.code || '' : '' };
  }
  private went(x: SaidNow, day: SupplierDay): void { this.dayFns.forEach((fn) => fn(day, x)); }
  private put(x: SaidNow): void { this.mine = [...this.mine.filter((y) => y.key !== x.key), x]; this.tell(); }
  private forget(key: string): void { this.dropLeft(key); this.mine = this.mine.filter((y) => y.key !== key); this.tell(); }
  private dropLeft(key: string): void {
    const id = this.leftIds.get(key);
    if (id && this.p.left) this.p.left.drop(id);
    this.leftIds.delete(key);
  }
  private tell(): void { const l = this.list; this.fns.forEach((fn) => fn(l)); }
}
