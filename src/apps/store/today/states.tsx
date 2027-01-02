/*
 * Today's other states: Joy's first day (TD05), the yard not loaded (TD07), who has the yard once it is passed (TD32).
 */
import type { JSX } from 'preact';
import { firstWord } from '../../../core/names.ts';
import { personFace, whoIs } from '../../../core/store/faces.ts';
import type { StoreAsk, YardBooks } from '../../../core/store/types.ts';
import { clock, dayLabel, greeting } from '../../../core/time.ts';
import { avatarStyle, FaceStack, type Face } from '../../../ui/Avatar.tsx';
import { Checklist } from '../../../ui/Empty.tsx';
import { Hero } from '../../../ui/Hero.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { SectionHead } from '../../../ui/SectionHead.tsx';
import { Tap } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { notDone, refresh, registerPush, session } from '../shell/store.ts';

/** TD05: Joy's first day. Get going, who shows you the yard. */
export function FirstDay(p: { b: YardBooks }): JSX.Element {
  const ruth = p.b.people.find((x) => x.role === 'manager');
  const lead = p.b.people.find((x) => x.role === 'store' && x.id !== p.b.me.id && !x.away && x.userId) || p.b.people.find((x) => x.role === 'store' && x.id !== p.b.me.id);
  const alerts = () => { void registerPush(); nav.push('today/you'); };
  return (
    <main class="st-today roomy" data-route="today">
      <SectionHead title="Get going" meta="1 of 3" metaTone="good" />
      <Checklist steps={[
        { done: true, title: 'Signed in', sub: ruth ? `${firstWord(ruth.name)} added you` : 'Your login works' },
        { icon: 'bell', stroke: 2, title: 'Turn on alerts', sub: 'a buzz when a job comes in', on: alerts },
        { icon: 'shelf', stroke: 2, title: 'Walk the shelf', sub: `${p.b.aisles.length} aisles · A to ${String.fromCharCode(64 + Math.max(1, p.b.aisles.length))}`, on: () => nav.tab('shelf') },
      ]} />
      {lead && (
        <div class="st-showyou">
          <FaceStack faces={[personFace(lead) as Face, ...(ruth ? [personFace(ruth) as Face] : [])]} size={32} ground="#FFFFFF" />
          <span class="st-need-t"><span>{`${firstWord(lead.name)} shows you the yard`}</span><span>{ruth ? `${firstWord(ruth.name)} decides counts, returns` : ''}</span></span>
          {lead.phone && <Tap href={'tel:' + lead.phone.replace(/\s/g, '')} label={`Call ${lead.name}`} class="st-call"><Icon name="phone" size={19} stroke={2} /></Tap>}
        </div>
      )}
    </main>
  );
}

/** TD07: the yard could not load. The hero says so, the red card has the code and Try again. */
export function NotLoaded(p: { name: string; n: number }): JSX.Element {
  const nd = notDone.value, code = nd && nd.code ? nd.code : 'ST-104';
  const me = session.value;
  return (
    <>
      <Hero greeting={`${greeting(p.n)}, ${p.name}`} line={dayLabel(p.n)} status="off" statusText="Not loaded"
        me={{ initials: me ? me.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() : '?', tint: 'me' }} onMe={() => nav.push('today/you')}>
        <span class="st-yfig off" aria-label="Jobs: not loaded"><span class="st-yeye">The yard · today<Icon name="chevron-right" size={14} stroke={2.4} style={{ opacity: 0.7 }} /></span>
          <span class="st-ybig"><span class="mono n">—</span><span class="w">jobs left</span></span></span>
        <span class="st-ybarwrap off" aria-label="Not loaded"><span class="st-yleg"><span>Not loaded yet</span><span class="mono">—</span></span></span>
      </Hero>
      <main class="st-today roomy" data-route="today">
        <div role="alert" class="st-failed">
          <div class="st-failed-h">
            <span aria-hidden="true" class="st-failed-ic"><Icon name="warning" size={18} stroke={2.2} /></span>
            <span class="st-failed-t"><b>Could not load the yard</b><span>The yard is fine · this phone couldn't ask</span></span>
          </div>
          <div class="st-failed-f">
            <span class="mono">{`code ${code}`}</span>
            <button type="button" class="st-failed-b" onClick={() => { notDone.value = null; void refresh(true); }}><Icon name="retry" size={15} stroke={2.4} style={{ color: '#6FDCB0' }} />Try again</button>
          </div>
        </div>
      </main>
    </>
  );
}

/** TD32: who has the yard, the same on both phones: "The yard is yours · 6:57 · Jeff passed it", "Lineup has the yard · 6:57 · you passed it". */
export function WhoHasIt(p: { pass: { ask: StoreAsk; to: string | null }; b: YardBooks }): JSX.Element | null {
  const { ask, to } = p.pass, mine = to === p.b.me.id, sent = ask.by === p.b.me.userId;
  const from = whoIs(p.b, ask.by), has = p.b.people.find((x) => x.id === to), other = mine ? from : has;
  if (!mine && !sent) return null;
  return (
    <div role="status" class="st-yours">
      <span aria-hidden="true" class="st-yours-ic"><Icon name={mine ? 'check' : 'hand-over'} size={16} stroke={mine ? 3 : 2.2} /></span>
      <span class="st-yours-t"><b>{mine ? 'The yard is yours' : `${firstWord(has ? has.name : String(ask.payload.toName || 'Your colleague'))} has the yard`} · <span class="mono">{clock(ask.createdAt)}</span></b>
        <span>{mine ? `${from ? firstWord(from.name) : 'A colleague'} passed it to you` : 'You passed it'}</span></span>
      {other && <span aria-hidden="true" class="ow-av st-yours-f" style={avatarStyle({ ...personFace(other), size: 28 })}>{other.initials}</span>}
    </div>
  );
}
