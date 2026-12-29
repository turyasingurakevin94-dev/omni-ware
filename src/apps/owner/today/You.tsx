/*
 * The owner's own sheet (Today.png phone 8), from the face at top right: who is signed in, whether this phone hears the
 * evening summary, their name, and Sign out. Its hour is a number in Team & rules, so nothing is set here.
 * What was said and is not with the server yet shows here too: signing out sends it, or waits for it.
 */
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { scopeOf } from '../../../core/owner/ops.ts';
import { meOf } from '../../../core/owner/rules.ts';
import { looksHandle } from '../../../core/names.ts';
import { roleName } from '../../../core/supabase/rows.ts';
import { hour } from '../../../core/owner/words.ts';
import { inPhoneApp } from '../../../native/start.ts';
import { useDragClose } from '../../../ui/sheet.tsx';
import { Card, Chip, Pill, Round } from '../parts/bits.tsx';
import { Face, Mark, Tile } from '../parts/glyph.tsx';
import { Band, SaidBar } from '../parts/say.tsx';
import { nav } from '../shell/nav.ts';
import { books, isDemo, online, pushes, registerPush, said, saidOn, say, session, signOut, undo, useClaim } from '../shell/store.ts';
import { EditLine, useClose } from '../team/bits.tsx';
import './today.css';

function Claim(p: { scope: string }): null { useClaim(p.scope); return null; }

function Alerts(): JSX.Element {
  const [tried, setTried] = useState<'no' | 'busy' | 'yes'>('no');
  const b = books.value, on = isDemo || pushes.value, app = !!inPhoneApp();
  const turnOn = () => { setTried('busy'); void registerPush().then(() => setTried('yes')); };
  const sub = on ? `Evening summary${b ? ` · ${hour(b.numbers.summary)}` : ''}` : !app ? 'Only in the phone app' : tried === 'yes' ? 'Off in the phone’s settings' : 'Off on this phone';
  return (
    <Card class="ow-u-today-alerts"><Tile icon="bell" tone={on ? 'good' : 'warn'} /><span><b>Alerts</b><small>{sub}</small></span>
      {on ? <Chip tone="good" icon="check">On</Chip> : app ? <Pill busy={tried === 'busy'} label="Turn on" onClick={turnOn}>{tried === 'busy' ? null : 'Turn on'}</Pill> : <Chip tone="warn">Off</Chip>}
    </Card>
  );
}

/** The name every phone and the log says. A login handle is not one: until it is typed they read "The owner". */
function MyName(p: { name: string; none: boolean }): JSX.Element {
  const [open, setOpen] = useState(p.none), scope = 'me:name', x = saidOn(scope);
  useClaim(scope);
  useClose(scope, open, () => setOpen(false));
  if (!open) return <Card class="ow-u-today-alerts"><Tile icon="person" /><span><b>Your name</b><small>{p.name}</small></span>{x && x.state !== 'refused' ? <Pill icon="undo" onClick={() => undo(x.key)}>Undo</Pill> : <Pill icon="edit" onClick={() => setOpen(true)}>Change</Pill>}</Card>;
  return <EditLine label="Your name" value={p.none ? '' : p.name} scope={scope} still={p.none} bad={(v) => (v.trim() && looksHandle(v) ? 'Use your name, not your login' : null)} onSave={(name) => say({ do: 'setMyName', name }, 'Name saved')} />;
}

export function You(): JSX.Element {
  const box = useRef<HTMLDivElement>(null), scrim = useRef<HTMLDivElement>(null), close = () => nav.back();
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  useDragClose(box, close, scrim);
  const b = books.value, me = b && meOf(b), s = session.value, name = me ? me.name : s ? s.name : '';
  // As the store's signOut: a refusal the server will not change its mind on does not hold anyone here.
  const waits = said.value.filter((x) => x.state === 'kept' || (x.state === 'refused' && !x.code)).length, busy = state === 'busy';
  const out = async () => { setState('busy'); setState(await signOut().catch(() => false) ? 'idle' : 'failed'); };
  return (
    <main class="ow-u-today-you" aria-label="You">
      <div ref={scrim} class="ow-scrim" aria-hidden="true" onClick={close} />
      <div ref={box} class="ow-sheet">
        <header>
          <span class="grab" aria-hidden="true" />
          <div><Face who={me || { initials: '', tint: 'me' }} size={56} ring="navy" /><span><h1>{name}</h1><p>{`Owner · ${s ? s.shopName : b ? b.shop.name : ''}`}</p></span><Round icon="close" label="Close" dark onClick={close} /></div>
        </header>
        <div class="in">
          <MyName key={me ? me.id : ''} name={name} none={!me || name === roleName('owner')} />
          <Alerts />
          {said.value.map((x) => <Claim key={x.key} scope={scopeOf(x.say)} />)}
          {said.value.filter((x) => x.say.do !== 'setMyName').map((x) => <SaidBar key={x.key} said={x} />)}
          {!waits && state === 'failed' && <Band tone="bad" title="Not signed out" sub="You are still signed in" />}
          {!waits && state !== 'failed' && !online.value && <Band tone="warn" title="No signal" sub="Sign out still works" />}
          <button type="button" class="out" disabled={busy || waits > 0} aria-busy={busy || undefined} onClick={() => { void out(); }}>
            <Mark name={busy ? 'spin' : waits ? 'lock' : 'sign-out'} size={18} />{busy ? 'Signing out' : waits ? `Send ${waits} first` : state === 'failed' ? 'Try again' : 'Sign out'}
          </button>
        </div>
      </div>
    </main>
  );
}
