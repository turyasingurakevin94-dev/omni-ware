/*
 * sell/order · building an order (SL03–SL27, SL30, SL31): the top bar (who
 * it is for, "Add an item" with "Say it", the aisles), what the books
 * suggest for an empty order, the lines, what they take with them, the
 * order's foot, and the dock that places it.
 *
 * Opened with { customer } (a regular, "" for a walk-in), { draft } (an
 * order still open), { customer, from: 'usual' } (their usual in it),
 * { customer, from: 'again', items } (that order's own lines, OR09), or
 * { customer, from: 'chat', chat } (what they asked on WhatsApp: SL04).
 */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { isDataError } from '../../../core/datasource.ts';
import type { Books, Order } from '../../../core/types.ts';
import { Notice } from '../../../ui/Notice.tsx';
import { sheet } from '../../../ui/sheet.tsx';
import { toast } from '../../../ui/toast.tsx';
import { TopBar, WhoPill } from '../../../ui/TopBar.tsx';
import { nav, stack } from '../shell/nav.ts';
import { endPlacing, isLocked, lock, startPlacing } from '../shell/placing.ts';
import { act, books, flush, me, now, online } from '../shell/store.ts';
import type { ScreenProps } from '../shell/types.ts';
import { askMatch, ChatAsk, fromChat } from './ChatAsk.tsx';
import { enterFind, Find } from './Find.tsx';
import { ChargeLines } from './ChargeLines.tsx';
import { CreditLine, Foot } from './Foot.tsx';
import { whoLine } from './insights.ts';
import { closeLine, Lines, openWarns } from './Lines.tsx';
import { add, cur, forget, itemOf, keep, openId, plain, query, resume, setPrice, start, toDraft } from './model.ts';
import { OrderDock } from './OrderDock.tsx';
import { lastPlaced, sendPicture } from './picture.ts';
import { openAisles, openSwitch, openVoice } from './sheets.tsx';
import { sellAgain, Start, usualInto } from './Start.tsx';
import { Suggest } from './Suggest.tsx';
import { whoOf } from './people.ts';
import './order.css';

function init(b: Books, p: ScreenProps['params']): void {
  if (typeof p.draft === 'string' && p.draft) { if (resume(p.draft)) return; }
  const id = typeof p.customer === 'string' && p.customer ? p.customer : null;
  const fresh = !(cur.value && cur.value.customerId === id && !p.from && !p.draft);
  // A customer added a moment ago is not in the books on this phone yet: New customer hands their name over, or the order would say Walk-in.
  const just = id && typeof p.name === 'string' && p.name ? { name: p.name, phone: typeof p.phone === 'string' ? p.phone : '' } : undefined;
  if (fresh) start(id, { chatId: typeof p.chat === 'number' ? p.chat : null, client: just });
  if (fresh && id && p.from === 'usual') usualInto(b, id);
  if (fresh && p.from === 'chat' && typeof p.chat === 'number') fromChat(b, p.chat);
  // From the counter ("Order in", KC07/KC18), Today ("Start Kato's order with…") or an order's Sell again: [{ itemId, variantIdx?, qty, price? }].
  if (typeof p.items === 'string' && p.items) {
    let list: { itemId: string; variantIdx?: number | null; qty: number; price?: number | null }[] = [];
    try { list = JSON.parse(p.items); } catch (_e) { list = []; }
    // Sell again (OR09, OR27): that order's own lines, at today's prices; never the customer's last order.
    if (p.from === 'again') { if (fresh) sellAgain(b, list); list = []; }
    list.forEach((r) => {
      const it = (r.variantIdx != null && itemOf(b, r.itemId, r.variantIdx)) || b.items.find((i) => i.id === r.itemId);
      if (!it || !(r.qty > 0)) return;
      const l = add(it, r.qty);
      if (r.price != null && r.price !== l.price) setPrice(l.lineId, r.price, b.me.id);
    });
  }
  // From Today ("Sells most", "Or open an aisle"): the order opens at that aisle (SL12).
  if (typeof p.aisle === 'string' && p.aisle) queueMicrotask(() => nav.push('sell/aisle', { aisle: p.aisle as string }));
}

