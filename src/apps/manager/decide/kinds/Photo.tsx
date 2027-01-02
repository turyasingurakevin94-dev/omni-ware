/*
 * The photo the yard took (a loss, goods that came back damaged): the picture itself, opened from the shop's private
 * bucket. Tap it to see it whole. Before 2 Jan 2027 the Manager was shown a drawing of two bags with the file's name on it
 * (LINEUP E-7-9), and decided on that.
 *   no photo        said, never a drawing that looks like one
 *   opening, lost   said; a tap tries again
 */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../../../../ui/icons.tsx';
import { cx } from '../../../../ui/util.tsx';
import { photoOf } from '../../shell/store.ts';
import './photo.css';

export function Photo(p: { path: string | null; says: string; wide?: boolean }): JSX.Element {
  const [url, setUrl] = useState<string | null>(null), [lost, setLost] = useState(false), [tries, setTries] = useState(0), [whole, setWhole] = useState(false);
  useEffect(() => {
    let on = true;
    setUrl(null); setLost(false);
    if (p.path) photoOf(p.path).then((u) => { if (on) setUrl(u); }, () => { if (on) setLost(true); });
    return () => { on = false; };
  }, [p.path, tries]);
  const c = cx('mg-photo', p.wide && 'wide', whole && 'whole');
  if (!p.path) return <span class={cx(c, 'none')}><Icon name="camera" size={22} stroke={1.8} />No photo</span>;
  if (!url) return <button type="button" class={cx(c, 'none')} onClick={() => { if (lost) setTries(tries + 1); }}><Icon name={lost ? 'retry' : 'camera'} size={22} stroke={1.8} />{lost ? 'Try again' : 'Opening…'}</button>;
  return <button type="button" class={c} aria-label={whole ? 'Make the photo small again' : `${p.says}. Tap to see it whole`} onClick={() => setWhole(!whole)}><img src={url} alt="" onError={() => { setUrl(null); setLost(true); }} /></button>;
}
