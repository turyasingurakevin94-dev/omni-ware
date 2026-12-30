/*
 * Suppliers (tab 2, Suppliers.dc.html phone 1): the light head "Suppliers 7 · 132 prices" with New, the
 * search (a supplier or an item they price), the chips All · To ask · Asked · Quiet, and one row per
 * supplier. A To-ask row carries the navy Ask: WhatsApp opens with that supplier's one message (2 taps).
 * A row's body opens the supplier. A search that finds nothing offers New on the row (EMPTY).
 * Ten to a page; the foot of the card turns the page (drawn only when there is more than one).
 */
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import type { SourcingBooks } from '../../../core/sourcing/types.ts';
import { Icon } from '../../../ui/icons.tsx';
import { Search } from '../../../ui/Search.tsx';
import { LoadingHead, SkeletonRows } from '../../../ui/Skeleton.tsx';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { askThem, how, askState, clearAsk } from './ask.ts';
import { AskPill, SupTile } from './parts.tsx';
import { findRows, GROUP_WORD, hm, pageOf, supplierRows, type Group, type SupRow } from './rules.ts';
import './list.css';

/** The search outlives the list, so Back from a supplier finds it as it was. */
const query = signal('');
/** The page open, kept the same way; a new filter or search starts at the first. */
const page = signal(0);
const FILTERS: (Group | null)[] = [null, 'toask', 'asked', 'quiet'];

export function Suppliers(p: { params: Record<string, unknown> }): JSX.Element {
  const top = useRef<HTMLElement>(null);
  const b = books.value;
  if (!b) return <main class="ow-s-sups"><LoadingHead text="Getting your suppliers" /><SkeletonRows rows={5} /></main>;
  const t = now.value, q = query.value;
  const filter = (FILTERS.includes(p.params.filter as Group) ? p.params.filter : null) as Group | null;
  const all = supplierRows(b, t), found = findRows(all, b, q);
  const rows = q.trim() ? found : found.filter((r) => !filter || r.group === filter);
  const pg = pageOf(rows, page.value);
  const none = q.trim().length > 0 && found.length === 0;
  const setFilter = (f: Group | null) => { page.value = 0; nav.replace('suppliers', f ? { filter: f } : {}); };
  const turn = (n: number) => { page.value = n; top.current?.scrollIntoView({ block: 'start' }); };

  return (
    <main class="ow-s-sups" ref={top}>
      <header class="ow-s-sups-head">
        <span class="ow-s-sups-title">
          <span><h1>Suppliers</h1><b class="mono">{b.suppliers.length}</b></span>
          <span class="mono">{`${b.prices.length} prices`}</span>
        </span>
        <NewButton words="" />
      </header>
      <div class="ow-s-sups-body">
        <Search tone="light" class={cx('ow-s-sups-q', none && 'none')} placeholder="Supplier or item" label="Find a supplier or an item they sell"
          value={q} onInput={(v) => { query.value = v; page.value = 0; }} />
        {!q.trim() && (
          <div class="ow-s-sups-chips" role="group" aria-label="Show">
            {FILTERS.map((f) => {
              const n = f ? all.filter((r) => r.group === f).length : 0, on = filter === f;
              return (
                <button key={f || 'all'} type="button" class={cx('ow-s-sups-chip', on && 'on')} aria-pressed={on} onClick={() => setFilter(f)}>
                  {f ? GROUP_WORD[f] : 'All'}{f && <b class="mono">{n}</b>}
                </button>
              );
            })}
          </div>
        )}
        {none ? (
          <div class="ow-s-sups-none">
            <span>{`No supplier called “${q.trim()}”`}</span>
            <NewButton words={q.trim()} />
          </div>
        ) : rows.length === 0 ? (
          <div class="ow-s-sups-empty"><Icon name="check" size={22} stroke={2.4} />{filter === 'toask' ? 'Nobody to ask now' : filter === 'asked' ? 'Nobody waits on a reply' : 'Nobody here'}</div>
        ) : (
          <div class="ow-s-sups-card">
            {pg.rows.map((r) => <Row key={r.s.id} b={b} r={r} now={t} />)}
            {pg.pages > 1 && (
              <nav class="ow-s-sups-pages" aria-label="Pages">
                <button type="button" aria-label="Page before" disabled={pg.page === 0} onClick={() => turn(pg.page - 1)}><Icon name="back" size={20} stroke={2.4} /></button>
                <span class="mono" aria-live="polite">{`${pg.from}–${pg.to} of ${rows.length}`}</span>
                <button type="button" aria-label="Next page" disabled={pg.page === pg.pages - 1} onClick={() => turn(pg.page + 1)}><Icon name="chevron-right" size={20} stroke={2.4} /></button>
              </nav>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

function NewButton(p: { words: string }): JSX.Element {
  return (
    <button type="button" class="ow-s-sups-new" aria-label="New supplier" onClick={() => nav.push('suppliers/new', p.words ? { words: p.words } : {})}>
      <Icon name="plus" size={15} stroke={2.4} />New
    </button>
  );
}

function Row(p: { b: SourcingBooks; r: SupRow; now: number }): JSX.Element {
  const { r } = p, s = r.s;
  const st = askState(s.id, r.askedAt);
  const ask = () => { clearAsk(s.id); askThem(p.b, p.now, s.id); };
  // The row holds its place while it asks: its second line says how it went.
  const line = !st ? r.line : st.state === 'sending' ? null : st.state === 'asked' ? `${r.prices} prices · Asked · ${hm(st.at)}` : st.state === 'error' ? st.why : r.line;
  const what = r.more && r.group === 'toask' ? r.more.replace(/ \+\d+$/, '') : '';
  return (
    <div class="ow-s-sups-row">
      <button type="button" class="ow-s-sups-main" aria-label={`Open ${s.name}`} onClick={() => nav.push('suppliers/one', { id: s.id })}>
        {r.twinOf ? <SupTile name={s.name} icon="copy" />
          : !st || st.state === 'sending' ? <SupTile name={s.name} />
          : <SupTile name={s.name} icon={st.state === 'asked' ? 'clock' : st.state === 'kept' ? 'offline' : 'message'} tone={st.state === 'asked' ? 'done' : 'warn'} />}
        <span class="ow-s-sups-t">
          <span class="ow-s-sups-n">{s.name}</span>
          <span class="ow-s-sups-l">{line == null ? <b class="sending">Sending…</b> : <span class="mono">{line}</span>}</span>
          {st && st.state === 'kept' ? <span class="ow-s-sups-l"><span class="ow-s-sup-kept">Not sent yet · Kept on this phone</span></span>
            : r.more && (!st || st.state === 'error') && <span class="ow-s-sups-l"><span class={cx('mono', r.group === 'toask' && 'ink')}>{r.more}</span></span>}
        </span>
      </button>
      {r.group === 'toask' && (!st || st.state === 'sending' || st.state === 'error') ? (
        st && st.state === 'error'
          ? <AskPill word="Try again" label={`Try again: ask ${s.name} ${how(p.b, s.id)}`} on={ask} />
          : <AskPill word="Ask" label={`Ask ${s.name}${what ? ` for ${what}` : ''} ${how(p.b, s.id)}`} state={st ? 'sending' : 'idle'} on={ask} />
      ) : <span class="ow-s-sups-chev" aria-hidden="true"><Icon name="chevron-right" size={18} stroke={2} /></span>}
    </div>
  );
}
