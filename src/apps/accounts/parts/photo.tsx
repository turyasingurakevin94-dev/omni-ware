/*
 * A photo with a write: the bank slip, their paper bill, an asset (Plus p3 and p4, New bill). Never asked for. It goes
 * up at once and needs signal; the write carries its path.
 *   <PhotoPick word="Slip photo" value={photo} onChange={setPhoto} />       the camera and its words, on navy
 *   <PhotoPick label="Photo of the bill" round value={photo} onChange={setPhoto} />       the round camera on paper
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { isOffline } from '../../../core/outbox.ts';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { keepPhoto } from '../shell/store.ts';
import { Mark } from './glyph.tsx';

export function PhotoPick(p: { word?: string; label?: string; round?: boolean; value: string; onChange: (path: string) => void }): JSX.Element {
  const [busy, setBusy] = useState(false), input = useRef<HTMLInputElement>(null), here = useRef(true);
  useEffect(() => () => { here.current = false; }, []);
  const picked = async () => {
    const el = input.current, f = el && el.files && el.files[0];
    if (!el || !f) return;
    setBusy(true);
    try { const path = await keepPhoto(f); if (here.current) p.onChange(path); } catch (e) {
      if (here.current) toast.show(isOffline(e) ? 'The photo needs signal' : 'The photo was not kept', { kind: 'warn' });
    }
    el.value = '';
    if (here.current) setBusy(false);
  };
  const what = p.word || p.label || 'Photo';
  return (
    <>
      <button type="button" class={cx('ax-photo', p.round && 'round', !!p.value && 'on')} aria-busy={busy} aria-label={busy ? `${what}, sending` : p.value ? `${what}, kept. Take another` : what} onClick={() => { if (!busy && input.current) input.current.click(); }}>
        {busy ? <span aria-hidden="true" class="ax-photo-spin" /> : <Mark name={p.value ? 'check' : 'camera'} size={20} stroke={p.value ? 2.6 : 2} />}
        {p.word && <span>{p.word}</span>}
      </button>
      <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={() => { void picked(); }} />
    </>
  );
}
