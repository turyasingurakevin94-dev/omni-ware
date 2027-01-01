/*
 * The shop delivers, as the Agent app's own sheet draws it (agent.html openDeliverySheet; Kevin, 1 Jan 2027; it
 * supersedes canvas SL17 and SL36): one card already filled in, where it goes, who receives it and the phone the
 * driver calls, then when, then the shop's fee. Every field is typed where it stands. Sales may change the fee
 * (spec 04 Q2). Done puts it in the dock; with no place yet, it puts the caret in the place.
 */
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { deliveryFor, serviceAmount } from '../../../core/services.ts';
import { avatarStyle } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { sheet } from '../../../ui/sheet.tsx';
import { books } from '../shell/store.ts';
import { Frame } from './Frame.tsx';
import { cur, setDelivery, type When } from './model.ts';
import './delivery.css';

const WHEN: [When, string, string][] = [['today-pm', 'Today', 'afternoon'], ['tomorrow-am', 'Tomorrow', 'morning'], ['tomorrow-pm', 'Tomorrow', 'afternoon']];
const typed = (e: Event): string => (e.target as HTMLInputElement).value;

export function DeliverySheet(): JSX.Element | null {
  const b = books.value, x = cur.value;
  const c = b && x && x.customerId ? b.customers.find((y) => y.id === x.customerId) || null : null;
  const area = c ? c.place : '', sv = b ? deliveryFor(b.settings.services, area) : null;
  const had = x && x.delivery, oldFee = x ? x.charges.find((ch) => /^Delivery/.test(ch.label)) : null;
  const [where, setWhere] = useState(had ? had.where : c ? c.address : '');
  const [who, setWho] = useState(had ? had.who : c ? c.name : '');
  const [phone, setPhone] = useState(had ? had.phone : c ? c.phone : '');
  const [when, setWhen] = useState<When>(had ? had.when : 'today-pm');
  const [fee, setFee] = useState(oldFee ? oldFee.value : sv && x && !had ? serviceAmount(sv, x.lines) : 0);
  const [missing, setMissing] = useState(false), place = useRef<HTMLInputElement>(null), [fresh] = useState(!where.trim());
  if (!b || !x) return null;
  const saved = !!c && !!where.trim() && where.trim() === c.address.trim();
  const shops = !!sv && fee > 0 && fee === serviceAmount(sv, x.lines);
  const done = () => {
    if (!where.trim()) { setMissing(true); if (place.current) place.current.focus(); return; }
    setDelivery({ where: where.trim(), who: who.trim(), phone: phone.trim(), when }, fee, area); sheet.close();
  };
  return (
    <Frame title="The shop delivers" sub={c ? `To ${c.name}` : 'Walk-in order'} class="sl-dl" onClose={sheet.close} pad="14px 16px 20px" gap={14}
      icon={<span aria-hidden="true" class="sl-dl-van"><Icon name="truck" size={24} stroke={1.9} /></span>}
      foot={<button type="button" class="sl-dl-done" onClick={done}>Done<Icon name="check" size={18} stroke={2.6} /></button>}>
      <div class="sl-dl-card">
        <label class="sl-dl-r">
          <span aria-hidden="true" class="sl-dl-ic good"><Icon name="pin" size={20} stroke={2} /></span>
          <span class="sl-dl-b">
            <span class={missing && !where.trim() ? 'sl-dl-k bad' : 'sl-dl-k'}>{missing && !where.trim() ? 'Say where it goes' : 'Where'}{saved && <span class="sl-dl-saved">saved</span>}</span>
            <input ref={place} value={where} placeholder="e.g. Plot 12, Ntinda Rd" aria-label="Where it goes" autocomplete="off" autoFocus={fresh} onInput={(e) => setWhere(typed(e))} />
          </span>
          <span aria-hidden="true" class="sl-dl-pen"><Icon name="pen" size={16} stroke={2} /></span>
        </label>
        <div class="sl-dl-r">
          {c ? <span aria-hidden="true" class="ow-av sl-dl-av" style={avatarStyle({ initials: c.initials, tint: c.tint, size: 40, font: 13 })}>{c.initials}</span>
            : <span aria-hidden="true" class="sl-dl-ic"><Icon name="person" size={20} stroke={2} /></span>}
          <span class="sl-dl-b">
            <span class="sl-dl-k">Who receives · the driver calls</span>
            <span class="sl-dl-two">
              <input value={who} placeholder="Name" aria-label="Who receives it" autocomplete="off" onInput={(e) => setWho(typed(e))} />
              <input type="tel" inputMode="tel" value={phone} placeholder="Phone" aria-label="Their phone" autocomplete="off" onInput={(e) => setPhone(typed(e))} />
            </span>
          </span>
        </div>
      </div>
      <div class="sl-dl-w">
        <span class="sl-dl-h">When</span>
        <div role="radiogroup" aria-label="When" class="sl-dl-when">
          {WHEN.map(([k, d, t]) => <button key={k} type="button" role="radio" aria-checked={when === k} onClick={() => setWhen(k)}><b>{d}</b><span>{t}</span></button>)}
        </div>
      </div>
      <label class="sl-dl-fee">
        <span class="sl-dl-b"><b>Delivery fee</b><span>{shops ? 'Set by the shop' : 'Added to the bill'}</span></span>
        <input class="mono" inputMode="numeric" value={fee ? fig(fee, false, true) : ''} placeholder="0" aria-label="Delivery fee" autocomplete="off"
          onInput={(e) => { const t = e.target as HTMLInputElement, n = Number(t.value.replace(/\D/g, '').slice(0, 9)); setFee(n); t.value = n ? fig(n, false, true) : ''; }} />
        <span aria-hidden="true" class="sl-dl-pen"><Icon name="pen" size={16} stroke={2} /></span>
      </label>
    </Frame>
  );
}
