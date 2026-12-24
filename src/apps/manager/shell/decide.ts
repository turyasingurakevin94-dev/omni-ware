/*
 * Answers made from a push, the page's side (docs/audit/manager/handover.md §6 N-4, N-5).
 * The phone app (build 3, apps/manager/android DecideBridge) sends a push's answer itself after
 * its 10 s; this keeps the phone's sign-in in step and shows on open what was answered there.
 * Inert in a browser, in the demo, and in an install before build 3 (no DecideBridge).
 *
 *   beforeStart  before the first read: the sign-in the phone renewed itself is taken over, so the
 *                page never renews from the old one; from then on each sign-in and renewal is given
 *                to the phone, and signing out clears it there.
 *   on open      each answer made from a push in the last 10 s shows with Undo: still waiting, the
 *                phone drops it; already gone, the decision's own opposite is written where one
 *                exists (On credit → Cash first; Shelf part OK → Not yet). Every other answer has
 *                none once it has gone: it says "sent". An answer the books refused says why.
 */
import { inPhoneApp } from '../../../native/start.ts';
import type { ManagerSource, PhoneTokens, WriteName } from '../../../core/manager/source.ts';
import { toast } from '../../../ui/toast.tsx';
import { act, holdFromPush, isDemo, phase, refresh } from './store.ts';

export interface PushAnswer {
  key: string; outboxId: string; action: string; label: string; kind: string; at: number;
  state: 'held' | 'sending' | 'sent' | 'refused' | 'undone'; words?: string; data?: Record<string, string>;
}
interface Pending { now: number; answers: PushAnswer[]; session?: string }
interface Bridge {
  setSession(t: PhoneTokens): Promise<void>;
  clear(): Promise<void>;
  pending(): Promise<Pending>;
  undo(o: { key: string }): Promise<{ undone: boolean }>;
}

function bridge(): Bridge | null {
  const C = inPhoneApp();
  return (!isDemo && C && C.Plugins && (C.Plugins.DecideBridge as Bridge)) || null;
}

/** The decision's own opposite, for an Undo once the answer has gone. Null: it has none. */
export function oppositeOf(a: PushAnswer): { kind: WriteName; args: unknown[] } | null {
  const d = a.data || {};
  if (a.kind === 'credit.hold' && a.action === 'credit' && d.orderId) return { kind: 'credit', args: [Number(d.orderId), false, null] };
  if (a.kind === 'carton.ask' && a.action === 'ok' && d.id) return { kind: 'restock', args: [String(d.id), true] };
  return null;
}

let early: Pending | null = null;

async function take(B: Bridge, s: ManagerSource): Promise<Pending | null> {
  try {
    const p = await B.pending();
    if (p.session && s.useTokens) await s.useTokens(p.session);
    return p;
  } catch (_e) { return null; }
}

/** What the phone answered: Undo while it can, else what happened. */
export function show(B: Bridge, p: Pending | null): void {
  if (!p) return;
  for (const a of p.answers) {
    if (a.state === 'refused') { toast.show(a.words || 'Not sent', { kind: 'warn' }); continue; }
    const opp = oppositeOf(a);
    if (a.state !== 'held' && !opp) { toast.show(a.label + ' · sent'); continue; }
    holdFromPush(a.label, () => {
      void B.undo({ key: a.key }).then((r) => {
        if (r.undone) return refresh();
        if (opp) return act(opp.kind, ...opp.args).then(() => undefined, () => undefined);
        toast.show('It went already · open it to change it', { kind: 'warn' });
        return undefined;
      }, () => undefined);
    });
  }
  if (p.answers.length) void refresh();
}

/** Called with the real books before the first read (main.tsx). */
export async function beforeStart(s: ManagerSource): Promise<void> {
  const B = bridge();
  if (!B) return;
  early = await take(B, s);
  if (s.onTokens) s.onTokens((t) => { void (t ? B.setSession(t) : B.clear()).catch(() => undefined); });
  // Signed out (or never signed in): the phone keeps no sign-in and no answers.
  phase.subscribe((ph) => { if (ph === 'login') void B.clear().catch(() => undefined); });
  phase.subscribe((ph) => { if (ph === 'ready' && early) { const p = early; early = null; queueMicrotask(() => show(B, p)); } });
  const A = inPhoneApp()?.Plugins?.App;
  if (A) A.addListener('resume', () => { if (phase.peek() === 'ready') void take(B, s).then((p) => show(B, p)); });
}
