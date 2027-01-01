/*
 * One customer, one page (route `money/customer` { customer }; board OneCustomer): what they owe
 * against their limit and how old it is; D-32 "Credit asked" in place while it waits (one tap, Undo
 * 10); their bills, oldest first; their promises as dots; Limit · Change (D-25); Details · Call ·
 * Change; Look alike · Open (D-26); Old books · Open (D-27). The dock, while they owe: Nudge (D-30,
 * Undo 10) · Promise (D-28). What this phone keeps for signal says "Waits". It was two pages, each
 * hiding half behind "OWES ›" (LINEUP Ma-28).
 */
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { daysApart, dayLabel, dayOf } from '../../../core/time.ts';
import { money } from '../../../core/money.ts';
import { firstWord } from '../../../core/names.ts';
import { noDate, oldestDays } from '../../../core/manager/credit.ts';
import { isHeld, promiseTally } from '../../../core/manager/money.ts';
import type { LimitAsk } from '../../../core/manager/types.ts';
import { ANSWER, JOB } from '../../../core/manager/words.ts';
import { Icon } from '../../../ui/icons.tsx';
import { SectionHead } from '../../../ui/SectionHead.tsx';
import type { Params } from '../../../ui/stack.ts';
import { nav } from '../shell/nav.ts';
import { books, kept, now, waiting } from '../shell/store.ts';
import { Asked, Dots, Rec } from './cust-parts.tsx';
import { nudge, sellerOf } from './Money.tsx';
import { CustHead, ErrStrip, HeldStrip, MoneyDock, oweWord, PageDock, sellersOf, Waits, waitsRows } from './parts.tsx';
import { useInPlace } from '../orders/useAnswer.ts';
import './debtor.css';
import './jobs.css';

/** Customers whose old books were taken on this phone just now: the card shows "0 left" (Added2 Old books · done). */
export const booksDone = signal<string[]>([]);

const sinceWord = (day: string) => dayLabel(day).split(' ').slice(1).join(' ');

