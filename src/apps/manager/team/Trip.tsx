/*
 * Give a trip (Added3 p4, D-31), on the Team nudge sheet's "Give it to" for someone with a trip not out
 * yet: The trip (its time, its stops and orders, "not out yet"); Who rides it (decision-rights
 * trip.collect: Buyer or Store, in and free; the one who has it now, off); what the rider gets, the push
 * as their phone shows it (`trip.sent`, 0183:677); the dock "Joy · Denis see · Given to Joy" and one white
 * "Give it to Joy", a tap held 10 s with Undo (`giveTrip`). Nobody free: "Nobody else free to ride".
 */
import type { JSX } from 'preact';
import { riders } from '../../../core/manager/jobs.ts';
import type { ManagerBooks, MTrip, Person } from '../../../core/manager/types.ts';
import { hm, JOB, ROLE, whoSee } from '../../../core/manager/words.ts';
import { firstWord, orderNo } from '../../../core/names.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { SectionHead } from '../../../ui/SectionHead.tsx';
import { tapMove } from './Move.tsx';
import { DockMove, Sees } from './Sheet.tsx';
import './trip.css';

/** The rider picked: the one tapped, else the first free one. */
export function riderOf(b: ManagerBooks, t: MTrip, pick: string | null): Person | null {
  const list = riders(b, t).map((r) => r.p);
  return list.find((p) => p.id === pick) || list[0] || null;
}

/** `gave`: given just now (held, sending, sent or waiting): the rider has it now, the one it came from does not. */
export function TripBody(p: { b: ManagerBooks; t: MTrip; from: Person; pick: string | null; onPick: (id: string) => void; gave?: Person | null }): JSX.Element {
  const { b, t, from } = p, gave = p.gave || null;
  const free = gave ? [] : riders(b, t), to = gave || riderOf(b, t, p.pick);
  return (
    <>
      <SectionHead title={JOB.theTrip} meta="1" />
      <div class="mg-tt-card">
        <div class="h"><span class="i"><Icon name="truck" size={18} stroke={2} /></span>
          <span class="t"><b>{'Trip · '}<span class="mono">{hm(t.at)}</span></b>
            <span class="mono">{[`${t.suppliers.length} ${t.suppliers.length === 1 ? 'supplier' : 'suppliers'}`, ...t.orderIds.map(orderNo)].join(' · ')}</span></span>
          <span class="mg-tt-chip">{JOB.notOutYet}</span></div>
        <div class="sups">{t.suppliers.map((s) => <span key={s} class="mg-tt-chip">{s}</span>)}</div>
      </div>
      <SectionHead title={JOB.whoRides} meta={gave ? '' : `${free.length} ${JOB.free}`} />
      <div class="mg-tt-riders" role="radiogroup" aria-label={JOB.whoRides}>
        {gave && (
          <div class="now given"><span class="r" aria-hidden="true" /><Avatar initials={gave.initials} tint={gave.tint} size={36} />
            <span class="t"><b>{gave.name}</b><span>{`${ROLE[gave.role]} · ${JOB.mayRide}`}</span></span><span class="mg-tt-chip good">{JOB.hasItNow}</span></div>
        )}
        {free.map((r) => (
          <button key={r.p.id} type="button" role="radio" aria-checked={!!to && to.id === r.p.id} onClick={() => p.onPick(r.p.id)}>
            <span class="r" aria-hidden="true" /><Avatar initials={r.p.initials} tint={r.p.tint} size={36} />
            <span class="t"><b>{r.p.name}</b><span>{`${ROLE[r.p.role]} · ${JOB.mayRide}`}</span></span><span class="mg-tt-chip good">{JOB.free}</span>
          </button>
        ))}
        <div class="now"><span class="r" aria-hidden="true" /><Avatar initials={from.initials} tint={from.tint} size={36} />
          <span class="t"><b>{from.name}</b><span>{`${ROLE[from.role]}${from.holds ? ` · ${from.holds}` : ''}`}</span></span>{!gave && <span class="mg-tt-chip">{JOB.hasItNow}</span>}</div>
      </div>
      {to && (
        <>
          <SectionHead title={`${firstWord(to.name)} gets`} />
          <div class="mg-tn-phone">
            <div class="mg-tn-push">
              <span class="h"><span class="ic" aria-hidden="true"><Icon name="bell" size={11} stroke={2.4} /></span>{`${ROLE[to.role]} · now`}</span>
              <b>{JOB.tripYours}</b>
              <span class="w">{t.suppliers.length > 1 ? JOB.aRound(t.suppliers[0]) : JOB.toOne(t.suppliers[0] || 'the supplier')}</span>
            </div>
          </div>
        </>
      )}
    </>
  );
}

export function TripDock(p: { b: ManagerBooks; t: MTrip; from: Person; pick: string | null; gave?: Person | null; onGive: (id: string) => void }): JSX.Element {
  const to = p.gave || riderOf(p.b, p.t, p.pick), id = tripMoveId(p.t);
  const name = to ? firstWord(to.name) : '', given = `Given to ${name}`, see = `${whoSee([name, firstWord(p.from.name)])} it`;
  return (
    <>
      {to && <Sees who={[name, firstWord(p.from.name)]} word={given} />}
      <DockMove id={id} icon="swap" word={`Give it to ${name}`} done={`${given} · trip ${hm(p.t.at)}`} sub={see} off={to ? undefined : JOB.nobodyFree}
        on={() => { if (to) { p.onGive(to.id); tapMove(id, `${given} · trip ${hm(p.t.at)}`, 'giveTrip', [p.t.ids, to.id]); } }} />
    </>
  );
}

export const tripMoveId = (t: MTrip): string => 'trip:' + t.id;
