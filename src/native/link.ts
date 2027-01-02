/*
 * The hire link, opened in the phone app (LINEUP SL-2). Until 2 Jan 2027 it signed in Chrome only, and the app asked a new
 * person for an email and a password nobody had given them.
 *
 * staff-link.html's button opens `omniware://in?k=<invite|magiclink>&t=<token>` in the person's own app, named by its
 * package, so no other app is handed the token. The server takes a token once: a link it refuses says so.
 *
 *   openedBy(url)            the link's kind and token, or null for any other address
 *   startLink(authKey)       signs in with the link that opened the app, now or while it runs
 */
import { client, libReady } from '../core/supabase/client.ts';
import { toast } from '../ui/toast.tsx';
import { inPhoneApp } from './start.ts';

export interface HireLink { kind: 'invite' | 'magiclink'; token: string }

export function openedBy(url: string | null | undefined): HireLink | null {
  const m = /^omniware:\/\/in\/?\?(.*)$/.exec(String(url || ''));
  if (!m) return null;
  const at = new URLSearchParams(m[1].split('#')[0]), kind = at.get('k'), token = at.get('t') || '';
  return (kind === 'invite' || kind === 'magiclink') && /^[A-Za-z0-9_-]{20,200}$/.test(token) ? { kind, token } : null;
}

/** The token already spent here: Android gives the app the link that first opened it again after every reload. */
const SPENT = 'ow-link-spent';

interface AppPlugin {
  getLaunchUrl(): Promise<{ url?: string } | undefined>;
  addListener(name: 'appUrlOpen', fn: (e: { url?: string }) => void): unknown;
}

export async function signInWith(link: HireLink, authKey: string): Promise<void> {
  let spent: string | null = null;
  try { spent = localStorage.getItem(SPENT); } catch (_e) { /* private mode: the server still takes it once */ }
  if (spent === link.token) return;
  await libReady().catch(() => undefined);
  const c = client(authKey);
  if (!c) { toast.show('No signal', { kind: 'error', sub: 'tap the link again when you have signal' }); return; }
  let bad: { status?: number } | null;
  try { bad = (await c.sb.auth.verifyOtp({ type: link.kind, token_hash: link.token })).error; } catch (_e) { bad = {}; }
  // No answer, or a busy server: the link is still good.
  if (bad && (!bad.status || bad.status >= 500 || bad.status === 429)) { toast.show('No signal', { kind: 'error', sub: 'tap the link again when you have signal' }); return; }
  try { localStorage.setItem(SPENT, link.token); } catch (_e) { /* as above */ }
  if (bad) { toast.show('This link was used, or is too old', { kind: 'error', sub: 'ask for a new one' }); return; }
  location.reload();
}

export function startLink(authKey: string): void {
  const C = inPhoneApp(), App = C && C.Plugins && (C.Plugins.App as AppPlugin | undefined);
  if (!App) return;
  const open = (e: { url?: string } | undefined) => { const l = openedBy(e && e.url); if (l) void signInWith(l, authKey); };
  App.addListener('appUrlOpen', open);
  App.getLaunchUrl().then(open).catch(() => undefined);
}
