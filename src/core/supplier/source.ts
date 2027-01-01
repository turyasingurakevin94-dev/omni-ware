/*
 * Where the Supplier app's day comes from: the shop's own server (portal.ts, one edge function, S1) or the canvas's
 * sample day (demo/). The app talks only to this, so every screen runs on the demo exactly as it will for real.
 */
import { dataError, type DataError } from '../datasource.ts';
import type { Invite, Known, Said, SupplierDay, SupplierSession } from './types.ts';

export interface PushTarget { platform: 'android' | 'web'; endpoint?: string; p256dh?: string; auth?: string; /** The phone's own push address: `token` is always the login's. */ pushToken?: string; appBuild?: number }

export interface SupplierSource {
  readonly kind: 'portal' | 'demo';
  now(): number;
  online(): boolean;
  /** Signed in on this phone, or null. */
  session(): Promise<SupplierSession | null>;
  /** The invite in this page's address, if it was opened from one. */
  code(): string | null;
  who(code: string): Promise<Invite>;
  open(code: string): Promise<SupplierSession>;
  /** The number this phone last signed in with ('' for none). */
  phone(): string;
  /** Who last signed in here and who sends them a PIN, for the PIN screen. null: nobody yet. */
  known(): Known | null;
  signIn(phone: string, pin: string): Promise<SupplierSession>;
  /** "Ask for a new PIN": by number, or by the invite when it is old. */
  askPin(by: { phone: string } | { code: string }): Promise<void>;
  signOut(): Promise<void>;
  /** The day kept on this phone (§6), shown at once while the new one is read. */
  kept(): SupplierDay | null;
  day(): Promise<SupplierDay>;
  /** Say it; the day as it stands after. */
  say(s: Said): Promise<SupplierDay>;
  /** A photo of an item they offer, kept by the shop: its link. */
  photo(b: Blob): Promise<string>;
  subscribe(t: PushTarget): Promise<void>;
  unsubscribe(t: PushTarget): Promise<void>;
}

/** Why the PIN did not open it: wrong (and how many tries are left), run out, locked, or in more than one shop. */
export type PinCode = 'wrong' | 'old' | 'locked' | 'many';
export interface PinError extends DataError { left: number | null }
export function pinError(code: PinCode, message: string, left: number | null = null): PinError {
  return Object.assign(dataError('refused', message, code), { left });
}
