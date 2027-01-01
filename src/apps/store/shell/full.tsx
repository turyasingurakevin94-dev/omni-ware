/*
 * The full-screen item, shared by packing (pack/FullLine.tsx) and the Shelf (shelf/Item.tsx, Round.tsx):
 * its photo from edge to edge, its aisle as a badge, and a guard on taps meant for the screen before.
 *
 *   <ItemPhoto name="Black bolts" aisle="Bolts" letter="C" image={url} />   no photo: the aisle's letter on its colour
 *   <ItemPhoto … drawn={<Glyph … />} />                                     no photo: this picture instead of the letter
 *   <AisleBadge letter="C" name="Bolts" />
 *   const seen = useSeen('what is on screen'); <button onClick={seen(send)} />
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { photoFit } from '../../../core/store/pack.ts';
import { AISLE, Duo, aisleKey } from '../../../ui/icons.tsx';
import { cx } from '../../../ui/util.tsx';
import './full.css';

export interface ItemPhotoProps { name: string; aisle: string | null; letter: string | null; image: string | null; drawn?: ComponentChildren }

export function ItemPhoto(p: ItemPhotoProps): JSX.Element {
  const c = AISLE[aisleKey(p.aisle || p.name)], src = p.image;
  const [bad, setBad] = useState(false), [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => { setBad(false); setSize(null); }, [src]);
  if (!src || bad) {
    return (
      <div class="fl-pic none" style={{ background: c.soft, color: c.ink }}>
        {p.drawn || (p.aisle && p.letter ? <><b class="mono">{p.letter}</b><span>{`${p.aisle} aisle`}</span></> : <><Duo i={c.i} size={120} color={c.ink} /><span>No aisle yet</span></>)}
        <small>no photo yet</small>
      </div>
    );
  }
  const fit = size ? photoFit(size.w, size.h) : null;
  return (
    <div role="img" aria-label={p.name} class="fl-pic">
      <img class="back" src={src} alt="" aria-hidden="true" />
      <img class={cx('front', !fit && 'wait')} src={src} alt="" style={fit ? { width: `${fit.w}%`, height: `${fit.h}%`, left: `${(100 - fit.w) / 2}%`, top: `${(100 - fit.h) / 2}%` } : undefined}
        onLoad={(e) => { const i = e.currentTarget as HTMLImageElement; setSize({ w: i.naturalWidth, h: i.naturalHeight }); }} onError={() => setBad(true)} />
    </div>
  );
}

export function AisleBadge(p: { letter: string; name: string }): JSX.Element {
  const c = AISLE[aisleKey(p.name)];
  return <span role="img" aria-label={`Aisle ${p.letter}, ${p.name}`} class="fl-aisle" style={{ background: c.soft, color: c.ink }}><b class="mono">{p.letter}</b><span>{p.name}</span></span>;
}

/** A tap this soon after the screen changed was meant for the one before it. */
const SETTLE = 800;

/** The buttons sit where the last ones were: an act is taken only once what it answers has been on screen for SETTLE ms. */
export function useSeen(what: string): (act: () => void) => () => void {
  const shown = useRef({ what: '', at: 0 });
  if (shown.current.what !== what) shown.current = { what, at: Date.now() };
  return (act) => () => { if (Date.now() - shown.current.at >= SETTLE) act(); };
}
