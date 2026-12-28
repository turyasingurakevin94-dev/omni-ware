/*
 * Markups (route `money/markups`, Added3 p2, D-33), from Money's last row: the shop's markup in the
 * navy hero (−/+, a bar of every item: the shop's · its own · to set); To set: a new item waiting for
 * its markup (the queue's markup ask) with 20 / 25 / 30% rungs, the rivals and one tap "Markup 25% ·
 * 35,000" (Undo 10); Each item: cost → sells with a stepper. A step shows the dock "Save · 1 markup"
 * (in the owner's log); it goes at once, Undo 10 puts the old ones back. Nothing to set: "Every item
 * has a markup".
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { FIRST_MARKUP, markupRows, rungs, stepMarkup, toSet } from '../../../core/manager/jobs.ts';
import { pct, shopPriceOf } from '../../../core/manager/price.ts';
import type { MarkupAsk } from '../../../core/manager/types.ts';
import { ANSWER, JOB } from '../../../core/manager/words.ts';
import { money } from '../../../core/money.ts';
import { firstWord } from '../../../core/names.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { SectionHead } from '../../../ui/SectionHead.tsx';
import { Stepper } from '../../../ui/Stepper.tsx';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { actHere, books, kept, online } from '../shell/store.ts';
import { Strip } from '../orders/Strip.tsx';
import { useInPlace } from '../orders/useAnswer.ts';
import { ErrStrip, MoneyDock, PageDock } from './parts.tsx';
import './jobs.css';

const n = (m: number): number => Math.round(m * 100);

/** "+20,000 a Ctn": an item's markup that is an amount. */
const amount = (f: { amount: number; unit: string }): string => `+${money(f.amount)}${f.unit ? ` a ${f.unit}` : ''}`;

function ToSet(p: { a: MarkupAsk; def: number }): JSX.Element {
  const b = books.value!;
  const [m, setM] = useState(p.def > 0 ? p.def : FIRST_MARKUP);
  const spot = useInPlace(true);
  const who = b.team.find((x) => x.id === p.a.askerId) || null, price = shopPriceOf(p.a.cost, m);
  const word = `${ANSWER.markup} ${pct(m)}`;
  const r = p.a.rivals, lo = r ? Math.min(r[0], price) * 0.94 : 0, hi = r ? Math.max(r[1], price) * 1.06 : 1;
  const at = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  return (
    <div class="mg-mk-set">
      <div class="h">
        <span class="i"><Icon name="tag" size={18} stroke={2} /></span>
        <span class="t"><b>{p.a.name}</b><span>{who && <Avatar initials={who.initials} tint={who.tint} size={22} font={11} />}{`${who ? firstWord(who.name) : 'Sourcing'} listed it · cost `}<b class="mono">{money(p.a.cost)}</b></span></span>
      </div>
      {spot.st === 'idle' || spot.st === 'sending' ? (
        <>
          <div class="mg-mk-rungs" role="radiogroup" aria-label={`Markup for ${p.a.name}`}>
            {rungs(p.def).map((x) => (
              <button key={x} type="button" role="radio" aria-checked={x === m} class={cx(x === m && 'on')} onClick={() => setM(x)}>
                <b class="mono">{pct(x)}</b><span class="mono">{money(shopPriceOf(p.a.cost, x))}</span>
              </button>
            ))}
          </div>
          {r && (
            <div class="mg-mk-riv" aria-label={`Rivals ${money(r[0])} to ${money(r[1])}`}>
              <i class="rail" /><i class="band" style={{ left: at(r[0]), width: `calc(${at(r[1])} - ${at(r[0])})` }} /><i class="knob" style={{ left: at(price) }} />
              <span class="mono l">{`rivals ${money(r[0])}`}</span><span class="mono r">{money(r[1])}</span>
            </div>
          )}
          <button type="button" class="mg-mk-go" aria-busy={spot.st === 'sending' || undefined} disabled={spot.st === 'sending'}
            aria-label={`${word}: ${p.a.name} sells at ${money(price)}`}
            onClick={() => spot.go(`${word} · ${money(price)} · ${p.a.name}`, 'markup', [p.a.productId, m], p.a.key)}>
            {spot.st === 'sending' ? <span class="ow-spin" aria-hidden="true" /> : <Icon name="check" size={16} stroke={2.6} />}{`${word} · `}<span class="mono">{money(price)}</span>
          </button>
        </>
      ) : <Strip spot={spot} what={`${word} · ${p.a.name}`} />}
    </div>
  );
}