export function Customer(p: { params: Params }): JSX.Element | null {
  const spot = useInPlace(), poke = useInPlace();
  const b = books.value;
  if (!b) return null;
  const c = b.customers.find((x) => x.id === p.params.customer);
  if (!c) return <main class="mg-mo-page"><div class="mg-mo-body"><div class="mg-mo-none">Not in the books any more</div><button type="button" class="mg-mo-pill" onClick={() => nav.back()}>Back to Money</button></div></main>;
  const today = dayOf(now.value), days = oldestDays(c, today);
  const ask = waiting.value.find((a): a is LimitAsk => a.kind === 'limit' && a.customerId === c.id) || null;
  const twin = c.lookAlike ? b.customers.find((x) => x.id === c.lookAlike!.id) || null : null;
  const share = c.limit ? Math.max(0, c.owes) / c.limit : 0;
  const hold = b.shop.holdDays, seller = sellerOf(b, c), me = firstWord(b.me.name), tally = promiseTally(c), open = c.bills.filter((x) => x.left > 0);
  const gap = open.reduce((s, x) => s + x.left, 0) - Math.max(0, c.owes);
  const merge = (keep: string) => twin && nav.push('money/merge', { keep, drop: keep === c.id ? twin.id : c.id });
  return (
    <main class="mg-mo-page">
      <CustHead c={c} people={sellersOf(b, c)}>
        <div class="mg-mo-dhead">
<span class="mg-mo-eye">{oweWord(c.owes).toUpperCase()}{isHeld(days, hold) && <span class="mg-mo-chip held">Held</span>}</span>
          <span class="mg-mo-big mono"><small>UGX</small> {money(Math.abs(c.owes))}</span>
          {c.limit ? <div class="mg-mo-cbar" aria-hidden="true"><i style={{ width: `${Math.min(100, share * 100)}%` }} /></div> : null}
          <span class="mg-mo-soft">{c.limit ? <><b>{`${Math.round(share * 100)}%`}</b> of the <b>{money(c.limit)}</b> limit</> : c.owes > 0 ? ANSWER.cashOnly : null}
            {c.owes > 0 && <>{noDate(c) ? ' · no date' : days > 0 ? <> · oldest <b>{`${days} d`}</b></> : ''} · held at <b>{`${hold} d`}</b></>}</span>
        </div>
      </CustHead>
      <div class="mg-mo-body">
        <Waits rows={waitsRows(b, kept.value, c.id)} />
        {/* The answer stays where the ask was while its 10 s run (the board's success in place), never a toast over it. */}
        {spot.st === 'held' || spot.st === 'sending'
          ? <div class="mg-mo-card"><HeldStrip word={spot.label} sub={sellersOf(b, c)[0] ? `${firstWord(sellersOf(b, c)[0].name)} sees it` : ''} /></div>
          : spot.st === 'error'
            ? <ErrStrip word={spot.label} why="Not sent" retry={spot.retry} />
            : ask && <Asked a={ask} c={c} spot={spot} />}
        {open.length > 0 && <SectionHead title="Bills" meta={String(open.length)} />}
        {open.length > 0 && (
          <div class="mg-mo-list">
            {open.map((x, i) => (
              <div class="mg-mo-bill" key={`${x.orderId}-${x.day}`}>
                <span class="i"><Icon name="receipt" size={18} stroke={2} /></span>
                <span class="n"><b class="mono">{x.undated ? 'No date' : dayLabel(x.day)}</b><span class="mono">{x.undated ? 'old books' : `${x.orderId === 0 ? 'old books' : i === 0 ? 'oldest bill' : 'bill'} · ${daysApart(x.day, today)} d`}</span></span>
                <b class="mono f">{money(x.left)}</b>
              </div>
            ))}
          </div>
        )}
        {c.promises.length > 0 && (
          <>
            <div class="mg-mo-sec2">
              <h2>Promises</h2>
              <span>{tally.kept > 0 && <span class="mg-mo-chip good">{`${tally.kept} kept`}</span>}{tally.broken > 0 && <span class="mg-mo-chip bad">{`${tally.broken} broken`}</span>}</span>
            </div>
            <div class="mg-mo-card mg-mo-dots"><Dots ps={c.promises} today={today} /></div>
          </>
        )}
        {gap > 0 && (
          <div class="mg-mo-gap" role="note"><Icon name="warning" size={16} stroke={2.2} />
            <span><b>{'Doesn\'t add up'}</b>{` · the bills say ${money(gap)} more. Accounts checks it.`}</span></div>
        )}
        <div class="mg-mo-card mg-mo-lnow">
          <span class="n"><span>Limit</span><b class="mono">{c.limit ? `${money(c.limit)} · ${c.termsDays || 0} days` : ANSWER.cashOnly}</b></span>
          <button type="button" class="mg-mo-pill" aria-label={`Change the limit for ${c.name}`} onClick={() => nav.push('money/limit', { customer: c.id })}>Change</button>
        </div>
        <div class="mg-mo-card mg-mo-det">
          <span class="n"><span>{JOB.details}{c.place ? ` · ${c.place}` : ''}</span><b class="mono">{c.phone || '—'}</b></span>
          {c.phone && <a class="mg-mo-callr" href={`tel:${c.phone.replace(/\s/g, '')}`} aria-label={`Call ${c.name}`}><Icon name="phone" size={18} stroke={2} /></a>}
          <button type="button" class="mg-mo-pill" aria-label={`Change ${c.name}'s name, phone or area`} onClick={() => nav.push('money/details', { customer: c.id })}>{JOB.change}</button>
        </div>
        {twin && (
          <div class="mg-mo-card mg-mo-alike">
            <div class="mg-mo-alike-h">
              <Icon name="link" size={20} stroke={2} /><b>Look alike</b>
              <span class="mg-mo-chip warn">{c.lookAlike!.why === 'phone' ? 'Same phone' : 'Same name'}</span>
              <button type="button" class="mg-mo-pill" aria-label={`Open: merge ${twin.name} into ${c.name} (a slide)`} onClick={() => merge(c.id)}><Icon name="chevron-right" size={16} stroke={2.2} />Open</button>
            </div>
            <div class="mg-mo-pair"><Rec c={c} on open={() => merge(c.id)} /><Rec c={twin} on={false} open={() => merge(twin.id)} /></div>
          </div>
        )}
        {c.oldBooks ? (
          <div class="mg-mo-card mg-mo-old">
            <span class="i"><Icon name="note" size={18} stroke={2} /></span>
            <span class="n"><b>Old books</b><span class="mono">{`since ${sinceWord(c.oldBooks.since)}`}</span></span>
            <b class="mono f">{money(c.oldBooks.amount)}</b>
            <button type="button" class="mg-mo-pill" aria-label={`Open: opening balance ${money(c.oldBooks.amount)} (a slide)`} onClick={() => nav.push('money/opening', { customer: c.id })}><Icon name="chevron-right" size={16} stroke={2.2} />Open</button>
          </div>
        ) : null}
      </div>
      {c.owes > 0 && (
        <PageDock>
          {poke.st === 'held' || poke.st === 'sending'
            ? <MoneyDock strip={<HeldStrip word={poke.label} sub={seller ? `${firstWord(seller.name)} sees it` : ''} />} />
            : poke.st === 'error'
              ? <MoneyDock strip={<ErrStrip word={poke.label} why="Not sent" retry={poke.retry} />} />
              : <MoneyDock row told={seller ? [seller] : []} word={seller ? `${me} nudged you` : undefined}
                  tap={seller ? { label: `Nudge ${firstWord(seller.name)}`, dot: seller, on: () => nudge(b, c, days, poke) } : undefined}
                  second={{ label: 'Promise', icon: 'calendar', on: () => nav.push('money/promise', { customer: c.id }) }} />}
        </PageDock>
      )}
    </main>
  );
}
