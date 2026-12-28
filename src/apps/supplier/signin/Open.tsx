/*
 * Today 1 · Open: the invite link. What will happen, then one red Open; it is the only tap. A link that was used or is
 * over 7 days asks Moses for a PIN instead; no link leads to the PIN.
 *
 * The states (Today, states 1): default · pressed · old link · Opening · did not open · no signal, opened when it is back.
 */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { isOffline } from '../../../core/outbox.ts';
import { hasIt } from '../../../core/supplier/rules.ts';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { Pill } from '../parts/bits.tsx';
import { Face, Mark, Me, type MarkName } from '../parts/glyph.tsx';
import { Band, EmptyCard, NoSignal } from '../parts/say.tsx';
import { invite, online, openInvite, phase, readInvite } from '../shell/store.ts';
import { Brand, useAskPin } from './bits.tsx';
import { useWhenBack } from './signal.ts';
import './signin.css';

function Next(p: { by: string }): JSX.Element {
  const steps: [MarkName, string, string, string][] = [['message', `${p.by} asks`, 'Buyer', 'Yes'], ['truck', `${p.by} is coming`, 'To collect', 'Ready'], ['cash', `${p.by} collects`, 'Cash at your stall', 'Paid']];
  return <ol class="ow-u-signin-next">{steps.map(([icon, t, sub, end]) => <li key={end}><i><Mark name={icon} size={25} stroke={2.4} /></i><span><b>{t}</b><small>{sub}</small></span><em>{end}</em></li>)}</ol>;
}

export function Open(): JSX.Element {
  const [read, setRead] = useState(false), [step, set] = useState<'' | 'opening' | 'failed' | 'waiting'>('');
  const v = invite.value,  off = !online.value, dead = off || !v || !!v.old || step === 'waiting';
  // Asked: the PIN comes by WhatsApp, and goes in here.
  const pin = useAskPin(() => { phase.value = 'pin'; toast.show('New PIN asked', { sub: v ? hasIt(v.by.name) : '' }); });
  const look = () => { void readInvite().then(() => setRead(true)); };
  // Nothing to read, and there was signal: opened with no link.
  useEffect(look, []);
  const open = () => {
    set('opening');
    openInvite().then(() => toast.show('You are in'), (e) => { set(isOffline(e) ? 'waiting' : 'failed'); if (!isOffline(e)) look(); });
  };
  useWhenBack(off || step === 'waiting', () => { if (step === 'waiting') open(); else if (!step) look(); });
  const none = read && !v && !off, again = step === 'failed' && !dead;
  return (
    <main class="ow-u-signin">
      <div class="top open"><Brand /><Next by={v && v.buyer ? v.buyer.name : 'The shop'} /><p class="ow-u-signin-say">Say Yes.<br /><span>Get paid.</span></p></div>
      <div class="paper">
        {none ? <EmptyCard icon="link" title="No link"><Pill onClick={() => { phase.value = 'pin'; }}>Use PIN</Pill></EmptyCard> : (
          <>
            {off || step === 'waiting' ? <NoSignal sub="Opens when it is back" /> : v && v.old ? <Band tone="warn" icon="link" title="This link is old" /> : again && <Band tone="bad" icon="warning" title="It did not open" />}
            {v && !v.old && <div class="su-card ow-u-signin-me"><Me name={v.name} size={48} /><span><b>{v.name}</b><small class="mono">{v.phoneMasked}</small></span><Mark name="check" size={24} stroke={3} /></div>}
            <button type="button" class={cx('ow-u-signin-open', step === 'opening' ? 'busy' : dead && 'off')} disabled={dead || step === 'opening'} onClick={open}>
              {step === 'opening' ? 'Opening' : again ? 'Try again' : 'Open'}<Mark name={step === 'opening' ? 'spin' : again ? 'retry' : 'chevron-right'} size={22} stroke={2.6} />
            </button>
            {v && v.old && (
              <div class="su-card ow-u-signin-ask"><Face who={v.by} size={40} /><span><b>{`${v.by.name} · ${v.by.job}`}</b>{pin.asked === 'failed' && <small role="alert">Not sent</small>}</span><Pill busy={pin.asked === 'asking'} onClick={pin.ask}>Ask</Pill></div>
            )}
            {v && !v.old && (!step || step === 'opening') && !off && <p class="ow-u-signin-by"><Face who={v.by} size={34} />{v.by.name} invited you</p>}
          </>
        )}
      </div>
    </main>
  );
}