export function Markups(): JSX.Element | null {
  const b = books.value;
  const [def, setDef] = useState<number | null>(null);
  const [edits, setEdits] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (!b) return null;
  // Saved with no signal: kept on this phone; the rows read the kept figure with "Waits" (Added3 offline).
  const keptMk: Record<string, number> = {};
  let keptDef: number | null = null;
  kept.value.filter((k) => k.state !== 'refused' && Array.isArray(k.args)).forEach((k) => {
    const a = k.args as unknown[];
    if (k.kind === 'markup' && a[2] == null) keptMk[String(a[0])] = Number(a[1]);
    if (k.kind === 'defaultMarkup') keptDef = Number(a[0]);
  });
  const was = keptDef ?? b.shop.defaultMarkup, d = def ?? was;
  // An answered one stays while its Undo runs (its strip); the read after the send takes it off.
  const sets = toSet(b), rows = markupRows(b, d, { ...keptMk, ...edits });
  const nShop = rows.filter((r) => r.how === 'shop').length, nOwn = rows.filter((r) => r.sells != null && r.how !== 'shop').length, nNone = rows.filter((r) => r.sells == null).length;
  const items = Object.keys(edits).filter((k) => { const it = b.items.find((x) => x.id === k); return it && edits[k] !== it.markup; });
  const count = items.length + (def != null && def !== was ? 1 : 0);
  const step = (id: string, to: number) => { setError(false); setEdits({ ...edits, [id]: to / 100 }); };
  const save = async () => {
    setBusy(true); setError(false);
    const back: [string, ...unknown[]][] = [];
    let kept = false;
    try {
      if (def != null && def !== was) { kept = (await actHere('defaultMarkup', def)).kept || kept; back.push(['defaultMarkup', was]); }
      for (const id of items) {
        const it = b.items.find((x) => x.id === id)!;
        kept = (await actHere('markup', id, edits[id])).kept || kept;
        // Back to the shop's: 0 (an item's markup of 0 is none of its own, rows.ts markupOf).
        back.push(it.fixed ? ['markup', id, 0, it.fixed.amount] : ['markup', id, it.markup != null ? it.markup : 0]);
      }
      setDef(null); setEdits({}); setBusy(false);
      toast.show(`Saved · ${count} ${count === 1 ? 'markup' : 'markups'}`, {
        sub: kept ? 'Waits for signal' : JOB.log,
        undo: () => { back.forEach(([k, ...a]) => { void actHere(k as 'markup', ...a).catch(() => undefined); }); },
      });
    } catch (_e) { setBusy(false); setError(true); }
  };
  const segs = [...rows.map((r) => (r.sells == null ? 'set' : r.how === 'shop' ? 'shop' : 'own')), ...sets.map(() => 'set')];
  return (
    <main class="mg-mk">
      <header class="mg-mk-hero">
        <div class="top">
          <button type="button" class="back" aria-label="Back to Money" onClick={() => nav.back()}><Icon name="back" size={18} stroke={2.2} /></button>
          <h1>{JOB.markups}</h1>
          <span class="log"><Icon name="list" size={14} stroke={2} />{JOB.log}</span>
        </div>
        <div class="fig">
          <span><span class="eye">{JOB.shopsMarkup.toUpperCase()}{keptDef != null && def == null && <span class="w"><Icon name="clock" size={12} stroke={2.2} />Waits</span>}</span><b class={d > 0 ? 'mono' : 'none'}>{d > 0 ? pct(d) : 'Not set'}</b></span>
          <span class="pm">
            <button type="button" aria-label="Shop markup down" disabled={n(d) <= 0} onClick={() => { setError(false); setDef(stepMarkup(d, -1)); }}><Icon name="minus" size={20} stroke={2.4} /></button>
            <button type="button" aria-label="Shop markup up" onClick={() => { setError(false); setDef(stepMarkup(d, 1)); }}><Icon name="plus" size={20} stroke={2.4} /></button>
          </span>
        </div>
        <div class="segs" aria-hidden="true">{segs.map((s, i) => <i key={i} class={s} />)}</div>
        <div class="key">
          {d > 0 && <span><i class="shop" />{JOB.shops(pct(d))}<b class="mono">{` · ${nShop}`}</b></span>}
          {nOwn > 0 && <span><i class="own" />{JOB.itsOwn}<b class="mono">{` · ${nOwn}`}</b></span>}
          {nNone > 0 && <span><i class="set" />{JOB.noMarkup}<b class="mono">{` · ${nNone}`}</b></span>}
          {(sets.length > 0 || !nNone) && <span><i class="set" />{JOB.toSet}<b class="mono">{` · ${sets.length}`}</b></span>}
        </div>
      </header>
      <div class="mg-mk-body">
        <SectionHead title={JOB.toSet} meta={String(sets.length + nNone)} />
        {sets.length ? sets.map((a) => <ToSet key={a.key} a={a} def={d} />)
          : nNone > 0 ? <div class="mg-mk-none warn"><Icon name="warning" size={18} stroke={2.2} /><span>{`${nNone} ${nNone === 1 ? 'item has' : 'items have'} no markup`}</span></div>
          : <div class="mg-mk-none"><Icon name="check" size={18} stroke={2.4} />{JOB.everyItemHasOne}</div>}
        <SectionHead title={JOB.eachItem} meta="cost → sells" />
        <div class="mg-mo-list mg-mk-list">
          {rows.map((r) => (
            <div key={r.item.id} class="mg-mk-row">
              <span class="t"><b>{r.item.name}</b>
                <span class="s"><span class="mono">{`${money(r.item.cost)} → ${r.sells != null ? money(r.sells) : 'no price'}`}</span>
                  {r.how === 'own' && r.markup !== d && r.markup > 0 && <span class="mg-mo-chip navy">{JOB.itsOwn}</span>}
                  {r.how === 'none' && r.sells != null && <span class="mg-mo-chip warn">{JOB.smallOnly}</span>}
                  {r.sells == null && <span class="mg-mo-chip warn">{JOB.noMarkup}</span>}
                  {r.item.id in keptMk && !(r.item.id in edits) && <span class="w"><Icon name="clock" size={12} stroke={2.2} />Waits</span>}</span></span>
              {r.how === 'fixed' ? (
                <button type="button" class="mg-mk-fix" aria-label={`${r.item.name} sells at cost ${amount(r.item.fixed!)}. Change to a percent`} onClick={() => step(r.item.id, Math.max(1, n(r.markup)))}>
                  <b class="mono">{amount(r.item.fixed!)}</b><span>use % ›</span>
                </button>
              ) : <Stepper value={n(r.markup)} unit="%" min={1} max={300} what={`markup on ${r.item.name}`} onChange={(v) => step(r.item.id, v)} />}
            </div>
          ))}
        </div>
      </div>
      {count > 0 && (
        <PageDock>
          {error ? <MoneyDock strip={<ErrStrip word={`${count} ${count === 1 ? 'markup' : 'markups'}`} why={online.value ? 'Not saved' : 'Not saved · no signal'} retry={() => { void save(); }} />} />
            : <MoneyDock log tap={{ label: `Save · ${count} ${count === 1 ? 'markup' : 'markups'}`, icon: 'check', busy, on: () => { void save(); } }} />}
        </PageDock>
      )}
    </main>
  );
}
