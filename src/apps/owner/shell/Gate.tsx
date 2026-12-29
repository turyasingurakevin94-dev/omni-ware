/*
 * The shell's own screens: Sign in (the shared gate; an owner's or an admin's login only, core/owner/supabase/read.ts),
 * the first load (the navy head at once, never a blank page), and You (the face in the hero): this phone, sign out.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { meOf } from '../../../core/owner/rules.ts';
import { lastShopName } from '../../../core/shop-name.ts';
import { Gate } from '../../../ui/Gate.tsx';
import type { ScreenDef } from '../../../ui/stack.ts';
import { Card, Round, Wide } from '../parts/bits.tsx';
import { Face, Mark, Tile } from '../parts/glyph.tsx';
import { Band } from '../parts/say.tsx';
import { nav } from './nav.ts';
import { books, isDemo, pushes, session, signIn, signOut } from './store.ts';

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

function You(): JSX.Element {
  const [busy, setBusy] = useState(false), [stuck, setStuck] = useState(false);
  const b = books.value, me = b && meOf(b), s = session.value;
  const out = async () => { setBusy(true); const ok = await signOut().catch(() => false); setBusy(false); setStuck(!ok); };
  return (
    <main class="own-you">
      <header class="own-strip">{me && <Face who={me} size={44} />}<div><h1>{me ? me.name : s ? s.name : ''}</h1><p>{s ? s.shopName : ''}</p></div><Round icon="close" label="Close" onClick={() => nav.back()} /></header>
      <Card><div class="own-you-row"><Tile icon="bell" /><b>Evening summary</b><span>{isDemo || pushes.value ? 'On this phone' : 'Not on this phone'}</span></div></Card>
      {stuck && <Band tone="warn" icon="offline" title="Not sent yet" sub="Sign out when it is sent" />}
      <Wide busy={busy} icon="lock" onClick={() => { void out(); }}>Sign out</Wide>
    </main>
  );
}

export const shellScreens: Record<string, ScreenDef> = { 'shell/sign-in': { view: SignIn, tabBar: false, bars: false }, 'shell/you': { view: You } };
