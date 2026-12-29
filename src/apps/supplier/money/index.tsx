/* The Supplier's money area: what is owed, bills, payments, goods left. Each route id it builds is here (shell/routes.ts; BUILD.md). */
import type { ScreenDef } from '../../../ui/stack.ts';
import { AllPaid } from './All.tsx';
import { BillSheet } from './Bill.tsx';
import { MoneyTab } from './MoneyTab.tsx';
import { PaidSheet } from './Paid.tsx';

export const screens: Record<string, ScreenDef> = {
  money: { view: MoneyTab },
  'money/all': { view: AllPaid, tabBar: true },
  'money/bill': { view: BillSheet },
  'money/paid': { view: PaidSheet },
};
