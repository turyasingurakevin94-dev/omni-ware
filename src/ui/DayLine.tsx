/*
 * The line under the greeting, one for every app (the Agent app's): the day, a dot, and whether what is on show is
 * live. Never "Live" while a write waits on the phone (SAL-3). Six apps drew their own (LINEUP X-2).
 */
import type { JSX } from 'preact';
import './dayline.css';

/** `say` in place of Live: amber while it waits or is an old copy, rose with no signal; `spin` while it checks. */
export function DayLine(p: { day: string; say?: string | null; tone?: 'upd' | 'off' | 'chk' }): JSX.Element {
  return (
    <span class="ow-hero-date">{p.day}<span aria-hidden="true" class="ow-hero-sep" />
      <span class={'ow-hero-live' + (p.say ? ' ' + (p.tone || 'upd') : '')}><span aria-hidden="true" />{p.say || 'Live'}</span>
    </span>
  );
}
