/*
 * Choose a password, once, over the app (docs/spec/04-screens-owner-data.md §2; the canvas "Choose a password
 * (phone apps)"; the rule is src/core/first-password.ts). It is the sign-in gate's look, in its own class names (firstpassword.css: Sales and the Buyer still carry
 * stand-in gates whose styles share gate.css's names): the navy
 * head with the shop and the role, one card, one button. One field shown as typed, an eye to hide it, six
 * dots that fill. No skip: without a password the person is locked out once they sign out.
 *
 *   mountFirstPassword(SALES_AUTH_KEY, 'Sales');   // in the app's main.tsx, beside render(<App />)
 */
import { render, type JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { client, libReady, type Sb } from '../core/supabase/client.ts';
import { MIN_PASSWORD, meter, owedNow, passwordSaved, type LinkUser } from '../core/first-password.ts';
import { lastShopName } from '../core/shop-name.ts';
import { Icon } from './icons.tsx';
import './firstpassword.css';

type Step = 'idle' | 'saving' | 'saved' | 'failed' | 'offline';

export interface ChoosePasswordProps {
  shop: string;
  role: string;
  name: string;
  /** Saves it; throws { offline: true } with no signal, anything else when it was not saved. */
  onSave: (password: string) => Promise<void>;
  onDone: () => void;
}

export function ChoosePassword(p: ChoosePasswordProps): JSX.Element {
  const [pw, setPw] = useState('');
  const [shown, setShown] = useState(true);
  const [step, setStep] = useState<Step>('idle');
  const [online, setOnline] = useState(typeof navigator === 'undefined' || navigator.onLine !== false);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  const m = meter(pw), busy = step === 'saving' || step === 'saved';
  const noSignal = !online || step === 'offline';
  const go = async (e: Event) => {
    e.preventDefault();
    if (busy || !m.enough || !online) return;
    setStep('saving');
    try {
      await p.onSave(pw);
      setStep('saved');
      setTimeout(p.onDone, 700);
    } catch (x) { setStep((x as { offline?: boolean })?.offline ? 'offline' : 'failed'); }
  };
  return (
    <main class="ow-pw" data-route="shell/choose-password">
      <header class="ow-pw-head">
        <div class="ow-pw-brand">
          <span class="ow-pw-mark" aria-hidden="true"><span style={{ color: '#6FDCB0', display: 'flex' }}><Icon name="check" size={26} stroke={2.2} /></span></span>
          <span><small>{p.shop}</small><b>{p.role}</b></span>
        </div>
        <p>{p.name ? `Welcome, ${p.name}` : 'Welcome'}</p>
      </header>
      <form class="ow-pw-card" noValidate onSubmit={go}>
        <label for="ow-pw-new">Choose a password</label>
        <div class="ow-pw-field">
          <input id="ow-pw-new" type={shown ? 'text' : 'password'} autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck={false}
            value={pw} disabled={busy} onInput={(e) => { setPw((e.target as HTMLInputElement).value); if (step !== 'idle') setStep('idle'); }} />
          <button type="button" class="ow-pw-eye" aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={!shown} onClick={() => setShown(!shown)}>
            <Icon name={shown ? 'eye' : 'eye-off'} size={22} />
          </button>
        </div>
        <div class="ow-pw-meter">
          <span role="img" aria-label={`${m.filled} of ${MIN_PASSWORD}`}>
            {Array.from({ length: MIN_PASSWORD }, (_, i) => <i key={i} class={i < m.filled ? (m.enough ? 'ok' : 'on') : ''} />)}
          </span>
          <b class={m.enough ? 'ok' : ''} aria-live="polite">{m.enough && <Icon name="check" size={18} stroke={2.4} />}{m.word}</b>
        </div>
        {noSignal && <p role="alert" class="ow-pw-err off"><Icon name="offline" size={18} stroke={2} />No signal · try when you have signal</p>}
        {!noSignal && step === 'failed' && <p role="alert" class="ow-pw-err"><Icon name="warning" size={18} stroke={2} />Not saved · try again</p>}
        <button type="submit" class={'ow-pw-btn' + (step === 'saving' ? ' busy' : '') + (step === 'saved' ? ' ow-pw-done' : '')} disabled={!m.enough || !online || busy}>
          {step === 'saved' && <Icon name="check" size={20} stroke={2.4} />}
          {step === 'saving' ? 'Saving' : step === 'saved' ? 'Saved' : 'Save password'}
        </button>
      </form>
      <p class="ow-pw-hint"><Icon name="lock" size={14} stroke={2} />You sign in with it next time</p>
    </main>
  );
}

/** Saving it, in the sign-in library's words: the same password again is still a saved password. */
export async function savePassword(sb: Sb, password: string): Promise<void> {
  let error: { code?: string; status?: number; name?: string; message?: string } | null = null;
  try { ({ error } = await sb.auth.updateUser({ password })); } catch (x) { error = x as typeof error; }
  if (!error || error.code === 'same_password') return;
  const offline = (typeof navigator !== 'undefined' && navigator.onLine === false) || error.name === 'AuthRetryableFetchError' || error.status === 0;
  throw Object.assign(new Error(error.message || 'Not saved'), { offline });
}

function Watch(p: { storageKey: string; role: string }): JSX.Element | null {
  const [sb, setSb] = useState<Sb | null>(null);
  const [who, setWho] = useState<LinkUser | null>(null);
  const [named, setNamed] = useState<{ shop: string; name: string }>({ shop: '', name: '' });
  useEffect(() => {
    let live = true, stop = () => { /* nothing yet */ };
    void libReady().then(() => {
      const c = client(p.storageKey);
      if (!live || !c) return;
      setSb(c.sb);
      const see = (user: LinkUser | null | undefined) => { if (live) setWho(owedNow(p.storageKey, user || null) ? (user as LinkUser) : null); };
      const sub = c.sb.auth.onAuthStateChange((_e: string, session: { user?: LinkUser } | null) => see(session?.user));
      stop = () => sub?.data?.subscription?.unsubscribe?.();
      void c.sb.auth.getSession().then((r: { data?: { session?: { user?: LinkUser } | null } }) => see(r?.data?.session?.user)).catch(() => { /* not signed in */ });
    });
    return () => { live = false; stop(); };
  }, []);
  useEffect(() => {
    if (!sb || !who) return;
    let live = true;
    // The person's name and their shop's, for the head; the screen does not wait for them.
    void Promise.resolve(sb.from('shop_members').select('display_name, shops(name)').eq('user_id', who.id).limit(1)).then((r: { data?: Array<{ display_name?: string; shops?: { name?: string } }> }) => {
      const row = r?.data?.[0];
      if (live && row) setNamed({ shop: row.shops?.name || '', name: String(row.display_name || '').trim().split(/\s+/)[0] || '' });
    }).catch(() => { /* the head keeps the kept name */ });
    return () => { live = false; };
  }, [sb, who?.id]);
  const showing = !!(sb && who);
  // The app is hidden, not closed, while the screen shows (firstpassword.css).
  useEffect(() => { document.documentElement.classList.toggle('ow-pw-open', showing); }, [showing]);
  if (!sb || !who) return null;
  return (
    <div class="ow-pw-over">
      <ChoosePassword shop={named.shop || lastShopName()} role={p.role} name={named.name}
        onSave={(password) => savePassword(sb, password).then(() => passwordSaved(p.storageKey))} onDone={() => setWho(null)} />
    </div>
  );
}

/** One call from each app's main.tsx: the screen shows itself over the app when a password is owed. */
export function mountFirstPassword(storageKey: string, role: string): void {
  // The sample day (?demo) has no sign-in: nothing is owed there.
  if (typeof document === 'undefined' || /[?&]demo(&|=|$)/.test(location.search)) return;
  const host = document.createElement('div');
  host.id = 'ow-first-password';
  document.body.appendChild(host);
  render(<Watch storageKey={storageKey} role={role} />, host);
}
