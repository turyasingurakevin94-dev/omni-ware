/*
 * A role's jobs in the owner's words: every task docs/decision-rights.md grants, its word and the group it is listed
 * under on a person's page. The words are 0203's
 * own (ow_task_word), so the switch says what the other phone will. `asks`: the roles whose asks it answers (the table's "Proposes"), for "Only you can now".
 */
import type { HireRole, PersonRole } from './types.ts';

export type Group = 'Prices' | 'Credit' | 'Orders' | 'Stock' | 'Money' | 'Items' | 'Customers' | 'Team';
export const GROUPS: Group[] = ['Prices', 'Credit', 'Orders', 'Stock', 'Money', 'Items', 'Customers', 'Team'];
export interface TaskInfo { word: string; group: Group; asks: string[] }
const t = (word: string, group: Group, ...asks: string[]): TaskInfo => ({ word, group, asks });

export const TASKS: Record<string, TaskInfo> = {
  'price.approve': t('Set a price', 'Prices', 'sales', 'buyer'), 'markup.set': t('Markups', 'Prices'), 'margin.see': t('See costs', 'Prices'),
  'line.reprice': t('Take a new cost', 'Prices'), 'price.list': t('The price list', 'Prices'), 'price.confirm': t('Confirm prices', 'Prices'),
  'credit.release': t('On credit', 'Credit', 'sales', 'store'), 'credit.set': t('Limits', 'Credit', 'sales', 'accounts'),
  'debt.open': t('Opening balances', 'Credit', 'accounts'), 'promise.record': t('Promises', 'Credit'),
  'invoice.void': t('Void', 'Orders', 'sales', 'accounts'), 'order.cancel': t('Cancel', 'Orders', 'sales'), 'credit_note.raise': t('Credit notes', 'Orders', 'sales', 'accounts'),
  'pick.settle': t('Packed short', 'Orders', 'store'), 'agent.change': t('Agents’ asks', 'Orders'), 'invoice.make': t('Bill an order', 'Orders'), 'invoice.send': t('Send bills', 'Orders'),
  'order.move': t('Move orders on', 'Orders'), 'order.assign': t('Give a job', 'Orders'), 'quote.make': t('Take orders', 'Orders'), 'counter.sell': t('Sell at the counter', 'Orders'),
  'cancel.ask': t('Ask to cancel', 'Orders'), 'order.pick': t('Pack', 'Orders'), 'order.load': t('Load', 'Orders'), 'order.deliver': t('Deliver', 'Orders'), 'route.lock': t('Lock a route', 'Orders'),
  'supplier.confirm': t('Ask suppliers', 'Orders'), 'line.switch': t('Switch supplier', 'Orders'), 'line.drop': t('Drop a line', 'Orders'),
  'stock.writeoff': t('Write-offs', 'Stock', 'store'), 'trip.difference': t('Check-ins', 'Stock', 'store'), 'restock.hold': t('Restock', 'Stock', 'buyer'), 'stock.correct': t('Stock takes', 'Stock', 'store'),
  'stock.count': t('Count the shelf', 'Stock'), 'stock.receive': t('Put on the shelf', 'Stock'), 'stock.report': t('Report damage', 'Stock'), 'trip.checkin': t('Check trips in', 'Stock'),
  'trip.collect': t('Ride a trip', 'Stock'), 'trip.plan': t('Plan trips', 'Stock'), 'buy.restock': t('Buy for the shelf', 'Stock'),
  'payment.receive': t('Take money', 'Money'), 'statement.send': t('Send statements', 'Money'), 'day.count': t('Count the money', 'Money'), 'day.close': t('Close the day', 'Money'),
  'day.open': t('Open a day again', 'Money'), 'variance.book': t('Short and over', 'Money'), 'bill.pay': t('Pay bills', 'Money'), 'bill.record': t('Record bills', 'Money'), 'consign.settle': t('Goods left with us', 'Money'),
  'cash.expense': t('Money out', 'Money'), 'cash.income': t('Money in', 'Money'), 'cash.transfer': t('Move money', 'Money'), 'payment.edit': t('Correct money', 'Money', 'sales', 'manager'),
  'payroll.run': t('Wages and rent', 'Money'), 'loan.edit': t('Loans', 'Money'), 'asset.edit': t('Assets', 'Money'), 'agent.pay': t('Pay agents', 'Money'), 'trip.cash': t('Trip cash', 'Money', 'buyer'), 'finance.see': t('See the money', 'Money'),
  'sourcing.lead': t('Find items', 'Items', 'sales'), 'product.edit': t('Items', 'Items'), 'supplier.edit': t('Suppliers', 'Items'), 'sourcing.ask': t('Ask for an item', 'Items'),
  'customer.edit': t('Edit customers', 'Customers'), 'customer.merge': t('Merge customers', 'Customers', 'sales'), 'msg.reply': t('Reply in chats', 'Customers'), 'chat.take': t('Take a chat', 'Customers'), 'chat.move': t('Move chats', 'Customers'),
  'goal.set': t('Goals', 'Team'), 'team.limits': t('Stage limits', 'Team'), 'team.nudge': t('Nudge', 'Team'),
};
/** A task this file does not know yet is still listed, by its own name. */
export const taskOf = (task: string): TaskInfo => TASKS[task] || { word: task.replace(/[._]/g, ' '), group: 'Orders', asks: [] };

/** The login role a staff role signs in with (supabase/functions/invite-worker DESK_ROLES). */
export const loginRole = (r: PersonRole): string => (r === 'worker' || r === 'delivery' ? 'staff' : r);

/** The team's cards, in the canvas's order, and the word of each role. A yard worker is Store on screen. */
export const ROLE_WORD: Record<PersonRole, string> = { manager: 'Manager', accounts: 'Accounts', sourcing: 'Sourcing', buyer: 'Buyer', sales: 'Sales', store: 'Store', worker: 'Store', delivery: 'Driver', owner: 'Owner', admin: 'Owner' };
export const TEAM_ORDER: { word: string; roles: PersonRole[] }[] = [
  { word: 'Manager', roles: ['manager'] }, { word: 'Accounts', roles: ['accounts'] }, { word: 'Sourcing', roles: ['sourcing'] }, { word: 'Drivers', roles: ['delivery'] },
  { word: 'Buyer', roles: ['buyer'] }, { word: 'Sales', roles: ['sales'] }, { word: 'Store', roles: ['store', 'worker'] },
];
/** The roles Hire offers, first row then second. */
export const HIRE_ROLES: HireRole[] = ['sales', 'store', 'buyer', 'delivery', 'manager', 'accounts', 'sourcing'];

/* ---- the kinds of decision (handover.md §1) ---- */
export type KindGroup = 'Prices' | 'Credit' | 'Orders' | 'Stock' | 'Money' | 'Items' | 'Customers' | 'Team';
const KINDS: [KindGroup, number[]][] = [
  ['Prices', [1, 2, 3, 31, 32, 35]], ['Credit', [4, 5, 6, 7]], ['Orders', [9, 10, 11, 12, 13, 14, 20, 36]], ['Stock', [15, 16, 17, 18]],
  ['Money', [22, 23, 24, 25, 26, 27, 28, 29, 30, 37]], ['Items', [33, 34]], ['Customers', [8, 21]], ['Team', [19]],
];
export const kindGroup = (kind: number): KindGroup => (KINDS.find(([, ks]) => ks.includes(kind)) || ['Orders'])[0] as KindGroup;
