/*
 * The real source: the shop's `supplier-portal` function, the only way a supplier's phone learns anything (S1). It
 * keeps the session under the old supplier.html's own keys, so a phone signed in there is signed in here.
 *
 *   call(at, 'day', {})     one request; also what the service worker uses (src/apps/supplier/sw.ts)
 */
import { dataError } from '../datasource.ts';
import { envFor } from '../env.ts';
import { pinError, type PushTarget, type SupplierSource } from './source.ts';
import type { Invite, Said, SupplierDay, SupplierSession } from './types.ts';

/** Where to ask, and as whom. */
export interface Door { url: string; shopId: string; token: string }

interface Reply extends Record<string, unknown> { error?: string; code?: string; triesLeft?: number }

export const portalUrl = (host: string, inApp: boolean): string => envFor(host, inApp).url.replace(/\.supabase\.co\/?$/, '.functions.supabase.co') + '/supplier-portal';

/** One request. No signal is `offline`; a login that ran out is `signed-out`; anything else is the server's own sentence and code. */
export async function call<T>(at: Door, action: string, body: object = {}): Promise<T> {
  let res: Response;
  try {
    // keepalive: an answer sent as the app is put away still gets there (S8).
    res = await fetch(at.url, { method: 'POST', keepalive: action === 'say', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, action, shopId: at.shopId, token: at.token }) });
  } catch (_e) { throw dataError('offline', 'No signal'); }
  const r = (await res.json().catch(() => ({}))) as Reply;
  if (res.ok && !r.error) return r as T;
  if (action === 'verify') throw wrongPin(res.status, r);
  if (res.status === 401) throw dataError('signed-out', 'Sign in again');
  throw dataError('refused', r.error || 'It did not go. Try again', r.code || '');
}

function wrongPin(status: number, r: Reply): Error {
  const says = r.error || 'It did not open';
  if (status === 429 || r.triesLeft === 0) return pinError('locked', 'PIN locked', 0);
  if (status === 409) return pinError('many', says);
  if (r.triesLeft != null) return pinError('wrong', says, r.triesLeft);
  return status === 401 ? pinError('old', says) : dataError('refused', says);
}

/** supplier.html's keys (K_TOKEN, K_SHOP, K_DEV, K_PHONE), and two of the new app's. */
const K = { token: 'ow_sup_token', shop: 'ow_sup_shop', device: 'ow_sup_device', phone: 'ow_sup_phone', name: 'ow_sup_name', day: 'ow_sup_day' } as const;
const get = (k: string): string => { try { return localStorage.getItem(k) || ''; } catch (_e) { return ''; } };
const put = (k: string, v: string): void => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (_e) { /* private mode: this visit only */ } };

/** The one-time code after `#` in an invite link: 16 or more letters and figures (never a screen's name or a push). */
export const inviteCode = (hash: string): string | null => (/^#([A-Za-z0-9_-]{16,})$/.exec(hash) || [])[1] || null;

export function supplierPortal(): SupplierSource {
  const inApp = !!(window as unknown as { Capacitor?: unknown }).Capacitor, url = portalUrl(location.hostname, inApp);
  const q = new URLSearchParams(location.search).get('s');
  // A link from another shop never uses this shop's login.
  if (q && q !== get(K.shop)) { put(K.token, ''); put(K.name, ''); put(K.day, ''); put(K.shop, q); }
  const code = inviteCode(location.hash);
  // An invite link wins over whoever is signed in on this phone: it is opened to come in as the supplier it names.
  // Kept signed in, the app stayed on another supplier without a word (LINEUP Su-2).
  if (code && get(K.token)) { put(K.token, ''); put(K.name, ''); put(K.day, ''); }
  // Read once: the code does not stay in the address bar.
  if (code) history.replaceState(history.state, '', location.pathname + location.search);
  let up = true;
  const door = (): Door => ({ url, shopId: get(K.shop), token: get(K.token) });
  const ask = async <T>(action: string, body?: object): Promise<T> => {
    try { const r = await call<T>(door(), action, body); up = true; return r; } catch (e) {
      up = (e as { kind?: string }).kind !== 'offline';
      if ((e as { kind?: string }).kind === 'signed-out') put(K.token, '');
      throw e;
    }
  };
  const device = (): string => {
    if (!get(K.device)) put(K.device, Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => x.toString(16).padStart(2, '0')).join(''));
    return get(K.device);
  };
  const keep = (d: SupplierDay): SupplierDay => { put(K.day, JSON.stringify(d)); put(K.name, d.me.name); return d; };
  const signed = (r: { token: string; shopId: string; name: string; phone?: string }): SupplierSession => {
    put(K.day, ''); put(K.token, r.token); put(K.shop, r.shopId); put(K.name, r.name);
    if (r.phone) put(K.phone, r.phone);
    return { shopId: r.shopId, name: r.name };
  };
  const keptDay = (): SupplierDay | null => { try { return JSON.parse(get(K.day) || 'null') as SupplierDay | null; } catch (_e) { return null; } };
  const day = async (): Promise<SupplierDay> => keep(await ask<SupplierDay>('day'));

  return {
    kind: 'portal',
    now: () => Date.now(),
    online: () => up && navigator.onLine !== false,
    session: async () => {
      if (!get(K.token) || !get(K.shop)) return null;
      // Signed in by the old page: it never kept the name, and what is unsent is kept by it.
      if (!get(K.name)) await day();
      return { shopId: get(K.shop), name: get(K.name) };
    },
    code: () => code,
    who: (c) => ask<Invite>('who', { code: c }),
    open: async (c) => signed(await ask('open', { code: c, deviceId: device() })),
    phone: () => get(K.phone),
    known: () => {
      const name = get(K.name);
      return name ? { name, by: keptDay()?.team.Sourcing || null } : null;
    },
    signIn: async (phone, pin) => { const s = signed(await ask('verify', { phone, pin, deviceId: device() })); put(K.phone, phone); return s; },
    askPin: async (by) => { await ask('ask_pin', by); },
    signOut: async () => {
      // Signed out on this phone either way; the server is told when it can be.
      await ask('signout').catch(() => undefined);
      put(K.token, ''); put(K.name, ''); put(K.day, '');
    },
    kept: keptDay,
    day,
    say: async (s: Said) => keep((await ask<{ day: SupplierDay }>('say', s)).day),
    photo: async (b) => (await ask<{ url: string }>('photo', { image: await base64(b) })).url,
    subscribe: async (t: PushTarget) => { await ask('subscribe', t); },
    unsubscribe: async (t: PushTarget) => { await ask('unsubscribe', t); },
  };
}

/** A photo as text, for a JSON body: without the data: part. */
const base64 = (b: Blob): Promise<string> => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).replace(/^[^,]*,/, '')); r.onerror = () => no(dataError('refused', 'The photo did not open'));
  r.readAsDataURL(b);
});

/** For the service worker: this page's door, while signed in. */
export const doorHere = (): Door | null => (get(K.token) && get(K.shop) ? { url: portalUrl(location.hostname, !!(window as unknown as { Capacitor?: unknown }).Capacitor), shopId: get(K.shop), token: get(K.token) } : null);
