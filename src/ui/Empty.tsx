/*
 * The first-day checklist (one done, the next ones live), and the nothing-found mark.
 * An empty list is ui/Calm.tsx: one card that says so. No drawn rows of what is to come.
 */
import type { JSX } from 'preact';
import { GroupCard } from './ActRow.tsx';
import { Duo, Icon, phSearch, type IconName } from './icons.tsx';
import { Tap, cx } from './util.tsx';
import './empty.css';

export interface FirstMove {
  done?: boolean;
  icon?: IconName;
  /** The icon's stroke (2.2 for a +, 2 for the others). */
  stroke?: number;
  title: string;
  sub: string;
  on?: () => void;
}

/** "Get going": a white group card of 60 px rows; done struck through, the next ones live with a chevron. */
export function Checklist(p: { steps: FirstMove[] }): JSX.Element {
  return (
    <GroupCard pad={14}>
      {p.steps.map((s, i) => {
        const inner = (
          <>
            <span aria-hidden="true" class={'ow-step-disc' + (s.done ? ' done' : '')}>
              {s.done ? <Icon name="check" size={14} stroke={3} /> : s.icon && <Icon name={s.icon} size={15} stroke={s.stroke || 2.2} />}
            </span>
            <span class="ow-step-t"><span>{s.title}</span><span>{s.sub}</span></span>
            {!s.done && <span aria-hidden="true" class="ow-chev"><Icon name="chevron-right" size={16} stroke={2.2} /></span>}
          </>
        );
        return s.done || !s.on
          ? <div key={i} class={'ow-step' + (s.done ? ' done' : '')}>{inner}</div>
          : <Tap key={i} on={s.on} class="ow-step">{inner}</Tap>;
      })}
    </GroupCard>
  );
}

/**
 * The nothing-found mark: the lens in a soft disc with an amber "?". big: 84 (a page's search:
 * TD14, CH18); else 56 beside its words (KC21, SL09), drawn with the row shadow (`lift`) or a hairline.
 */
export function NoneMark(p: { big?: boolean; lift?: boolean }): JSX.Element {
  return (
    <span aria-hidden="true" class={cx('ow-nonemark', p.big ? 'big' : p.lift && 'lift')}>
      <Duo i={phSearch} size={p.big ? 40 : 26} color={p.big ? '#8A93A3' : '#5F6980'} /><span>?</span>
    </span>
  );
}
