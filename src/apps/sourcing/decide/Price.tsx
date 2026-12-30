/*
 * The price sheet (route `decide/price`, { supplier, ask? }; boards Pipeline p2 "Price · Owino", Prices p3
 * "Kiseka's prices"): what one supplier answered on WhatsApp, typed in. Each ask they owe: their price, size by
 * size, each saying what it is for ("For 1 Ctn of 24 Pcs"), the same rows as Seen at a shop (src/ui/SizeRows.tsx;
 * Kevin, 30 Dec 2026: a price is not known before its size and its packing). The sizes the ask came with are
 * listed; one left empty is a size they do not have; a size the ask did not have is typed here. Each of their
 * prices due today: Same or New price (a moved figure says Price up / down, and Price up tells Ruth). One Save.
 *
 *   Save, a price for a client-waits ask   → Found · handed to Denis (decide/end kind handed)
 *   Save that makes today's prices 6 of 6  → Done for today (decide/end kind prices)
 *   else                                    → back, "Found · 09:40" (or "Saved · 10:06") with a 10 s Undo
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { counted, firstWord } from '../../../core/names.ts';
import { ageDays, dueFor, moved, share } from '../../../core/sourcing/prices.ts';
import type { PriceCheck, PriceIn } from '../../../core/sourcing/source.ts';
import { oneWord, unitList } from '../../../core/sourcing/packing.ts';
import { leadAsker } from '../../../core/sourcing/rules.ts';
import type { Ask, PriceRow } from '../../../core/sourcing/types.ts';
import { Button } from '../../../ui/Button.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import type { Params } from '../../../ui/stack.ts';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { act, books, now, tap } from '../shell/store.ts';
import { Missing } from './Ask.tsx';
import { AskRow } from '../parts/AskRow.tsx';
import { backThen } from '../parts/back.ts';
import { FromChip, Sees } from '../parts/marks.tsx';
import { rowsNeed, SizeRows, sizesSeen, type Seen, type SizeRow } from '../../../ui/SizeRows.tsx';
import { Against } from './Against.tsx';
import { AskOrHave, Foot, Head, Seg, Sheet } from './parts.tsx';
import { takesAsks } from '../../../core/sourcing/said.ts';
import { hm, initialsOf, knownPacking, managerName, owed } from './rules.ts';

/** `no`: they do not have it. */
interface Typed { open: boolean; rows: SizeRow[]; active: number; no: boolean }
interface Check { mode: 'same' | 'new'; text: string }
const num = (s: string): number => Number(s.replace(/\D/g, '')) || 0;
const digits = (s: string): string => { const n = num(s); return n ? fig(n) : ''; };

