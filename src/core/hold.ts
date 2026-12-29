/*
 * One thing said, from the tap to the server: it waits 10 seconds with Undo, then goes through the one outbox; leaving
 * the app sends it at once; with no signal it is kept on the phone and goes by itself later, once, with the key it had.
 * The Supplier's answers (S8, S9) and the Owner's step-ins, switches and numbers (spec 04-screens-owner-data §7) are this
 * one class; it was src/core/supplier/hold.ts until both needed it (29 Dec 2026).
 *
 *   const a = new Hold({ send, store, left, now, scopeOf });
 *   await a.start();                        what the last visit left goes now, with the key it had
 *   a.say(say, 'Yes · all 2', 'Denis')      held 10 s
 *   a.now(say, 'Set 110,000,000', 'Ruth')   the same, with no wait: a button that was the question
 *   a.undo(key)                             never goes (also one kept with no signal)
 *   a.leave()                               the app was put away
 *   a.retry(key)                            Try again, the same key: never done twice
 *   a.unsent                                signing out waits for this to be false
 *
 * Built on Held and HeldLeft (core/held.ts) and Outbox (core/outbox.ts); nothing of theirs is copied here.
 */
import { newKey } from './accounts/keys.ts';
import { dataError, isDataError } from './datasource.ts';
import { Held, type HeldLeft } from './held.ts';
import { Outbox, type Kept, type OutboxStore } from './outbox.ts';

/** held: Undo is up · sending · kept: no signal, "Not sent yet" · refused: "Not sent", its reason in `why`. */
export type HoldState = 'held' | 'sending' | 'kept' | 'refused';
export interface HoldNow<S> {
  key: string;
  say: S;
  /** Its words, and who gets it: "Yes · all 2", "Denis". */
  words: string;
  who: string;
  at: number;
  state: HoldState;
  /** The Undo runs out (held only). */
  until: number;
  why: string;
  /** gone, changed, moved, decided (S10): trying again cannot help. '' for anything else. */
  code: string;
}
interface Args<S> { said: Keyed<S>; words: string; who: string; at: number; code?: string }
type Left = Pick<HeldLeft, 'all' | 'add' | 'drop'>;

/** What is said, with the key every try carries. */
export type Keyed<S> = S & { key: string };

export interface HoldPorts<S, D> {
  send(s: Keyed<S>): Promise<D>;
  store: OutboxStore;
  /** What was tapped but not answered yet, kept past a reload. null: the demo, tests. */
  left: Left | null;
  now(): number;
  held?: Held;
  readsOk?: () => boolean;
  /** Things said on one scope go in order; others pass. */
  scopeOf(s: S): string;
}

export class Hold<S extends object, D> {
  private p: HoldPorts<S, D>;
  private held: Held;
  private box: Outbox;
  private kept: Kept[] = [];
  /** Waiting their 10 s, on their way, or refused at the first try. */
  private mine: HoldNow<S>[] = [];
  private leftIds = new Map<string, string>();
  private fns = new Set<(l: HoldNow<S>[]) => void>();
  private dayFns = new Set<(d: D, s: HoldNow<S>) => void>();

  constructor(p: HoldPorts<S, D>) {
    this.p = p;
    this.held = p.held || new Held();
    // A login that ran out keeps the answer on the phone: it goes after they sign in again.
    // Refused for good (a code): it is kept with the answer, so a reload still knows asking again cannot help.
    const send = (_kind: string, a: unknown) => p.send((a as Args<S>).said).catch((e) => { if (isDataError(e) && e.kind === 'refused') (a as Args<S>).code = e.code; throw isDataError(e) && e.kind === 'signed-out' ? dataError('offline', e.message) : e; });
    this.box = new Outbox(p.store, send, p.now, { scopeOf: (_k, a) => p.scopeOf((a as Args<S>).said), readsOk: p.readsOk });
    this.box.onChange((l) => { this.kept = l; this.tell(); });
    this.box.onSent((id, day) => { const k = this.kept.find((x) => x.id === id); if (k) this.went(this.ofKept(k), day as D); });
  }

  /** Everything said and not with the server, oldest first. */
  get list(): HoldNow<S>[] {
    return [...this.kept.map((k) => this.ofKept(k)), ...this.mine].sort((a, b) => a.at - b.at);
  }
  /** Anything that would be lost by signing out. */
  get unsent(): boolean { return this.list.some((x) => !(x.state === 'refused' && x.code)); }
  onChange(fn: (l: HoldNow<S>[]) => void): () => void { this.fns.add(fn); return () => { this.fns.delete(fn); }; }
  /** The server has it: the day after it. */
  onSent(fn: (d: D, s: HoldNow<S>) => void): () => void { this.dayFns.add(fn); return () => { this.dayFns.delete(fn); }; }