/** Close the order: what is in it is kept under "Still open". */
function close(): void {
  closeLine();
  keep();
  cur.value = null;
  query.value = '';
  if (stack.value.length > 1) nav.back(); else nav.home();
}

export function OrderScreen(p: ScreenProps): JSX.Element {
  const b = books.value;
  const [ready] = useState(() => { if (b) init(b, p.params); return !!b; });
  const [sending, setSending] = useState(false);
  // A line's Undo belongs to this order: it goes when the order closes, never over another tab (SAL-025).
  useEffect(() => () => toast.hide('order'), []);
  if (b && !ready && !cur.value) init(b, p.params);
  const x = cur.value;
  // Kept as she goes, not only when she closes it: the phone shuts an app behind a call, and a long order went with it (LINEUP E3-1).
  useEffect(() => { if (x && !sending) keep(x); }, [x]);
  if (!b || !x) return <main class="sl-order" aria-busy="true" />;
  const who = whoOf(b, x), c = who ? who.known : null, mine = me.value ? me.value.id : '';
  const line = c ? whoLine(b, c, now.value) : null;
  // What was typed is found, unless a sheet took it up (SL21: the hinge's sheet over the order).
  const typing = query.value.trim().length > 0 && !sheet.isOpen;

  // SAL-4: one place per draft — a second slide or Enter while one is out does nothing; a kept place locks
  // the draft and shows Placed in its waiting state (shell/placing.ts).
  const place = async (): Promise<void> => {
    closeLine();
    const now = cur.value;
    if (!now || !startPlacing(now.key)) return;
    setSending(true);
    try {
      const d = toDraft(now);
      const r = await act<Order>('placeOrder', d);
      if (r.kept) {
        lock(d, r.id);
        cur.value = null;
        nav.replace('sell/placed', { draft: now.key });
        return;
      }
      const o = r.value;
      // Placed shows this at once; the books read it back after.
      lastPlaced.value = o;
      forget(now.key);
      cur.value = null;
      if (now.pic && now.chatId != null) void sendPicture(o, now.chatId);
      nav.replace('sell/placed', { id: o.id });
    } catch (e) {
      const why = isDataError(e) && e.code === 'OWCST' ? 'A price is under what it costs the shop' : (e as Error).message;
      toast.show('Not placed', { kind: 'error', sub: why, retry: () => void place() });
    } finally {
      endPlacing(now.key);
      setSending(false);
    }
  };

  return (
    <div class="sl-order">
      <TopBar onClose={close}
        who={who ? <WhoPill on={() => openSwitch()} face={{ initials: who.initials, tint: who.tint }} name={who.name} sub={line ? line.text : who.known ? '' : 'New customer'} dot={line ? line.dot : undefined} isNew={!who.known} />
          : <WhoPill on={() => openSwitch()} face={{ initials: 'WI', tint: 't4' }} name="Walk-in order" />}
        search={{ placeholder: 'Add an item', label: 'Add an item: type its name', value: query.value, onInput: (v) => { query.value = v; }, onEnter: () => enterFind(), onMic: openVoice }}
        onAisles={x.lines.length ? openAisles : undefined} />
      <main class={'sl-main' + (!typing && ((x.lines.length === 0 && c) || (x.lines.length > 0 && (!!askMatch(b, c) || (openId.value != null && !openWarns.value)))) ? ' g12' : '')}>
        {typing ? <Find b={b} c={c} />
          : x.lines.length === 0 ? <Start b={b} c={c} named={!!who && !c} />
          : (
            <>
              <ChatAsk b={b} c={c} />
              <div class={'sl-first' + (plain.value ? ' fill' : '') + (askMatch(b, c) ? ' asked' : '')}>
                <Lines me={mine} extra={<><ChargeLines b={b} /><CreditLine b={b} /></>} />
                {plain.value && <Suggest b={b} c={c} />}
              </div>
              <Foot b={b} c={c} />
            </>
          )}
      </main>
      {!online.value && (
        <Notice kind="offline" class="sl-notice" action={{ label: 'Try again', on: () => { void flush(); } }}>No signal · kept on this phone</Notice>
      )}
      <OrderDock onPlace={place} sending={sending} locked={isLocked(x.key)} />
    </div>
  );
}