export function PriceSheet(p: { params: Params }): JSX.Element | null {
  const b = books.value, t = now.value;
  const s = b ? b.suppliers.find((x) => x.id === p.params.supplier) : null;
  const [typed, setTyped] = useState<Record<string, Typed>>({});
  const [checks, setChecks] = useState<Record<string, Check>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // The answer starts where it is typed: the size when the ask has none, else the first size's price.
  useEffect(() => { const el = document.querySelector<HTMLInputElement>('.ow-s-decide-ask input'); if (el) el.focus(); }, []);
  if (!b || !s) return <Missing what="That supplier" />;
  const first = p.params.ask ? b.asks.find((a) => a.id === p.params.ask) : null;
  const asks = owed(b, s.id);
  if (first && !asks.includes(first) && !first.dropped && first.status !== 'listed') asks.unshift(first);
  const due = dueFor(b, t, s.id);
  if (!asks.length && !due.length) return <Missing what={`${s.name}’s answer`} />;
  // An ask's field is open when it was asked for, or when it is the only thing to enter.
  // Their own price already typed (the card's pen on a priced line): the row opens with it, as it was said (a carton's price for a carton).
  const had = (a: Ask, i: number | null): string => {
    const q = a.quotes.find((y) => y.supplierId === s.id && !y.no);
    const x = !q ? null : i != null ? (q.sizes && q.sizes[i]) || null : q.price != null && !(q.sizes || []).some(Boolean) ? { price: q.price, packUnit: q.packUnit, packQty: q.packQty } : null;
    return x && x.price > 0 ? String(Math.round(x.price * (x.packUnit && x.packQty > 1 ? x.packQty : 1))) : '';
  };
  const startRows = (a: Ask): SizeRow[] => (a.sizes && a.sizes.length
    ? a.sizes.map((size, i) => ({ size, price: had(a, i), packing: knownPacking(a, s.id, i), fixed: true }))
    : [{ size: '', price: had(a, null), packing: knownPacking(a, s.id, null) }]);
  const tOf = (a: Ask): Typed => typed[a.id] || { open: a.id === p.params.ask || (!due.length && asks.length === 1), rows: startRows(a), active: 0, no: false };
  const units = unitList(b.units);
  // Only the rows with a price are their answer: a size left empty is one they do not have.
  const seenOf = (a: Ask): Seen[] => sizesSeen(tOf(a).rows, units).filter((x) => Number(x.price) > 0);
  const cOf = (r: PriceRow): Check => checks[r.id] || { mode: 'same', text: '' };
  const setT = (a: Ask, x: Partial<Typed>) => setTyped({ ...typed, [a.id]: { ...tOf(a), ...x } });
  const setC = (r: PriceRow, x: Partial<Check>) => setChecks({ ...checks, [r.id]: { ...cOf(r), ...x } });

  const quoteOf = (a: Ask) => a.quotes.find((q) => q.supplierId === s.id) || null;
  /** What this supplier's one price for the ask was before this sheet (none: a first answer, or an ask with sizes). */
  const wasOf = (a: Ask): { price: number; unit: string } | null => { const q = quoteOf(a); return q && !q.no && q.price != null && q.price > 0 && !(q.sizes || []).some(Boolean) ? { price: q.price, unit: q.unit } : null; };
  const answered = asks.filter((a) => !tOf(a).no && seenOf(a).length > 0);
  // A price is kept only once it says what it is for, and which size it is of when there is more than one.
  const asksPacking = answered.map((a) => rowsNeed(seenOf(a))).find(Boolean) || null;
  const ins: (PriceIn & { ask: Ask })[] = asksPacking ? [] : answered.map((a) => {
    const seen = seenOf(a), sized = seen.some((x) => x.size);
    // Kept for one unit, as the price list keeps it (packing.ts perOf): a carton's price is shared over what is in it.
    const low = seen.map((x) => x.per as NonNullable<Seen['per']>).sort((x, y) => x.price - y.price)[0];
    return { ask: a, askId: a.id, price: low.price, unit: low.unit, packUnit: low.packUnit || undefined, packQty: low.packQty || undefined, ...(low.forPack ? { forPack: true } : {}), ...(sized ? { sizes: seen.map((x) => ({ size: x.size, per: x.per })) } : {}) };
  });
  const cs: (PriceCheck & { row: PriceRow })[] = due.map((r) => ({ row: r, priceId: r.id, price: cOf(r).mode === 'new' ? num(cOf(r).text) || null : null }));
  const waitsFigure = due.some((r) => cOf(r).mode === 'new' && !num(cOf(r).text));
  const newN = ins.length + cs.filter((c) => c.price != null).length, sameN = cs.filter((c) => c.price == null).length;
  const sh = share(b, t), after = Math.min(sh.perDay, sh.done + cs.length);
  const ups = cs.filter((c) => c.price != null && moved(c.row.cost, c.price) === 'up');
  const ruth = managerName(b);
  const nos = asks.filter((a) => tOf(a).no);
  const nothing = !answered.length && !cs.length && !nos.length;

  const save = async () => {
    if (nothing || waitsFigure || asksPacking || busy) return;
    setBusy(true); setErr(null);
    const handed = ins.find((x) => x.ask.clientWaits);
    const allDone = cs.length > 0 && after >= sh.perDay;
    const priceArgs: PriceIn[] = ins.map(({ ask: _a, ...x }) => x), checkArgs: PriceCheck[] = cs.map((c) => ({ priceId: c.priceId, price: c.price }));
    try {
      // Only a No: one tap with Undo. With other answers, the No goes first, then the rest as below.
      if (nos.length === 1 && !priceArgs.length && !checkArgs.length) {
        backThen(() => tap(`Not found · ${firstWord(s.name)}`, 'notFound', [s.id, nos[0].id]));
        return;
      }
      for (const a of nos) await act('notFound', s.id, a.id);
      if (!priceArgs.length && !checkArgs.length) { nav.back(); return; }
      if (handed || allDone) {
        if (checkArgs.length) await act('pricesChecked', s.id, checkArgs);
        if (priceArgs.length) await act('pricesIn', s.id, priceArgs);
        nav.replace('decide/end', handed ? { kind: 'handed', id: handed.askId } : { kind: 'prices' });
        return;
      }
      // The checks go now; a price for an ask is the tap with Undo (it moves the ask and tells who asked).
      if (checkArgs.length && priceArgs.length) await act('pricesChecked', s.id, checkArgs);
      backThen(() => {
        // The price moved an ask on (Found · 09:40), or changed one this supplier had given (Saved · Kiseka 43,500).
        const gave = (a: Ask): boolean => { const q = quoteOf(a); return !!q && !q.no && q.price != null && q.price > 0; };
        const again = ins.length === 1 && gave(ins[0].ask) ? ins[0] : null;
        if (priceArgs.length) tap(again ? `Saved · ${firstWord(s.name)}${again.sizes ? '' : ` ${fig(again.price)}`}` : `Found · ${hm(t)}`, 'pricesIn', [s.id, priceArgs]);
        else tap(`Saved · ${hm(t)}`, 'pricesChecked', [s.id, checkArgs]);
      });
    } catch (e) {
      setBusy(false);
      setErr(String((e as Error).message || e));
    }
  };

  const told = ins.map((x) => leadAsker(x.ask)).filter((x): x is NonNullable<typeof x> => !!x && (x.kind === 'sales' || x.kind === 'buyer'));
  const one = ins.length === 1 && !ins[0].sizes && !cs.length && !nos.length ? ins[0] : null;
  const words = nothing ? 'No figure yet' : asksPacking ? 'Their price · what is it for?' : (
    <>
      {[newN ? counted(newN, 'new price') : '', one ? `${fig(one.price)} a ${oneWord(one.unit)}` : '', ins.some((x) => x.sizes) ? counted(ins.reduce((n, x) => n + (x.sizes ? x.sizes.length : 0), 0), 'size') : '', nos.length ? `${nos.length} not found` : '', sameN ? `${sameN} same` : '', cs.length && !told.length ? `${after} of ${sh.perDay} after Save` : ''].filter(Boolean).join(' · ')}
      {told.length > 0 && <>{' · '}<Sees bell who={firstWord(told[0].name)} word="Found" tone="mint" /></>}
    </>
  );
  const askedAt = Math.min(...asks.map((a) => quoteOf(a)?.askedAt || Infinity), b.pricesAsked[s.id] || Infinity);
  const sub = !p.params.ask && due.length && Number.isFinite(askedAt) ? `Asked · ${hm(askedAt)}${asks.length ? ` · ${counted(asks.length, 'new ask')}` : ''}` : asks.map((a) => a.name.split(' ').slice(0, 2).join(' ')).concat(due.map((r) => r.item.split(' ').slice(0, 2).join(' '))).join(' · ');
  const compact = asks.some((a) => tOf(a).open);

  const askView = (a: Ask): JSX.Element => {
    const x = tOf(a), who = leadAsker(a);
    if (!x.open) {
      return <AskRow key={a.id} icon="message" name={a.name} right={<span class="mono nr">No reply</span>} on={() => setT(a, { open: true })} label={`${a.name}: type ${s.name}’s price`}
        marks={who && who.kind !== 'me' && <FromChip x={who} />} />;
    }
    const priced = x.rows.some((r) => Number(r.price) > 0);
    return (
      <div key={a.id} class="ow-s-decide-ask">
        {/* Alone, the ask is named in the sheet's head (board Pipeline p2): no second title. With others under it, its rows say whose they are. */}
        {(a.id !== p.params.ask || asks.length + due.length > 1) && <span class="ow-s-decide-cardt"><b>{a.name}</b>{who && who.kind !== 'me' && <FromChip x={who} />}</span>}
        {!x.no && <SizeRows rows={x.rows} active={x.active} units={units} worked on={(rows, active) => setT(a, { rows, active })} />}
        {one && one.ask === a && <Against a={a} sid={s.id} name={s.name} price={one.price} unit={one.unit} was={wasOf(a)} sup={(id) => b.suppliers.find((y) => y.id === id)?.name || 'A supplier'} />}
        {!priced && (
          <button type="button" class={cx('ow-s-decide-no', x.no && 'on')} aria-pressed={x.no} aria-label={`${s.name} does not have ${a.name}`} onClick={() => setT(a, { no: !x.no })}>
            {x.no && <Icon name="check" size={16} stroke={2.6} />}They don’t have it
          </button>
        )}
      </div>
    );
  };

  return (
    <Sheet label={`${s.name}, ${due.length ? 'prices' : 'price'}`} tile={initialsOf(s.name)} title={s.name} sub={sub}
      foot={(
        <Foot words={words}>
          <Button kind="white" icon="check" stroke={2.4} class="ow-s-decide-pill" label={`Save ${s.name}’s ${due.length ? 'prices' : 'reply'}`}
            state={busy ? 'sending' : nothing || waitsFigure || asksPacking ? 'disabled' : 'idle'} onClick={() => { void save(); }}>
            {busy ? 'Sending…' : asksPacking || (nothing || waitsFigure ? 'Type the price' : 'Save')}
          </Button>
        </Foot>
      )}>
      {err && <div class="ow-s-decide-err" role="alert"><Icon name="warning" size={16} stroke={2.2} /><b>Not saved</b><span>{err}</span></div>}
      {first && p.params.add && <AskOrHave value="have" supplier={s.id} ask={first.id} canAsk={takesAsks(b, s.id) || !!s.phone.trim()} />}
      {asks.filter((a) => tOf(a).open).map(askView)}
      {due.map((r) => {
        const c = cOf(r), n = num(c.text), m = c.mode === 'new' && n ? moved(r.cost, n) : null, age = ageDays(r, t);
        const seg = <Seg label={r.item} value={c.mode} items={[{ id: 'same', word: 'Same' }, { id: 'new', word: 'New price' }]} on={(v) => setC(r, { mode: v })} wide={!compact} small={compact} />;
        if (compact && c.mode === 'same') {
          return (
            <div key={r.id} class="ow-s-decide-duec">
              <span class="t"><b>{r.item}</b><span class="mono">{`${fig(r.cost)} · ${age == null ? 'never' : age + ' d'}`}</span></span>
              {seg}
            </div>
          );
        }
        return (
          <div key={r.id} class={cx('ow-s-decide-card', c.mode === 'new' && 'on')}>
            <span class="ow-s-decide-cardt"><b>{r.item}</b>{c.mode === 'new' && n ? <s class="mono">{fig(r.cost)}</s> : <span class="mono v">{fig(r.cost)}</span>}</span>
            {seg}
            {c.mode === 'new' && (
              <label class={cx('ow-s-decide-fig', 'sm', !n && 'empty')}>
                <FigInput focus label={`New price for ${r.item}`} value={c.text} on={(v) => setC(r, { text: v })} />
                <span>{`UGX a ${r.unit === 'pc' ? 'piece' : r.unit}`}</span>
              </label>
            )}
            {m && <span class={cx('ow-s-decide-move', m)}><Icon name={m === 'up' ? 'arrow-up' : 'arrow-down'} size={16} stroke={2.2} /><b>{m === 'up' ? 'Price up' : 'Price down'}</b><span class="mono">{`${m === 'up' ? '+' : '−'}${fig(Math.abs(n - r.cost))}`}</span></span>}
          </div>
        );
      })}
      {asks.filter((a) => !tOf(a).open).map(askView)}
      {ups.length > 0 && (
        <>
          <Head title="After Save" />
          <div class="ow-s-decide-card">
            {ups.map((c) => <Sees key={c.priceId} bell who={ruth} word={`Cost up · ${c.row.item} · ${fig(c.row.cost)} → ${fig(c.price as number)}`} tone="ink" wrap />)}
          </div>
        </>
      )}
    </Sheet>
  );
}

/** A figure field: digits only, written with commas, focused when it opens. */
function FigInput(p: { focus?: boolean; label: string; value: string; on: (v: string) => void }): JSX.Element {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (p.focus && ref.current) ref.current.focus(); }, []);
  return <input ref={ref} class="mono" inputMode="numeric" aria-label={p.label} placeholder="—" value={digits(p.value)} onInput={(e) => p.on((e.target as HTMLInputElement).value)} />;
}
