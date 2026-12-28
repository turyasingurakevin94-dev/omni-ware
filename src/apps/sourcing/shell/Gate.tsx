/*
 * The shell's own screens: Sign in (the shared gate, src/ui/Gate.tsx: default, signing in, wrong email or
 * password, no signal) and the first load (the navy head at once, "Opening the books", never a blank page).
 */
import type { JSX } from 'preact';
import { lastShopName } from '../../../core/shop-name.ts';
import { Gate } from '../../../ui/Gate.tsx';
import type { ScreenDef } from '../../../ui/stack.ts';
import { signIn } from './store.ts';

function SignIn(): JSX.Element {
  return <Gate shop={lastShopName()} role="Sourcing" line="Find it · price it · list it" hint="The phone keeps you signed in" lock onSignIn={signIn} />;
}

export function Loading(): JSX.Element {
  return (
    <main class="sx-loading" aria-busy="true">
      <header class="sx-loading-head"><small>{lastShopName()}</small><b>Sourcing</b><span>Opening the books…</span></header>
    </main>
  );
}

export const shellScreens: Record<string, ScreenDef> = { 'shell/sign-in': { view: SignIn, tabBar: false, bars: false } };
