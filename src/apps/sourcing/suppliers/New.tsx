/*
 * New supplier (Suppliers.dc.html phone 3): a sheet over the dimmed list. Name and Phone; a phone (or a
 * name) already on the list turns the field amber and shows who has it, their asks, and the navy dock
 * "Open Kiseka Steel" (no second record) with "Not them · Save as new". Otherwise the dock's white Save.
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { phoneOk, phoneText } from '../../../core/names.ts';
import { Icon } from '../../../ui/icons.tsx';
import { LightSheet } from '../../../ui/sheet.tsx';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { moves } from '../shell/daylog.ts';
import { act, books, now } from '../shell/store.ts';
import { hm } from './rules.ts';
import { SupTile, TheirAskRow } from './parts.tsx';
import { theirAsks, twinFor } from './rules.ts';
import './new.css';

export function NewSupplier(p: { params: Record<string, unknown> }): JSX.Element | null {
  const b = books.value;
  const [name, setName] = useState(String(p.params.words || ''));
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => { if (first.current && !name) first.current.focus(); }, []);
  if (!b) return null;
  const t = now.value;
  const twin = twinFor(b, name, phone);
  const asks = twin ? theirAsks(b, t, twin.s.id) : [];
  const n = twin ? b.prices.filter((r) => r.supplierId === twin.s.id).length : 0;
  const badPhone = phone.trim().length > 0 && !phoneOk(phone);
  // A merge made today into them (this phone's day log): "Merged · 10:45" (Suppliers p3).
  const merged = twin ? moves.value.find((m) => m.kind === 'clean' && m.key.startsWith(`merge:${twin.s.id}:`)) : undefined;
  const ready = name.trim().length > 0 && !badPhone && !busy;
  const close = () => nav.back();

  const save = async () => {
    if (!ready) return;
    setBusy(true); setErr(null);
    const nm = name.trim();
    try {
      const r = await act('addSupplier', nm, phone.trim(), '');
      const s = (books.value ? books.value.suppliers : []).filter((x) => x.name.trim().toLowerCase() === nm.toLowerCase()).pop();
      if (r.kept || !s) { toast.show('Not sent yet · Kept on this phone', { kind: 'warn' }); nav.back(); return; }
      toast.show(`Saved · ${s.name}`);
      nav.replace('suppliers/one', { id: s.id });
    } catch (e) {
      setErr(String((e as Error).message || e));
      setBusy(false);
    }
  };

  return (
    <div class="ow-s-new" role="dialog" aria-label="New supplier">
      <button type="button" class="ow-s-new-scrim" aria-label="Close" onClick={close} />
      <div class="ow-s-new-sheet">
        <LightSheet ground title="New supplier" titleSize={18} onClose={close} pad="0 16px 12px" gap={6}
          lead={<span class="ow-s-new-lead"><Icon name="pen" size={20} stroke={2} /></span>}>
          <label class="ow-s-new-field">
            <span>Name</span>
            <input ref={first} value={name} autoComplete="off" aria-label="Their name" onInput={(e) => { setName((e.target as HTMLInputElement).value); setErr(null); }} />
          </label>
          <label class={cx('ow-s-new-field', (twin && twin.why === 'phone' || badPhone) && 'warn')}>
            <span>Phone</span>
            <input class="mono" type="tel" inputMode="tel" value={phoneOk(phone) ? phoneText(phone) : phone} autoComplete="off" aria-label="Their phone"
              onInput={(e) => { setPhone((e.target as HTMLInputElement).value); setErr(null); }} />
            {(twin && twin.why === 'phone' || badPhone) && <span class="ow-s-new-warn" aria-hidden="true"><Icon name="warning" size={20} stroke={2} /></span>}
          </label>
          {badPhone && <span class="ow-s-new-note">A phone is 10 digits: 0772 318 400</span>}
          {err && <span class="ow-s-new-note">{err}</span>}
          {twin && (
            <>
              <div class="ow-s-new-twin">
                <SupTile name={twin.s.name} size={40} />
                <span class="t">
                  <b>{twin.why === 'phone' ? `${twin.s.name} has this phone` : `${twin.s.name} is on the list`}</b>
                  <span class="mono">{[`${n} price${n === 1 ? '' : 's'}`, merged ? `Merged · ${hm(merged.at)}` : ''].filter(Boolean).join(' · ')}</span>
                </span>
              </div>
              {asks.length > 0 && (
                <>
                  <div class="ow-s-new-h"><span>Their asks</span><b class="mono">{asks.length}</b></div>
                  {asks.map((r) => <TheirAskRow key={r.ask.id} r={r} now={t} />)}
                </>
              )}
            </>
          )}
        </LightSheet>
        <div class="ow-s-new-dock">
          {twin ? (
            <>
              <span class="w">{`${twin.s.name} · ${n} price${n === 1 ? '' : 's'} · ${asks.length} ask${asks.length === 1 ? '' : 's'}`}</span>
              <button type="button" class="ow-s-new-main" onClick={() => nav.replace('suppliers/one', { id: twin.s.id })}>{`Open ${twin.s.name}`}</button>
              <button type="button" class="ow-s-new-not" aria-label="Not them: save as a new supplier" disabled={!ready} onClick={() => { void save(); }}>
                {busy ? 'Sending…' : 'Not them · Save as new'}
              </button>
            </>
          ) : (
            <>
              <span class="w">{name.trim() ? [name.trim(), phone.trim()].filter(Boolean).join(' · ') : 'Type their name'}</span>
              <button type="button" class={cx('ow-s-new-main', !ready && 'off')} disabled={!ready} aria-busy={busy || undefined} onClick={() => { void save(); }}>
                {busy ? <><i class="spin" aria-hidden="true" />Sending…</> : 'Save'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
