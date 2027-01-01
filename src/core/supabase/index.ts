/*
 * The real books: the DataSource over Supabase. Reads in read.ts, writes in
 * write.ts, rows mapped in rows.ts. It keeps the last books it read, for
 * what a write needs to know (the highest order number as a floor, the
 * customer list a chat is matched against).
 */
import { outOwed } from '../owing.ts';
import { dataError, type DataSource } from '../datasource.ts';
import { orderTotal } from '../money.ts';
import { invoiceNo } from '../names.ts';
import { startStage } from '../orders.ts';
import { dayOf } from '../time.ts';
import type { Books, Order, Session } from '../types.ts';
import { client, signOutHere, isNetwork, type Sb } from './client.ts';
import { readBooks, readChats, readOrder, readSession, readThread } from './read.ts';
import * as W from './write.ts';
import { chosenShop, forgetShop } from '../shop-choice.ts';
import * as Push from './push.ts';

export function supabaseSource(): DataSource {
  let session: Session | null = null;
  let last: Books | null = null;
  /** Cancel asks made since the books were last read (so a withdraw finds its function before the next read). */
  const cancelAsks = new Set<string>();

  const sb = (): Sb => {
    const c = client();
    if (!c) throw dataError('offline', 'No signal');
    return c.sb;
  };
  const me = (): Session => {
    if (!session) throw dataError('signed-out', 'Sign in again');
    return session;
  };
  const books = async (): Promise<Books> => last || src.books();
  const order = async (id: number): Promise<Order> => {
    const o = (await books()).orders.find((x) => x.id === id);
    if (!o) throw dataError('refused', 'That order is not in the books');
    return o;
  };

  /**
   * An order just written, as the server holds it: that one row, not the whole shop again (live, 28 Dec 2026: Placed
   * stayed blank for seconds). The write went, so a failed read of the one row falls back to the books, as before.
   */
  const placed = async (id: number): Promise<Order> => {
    const o = await readOrder(sb(), me(), id).catch(() => null);
    if (o) { if (last && !last.orders.some((x) => x.id === id)) last = { ...last, orders: [...last.orders, o] }; return o; }
    await src.books();
    return order(id);
  };

  const src: DataSource = {
    kind: 'supabase',
    now: () => Date.now(),
    online: () => typeof navigator === 'undefined' || navigator.onLine !== false,

    async session() {
      session = await readSession(sb(), undefined, undefined, chosenShop());
      return session;
    },
    async signIn(email, password) {
      const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw isNetwork(error) ? dataError('offline', 'No signal') : dataError('refused', String(error.message || error));
      const s = await src.session();
      if (!s) throw dataError('signed-out', 'Sign in again');
      return s;
    },
    async signOut() {
      // Sign-out clears the copy (spec 06 Q12): every ow-*-snap on this phone (sales.html:6816 owForgetCopies).
      try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && /^ow-[a-z]+-snap:/.test(k)) localStorage.removeItem(k); } } catch (_e) { /* nothing kept */ }
      forgetShop();
      session = null; last = null;
      await signOutHere(sb());
    },

    async books() {
      last = await readBooks(sb(), me(), Date.now());
      return last;
    },
    async chats() {
      return readChats(sb(), me().shopId, (await books()).customers, Date.now());
    },
    thread: (chatId) => readThread(sb(), chatId),
    order: (id) => readOrder(sb(), me(), id),

    async placeOrder(d) {
      const b = await books(), now = Date.now();
      const cust = d.customerId ? b.customers.find((c) => c.id === d.customerId) || null : null;
      const total = orderTotal({ lines: d.lines, charges: d.charges, discount: 0, credit: d.credit });
      const stage = startStage(d, b.items, cust, dayOf(now), b.settings.holdDays, total, cust ? outOwed(b.orders, cust.id) : 0);
      const id = await W.placeOrder(sb(), me(), d, stage, now);
      return placed(id);
    },
    async counterSale(d, pay) {
      const r = await W.counterSale(sb(), me(), d, pay, Date.now());
      return { order: await placed(r.id), invoice: r.invoice || invoiceNo(r.id), paid: r.paid, change: r.change, waiting: r.waiting };
    },
    async counterLines(orderId, lines) { await W.counterLines(sb(), me(), orderId, lines, Date.now()); },
    async markPriceTold(orderId) { await W.markPriceTold(sb(), me(), orderId, Date.now()); },
    async setClientPhone(orderId, phone) { await W.setClientPhone(sb(), me(), orderId, phone); },
    async assignOrder(orderId, customerId) {
      const c = (await books()).customers.find((x) => x.id === customerId);
      if (!c) throw dataError('refused', 'That customer is not in the books', 'P0002');
      await W.assignOrder(sb(), me(), orderId, c);
    },
    async askBill(a) { return W.askBill(sb(), me(), await order(a.orderId), a); },
    async withdrawBillAsk(id) {
      // A cancel ask is withdrawn through its own function (0181); a void or credit ask through 0123's.
      const ask = (await books()).billAsks.find((x) => x.id === id);
      if (cancelAsks.has(id) || (ask && ask.kind === 'cancel')) await W.withdrawCancelAsk(sb(), id);
      else await W.withdrawBillAsk(sb(), id);
    },
    async askCancel(orderId, why, note) {
      const ask = await W.askCancel(sb(), me(), await order(orderId), why, note);
      cancelAsks.add(ask.id);
      return ask;
    },

    async receivePayment(a) {
      const r = await W.receivePayment(sb(), me(), a);
      const b = await src.books();
      const ids = new Set(r.rows.map((x) => Number(x.id)));
      return { payments: b.payments.filter((p) => ids.has(p.id)), amount: r.amount, before: r.before, after: r.after, deposit: r.deposit, change: a.over === 'change' ? Math.max(0, a.amount - r.amount) : 0 };
    },
    async recordPromise(a) {
      const b = await books();
      return W.recordPromise(sb(), me(), a, b.promises.reduce((m, p) => Math.max(m, p.id), 0), dayOf(Date.now()));
    },
    async askPaymentFix(a) {
      const p = (await books()).payments.find((x) => x.id === a.paymentId);
      return W.askPaymentFix(sb(), me(), { ...a, amount: a.what === 'over' && Number(a.want.over) > 0 ? Number(a.want.over) : p ? p.amount : 0, customerId: p ? p.customerId : null, orderId: p ? p.orderId : null });
    },
    async withdrawPaymentAsk(id) { await W.withdrawPaymentAsk(sb(), id); },

    async addCustomer(a) {
      const nums = (await books()).customers.map((c) => Number(String(c.id).replace(/[^0-9]/g, '')) || 0);
      return W.addCustomer(sb(), me(), a, nums.length ? Math.max(...nums) : 0);
    },

    async askSourcing(a) {
      const name = a.name.trim().toLowerCase();
      const lead = (await books()).asks.find((x) => x.status !== 'dropped' && x.name.trim().toLowerCase() === name) || null;
      return W.askSourcing(sb(), me(), a, lead ? lead.id : null, Date.now());
    },
    logSearchMiss(words, clientName) { try { W.logSearchMiss(sb(), me(), words, clientName); } catch (_e) { /* fire and forget */ } },
    pushState: () => Push.pushState(),
    pushOn: () => Push.pushOn(sb(), me()),
    pushOff: () => Push.pushOff(sb(), me()),

    send: (chatId, text) => W.waSend(sb(), me(), chatId, text, false, Date.now()),
    statementSent: (customerId, key) => W.statementSent(sb(), me(), customerId, key),
    sendTemplate: (chatId, text) => W.waSend(sb(), me(), chatId, text, true, Date.now()),
    sendImage: (chatId, file, caption) => W.waSendImage(sb(), me(), chatId, file, caption, Date.now()),
    sendCatalog: (chatId) => W.waSendCatalog(sb(), me(), chatId, Date.now()),
    deliveryPhoto: (path) => W.deliveryPhoto(sb(), path),
    media: (messageId) => W.waMedia(sb(), me(), messageId),
    note: (chatId, body, mentions) => W.addNote(sb(), me(), chatId, body, mentions || [], Date.now()),
    take: (chatId) => W.takeChat(sb(), chatId),
    give: (chatId, to, note) => W.giveChat(sb(), chatId, to, note),
    markRead: (chatId) => W.markRead(sb(), chatId, Date.now()),
    touch(chatId, typing) { try { W.touch(sb(), me(), chatId, typing); } catch (_e) { /* fire and forget */ } },
    served: (chatId) => W.served(sb(), me(), chatId),
  };
  return src;
}
