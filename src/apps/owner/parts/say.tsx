/*
 * What a tap came to, and who hears it (ROUND2.md 2, 3, 8): while Undo runs nobody has heard, so only the clock; the bell
 * line with the full words comes when the 10 seconds end.
 *
 *   <Tell tells={tells(b, say)} />          bell: a push, eye: they see it next time, belloff: nobody is told
 *   <Later who="Ruth" />                    "Ruth hears in 8 s"
 *   <UndoRing />                            the seconds in their ring
 *   <SaidBar said={saidOn(scope)} />        one thing said, as a navy bar or a band: Undo · Not sent yet · Not saved
 *   <Band tone="bad" title="Couldn’t read the shop"><Pill …>Try again</Pill></Band>
 *   <ShopBands />                           under a hero: No signal · As of 18:40, or Couldn't read the shop
 *   <Empty icon="check" title="All as usual" sub="1 decided" />
 */
import type { ComponentChildren, JSX } from 'preact';
import type { SaidNow } from '../../../core/owner/hold.ts';
import type { Say } from '../../../core/owner/types.ts';
import { tells, type Tells } from '../../../core/owner/words.ts';
import { hm } from '../../../core/owner/rules.ts';
import { cx } from '../../../ui/util.tsx';
import { again, asOf, books, drop, left, online, readError, reading, refresh, undo } from '../shell/store.ts';
import { Card, Pill } from './bits.tsx';
import { Mark, Tile, type MarkName } from './glyph.tsx';
import './parts.css';

export function Tell(p: { tells: Tells; onNavy?: boolean; done?: boolean; two?: boolean }): JSX.Element {
  const { who, words, how } = p.tells, icon: MarkName = how === 'bell' ? 'bell' : how === 'eye' ? 'eye' : 'belloff';
  return <span class={cx('own-tell', p.onNavy && 'on', p.done && 'done', p.two && 'two')}><Mark name={icon} size={13} /><span>{how === 'none' ? 'Nobody is told' : who.join(', ')}</span>{words && how !== 'none' && <b>{words}</b>}</span>;
}
export const Later = (p: { who: string; onNavy?: boolean }): JSX.Element | null => (p.who ? <span class={cx('own-tell', p.onNavy && 'on')}><Mark name="clock" size={13} />{`${p.who} hears in ${left.value} s`}</span> : null);

/** 30 px, the seconds left inside. `light`: on amber paper. */
export function UndoRing(p: { light?: boolean }): JSX.Element {
  const n = left.value, C = 84.8;
  return (
    <span class={cx('own-undo-ring', p.light && 'light')} role="timer" aria-label={`${n} seconds to undo`}>
      <svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke-width="3" aria-hidden="true"><circle cx="15" cy="15" r="13.5" class="t" /><circle cx="15" cy="15" r="13.5" class="f" stroke-linecap="round" stroke-dasharray={`${((C * n) / 10).toFixed(1)} ${C}`} transform="rotate(-90 15 15)" /></svg>
      <b class="mono">{n}</b>
    </span>
  );
}

export function Band(p: { tone: 'warn' | 'bad' | 'good'; icon?: MarkName; title: string; sub?: string; children?: ComponentChildren }): JSX.Element {
  return <div class={cx('own-band', p.tone)} role={p.tone === 'bad' ? 'alert' : 'status'}><Mark name={p.icon || (p.tone === 'bad' ? 'warning' : p.tone === 'good' ? 'check' : 'offline')} size={20} /><span><b>{p.title}</b>{p.sub && <small>{p.sub}</small>}</span>{p.children}</div>;
}

const head = (s: Say): string => {
  const a = s.do === 'stepIn' ? books.value?.log.acts.find((x) => x.id === s.actId) : null, b = books.value;
  if (a) return `${a.word} · ${a.title}`;
  return b ? tells(b, s).words : '';
};
/** One thing said, whole. `went`: the server has it, and the others have heard. */
export function SaidBar(p: { said: SaidNow; went?: boolean; title?: string }): JSX.Element {
  const x = p.said, b = books.value, title = p.title || head(x.say);
  if (p.went) return <div class="own-undoing" role="status"><div><b>{title}</b><em><Mark name="check" size={14} stroke={2.8} />{x.words}</em>{b && <Tell tells={tells(b, x.say)} onNavy done />}</div></div>;
  if (x.state === 'kept') return <Band tone="warn" title="Not sent yet" sub={title}><Pill icon="undo" onClick={() => undo(x.key)}>Undo</Pill></Band>;
  if (x.state === 'refused') return <Band tone="bad" title="Not saved" sub={x.why}><Pill icon="retry" onClick={() => { void again(x.key); }}>Try again</Pill><button type="button" class="own-x" aria-label="Close" onClick={() => { void drop(x.key); }}><Mark name="close" size={18} /></button></Band>;
  return (
    <div class="own-undoing" role="status">
      <div><b>{title}</b><em><Mark name="check" size={14} stroke={2.8} />{x.words}</em>{x.state === 'held' ? <Later who={x.who} onNavy /> : <span class="own-tell on"><Mark name="spin" size={13} />Sending</span>}</div>
      {x.state === 'held' && <><UndoRing /><Pill tone="ghost" icon="undo" onClick={() => undo(x.key)}>Undo</Pill></>}
    </div>
  );
}

/** The last figures stay on the screen either way. */
export function ShopBands(): JSX.Element | null {
  const at = asOf.value, sub = at ? `As of ${hm(at)}` : undefined;
  if (!online.value) return <Band tone="warn" title="No signal" sub={sub} />;
  if (readError.value) return <Band tone="bad" title="Couldn’t read the shop" sub={sub}><Pill tone="navy" icon="retry" busy={reading.value} label="Try again" onClick={() => { void refresh(); }}>{reading.value ? null : 'Try again'}</Pill></Band>;
  return null;
}
export const Empty = (p: { icon: MarkName; title: string; sub?: string; children?: ComponentChildren }): JSX.Element => <Card><div class="own-empty"><Tile icon={p.icon} tone="good" size={44} /><span><b>{p.title}</b>{p.sub && <small class="mono">{p.sub}</small>}</span>{p.children}</div></Card>;
