/*
 * P03 · A page head, a tab's root (LANGUAGE.md §3 P03; as built: OR01,
 * CU01, CU03): the radial navy head, the title 26/800 with its count in
 * mint, glass icon buttons and one white add button, then ONE line of the
 * page's picture, then the search field on navy.
 *
 *   <PageHead title="Customers" count={38}
 *     actions={[{ icon: 'share', label: "Share the shop's price list", on: … }, { icon: 'person-plus', label: 'New customer', on: …, white: true }]}
 *     search={{ placeholder: 'Name, phone or place', label: 'Find a customer', value: q, onInput: setQ }}>
 *     <HeadStat amount={1910000} word="owed" pill="4 owe" bar={{ parts: […], legend: […], label: '…' }} />
 *   </PageHead>
 *
 * The pictures: HeadStat (P03a, with its owed bar), WeekStrip (P03c).
 */
import type { ComponentChildren, JSX } from 'preact';
import { TINTS } from '../core/names.ts';
import type { Face } from './Avatar.tsx';
import { SplitBar, type BarPart } from './Bar.tsx';
import { Icon, type IconName } from './icons.tsx';
import { fig } from './Money.tsx';
import { NavyPill } from './Pill.tsx';
import { Search, type SearchProps } from './Search.tsx';
import { cx, type Fig } from './util.tsx';
import './pagehead.css';

export interface HeadAction { icon: IconName; label: string; on: () => void; white?: boolean }

export interface PageHeadProps {
  title: string;
  count?: Fig;
  actions?: HeadAction[];
  search?: SearchProps;
  /** The page's one picture. */
  children?: ComponentChildren;
  /** A pushed page (the Store's Alerts, With Ruth): the glass Back before the title (NAV-08). */
  onBack?: () => void;
}

export function PageHead(p: PageHeadProps): JSX.Element {
  return (
    <header class={cx('ow-phead', p.onBack && 'back')}>
      <div class="ow-phead-top">
        {p.onBack && <button type="button" class="ow-phead-b" aria-label="Back" onClick={p.onBack}><Icon name="back" size={20} stroke={2.2} /></button>}
        <h1>{p.title}{p.count != null && <span class="mono">{fig(p.count)}</span>}</h1>
        {(p.actions || []).map((a) => (
          <button key={a.label} type="button" class={cx('ow-phead-b', a.white && 'white')} aria-label={a.label} onClick={a.on}>
            <Icon name={a.icon} size={20} stroke={2} />
          </button>
        ))}
      </div>
      {p.children}
      {p.search && <Search {...p.search} tone="navy" />}
    </header>
  );
}

export interface HeadBarProps {
  parts: BarPart[];
  legend: { dot: string; text: string; b?: string }[];
  /** The bar's words for a screen reader. */
  label: string;
}

/** P03a · the stat line: "UGX 1,910,000 owed" and its pill, optionally a label above and a bar with a legend under. */
export function HeadStat(p: { amount: Fig; word?: string; label?: string; pill?: string; bar?: HeadBarProps }): JSX.Element {
  const fig0 = <span class="ow-hstat-fig"><span>UGX</span><span class="mono">{fig(p.amount)}</span>{p.word && <span class="w">{p.word}</span>}</span>;
  return (
    <div class="ow-hstat">
      <div class="ow-hstat-row">
        {p.label ? <span class="ow-hstat-col"><span class="ow-hstat-l">{p.label}</span>{fig0}</span> : fig0}
        {p.pill && <NavyPill tone="amber" small>{p.pill}</NavyPill>}
      </div>
      {p.bar && (
        <div class="ow-hstat-bar">
          <SplitBar parts={p.bar.parts.map((x) => ({ min: 6, ...x }))} label={p.bar.label} />
          <span aria-hidden="true" class="ow-hstat-legend">
            {p.bar.legend.map((l, i) => <span key={i}><span style={{ background: l.dot }} />{l.text}{l.b && <b class="mono">{l.b}</b>}</span>)}
          </span>
        </div>
      )}
    </div>
  );
}

export interface WeekDay {
  name: string;
  count: number;
  /** Who is due, as their tint dots; or `dots`, any colours (the ones a list does not name: soft dots, CU03). */
  faces?: Face[];
  dots?: string[];
  kind?: 'late' | 'today';
  selected?: boolean;
  on: () => void;
}

/** P03c · who is due, the week ahead: seven columns, the count at the top, the faces as dots, the day under. */
export function WeekStrip(p: { days: WeekDay[]; title?: string; hint?: string }): JSX.Element {
  return (
    <div class="ow-week">
      {p.title && <span class="ow-week-h"><span><Icon name="calendar" size={14} stroke={2} />{p.title}</span>{p.hint && <span class="ow-week-hint">{p.hint}</span>}</span>}
      <div class="ow-week-days">
        {p.days.map((d) => (
          <button key={d.name} type="button" class={cx('ow-week-d', d.kind, d.selected && 'sel')} aria-pressed={!!d.selected}
            aria-label={`${d.name}: ${d.count ? d.count + ' due' : 'none due'}`} onClick={d.on}>
            <span class="ow-week-box">
              <span class={cx('mono', !d.count && 'none')}>{d.count || '·'}</span>
              <span class="ow-week-faces">{(d.dots || (d.faces || []).map((f) => (TINTS[f.tint] || TINTS.t4).bg)).slice(0, 3).map((bg, i) => <span key={i} style={{ background: bg }} />)}</span>
            </span>
            <span class="ow-week-n">{d.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
