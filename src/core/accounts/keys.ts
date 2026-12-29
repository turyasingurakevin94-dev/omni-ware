/*
 * The key each slide and tap carries (§1): made on the phone, the same one on every retry of the same slide, so
 * money sent twice is booked once.
 *
 *   keys.for('plus', args)    this slide's key; the same slot and the same arguments give the same key…
 *   keys.done('plus')         …until it is answered: then the next slide is a new one
 *
 * A key not answered is kept on the phone for ten minutes (the app may close while it sends). After that, or with
 * another amount, it is a new slide: an old key must never swallow the next cost of the same size.
 */
import type { Ms } from '../types.ts';
import { ARGS, KEYED, type WriteName } from './source.ts';

export const KEY_MS = 600000;
interface Open { slot: string; sig: string; key: string; at: Ms }

export function newKey(): string {
  const c = typeof crypto === 'undefined' ? null : crypto;
  return c && c.randomUUID ? c.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

/** A write's arguments with its key last; one that takes none (an ask to Ruth) is left as it is. */
export function withKey(kind: WriteName, args: unknown[], key: string = newKey()): unknown[] {
  if (!KEYED.has(kind)) return args;
  const a = args.slice(0, ARGS[kind]);
  while (a.length < ARGS[kind]) a.push(null);
  return [...a, key];
}

export interface KeyStore { get(): string | null; set(v: string | null): void }

/** localStorage, or nothing where there is none (private mode, a test). */
export const phoneStore = (name: string): KeyStore => ({
  get: () => { try { return localStorage.getItem(name); } catch (_e) { return null; } },
  set: (v) => { try { if (v == null) localStorage.removeItem(name); else localStorage.setItem(name, v); } catch (_e) { /* as before */ } },
});

export class SlideKeys {
  private open: Open[] = [];
  private store: KeyStore | null;
  private now: () => Ms;
  constructor(store: KeyStore | null = null, now: () => Ms = Date.now) {
    this.store = store; this.now = now;
    try { const l = JSON.parse((store && store.get()) || '[]'); if (Array.isArray(l)) this.open = l; } catch (_e) { /* none kept */ }
  }
  for(slot: string, args: unknown): string {
    const sig = JSON.stringify(args), t = this.now();
    this.open = this.open.filter((o) => t - o.at < KEY_MS);
    const had = this.open.find((o) => o.slot === slot && o.sig === sig);
    if (had) return had.key;
    const o: Open = { slot, sig, key: newKey(), at: t };
    this.put([...this.open.filter((x) => x.slot !== slot), o]);
    return o.key;
  }
  done(slot: string): void { this.put(this.open.filter((o) => o.slot !== slot)); }
  private put(l: Open[]): void { this.open = l; if (this.store) this.store.set(l.length ? JSON.stringify(l) : null); }
}

/**
 * What a kept write is about: writes on one thing go in order, others pass (outbox.ts). A day's close, and opening
 * one, wait for everything before them, and hold what comes after.
 */
export function scopeOf(kind: string, args: unknown): string {
  const a = Array.isArray(args) ? args : [args], x = (a[0] || {}) as Record<string, unknown>;
  switch (kind as WriteName) {
    case 'takePayment': return x.customerId ? 'cust:' + x.customerId : 'order:' + x.orderId;
    case 'correct': return 'pay:' + x.paymentId;
    case 'keepAsk': return 'ask:' + a[0];
    case 'settleOver': return 'order:' + a[0];
    case 'billSent': return `sent:${a[0]}:${a[1]}`;
    case 'giveRefund': return 'refund:' + a[0];
    case 'giveCash': case 'countTrip': return 'trip:' + a[0];
    case 'recordBill': return 'bill:' + (x.deliveryId || x.number || a[1]);
    case 'correctBill': return 'bill:' + x.billId;
    case 'keepQuestion': return 'asked:' + a[0];
    case 'payBills': return 'pay';
    case 'settleAgent': return 'agent:' + a[0];
    case 'book': return 'book:' + a[5];
    case 'dayOff': return 'wage:' + a[0];
    case 'askLimit': case 'promise': return 'cust:' + a[0];
    case 'askBill': return 'order:' + x.orderId;
    default: return '*';
  }
}
