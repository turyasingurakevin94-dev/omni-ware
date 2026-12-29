/* Find a decision (Log 8): a name, an item or an order, in every day read on this phone; "Look further back" reads the month before. */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { initials, orderNo, tintFor } from '../../../core/names.ts';
import { byPerson, figuresOf, find, MIN_FIND, timeOf } from '../../../core/owner/rules.ts';
import type { Act, OwnerBooks } from '../../../core/owner/types.ts';
import { addDays, dayLabel, dayOf } from '../../../core/time.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Card, More, Pill, Round, Rows, Sec, Why } from '../parts/bits.tsx';
import { Face, Mark } from '../parts/glyph.tsx';
import { Thin } from '../parts/row.tsx';
import { Band, Empty, ShopBands } from '../parts/say.tsx';
import { Counts } from '../parts/strip.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, loadDays, now, online } from '../shell/store.ts';
import { asOfWord, Looking, useKept } from './bits.tsx';
import { lineOf, oneThing, spanWord, whoOf } from './rules.ts';

const LATEST = 6, SHOWN = 20, MANY = 10;

/** All about one thing: a card an order, its number at the head, the word leading each line. */
function OrderCard(p: { b: OwnerBooks; order: string | null; acts: Act[] }): JSX.Element {
  const why = p.acts.find((a) => a.why && !a.answered);
  return (
    <Card class="ow-u-log-order">
      {(p.order || why) && <header><span class="mono">{p.order || 'No order'}</span>{why && why.why && <Why>{why.why.words}</Why>}</header>}
      {p.acts.map((a) => { const f = figuresOf(a), w = whoOf(p.b, a); return <button type="button" key={a.id} aria-label={`${a.word}, ${w.name}, ${timeOf(a)}`} onClick={() => nav.push('log/act', { id: a.id })}><Face who={w.face} size={28} /><time class="mono">{timeOf(a)}</time><b>{a.word}</b><em class="mono">{f.was && <s>{f.was}</s>}{f.struck ? <s class="big">{f.now}</s> : <span>{f.now}</span>}</em><Mark name="chev" size={16} stroke={2.2} /></button>; })}
    </Card>
  );
}
/** The thing itself, how many decisions, and when each came: a face on the line, ringed amber where it stood out. */
function ThingCard(p: { b: OwnerBooks; title: string; acts: Act[] }): JSX.Element {
  const l = lineOf(p.acts), days = p.acts.map((a) => a.day), from = days.reduce((x, y) => (y < x ? y : x)), to = days.reduce((x, y) => (y > x ? y : x));
  return (
    <Card class="ow-u-log-thing">
      <div><Avatar initials={initials(p.title)} tint={tintFor(p.title)} size={44} class="sq" /><p><b>{p.title}</b><small class="mono">{spanWord(from, to)}</small></p><strong>{`${p.acts.length} decision${p.acts.length === 1 ? '' : 's'}`}</strong></div>
      <div class="line" aria-hidden="true">{p.acts.map((a, i) => <span key={a.id} style={{ left: `calc((100% - 24px) * ${l.at[i].toFixed(3)})` }}><Face who={whoOf(p.b, a).face} size={24} ring={a.why && !a.answered ? 'var(--amber-on-navy)' : '#FFFFFF'} /></span>)}<small class="mono">{l.from}</small><small class="mono">{l.to}</small></div>
    </Card>
  );
}

