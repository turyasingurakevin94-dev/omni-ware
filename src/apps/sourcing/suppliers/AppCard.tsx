/*
 * Whether a supplier is in their own app (board docs/canvas/supplier-shop-side/ Sourcing p3, p4), at the top of their page:
 *
 *   Not in the app · Asks go by WhatsApp       Invite
 *   Invited · Opens until Sat 24 Oct           New link
 *   In the app · Joined 12 Oct                 New link    (Asks for a new PIN: the same, in navy)
 *   Stopped from the app                       no button: an admin lets them back in
 *
 * Invite asks the server for a one-time link and opens WhatsApp to their number with it. The server makes the link after
 * the tap, and a phone may block a window opened that late: the card then holds Send, which opens it inside its own tap.
 * The link lives in this card alone and goes when the page is left. The button is not drawn while the supplier page that is
 * live cannot open a link (shell/store.ts linksOpen); the card is not drawn while the books cannot say (before 0199).
 */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { waLink } from '../../../core/buyer/rules.ts';
import { appState, linkText, linkUrl } from '../../../core/sourcing/said.ts';
import type { SourcingBooks, Supplier } from '../../../core/sourcing/types.ts';
import { dayLabel } from '../../../core/time.ts';
import { inPhoneApp } from '../../../native/start.ts';
import { Icon } from '../../../ui/icons.tsx';
import { cx } from '../../../ui/util.tsx';
import { SOURCING_APP } from '../shell/native.ts';
import { appLink, linksOpen, online } from '../shell/store.ts';
import './appcard.css';

/** The page the supplier app is served beside: the live site from the phone app, else this one. */
const site = (): string => (inPhoneApp() || !/^https?:/.test(location.protocol) ? SOURCING_APP.source : location.href);
const day = (ms: number): string => dayLabel(ms).replace(/^\S+ /, '');

export function AppCard(p: { b: SourcingBooks; s: Supplier; now: number }): JSX.Element | null {
  const { b, s } = p, st = appState(b, s.id, p.now), a = b.apps && b.apps[s.id];
  const [can, setCan] = useState(false), [busy, setBusy] = useState(false), [wa, setWa] = useState(''), [err, setErr] = useState('');
  useEffect(() => { let on = true; if (st) void linksOpen(site()).then((ok) => { if (on) setCan(ok); }); return () => { on = false; }; }, [!!st]);
  if (!st) return null;
  const pin = st === 'in' && !!a && a.pinAskedAt != null, off = !online.value;

  const send = async () => {
    setBusy(true); setErr('');
    try {
      const l = await appLink(s.id), to = waLink(l.phone, linkText(l, linkUrl(site(), l.code), b.me.name, l.shop));
      setWa(to);
      window.open(to, '_blank', 'noopener');
    } catch (e) { setErr(String((e as Error).message || e)); }
    setBusy(false);
  };

  const title = wa ? 'Link ready' : { none: 'Not in the app', invited: 'Invited', in: 'In the app', stopped: 'Stopped from the app' }[st];
  const sub = err || (wa ? 'Send it on WhatsApp' : off && st !== 'stopped' ? 'A link needs signal' : pin ? 'Asks for a new PIN'
    : st === 'in' ? `Joined ${day((a && a.joinedAt) || 0)}` : st === 'invited' ? `Opens until ${dayLabel((a && a.invitedUntil) || 0)}` : 'Asks go by WhatsApp');
  const word = err ? 'Try again' : st === 'none' ? 'Invite' : 'New link', soft = !err && (st === 'invited' || (st === 'in' && !pin));
  return (
    <div class="ow-s-app" aria-label={`${s.name}: ${title}`}>
      <span aria-hidden="true" class={cx('ow-s-app-i', st === 'in' && 'in')}><Icon name="mobile" size={22} stroke={2} /></span>
      <span class="ow-s-app-t"><b>{title}</b><span class={cx((err || pin || (off && !wa)) && 'warn')} role={err ? 'alert' : undefined}>{sub}</span></span>
      {wa ? <a class="ow-s-app-b" href={wa} target="_blank" rel="noopener" aria-label={`Send ${s.name} the link on WhatsApp`}><Icon name="whatsapp" size={18} stroke={2} />Send</a>
        : can && st !== 'stopped' && (
          <button type="button" class={cx('ow-s-app-b', soft && 'soft', busy && 'busy')} disabled={busy || off} aria-busy={busy} onClick={() => { void send(); }}
            aria-label={busy ? 'Getting the link' : st === 'none' ? `Invite ${s.name} to their app on WhatsApp` : `New link for ${s.name} on WhatsApp`}>
            {busy ? <i aria-hidden="true" /> : word}
          </button>
        )}
    </div>
  );
}