  async start(): Promise<void> {
    this.kept = await this.box.items();
    const inBox = new Set(this.kept.map((k) => (k.args as Args<S>).said.key));
    for (const w of this.p.left ? this.p.left.all() : []) {
      const a = w.args[0] as Args<S>;
      if (inBox.has(a.said.key)) { this.p.left?.drop(w.id); continue; }
      this.leftIds.set(a.said.key, w.id);
      await this.send(a);
    }
    this.tell();
    await this.box.flush();
  }

  /** Say it. One held at a time: a second sends the first. Returns its key. */
  say(say: S, words: string, who: string): string {
    const a = this.fresh(say, words, who), said = a.said;
    if (this.p.left) this.leftIds.set(said.key, this.p.left.add('say', [a], a.at));
    this.held.hold({ label: words, send: () => this.send(a), undo: () => this.forget(said.key) });
    this.put({ key: said.key, say, words, who, at: a.at, state: 'held', until: this.held.current ? this.held.current.until : a.at, why: '', code: '' });
    return said.key;
  }

  /** Say it with no wait and no Undo. What is held goes first. Resolves once it is answered, or kept here. */
  async now(say: S, words: string, who: string): Promise<HoldNow<S> | null> {
    const a = this.fresh(say, words, who);
    if (this.p.left) this.leftIds.set(a.said.key, this.p.left.add('say', [a], a.at));
    await this.held.flush();
    await this.send(a);
    return this.list.find((x) => x.key === a.said.key) || null;
  }

  private fresh(say: S, words: string, who: string): Args<S> {
    // Said again on the same thing: what was refused there is answered by this one.
    this.mine.filter((x) => x.state === 'refused' && this.p.scopeOf(x.say) === this.p.scopeOf(say)).forEach((x) => this.forget(x.key));
    this.kept.filter((k) => k.state === 'refused' && this.p.scopeOf((k.args as Args<S>).said) === this.p.scopeOf(say)).forEach((k) => { void this.box.discard(k.id); });
    return { said: { ...say, key: newKey() } as Keyed<S>, words, who, at: this.p.now() };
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
    const k = this.kept.find((x) => (x.args as Args<S>).said.key === key);
    if (k) { await this.box.retry(k.id); await this.box.flush(); return; }
    const x = this.mine.find((y) => y.key === key);
    if (x) await this.send({ said: { ...x.say, key } as Keyed<S>, words: x.words, who: x.who, at: x.at });
  }

  /** Let a refused or kept answer go. */
  async drop(key: string): Promise<void> {
    const k = this.kept.find((x) => (x.args as Args<S>).said.key === key);
    if (k) await this.box.discard(k.id);
    this.forget(key);
  }

  private async send(a: Args<S>): Promise<void> {
    const key = a.said.key, { key: _k, ...say } = a.said;
    const x: HoldNow<S> = { key, say: say as unknown as S, words: a.words, who: a.who, at: a.at, state: 'sending', until: 0, why: '', code: '' };
    this.put(x);
    let r: { kept: true } | { kept: false; value: D };
    try { r = await this.box.run<D>('say', a); } catch (e) {
      const code = isDataError(e) ? e.code : '';
      this.put({ ...x, state: 'refused', why: String((e as Error).message || e), code });
      // Not asked any more: the next open must not send it again.
      if (code) this.dropLeft(key);
      return;
    }
    this.forget(key);
    if (!r.kept) this.went(x, r.value);
  }

  private ofKept(k: Kept): HoldNow<S> {
    const a = k.args as Args<S>, { key, ...say } = a.said;
    return { key, say: say as unknown as S, words: a.words, who: a.who, at: a.at, state: k.state, until: 0, why: k.reason, code: k.state === 'refused' ? a.code || '' : '' };
  }
  private went(x: HoldNow<S>, day: D): void { this.dayFns.forEach((fn) => fn(day, x)); }
  private put(x: HoldNow<S>): void { this.mine = [...this.mine.filter((y) => y.key !== x.key), x]; this.tell(); }
  private forget(key: string): void { this.dropLeft(key); this.mine = this.mine.filter((y) => y.key !== key); this.tell(); }
  private dropLeft(key: string): void {
    const id = this.leftIds.get(key);
    if (id && this.p.left) this.p.left.drop(id);
    this.leftIds.delete(key);
  }
  private tell(): void { const l = this.list; this.fns.forEach((fn) => fn(l)); }
}
