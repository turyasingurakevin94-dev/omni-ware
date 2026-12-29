/*
 * A customer's statement in words, for WhatsApp: the shop, each bill still open, what they owe. One text, whoever
 * sends it (Sales from the chat or the customer, Accounts from Today or Owed).
 */
import { money } from './money.ts';
import { billNo, owingOf } from './owing.ts';
import { dayLabel } from './time.ts';
import type { Books, Customer, Day } from './types.ts';

export function statementText(b: Pick<Books, 'orders' | 'paymentAsks' | 'settings' | 'shop'>, c: Customer, today: Day): string {
  const m = owingOf(b, c, today);
  const lines = m.bills.map((x) => `${billNo(x.id)}${x.undated ? '' : ` · ${dayLabel(x.day)}`} · ${money(x.left)}`);
  return [`${b.shop.name} · statement for ${c.name}`, ...lines, `Owes ${money(m.owes)}`].join('\n');
}
