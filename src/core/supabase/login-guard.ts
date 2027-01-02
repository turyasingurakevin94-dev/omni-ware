/*
 * A lost login is never an empty shop (LINEUP X-17, 2 Jan 2027). With no login supabase-js still sends each read, as
 * nobody, and the books answer nobody with no rows and no error: Sam, out with 94,000 of the shop's cash, was shown
 * "Nothing found yet". It happens when another window signs out, when a login is ended, and when it runs out on a weak
 * signal. So, once someone is signed in on this page:
 *   a request that would go as nobody does not go: it is "no signal" (the page keeps its books, a write is kept)
 *   their login ends, or another person signs in beside it: the page starts again, at the login or as that person
 * The role apps use it through client.ts; agent.html and index.html carry a built copy (tools/build-guard.js).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
let who: string | null = null;
/** This page is signing out by itself: it goes to its own login. */
let leaving = false;
/** Called before this page signs out; what it returns is called after. */
export function signingOut(): () => void { leaving = true; return () => { leaving = false; who = null; }; }

/** The fetch every request goes through. `as` is for the test. */
export function onlySignedIn(anon: string, as: () => string | null = () => who, send: typeof fetch = (a, b) => fetch(a, b)): typeof fetch {
  return (input, init) => {
    const url = typeof input === 'string' ? input : 'url' in input ? input.url : String(input);
    if (as() && /\/(rest|storage|functions)\/v1\//.test(url) && new Headers(init && init.headers).get('Authorization') === 'Bearer ' + anon) return Promise.reject(new TypeError('Failed to fetch: no login'));
    return send(input, init);
  };
}

export function watchLogin(sb: { auth?: any }, again: () => void): void {
  if (!sb.auth || !sb.auth.onAuthStateChange) return;
  sb.auth.onAuthStateChange((ev: string, x: { user?: { id: unknown } } | null) => {
    const id = x && x.user ? String(x.user.id) : null, was = who;
    if (ev === 'SIGNED_OUT') { if (was && !leaving) again(); else who = null; leaving = false; return; }
    if (!id) return;
    who = id;
    if (was && was !== id) again();
  });
}
