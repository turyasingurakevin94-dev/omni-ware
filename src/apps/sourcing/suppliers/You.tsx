/*
 * You (Suppliers.dc.html phone 4): the navy hero with Moses's name and his shop, and the one figure he sets,
 * Prices a day (− / +, one tap; sent once the figure settles: one owner's-log line, handover D6). Then
 * At a glance (Listed this week · Today's prices · Suppliers), Clean-up (opens its page, today/clean), My name in messages (the first line of
 * every WhatsApp message), Who does what (Ruth sets the markup, Denis buys, Esther pays), Sign out.
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { firstWord } from '../../../core/names.ts';
import { message, share } from '../../../core/sourcing/prices.ts';
import { listedThisWeek } from '../../../core/sourcing/rules.ts';
import type { Member } from '../../../core/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { WORD } from '../../../core/sourcing/rules.ts';
import { SectionHead } from '../../../ui/SectionHead.tsx';
import { toast } from '../../../ui/toast.tsx';
import { nav } from '../shell/nav.ts';
import { act, books, now, session, signOut } from '../shell/store.ts';
import { Fold } from '../today/Row.tsx';
import { tidyCount } from '../today/Clean.tsx';
import './you.css';

/** How long − / + wait for the next tap before the figure is sent (one log line per change). */
const SETTLE_MS = 1200;

const JOB: Partial<Record<Member['role'], [string, string]>> = {
  sourcing: ['Supplier prices', 'New items'],
  manager: ['Selling prices', 'Markups'],
  buyer: ['Buys', 'from suppliers'],
  accounts: ['Pays', 'suppliers'],
};

export function You(): JSX.Element | null {
  const b = books.value, ses = session.value;
  const [n, setN] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Leaving before the figure settles sends it at once (it was lost).
  const due = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); if (due.current != null) void act('setPerDay', due.current).catch(() => undefined); }, []);
  if (!b) return null;
  const t = now.value, sh = share(b, t), perDay = n ?? b.perDay;
  const shop = ses ? ses.shopName : '';

  const step = (d: number) => {
    const next = Math.max(1, Math.min(100, perDay + d));
    if (next === perDay) return;
    setN(next); due.current = next === b.perDay ? null : next;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null; due.current = null;
      if (next === b.perDay) { setN(null); return; }
      setBusy(true);
      act('setPerDay', next)
        .then((r) => { toast.show(r.kept ? 'Not sent yet · Kept on this phone' : `Prices a day · ${next}`, r.kept ? { kind: 'warn' } : undefined); })
        .catch(() => undefined)
        .finally(() => { setBusy(false); setN(null); });
    }, SETTLE_MS);
  };

  // The first line of every message: "Hello, this is Moses from Mukasa Hardware."
  const hello = message({ id: '', name: '', phone: '', place: '', whatsapp: true }, [], [], b.me.name, shop).split('\n')[0];
  const m = /^Hello, this is (.+?) from (.+)\.$/.exec(hello);
  const people = (['sourcing', 'manager', 'buyer', 'accounts'] as Member['role'][])
    .map((role) => (role === 'sourcing' ? b.me : b.team.find((x) => x.role === role)) || null)
    .filter((x): x is Member => !!x);
  const done = sh.done >= sh.perDay;

  return (
    <main class="ow-s-you">
      <header class="ow-s-you-hero">
        <div class="ow-s-you-top">
          <button type="button" class="ow-s-you-round" aria-label="Back" onClick={() => nav.back()}><Icon name="back" size={20} stroke={2} /></button>
          <span class="ow-s-you-name"><h1>{b.me.name}</h1><span>{`Sourcing · ${shop}`}</span></span>
        </div>
        <div class="ow-s-you-per">
          <span class="k">Prices a day</span>
          <span class="v">
            <b class="mono" aria-live="polite">{perDay}</b>
            {busy && <span class="saving">Sending…</span>}
            <span class="sp" />
            <button type="button" class="ow-s-you-round" aria-label="One fewer a day" disabled={perDay <= 1} onClick={() => step(-1)}><Icon name="minus" size={20} stroke={2.2} /></button>
            <button type="button" class="ow-s-you-round" aria-label="One more a day" disabled={perDay >= 100} onClick={() => step(1)}><Icon name="plus" size={20} stroke={2.2} /></button>
          </span>
        </div>
      </header>

      <div class="ow-s-you-body">
        <SectionHead title="At a glance" />
        <div class="ow-s-you-tiles">
          <div><b class="mono">{listedThisWeek(b, t).length}</b><span>Listed this week</span></div>
          <div><b class={'mono' + (done ? ' good' : '')}>{`${sh.done}/${sh.perDay}`}</b><span>Today’s prices</span></div>
          <div><b class="mono">{b.suppliers.length}</b><span>Suppliers</span></div>
        </div>
        <Fold wide title={WORD.cleanUp} n={tidyCount(b, t)} on={() => nav.push('today/clean')} />

        <SectionHead title="My name in messages" />
        <div class="ow-s-you-msg">
          <div class="bubble">{m ? <>Hello, this is <b>{m[1]}</b> from <b>{m[2]}</b>.</> : hello}</div>
        </div>

        <SectionHead title="Who does what" />
        <div class="ow-s-you-who" aria-label={people.map((x) => `${x.id === b.me.id ? 'You' : firstWord(x.name)}: ${(JOB[x.role] || []).join(' ')}`).join(', ')}>
          {people.map((x) => {
            const me = x.id === b.me.id, job = JOB[x.role] || ['', ''];
            return (
              <div key={x.id}>
                <Avatar initials={x.initials} tint={x.tint} size={40} onNavy={me} ring={me ? '0 0 0 2px #fff, 0 0 0 4px #16203C' : 'inset 0 0 0 1px rgba(28,34,51,.12)'}
                  style={me ? { background: '#16203C', color: '#FFFFFF' } : undefined} />
                <span><b>{me ? 'You' : firstWord(x.name)}</b><span>{job[0]}<br />{job[1]}</span></span>
              </div>
            );
          })}
        </div>
        <button type="button" class="ow-s-you-out" onClick={() => { void signOut(); }}><Icon name="sign-out" size={18} stroke={2} />Sign out</button>
      </div>
    </main>
  );
}
