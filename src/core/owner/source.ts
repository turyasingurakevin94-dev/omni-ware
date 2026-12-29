/*
 * Where the Owner app's data comes from. Two sources give the same shapes:
 *
 *   supabase  the shop's real books (src/core/owner/supabase/; docs/spec/04-screens-owner-data.md)
 *   demo      the canvas's sample day, Sat 17 Oct 2026 (src/core/owner/demo/, day.py's own figures)
 *
 * Screens never call a source: the shell's store does (src/apps/owner/shell/store.ts). Every write but Delete is a
 * `Say` with the key of its tap, so the same one sent twice is done once.
 */
import type { Day, Session } from '../types.ts';
import type { DeleteCheck, DeleteKind, Log, OwnerBooks, Said } from './types.ts';

/** A copy of the shop's tables, as the desk's Restore reads it. `missed`: tables that could not be read. */
export interface Copy { file: string; text: string; missed: string[] }

export interface OwnerSource {
  readonly kind: 'demo' | 'supabase';
  now(): number;
  online(): boolean;

  session(): Promise<Session | null>;
  signIn(email: string, password: string): Promise<Session>;
  signOut(): Promise<void>;
  books(): Promise<OwnerBooks>;
  /** Older days of the log: 31 at most. */
  log(from: Day, to: Day): Promise<Log>;
  say(s: Said): Promise<void>;

  deleteCheck(kind: DeleteKind, id: string): Promise<DeleteCheck>;
  /** The full name must match. Never kept with no signal. */
  deleteForGood(kind: DeleteKind, id: string, name: string, key: string): Promise<void>;
  /** A one-time link for someone hired; needs the newest invite-worker. */
  link(personId: string): Promise<string>;
  copy(): Promise<Copy>;
  /** When this phone last saved a copy; null: never. */
  lastCopy(): number | null;
  /** The file was saved: remember when. */
  copied(at: number): void;
  /** This phone gets the evening summary (push_subscriptions), the real books in the phone app only. */
  pushOn?(): Promise<{ on: boolean }>;
}