export function Search(p: { params: Params }): JSX.Element | null {
  const b = books.value, q = useKept(p.params, 'q', String(p.params.q || '')), who = useKept<string | null>(p.params, 'who', null), all = useKept(p.params, 'all', false), back = useKept<string | null>(p.params, 'from', null);
  const box = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), [why, setWhy] = useState<string | null>(null);
  useEffect(() => { if (!q.value && box.current) box.current.focus({ preventScroll: true }); }, []);
  if (!b) return null;
  const today = dayOf(now.value), text = q.value.trim(), digits = text.replace(/^#/, ''), enough = text.length >= MIN_FIND;
  const type = (v: string) => { q.value = v; who.value = null; all.value = false; };
  const seen = b.log.acts, from = [back.value || addDays(today, -6), ...seen.map((a) => a.day)].reduce((x, y) => (y < x ? y : x));
  const hits = enough ? find(seen, text).flatMap((g) => g.acts).sort((x, y) => y.at - x.at) : [], people = byPerson(b, hits), mine = who.value == null ? hits : hits.filter((a) => (a.who.role === 'auto' ? '' : whoOf(b, a).person?.id || a.who.id || a.who.name) === who.value);
  const thing = oneThing(hits), shown = all.value ? mine : mine.slice(0, SHOWN), days = [...new Set(shown.map((a) => a.day))];
  const further = async () => {
    setBusy(true); setWhy(null);
    try { const to = addDays(from, -1), f = addDays(to, -30); await loadDays(f, to); back.value = f; } catch (e) { setWhy(String((e as Error).message || e)); } finally { setBusy(false); }
  };
  const further_ = !busy && !why && <button type="button" class="ow-u-log-back" onClick={() => { void further(); }}><Mark name="calendar" size={16} />Look further back<small class="mono">{`before ${dayLabel(from).slice(4)}`}</small></button>;
  return (
    <main class="ow-u-log ow-u-log-search">
      <form onSubmit={(e) => { e.preventDefault(); if (box.current) box.current.blur(); }}>
        <Round icon="back" label="Back" onClick={() => nav.back()} />
        <label><Mark name="search" size={20} /><input ref={box} type="search" enterkeyhint="search" autocomplete="off" aria-label="Name, item or order" placeholder="Name, item or #0545" value={q.value} onInput={(e) => type((e.target as HTMLInputElement).value)} />{q.value && <button type="button" aria-label="Clear" onClick={() => { type(''); if (box.current) box.current.focus(); }}><Mark name="close" size={20} /></button>}</label>
      </form>
      {!online.value ? <Band tone="warn" title={asOfWord() || 'No signal'} sub="Kept on this phone" /> : <ShopBands />}
      {!text && seen.length > 0 && <Rows>{seen.slice(0, LATEST).map((a) => <Thin key={a.id} act={a} face />)}</Rows>}
      {text && !enough && <p class="ow-u-log-key">One more letter</p>}
      {enough && !hits.length && !busy && <Empty icon="search" title={`No decision about ${/^\d+$/.test(digits) && Number(digits) > 0 ? orderNo(Number(digits)) : text}`} sub={spanWord(from, today)} />}
      {thing && <ThingCard b={b} title={thing} acts={hits} />}
      {hits.length >= MANY && people.length > 1 && <Counts label="Who decided" items={[{ id: null, word: 'All', n: hits.length }, ...people.map((w) => ({ id: w.id, word: w.name, n: w.n }))]} on={who.value} onPick={(id) => { who.value = id; all.value = false; }} />}
      {days.map((d) => {
        const on = shown.filter((a) => a.day === d);
        return <div key={d} class="day">{(days.length > 1 || d !== today) && <Sec title={dayLabel(d)} right={on.length} />}{thing ? find(on, text).map((g) => <OrderCard key={g.acts[0].id} b={b} order={g.order} acts={g.acts} />) : <Rows>{on.map((a) => <Thin key={a.id} act={a} face />)}</Rows>}</div>;
      })}
      {mine.length > shown.length && <Rows><More n={mine.length - shown.length} on={() => { all.value = true; }} /></Rows>}
      {busy && <Looking />}
      {why && <Band tone={why === 'No signal' ? 'warn' : 'bad'} title={why === 'No signal' ? 'No signal' : 'Log didn’t open'} sub={why === 'No signal' ? 'Last 7 days on this phone' : undefined}><Pill icon="retry" onClick={() => { void further(); }}>Try again</Pill></Band>}
      {enough && further_}
    </main>
  );
}
