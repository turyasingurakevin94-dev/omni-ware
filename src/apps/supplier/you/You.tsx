/*
 * You (canvas Small 2, and "You, filled"): who is signed in, who is who at the shop, the Alerts switch; Sign out at the foot. Signing out waits while an answer is on this
 * phone and not with the shop yet, and says which one.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { isOffline } from '../../../core/outbox.ts';
import { toast } from '../../../ui/toast.tsx';
import { Round } from '../parts/bits.tsx';
import { Mark, Me, Tile } from '../parts/glyph.tsx';
import { SheetTop } from '../parts/hero.tsx';
import { Band, NotSent, NoSignal } from '../parts/say.tsx';
import { alerts, alertsOff } from '../shell/alerts.ts';
import { alertsOn } from '../shell/native.ts';
import { nav } from '../shell/nav.ts';
import { Shop } from './Shop.tsx';
import { day, online, phone, said, signOut } from '../shell/store.ts';

function Alerts(): JSX.Element {
  const [busy, setBusy] = useState(false), at = alerts.value, on = at === 'on';
  const turn = async (): Promise<void> => {
    setBusy(true);
    try { await (on ? alertsOff() : alertsOn()); } catch (e) { toast.show(isOffline(e) ? 'No signal' : 'Not changed'); }
    setBusy(false);
  };
  return (
    <>
      {at === 'none' && <Band tone="warn" icon="bell" title="Alerts are blocked" sub="Allow them in the phone's settings" />}
      <section class="su-card ow-u-you-row">
        <Tile icon="bell" tone={on ? 'good' : 'plain'} size={44} />
        <span class="w"><b>Alerts</b><span>{on ? 'On this phone' : 'WhatsApp only'}</span></span>
        <button type="button" role="switch" class="ow-u-you-switch" aria-checked={on} aria-label="Alerts" aria-busy={busy} disabled={busy} onClick={() => { void turn(); }}><i /></button>
      </section>
    </>
  );
}

export function YouSheet(): JSX.Element {
  const [busy, setBusy] = useState(false), d = day.value;
  // Held for its 10 s is not a reason to wait: signing out sends it. One nobody can take any more is not either.
  const left = said.value.filter((x) => x.state === 'kept' || (x.state === 'refused' && !x.code)), refused = left.some((x) => x.state === 'refused');
  const out = async (): Promise<void> => { setBusy(true); try { await signOut(); } finally { setBusy(false); } };
  return (
    <main class="ow-u-you">
      <SheetTop>
        <div class="ow-u-you-x"><Round icon="close" label="Close" dark onClick={() => nav.back()} /></div>
        <div class="ow-u-you-who"><Me name={d ? d.me.name : ''} size={76} onNavy /><h1>{d ? d.me.name : ''}</h1>{phone.value && <span class="mono">{phone.value}</span>}</div>
      </SheetTop>
      <div class="su-body">
        {refused ? <NotSent /> : !online.value && <NoSignal sub="Shown from this phone" />}
        {d && <Shop d={d} />}
        {left.length > 0
          ? <section class="su-card ow-u-you-row"><Tile icon="offline" tone="warn" size={44} /><span class="w"><b>{left.length} not sent yet</b><span>{left[0].words}</span></span></section>
          : <Alerts />}
        <div class="ow-u-you-end" />
        <button type="button" class="ow-u-you-out" disabled={busy || left.length > 0} onClick={() => { void out(); }}><Mark name={busy ? 'spin' : left.length ? 'lock' : 'exit'} size={20} />Sign out</button>
      </div>
    </main>
  );
}
