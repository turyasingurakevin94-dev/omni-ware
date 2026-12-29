/*
 * The one-time sign-in link, on WhatsApp. The tap opens WhatsApp's window at once, and the link is put in it when the
 * server has made it: a browser lets a window open only inside a tap. The phone app has no such rule, and a window opened
 * early would leave the app for nothing. The link itself is kept nowhere.
 *
 *   const link = useLink();  link.send(person, holdWindow())     inside the tap
 *   <LinkRow who={joy} />                                         a new way in for someone in the team
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { waLink } from '../../../core/buyer/rules.ts';
import { phone9 } from '../../../core/names.ts';
import { ROLE_WORD } from '../../../core/owner/tasks.ts';
import type { Person } from '../../../core/owner/types.ts';
import { inPhoneApp } from '../../../native/start.ts';
import { Pill } from '../parts/bits.tsx';
import { Mark, Tile } from '../parts/glyph.tsx';
import { Band } from '../parts/say.tsx';
import { online, session, signInLink } from '../shell/store.ts';
import { why } from './bits.tsx';

export const appWord = (p: Pick<Person, 'role'>): string => `${ROLE_WORD[p.role]} app`;
export const message = (first: string, app: string): string => `Hi ${first}, you are in the team at ${session.value ? session.value.shopName : 'the shop'}. Open your ${app}:`;

export type Held = Window | null;
export function holdWindow(): Held {
  if (inPhoneApp() || !online.value) return null;
  const w = window.open('', '_blank');
  try { if (w) { w.opener = null; w.document.title = 'WhatsApp'; w.document.body.textContent = 'Opening WhatsApp'; } } catch (_e) { /* its words only */ }
  return w;
}
export interface Link { state: 'idle' | 'making' | 'open' | 'bad'; why: string; href: string; send: (p: Person, w: Held) => void }
export function useLink(): Link {
  const [s, set] = useState<Omit<Link, 'send'>>({ state: 'idle', why: '', href: '' }), alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const send = (p: Person, w: Held): void => {
    set({ state: 'making', why: '', href: '' });
    signInLink(p.id).then((url) => {
      if (!alive.current) { if (w) w.close(); return; }
      const href = waLink(p.phone, `${message(p.first, appWord(p))} ${url}`);
      if (w && !w.closed) w.location.replace(href); else window.open(href, '_blank', 'noopener');
      set({ state: 'open', why: '', href });
    }).catch((e) => { if (w) w.close(); if (alive.current) set({ state: 'bad', why: why(e), href: '' }); });
  };
  return { ...s, send };
}
/** WhatsApp did not come up: one tap more, with the link already made. */
export const OpenAgain = (p: { href: string }): JSX.Element => <a class="own-pill line" href={p.href} target="_blank" rel="noopener"><Mark name="whatsapp" size={16} />Open</a>;

export function LinkRow(p: { who: Person }): JSX.Element {
  const { who } = p, link = useLink(), go = () => link.send(who, holdWindow());
  if (link.state === 'bad') return <Band tone="bad" title="Link not sent" sub={link.why}><Pill tone="navy" onClick={go}>Try again</Pill></Band>;
  const sent = link.state === 'open';
  return (
    <div class={sent ? 'link sent' : 'link'}><Tile icon={sent ? 'check' : 'whatsapp'} tone={sent ? 'good' : 'plain'} size={34} /><span><b>{sent ? 'Link sent' : 'Sign-in link'}</b><small>{appWord(who)}</small></span>
      {sent ? <OpenAgain href={link.href} /> : phone9(who.phone) ? <Pill icon="whatsapp" busy={link.state === 'making'} off={!online.value} label={link.state === 'making' ? 'Making the link' : `Send ${who.first} a sign-in link`} onClick={go}>{link.state === 'making' ? null : 'Send'}</Pill> : <Pill off>No number</Pill>}
    </div>
  );
}
