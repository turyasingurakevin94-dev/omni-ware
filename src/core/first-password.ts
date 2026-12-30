/*
 * Choose a password, once (docs/spec/04-screens-owner-data.md §2 "Choose a password").
 *
 * An email invite's link opens the app signed in, with no password ever chosen, so signing out locked the
 * person out. The link says what it is after the '#' (type=invite, or type=recovery for a new-password
 * email); that is noted on the phone before the sign-in library spends the '#', and the note stays until a
 * password is saved, so closing the app first does not lose the question.
 *
 * Not for a login the shop's own link made (invite-worker's NO_MAIL address: nothing to sign in with), and
 * not for a different person who signs in on the same phone afterwards.
 */
export const NO_MAIL = '@staff.omni-ware.invalid';
export const MIN_PASSWORD = 6;

interface Kept { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export interface LinkUser { id: string; email?: string | null }

export const noteKey = (storageKey: string): string => storageKey + '-set-pw';

/** What kind of email link opened this page, read from what follows the '#'. */
export function linkKind(hash: string): 'invite' | 'recovery' | null {
  const type = new URLSearchParams(String(hash || '').replace(/^#/, '')).get('type');
  return type === 'invite' || type === 'recovery' ? type : null;
}

function kept(): Kept | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch (_e) { return null; }
}

/** Called before the sign-in library reads the '#': an email link leaves a note that a password is owed. */
export function noteLink(storageKey: string, hash: string, store: Kept | null = kept()): void {
  if (!store || !linkKind(hash)) return;
  try { store.setItem(noteKey(storageKey), '1'); } catch (_e) { /* storage refused: asked this once only */ }
}

/**
 * Is a password owed by the person signed in now? 'yes' shows the screen; 'no' waits (nobody is signed in
 * yet, or nothing is owed); 'drop' means the note is not this person's and is thrown away.
 */
export function passwordOwed(note: string | null, user: LinkUser | null): 'yes' | 'no' | 'drop' {
  if (!note || !user) return 'no';
  const email = String(user.email || '');
  if (!email || email.endsWith(NO_MAIL)) return 'drop';
  return note === '1' || note === user.id ? 'yes' : 'drop';
}

/** Reads the note for the person signed in, ties a fresh one to them, and throws away one that is not theirs. */
export function owedNow(storageKey: string, user: LinkUser | null, store: Kept | null = kept()): boolean {
  if (!store) return false;
  let note: string | null = null;
  try { note = store.getItem(noteKey(storageKey)); } catch (_e) { return false; }
  const owed = passwordOwed(note, user);
  try {
    if (owed === 'drop') store.removeItem(noteKey(storageKey));
    if (owed === 'yes' && user && note === '1') store.setItem(noteKey(storageKey), user.id);
  } catch (_e) { /* storage refused */ }
  return owed === 'yes';
}

export function passwordSaved(storageKey: string, store: Kept | null = kept()): void {
  try { if (store) store.removeItem(noteKey(storageKey)); } catch (_e) { /* storage refused */ }
}

/** How many of the six dots are filled, and the words beside them. */
export function meter(password: string): { filled: number; enough: boolean; word: string } {
  const n = password.length, enough = n >= MIN_PASSWORD;
  return { filled: Math.min(n, MIN_PASSWORD), enough, word: enough ? 'Good' : n === 0 ? `${MIN_PASSWORD} or more` : `${MIN_PASSWORD - n} more` };
}
