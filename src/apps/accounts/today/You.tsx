/* The face on the hero: who is signed in, the last day closed, sign out. */
import type { JSX } from 'preact';
import { lastClosed } from '../../../core/accounts/needs.ts';
import { dayLabel } from '../../../core/time.ts';
import { Button } from '../../../ui/Button.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Mark, Tile } from '../parts/glyph.tsx';
import { nav } from '../shell/nav.ts';
import { books, session, signOut } from '../shell/store.ts';
import './today.css';

export function You(): JSX.Element | null {
  const b = books.value, ses = session.value;
  if (!b) return null;
  const d = lastClosed(b);
  return (
    <>
      <header class="ow-a-today-hero you">
        <button type="button" class="back" aria-label="Back" onClick={() => nav.back()}><Mark name="back" size={20} /></button>
        <span class="me" aria-hidden="true">{b.me.initials}</span>
        <span class="who"><h1>{b.me.name}</h1><span>{`Accounts · ${ses ? ses.shopName : b.shop.name}`}</span></span>
      </header>
      <main class="ow-a-today">
        {d && <div class="ow-a-today-card keptrow"><Tile what="lock" tone="good" /><span class="ow-a-today-t"><b>Closed</b><small class="mono">{dayLabel(d.day)}</small></span><strong class="mono">{fig(d.total)}</strong></div>}
        <Button kind="ghost" h={52} icon="sign-out" onClick={() => { void signOut(); }}>Sign out</Button>
      </main>
    </>
  );
}
