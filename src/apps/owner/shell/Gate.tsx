/*
 * The shell's own screens: Sign in (the shared gate; an owner's or an admin's login only, core/owner/supabase/read.ts) and
 * the first load (the navy head at once, never a blank page). You, behind the face in the hero, is Today's.
 */
import type { JSX } from 'preact';
import { lastShopName } from '../../../core/shop-name.ts';
import { Gate } from '../../../ui/Gate.tsx';
import type { ScreenDef } from '../../../ui/stack.ts';
import { Mark } from '../parts/glyph.tsx';
import { signIn } from './store.ts';

function SignIn(): JSX.Element {
  return <Gate shop={lastShopName()} role="Owner" line="Watch · step in · set the rules" hint="The phone keeps you signed in" lock onSignIn={signIn} />;
}

export function Loading(): JSX.Element {
  return (
    <main class="own-loading" aria-busy="true">
      <header><small>{lastShopName()}</small><b>Owner</b><span><Mark name="spin" size={16} />Opening the shop</span></header>
    </main>
  );
}

export const shellScreens: Record<string, ScreenDef> = { 'shell/sign-in': { view: SignIn, tabBar: false, bars: false } };
