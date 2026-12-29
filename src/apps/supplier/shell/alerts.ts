/*
 * Alerts on this phone (canvas Small 2, You): on, off, or none here (blocked by the phone, or the shop has no push key).
 * Off is this phone's own choice and is kept, so the next answer does not ask again; the shop then uses WhatsApp.
 *
 *   alerts.value          'on' | 'off' | 'none'
 *   took(target)          this phone is signed up (native.ts)
 *   await alertsOff()     signs it off; throws with no signal, and stays on
 */
import { signal } from '@preact/signals';
import type { PushTarget } from '../../../core/supplier/source.ts';
import { isDemo, subscribe, unsubscribe } from './store.ts';

const KEY = 'ow_sup_alerts';
const read = (): { off?: boolean; target?: PushTarget } => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (_e) { return {}; } };
const keep = (v: object): void => { if (!isDemo) try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_e) { /* private mode: this visit only */ } };

export type Alerts = 'on' | 'off' | 'none';
export const alerts = signal<Alerts>(isDemo ? 'on' : read().target ? 'on' : 'off');
/** They turned them off themselves: do not ask at the next answer. */
export const saidOff = (): boolean => !isDemo && !!read().off;
export const wantAlerts = (): void => keep({});

export async function took(target: PushTarget): Promise<void> {
  await subscribe(target);
  keep({ target }); alerts.value = 'on';
}
export async function alertsOff(): Promise<void> {
  const t = read().target;
  if (t) await unsubscribe(t);
  keep({ off: true }); alerts.value = 'off';
}
/** Signed out: the shop has forgotten this phone (S1), so the next login signs up afresh. */
export const forgetAlerts = (): void => { if (!isDemo && !read().off) { keep({}); alerts.value = 'off'; } };
