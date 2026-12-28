/*
 * Wages (Bills p3, 12:20): a month's wages against the Bank, and who was off. A day, a person, what the day pays
 * (full pay is on already), Save.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { handOn } from '../../../core/accounts/hand.ts';
import type { AccountsBooks, DayPay, Wage } from '../../../core/accounts/types.ts';
import { dayPays, thisMonth, wageMonth, wageMonths, wageOf } from '../../../core/accounts/wages.ts';
import { firstWord } from '../../../core/names.ts';
import { dayLabel, dayOf, monthName, weekday } from '../../../core/time.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Button } from '../../../ui/Button.tsx';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { Mark } from '../parts/glyph.tsx';
import { Loading } from '../shell/Gate.tsx';
import { nav } from '../shell/nav.ts';
import { books, discard, held, now, tap, waitingFor } from '../shell/store.ts';
import { Say, useHere } from '../parts/say.tsx';
import { Clear, Foot } from './parts.tsx';
import { monthShort, offDays, offWord } from './rules.ts';

interface Sent { person: string; day: string; pay: DayPay }

function Page(p: { b: AccountsBooks; month: string; person: string }): JSX.Element {
  const { b } = p, today = dayOf(now.value), months = [...new Set([...wageMonths(b), thisMonth(today)])].sort().slice(-3);
  const [month, setMonth] = useState(months.includes(p.month) ? p.month : thisMonth(today));
  const [picked, setDay] = useState<string | null>(null), [person, setPerson] = useState(p.person);
  const [pay, setPay] = useState<DayPay | null>(null), [sent, setSent] = useState<Sent | null>(null), [why, setWhy] = useState(''), here = useHere();
  const bank = handOn(b, today).split.bank, m = wageMonth(b, month, bank), days = offDays(month, today), day = picked && days.includes(picked) ? picked : days[days.length - 1];
  const who = m.people.find((w) => w.personId === person && w.paidAt == null) || null;
  const offOn = (w: Wage) => w.off.find((d) => d.day === day);
  const wait = waitingFor('dayOff', (a) => a[1] === day && m.people.some((w) => w.personId === a[0]));
  // The tap's 10 s are over, nothing waits on this phone, and the day is not in the books: it was refused.
  const back = sent && !held.value && !waitingFor('dayOff', (a) => a[0] === sent.person && a[1] === sent.day) && !m.people.some((w) => w.personId === sent.person && w.off.some((d) => d.day === sent.day && d.pay === sent.pay)) ? sent : null;
  const choice = pay || (who && offOn(who)?.pay) || 'full', showDock = m.people.length > 0 && !m.paid && days.length > 0 && !(held.value && !who);
  const pick = (w: Wage) => { setPerson(person === w.personId ? '' : w.personId); setPay(null); setSent(null); };
  const save = (x: Sent) => {
    const w = m.people.find((y) => y.personId === x.person);
    if (!w) return;
    setPerson(''); setPay(null); setSent(x);
    tap(offWord(w.name, x.day), 'dayOff', [x.person, x.day, x.pay], () => { setSent(null); setPerson(x.person); setPay(x.pay); }, (w) => { setWhy(w); return here.current; });
  };
  const keptOff = (w: Wage) => !!waitingFor('dayOff', (a) => a[0] === w.personId && a[1] === day);
  const last = sent ? m.people.find((w) => w.personId === sent.person) : null;

  return (
    <main class={'ow-a-bills-wages' + (showDock ? ' dock' : '')}>
      <header class="ow-a-bills-hero wages">
        <div class="top">
          <div class="months" role="group" aria-label="Month">
            {months.map((x) => {
              const on = x === month, paid = !on && wageMonth(b, x, bank).paid;
              return <button key={x} type="button" aria-pressed={on} class={on ? 'on' : ''} onClick={() => { setMonth(x); setDay(null); setPerson(''); }}>{paid && <Mark name="check" size={15} stroke={3} />}{on ? monthName(`${x}-01`) : `${monthShort(x)}${paid ? ' · Paid' : ''}`}</button>;
            })}
          </div>
          <button type="button" class="ow-a-bills-round navy" aria-label="Close" onClick={() => nav.back()}><Mark name="close" size={20} /></button>
        </div>
        <div class="sum"><div class="ow-a-bills-sum"><h1 class="ow-a-bills-over">Wages · {m.people.length} {m.people.length === 1 ? 'person' : 'people'}</h1><strong class="mono">{fig(m.total)}</strong></div>{m.due && <span>{m.paid ? 'Paid' : dayLabel(m.due)}</span>}</div>
        {m.left > 0 && (
          <>
            <span class="bar" aria-hidden="true"><i style={{ flexGrow: Math.min(bank, m.left) }} />{m.short > 0 && <b style={{ flexGrow: m.short }} />}</span>
            <div class="ow-a-bills-bank"><span>Bank</span><b class="mono">{fig(bank)}</b>{m.short > 0 && <em><b class="mono">{fig(m.short)}</b> short</em>}</div>
          </>
        )}
      </header>
      <div class="ow-a-bills-body wages">
        {!m.people.length && <Clear icon="customers" title="Nobody is on wages yet" sub={`${firstWord(b.members.find((x) => x.role === 'owner')?.name || 'The owner')} sets each person’s pay`} />}
        {m.people.length > 0 && (
          <>
            {!m.paid && <h2>Who was off?</h2>}
            {!m.paid && <div class="days" role="group" aria-label="Day">{days.map((d) => <button key={d} type="button" aria-pressed={d === day} class={d === day ? 'on' : ''} onClick={() => { setDay(d); setPay(null); }}><span>{weekday(d)}</span><b class="mono">{Number(d.slice(8))}</b></button>)}</div>}
            <div class="people">
              {m.people.map((w) => {
                const on = person === w.personId || !!(last && last.personId === w.personId && sent && sent.day === day && (held.value || back)), off = on || !!offOn(w) || keptOff(w);
                return (
                  <button key={w.personId} type="button" aria-pressed={on} aria-label={`${w.name}, off`} disabled={w.paidAt != null} class={cx(off && 'off', on && 'on')} onClick={() => pick(w)}>
                    <span>{off ? <i>Off</i> : <Avatar initials={w.initials} tint={w.tint} size={28} font={12} />}<b>{firstWord(w.name)}</b></span><strong class="mono">{fig(wageOf(w))}</strong>
                  </button>
                );
              })}
            </div>
            {wait && wait.state !== 'refused' && <Say title="Not sent yet" sub="Kept on this phone" undo={() => { setSent(null); void discard(wait.id); }} />}
          </>
        )}
      </div>
      {showDock && (
        <Foot>
          {who ? (
            <>
              <div class="ow-a-bills-off"><Avatar initials={who.initials} tint={who.tint} size={28} font={12} /><b>{offWord(who.name, day)}</b><span>{monthName(`${month}-01`)}</span></div>
              <div class="ow-a-bills-pays" role="radiogroup" aria-label="That day’s pay">{dayPays(who, day).map((x) => <button key={x.pay} type="button" role="radio" aria-checked={x.pay === choice} class={x.pay === choice ? 'on' : ''} onClick={() => setPay(x.pay)}><span>{x.word}</span><b class="mono">{fig(x.wage)}</b></button>)}</div>
              <Button kind="white" icon="check" onClick={() => save({ person: who.personId, day, pay: choice })}>Save</Button>
            </>
          ) : back ? <><Say bad title="Not saved" sub={why || `${last ? firstWord(last.name) : 'The person'} is still picked`} /><Button kind="white" icon="retry" onClick={() => save(back)}>Try again</Button></>
            : <Button kind="white" state="disabled">Tap who was off</Button>}
        </Foot>
      )}
    </main>
  );
}

export function Wages(p: { params: Record<string, unknown> }): JSX.Element {
  const b = books.value;
  return b ? <Page b={b} month={String(p.params.month || '')} person={String(p.params.person || '')} /> : <Loading />;
}
