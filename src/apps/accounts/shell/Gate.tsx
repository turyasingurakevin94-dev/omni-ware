/*
 * The shell's own screens: Sign in (the shared gate, src/ui/Gate.tsx: default, signing in, wrong email or
 * password, no signal) and the first load (the navy head at once, "Opening the books", never a blank page).
 */
import type { JSX } from 'preact';
import { Gate } from '../../../ui/Gate.tsx';
import type { ScreenDef } from '../../../ui/stack.ts';
import { session, signIn } from './store.ts';

function SignIn(): JSX.Element {
  return <Gate shop={session.value ? session.value.shopName : 'Mukasa Hardware'} role="Accounts" line="Take it · pay it · count it" hint="The phone keeps you signed in" lock onSignIn={signIn} />;
}

export function Loading(): JSX.Element {
  return (
    <main class="ax-loading" aria-busy="true">
      <header class="ax-loading-head"><small>Mukasa Hardware</small><b>Accounts</b><span>Opening the books…</span></header>
    </main>
  );
}

export const shellScreens: Record<string, ScreenDef> = { 'shell/sign-in': { view: SignIn, tabBar: false, bars: false } };
