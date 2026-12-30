/*
 * A photo of the item (canvas "Add a photo", Kevin, 30 Dec 2026): taken at the shop where it was seen, or on the
 * List sheet. One popup over the sheet asking for it: Take a photo · Choose a photo, then the photo large, with
 * Change · Remove · Use this photo. JPEG, 1280 px at most (src/ui/camera.ts).
 *
 *   openPhoto({ item: 'Tile cutter 600 mm', now: a.image, onUse: (blob) => … })      blob null: it was removed
 *   <Thumb src={url} />       the 44 px picture on the row that opened it
 */
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { smallPhoto } from '../../../ui/camera.ts';
import { Button } from '../../../ui/Button.tsx';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { LightSheet, sheet } from '../../../ui/sheet.tsx';
import './photo.css';

/** The photo in the popup: a new one (its blob), or the one the item has. */
interface Shown { url: string | null; blob: Blob | null }
const shown = signal<Shown>({ url: null, blob: null });

/** A picture the page can draw: a link, or one made on this phone. The demo's own photos have no picture. */
export const drawable = (src: string | null | undefined): src is string => !!src && /^(https?:|blob:|data:)/.test(src);

function File(p: { camera?: boolean; label: string }): JSX.Element {
  const pick = (e: Event) => {
    const el = e.target as HTMLInputElement, f = el.files && el.files[0];
    if (f) void smallPhoto(f).then((blob) => { shown.value = { url: URL.createObjectURL(blob), blob }; });
    el.value = '';
  };
  return <input type="file" accept="image/*" capture={p.camera ? 'environment' : undefined} aria-label={p.label} onChange={pick} />;
}

const Choice = (p: { icon: IconName; title: string; sub: string; camera?: boolean }): JSX.Element => (
  <label class="ow-s-photo-pick">
    <span class="i" aria-hidden="true"><Icon name={p.icon} size={20} stroke={2} /></span>
    <span class="t"><b>{p.title}</b><span class="mono">{p.sub}</span></span>
    <File camera={p.camera} label={p.title} />
  </label>
);

function PhotoSheet(p: { item: string; had: boolean; onUse: (b: Blob | null) => void }): JSX.Element {
  const s = shown.value;
  const use = () => { sheet.close(); if (s.blob) p.onUse(s.blob); };
  const remove = () => { shown.value = { url: null, blob: null }; if (p.had) { sheet.close(); p.onUse(null); } };
  return (
    <LightSheet ground title="Photo" titleSize={18} sub={<span class="mono ow-s-photo-of">{p.item}</span>} onClose={() => sheet.close()} pad="8px 16px 20px" gap={8}
      foot={s.url ? <Button kind="navy" icon="check" stroke={2.4} onClick={use}>Use this photo</Button> : undefined}>
      {s.url ? (
        <>
          {drawable(s.url) ? <img class="ow-s-photo-big" src={s.url} alt={`Photo of ${p.item}`} /> : <span class="ow-s-photo-big none"><Icon name="camera" size={28} stroke={2} /></span>}
          <div class="ow-s-photo-two">
            <label>Change<File label="Change the photo" /></label>
            <button type="button" onClick={remove}>Remove</button>
          </div>
        </>
      ) : (
        <>
          <Choice icon="camera" title="Take a photo" sub="with the camera" camera />
          <Choice icon="grid" title="Choose a photo" sub="from the phone" />
        </>
      )}
    </LightSheet>
  );
}

export function openPhoto(o: { item: string; now: string | null; had?: boolean; onUse: (b: Blob | null) => void }): void {
  shown.value = { url: o.now, blob: null };
  sheet.open(() => <PhotoSheet item={o.item} had={!!o.now} onUse={o.onUse} />, { label: `Photo of ${o.item}` });
}

export function Thumb(p: { src: string | null }): JSX.Element | null {
  return drawable(p.src) ? <img class="ow-s-photo-thumb" src={p.src} alt="" /> : null;
}
