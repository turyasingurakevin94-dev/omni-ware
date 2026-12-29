/*
 * "Statement · on WhatsApp" (CU10's third act): what they owe, bill by bill,
 * sent into their own chat. Through act(), so with no signal it is kept on
 * the phone and sent when signal comes back. A shut 24-hour window sends it
 * as the shop's reply template (wa-send).
 */
import { isDataError } from '../../../core/datasource.ts';
import { newKey } from '../../../core/key.ts';
import { statementText } from '../../../core/statement.ts';
import { dayOf, replyWindow } from '../../../core/time.ts';
import type { Books, ChatBooks, Customer } from '../../../core/types.ts';
import { act, now } from '../shell/store.ts';
import { short } from './data.ts';

/** Sends it; resolves with the words for the toast. */
export async function sendStatement(b: Books, c: Customer, cb: ChatBooks | null): Promise<string> {
  const chat = cb ? cb.chats.find((x) => x.customerId === c.id) : null;
  if (!chat) return `${short(c.name)} has no WhatsApp chat yet`;
  const text = statementText(b, c, dayOf(now.value)), open = replyWindow(chat.lastInAt, now.value).open;
  try {
    const r = await act(open ? 'send' : 'sendTemplate', chat.id, text);
    if (r.kept) return 'Not sent yet · sends with signal';
    // It went: leave the one record of it, as Accounts does (mark_sent). A record that fails does not unsend it.
    try { await act('statementSent', c.id, newKey()); } catch (_e) { return `Statement sent to ${short(c.name)} · not recorded`; }
    return `Statement sent to ${short(c.name)}`;
  } catch (e) {
    return isDataError(e) ? e.message : 'Not sent · try again';
  }
}
