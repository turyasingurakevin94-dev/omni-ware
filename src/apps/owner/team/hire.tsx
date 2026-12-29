/*
 * Hire (Team 4): a name, a phone, a role; pay is filled in from someone in the same role. One button: they are in the team,
 * their link is made, and WhatsApp opens with it. With no signal they are kept on this phone, and the link waits on their
 * own page.
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { firstWord } from '../../../core/names.ts';
import { scopeOf } from '../../../core/owner/ops.ts';
import { personOf, staffOf, wages } from '../../../core/owner/rules.ts';
import type { HireRole, OwnerBooks, Person, Say } from '../../../core/owner/types.ts';
import { tells } from '../../../core/owner/words.ts';
import { Card, WasNow, Wide } from '../parts/bits.tsx';
import { Face, Mark } from '../parts/glyph.tsx';
import { Strip } from '../parts/hero.tsx';
import { Field } from '../parts/rule.tsx';
import { Band, Tell } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { again, books, drop, online, saidOn, say, useClaim } from '../shell/store.ts';
import { Ok, RoleTiles } from './bits.tsx';
import { appWord, holdWindow, message, OpenAgain, useLink, type Held } from './link.tsx';
import { FigureInput } from './pay.tsx';
import { inTeam, mil, missing, sameAs, type HireForm } from './rules.ts';

const Bubble = (p: { first: string; app: string }): JSX.Element => <div class="bubble"><p>{message(p.first, p.app)} <u>Your link</u></p></div>;

export function Hire(_p: { params: Params }): JSX.Element | null {
  const b = books.value, [f, setF] = useState<HireForm>({ name: '', phone: '', role: null, pay: 0 }), [like, setLike] = useState(''), [sent, setSent] = useState(''), [hired, setHired] = useState('');
  const win = useRef<Held>(null), link = useLink(), x = sent ? saidOn(sent) : null;
  useClaim(sent || null);
  // Hired: the server has them, so nothing of it is waiting here and they are in the books it sent back.
  const there = b && sent && !x && !hired ? inTeam(b, f.phone) : null;
  useEffect(() => {
    if (x && x.state === 'refused' && win.current) { win.current.close(); win.current = null; }
    if (x && x.state === 'kept') { if (win.current) win.current.close(); nav.back(); }
    if (there) { setHired(there.id); link.send(there, win.current); win.current = null; }
  }, [x?.state, there?.id]);
  if (!b) return null;
  const done = hired ? personOf(b, hired) : null;
  if (done) return <Hired b={b} who={done} link={link} />;

  const set = (v: Partial<HireForm>) => { if (x && x.state === 'refused') void drop(x.key); setF({ ...f, ...v }); };
  const first = firstWord(f.name) || 'They', peers = f.role ? sameAs(b, f.role) : [], need = missing(b, f), busy = !!sent && !(x && x.state === 'refused');
  const s: Say = { do: 'savePerson', person: { name: f.name.trim(), phone: f.phone.trim(), role: f.role || undefined, pay: f.pay || null } };
  const role = (r: HireRole) => { const l = sameAs(b, r)[0]; setLike(l ? l.id : ''); set({ role: r, pay: l ? l.pay as number : 0 }); };
  const go = () => { win.current = holdWindow(); if (x) { void again(x.key); return; } setSent(scopeOf(s)); say(s, 'Hired'); };
  const now = wages(b) - (busy ? f.pay : 0), app = f.role ? appWord({ role: f.role }) : '';
  return (
    <main class="ow-u-team-hire">
      <Strip title="Hire" />
      <Field icon="person" label="Name" value={f.name} onInput={(name) => set({ name })} />
      <Field icon="mobile" label="Phone" type="tel" inputMode="tel" value={f.phone} onInput={(phone) => set({ phone })} />
      <h2>Role</h2>
      <RoleTiles on={f.role} onPick={role} />
      {f.role && <>
        <Card class="payhire">
          <label><span class="own-tile"><Mark name="coins" size={17} /></span><span><small>Pay a month</small><FigureInput label="Pay a month" value={f.pay ? String(f.pay) : ''} onInput={(v) => { setLike(''); set({ pay: Number(v) }); }} /></span></label>
          {peers.length > 0 && <div><small>Same as</small>{peers.map((p) => <button type="button" key={p.id} aria-pressed={p.id === like} onClick={() => { setLike(p.id); set({ pay: p.pay as number }); }}><Face who={p} size={24} /><b>{p.first}</b><span class="mono">{mil(p.pay as number)}</span></button>)}</div>}
        </Card>
        <div class="gets"><h2>{`${first} gets`}</h2><Tell tells={{ who: [first], words: `${app} link`, how: 'bell' }} /></div>
        <Bubble first={first} app={app} />
      </>}
      <footer>
        {f.role && <><div class="wages"><span>Wages</span><WasNow was={money(now)} now={money(now + f.pay)} size={15} /></div>
          <Tell tells={{ ...tells(b, s), words: `${staffOf(b).length + (busy && x ? 0 : 1)} people` }} /></>}
        {x && x.state === 'refused' && <Band tone="bad" title="Not saved" sub={x.why} />}
        <Wide green={online.value} icon={online.value && !need ? 'whatsapp' : undefined} off={!!need && !busy} busy={busy} onClick={go}>{busy ? 'Making the link' : need || (x ? 'Try again' : online.value ? 'Send link' : `Hire ${first}`)}</Wide>
      </footer>
    </main>
  );
}

/** They are in the team, whatever the link does: nothing here hires them again. */
function Hired(p: { b: OwnerBooks; who: Person; link: ReturnType<typeof useLink> }): JSX.Element {
  const { b, who, link } = p, sent = link.state === 'open', making = link.state === 'making' || link.state === 'idle', app = appWord(who);
  return (
    <main class="ow-u-team-hire">
      <Strip title="Hire" />
      <Card class="hired"><Face who={who} size={44} /><span><b>{who.name}</b><Tell tells={{ ...tells(b, { do: 'savePerson', person: { name: who.name } }), words: `${staffOf(b).length} people` }} done /></span></Card>
      <Bubble first={who.first} app={app} />
      {sent && <Ok icon="person" title="Link sent"><Tell tells={{ who: [who.first], words: `${app} link`, how: 'bell' }} done /></Ok>}
      {sent && <p class="again">WhatsApp did not open?<OpenAgain href={link.href} /></p>}
      {link.state === 'bad' && <Band tone="bad" title="Link not sent" sub={link.why} />}
      <footer>
        {sent ? <Wide onClick={() => nav.back()}>Done</Wide> : <Wide green icon="whatsapp" busy={making} onClick={() => link.send(who, holdWindow())}>{making ? 'Making the link' : 'Send link'}</Wide>}
      </footer>
    </main>
  );
}
