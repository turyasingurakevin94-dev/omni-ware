/*
 * The navy top of a tab (kit.py hero, hello, big), and the head of a full sheet.
 *
 *   <Hero title="Good morning, Namanve" small>…</Hero>      the greeting or the tab's name, the day, Live or No signal, their face
 *   <Owes amount={2660000} size={34} />                     MUKASA OWES YOU · UGX 2,660,000
 *   <SheetTop>…</SheetTop>                                  a sheet whose top is navy: the page under it, the grabber, then this
 */
import type { ComponentChildren, JSX } from 'preact';
import { money } from '../../../core/money.ts';
import { shopShort } from '../../../core/supplier/rules.ts';
import { dayLabel } from '../../../core/time.ts';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { day, now, online } from '../shell/store.ts';
import { Me } from './glyph.tsx';
import './parts.css';

export function Hero(p: { title: string; small?: boolean; class?: string; children?: ComponentChildren }): JSX.Element {
  const d = day.value, on = online.value;
  return (
    <header class={cx('su-hero', p.class)}>
      <div class="su-hello">
        <div><h1 class={p.small ? 'small' : undefined}>{p.title}</h1><p>{dayLabel(now.value)}<span class={on ? 'live' : 'live no'}><i />{on ? 'Live' : 'No signal'}</span></p></div>
        {d && <button type="button" class="su-me" aria-label="You" onClick={() => nav.push('you')}><Me name={d.me.name} onNavy /></button>}
      </div>
      {p.children}
    </header>
  );
}

export function Owes(p: { amount: number; size?: number }): JSX.Element {
  const d = day.value, s = p.size || 42;
  return <div class="su-owes"><span>{shopShort(d ? d.shop.name : '')} owes you</span><b class="mono" style={{ fontSize: `${s}px` }}><small style={{ fontSize: `${Math.round(s * 0.42)}px` }}>UGX</small>{money(p.amount)}</b></div>;
}

export const SheetTop = (p: { children: ComponentChildren }): JSX.Element => <div class="su-top"><div class="in"><span aria-hidden="true" class="grab" />{p.children}</div></div>;
