/*
 * Today 2 · the PIN, on another phone: the number is kept, four digits, no button; the fourth opens it. Five wrong tries
 * lock it, and Moses sends a new one. With no signal the four digits stay and go in when it is back.
 * No number kept (Small 1, "Your phone"): it is typed first. A tap on the number changes it.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { phone9 } from '../../../core/names.ts';
import { isOffline } from '../../../core/outbox.ts';
import { maskPhone } from '../../../core/supplier/rules.ts';
import type { PinError } from '../../../core/supplier/source.ts';
import { toast } from '../../../ui/toast.tsx';
import { TypeOver } from '../../../ui/TypeOver.tsx';
import { cx } from '../../../ui/util.tsx';
import { Mark, Me } from '../parts/glyph.tsx';
import { Band, NoSignal } from '../parts/say.tsx';
import { known, phone, session, signIn } from '../shell/store.ts';
import { Brand, NewPin, useAskPin } from './bits.tsx';
import { NumberBox } from './Number.tsx';
import { pinWords, numberTyped, wholeNumber } from './rules.ts';
import { useWhenBack } from './signal.ts';
import './signin.css';

type Step = '' | 'opening' | 'waiting' | 'locked' | 'wrong';

export function Pin(): JSX.Element {
  // The number typed here, not the one this phone kept: whose it is, nobody knows yet.
  const [figures, setFigures] = useState(''), [typing, setTyping] = useState(!phone.value);
  return typing ? <Phone figures={figures} onType={setFigures} onDone={() => setTyping(false)} />
    : <Digits key={phone.value} figures={figures} onChange={() => { setFigures(figures || phone9(phone.value)); setTyping(true); }} />;
}

function Phone(p: { figures: string; onType: (v: string) => void; onDone: () => void }): JSX.Element {
  const { figures } = p, whole = wholeNumber(figures), bad = figures.length === 9 && !whole;
  const go = () => { if (whole) phone.value = whole; p.onDone(); };
  const type = (v: string) => {
    const next = numberTyped(v), n = wholeNumber(next);
    p.onType(next);
    if (n && next !== figures) { phone.value = n; p.onDone(); }
  };
  // Opened to change it, and it was right after all.
  const same = !!phone.value && (whole || !figures), card = <><Mark name="lock" size={22} />Then your PIN</>;
  return (
    <main class="ow-u-signin">
      <div class="top pin">
        <Brand />
        <div class="gap" aria-hidden="true" />
        <div class="ow-u-signin-pin">
          <h1>Your phone</h1>
          <NumberBox figures={figures} shown tone={bad ? 'bad' : ''} here={!bad} onType={type} />
          <p role="status" class="bad">{bad ? 'Not a phone number' : ''}</p>
        </div>
      </div>
      <div class="paper">{same ? <button type="button" class="su-card ow-u-signin-then" onClick={go}>{card}</button> : <div class="su-card ow-u-signin-then">{card}</div>}</div>
    </main>
  );
}

function Digits(p: { figures: string; onChange: () => void }): JSX.Element {
  const [pin, setPin] = useState(''), [step, set] = useState<Step>(''), [why, setWhy] = useState(''), [shown, show] = useState(false), ask = useAskPin();
  const me = known.value;
  const open = (x: string) => {
    set('opening');
    signIn(x).then(() => toast.show('You are in'), (e: PinError) => {
      if (isOffline(e)) { set('waiting'); return; }
      const locked = e.code === 'locked';
      if (locked) setPin('');
      setWhy(pinWords(e.code, e.left, e.message));
      set(locked ? 'locked' : 'wrong');
    });
  };
  const type = (v: string) => {
    if (step === 'opening' || step === 'locked') return;
    // After a wrong one the next digit starts again.
    const next = step === 'wrong' ? v.slice(4, 5) : v.slice(0, 4);
    if (step !== 'wrong' && next === pin) return;
    if (step) set('');
    setPin(next);
    if (next.length === 4) open(next);
  };
  useWhenBack(step === 'waiting', () => open(pin));
  const inside = step === 'opening' && !!session.value, tone = inside ? 'good' : step === 'wrong' ? 'bad' : '', here = step === '';
  const change = () => { if (step !== 'opening') p.onChange(); };
  return (
    <main class="ow-u-signin">
      <div class={cx('top pin', (step === 'locked' || step === 'waiting') && 'banded')}>
        <Brand />
        {me && !p.figures ? <button type="button" class="ow-u-signin-row" onClick={change}><Me name={me.name} size={48} /><span><b>{me.name}</b><small class="mono">{maskPhone(phone.value)}</small></span><span class="su-sr">Change your phone number</span><Mark name="edit" size={18} stroke={2.4} /></button>
          : <NumberBox figures={p.figures || phone9(phone.value)} shown={false} tone="quiet" onChange={change} />}
        {step === 'locked' && <Band tone="bad" icon="lock" title="PIN locked" />}
        {step === 'waiting' && <NoSignal sub="Opens when it is back" />}
        <div class="ow-u-signin-pin">
          <h1>Your PIN<button type="button" class="eye" aria-pressed={shown} aria-label={`${shown ? 'Hide' : 'Show'} the PIN`} onClick={() => show(!shown)}><Mark name="eye" size={22} /></button></h1>
          <div class={cx('dots ow-typeon', tone)}>
            {[0, 1, 2, 3].map((i) => <span key={i} class={here && i === pin.length ? 'here' : undefined}>{i < pin.length ? (shown ? <b class="mono">{pin[i]}</b> : <i />) : null}</span>)}
            <TypeOver label={`Your PIN, ${pin.length} of 4 typed`} value={pin} code secret auto max={5} disabled={step === 'locked'} onChange={type} />
          </div>
          <p role="status" class={tone}>{inside ? <><Mark name="check" size={20} stroke={3} />You are in</> : step === 'opening' ? <><Mark name="spin" size={20} stroke={2.4} />Opening</> : step === 'wrong' ? why : ''}</p>
        </div>
      </div>
      <div class="paper"><NewPin by={me ? me.by : null} {...ask} /></div>
    </main>
  );
}
