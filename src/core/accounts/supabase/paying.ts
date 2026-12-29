/*
 * What the shop pays, from its rows: suppliers' bills (accounts.html:1807 purchaseInvoiceTotal), goods left with us
 * and sold (4999 consignmentAccrued), wages and rent (4409 dueCostOf, 6718 dueFor), loans (loan.ts), assets, agents'
 * bonuses.
 */
import { whole } from '../../money.ts';
import { initials, phoneText, tintFor } from '../../names.ts';
import type { Row } from '../../supabase/client.ts';
import { addDays, monthOf } from '../../time.ts';
import type { Day, Ms, UGX } from '../../types.ts';
import { loanNext } from '../loan.ts';
import type { AccountsBooks, BillLine, Consigned, DayOff, LineKind, Loan, Rent, SupplierBill, Wage } from '../types.ts';
import { WAGE_DAYS, wageWith } from '../wages.ts';
import type { Raw } from './read.ts';

const num = (v: unknown): number => Number(v) || 0;
const str = (v: unknown): string => (v == null ? '' : String(v));
const ms = (v: unknown): Ms | null => { const n = typeof v === 'number' ? v : Date.parse(str(v)); return Number.isNaN(n) ? null : n; };
const list = (v: unknown): Row[] => (Array.isArray(v) ? v : []);
const day = (v: unknown): Day => str(v).slice(0, 10);

function billOf(b: Row, names: Map<string, string>): SupplierBill {
  // What they owe us is a row of its own (0197): what it was, and what is left to take off their bills.
  const p: Row = b.payload || {}, items = list(p.owesUs ? p.owedLines : p.items), supplierId = str(p.supplierId);
  const total = items.reduce((s, x) => s + num(x.qty) * num(x.price), 0) + Math.max(0, num(p.transport)) - list(p.credits).reduce((s, c) => s + (c.voided ? 0 : num(c.amount)), 0);
  return {
    id: str(b.id), supplierId, supplier: names.get(supplierId) || str(p.supplierName) || 'Supplier', number: str(p.supplierRef || p.number), day: day(b.date || p.date), due: p.dueDate ? day(p.dueDate) : null,
    lines: items.map((x): BillLine => ({ productId: x.productId ? str(x.productId) : null, name: str(x.productName || x.name), qty: num(x.qty), unit: str(x.unit), price: x.price == null ? null : num(x.price) })),
    total: whole(p.owesUs ? p.owed : total), paid: whole(p.owesUs ? num(p.owed) - num(p.owedLeft) : p.amountPaid), payments: list(p.payments).map((x) => ({ at: ms(x.at), day: day(x.date), amount: whole(x.amount), account: x.account === 'momo' || x.account === 'bank' || x.account === 'cash' ? x.account : null })),
    deliveryId: p.deliveryId || p.tripId ? str(p.deliveryId || p.tripId) : null, owesUs: !!p.owesUs, orderId: b.quote_id == null ? null : num(b.quote_id), recordedAt: p.recordedBy ? ms(list(p.docLog)[0]?.at) || ms(b.created_at) : null, recordedBy: p.recordedBy ? str(p.recordedBy) : null,
  };
}

/** Goods left with us: their lots that went out on billed orders, less what was paid for them (0197 pay_bills). */
function consignedOf(raw: Raw, names: Map<string, string>): Consigned[] {
  const by = new Map<string, { owed: UGX; lines: BillLine[] }>();
  [...raw.quotes].filter((q) => q.invoiced && !q.voided && !q.qa).sort((a, b) => num(b.id) - num(a.id)).forEach((q) => list(q.payload && q.payload.items).forEach((it) => list(it._stockLots).forEach((l) => {
    if (!l.consign) return;
    const k = str(l.consign), c = by.get(k) || { owed: 0, lines: [] };
    c.owed += num(l.qty) * num(l.cost);
    c.lines.push({ productId: it.productId ? str(it.productId) : null, name: str(it.productName), qty: num(l.qty), unit: str(it.unit), price: num(l.cost) });
    by.set(k, c);
  })));
  raw.bills.forEach((b) => { const p: Row = b.payload || {}, c = by.get(str(p.supplierId)); if (c && p.consignSettlement && !p.voided) c.owed -= num(p.amountPaid); });
  return [...by].filter(([, c]) => whole(c.owed) > 0).map(([supplierId, c]) => {
    // The newest sold are the ones not settled yet.
    let left = c.owed; const lines: BillLine[] = [];
    c.lines.forEach((l) => { if (left <= 0) return; left -= l.qty * (l.price || 0); const had = lines.find((x) => x.productId === l.productId && x.price === l.price); if (had) had.qty += l.qty; else lines.push({ ...l }); });
    return { supplierId, supplier: names.get(supplierId) || 'Supplier', owed: whole(c.owed), due: null, lines };
  });
}

const monthEnd = (m: string): Day => addDays(`${addDays(m + '-28', 4).slice(0, 7)}-01`, -1);

/** This month's wages from the staff's pay, and any month with a row of its own (accounts.html:6718 dueFor). */
function wagesOf(raw: Raw, month: string): Wage[] {
  const dues = raw.dues.filter((d) => d.kind === 'wage'), out: Wage[] = [];
  const add = (s: Row, m: string, d: Row | null) => {
    const p: Row = (d && d.payload) || {}, basis = str(p.basis || s.pay_basis || 'monthly'), rate = num(d && d.rate != null && num(d.rate) > 0 ? d.rate : s.pay_rate);
    const off = list(p.absences).map((x): DayOff => ({ day: day(x.date), pay: x.paid ? 'full' : x.half ? 'half' : 'none' }));
    // 0197 ow_wage_amount: a month is 30 days, whatever the pay is by.
    const base = basis === 'daily' ? rate * WAGE_DAYS : basis === 'weekly' ? (rate / 7) * WAGE_DAYS : rate;
    const row = d && d.amount != null ? whole(d.amount) : null;
    const name = str(s.name) || 'Staff';
    out.push({
      personId: str(s.id), name, initials: initials(name), tint: tintFor(name), month: m, due: d && d.due_date ? day(d.due_date) : monthEnd(m), base: whole(base), off,
      paid: whole(d && d.paid), paidAt: d && num(d.paid) > 0 ? ms(list(p.payments).slice(-1)[0]?.date) : null,
      // The books' own figure wins where it is not the 30-day sum: a wage typed by hand, or days counted.
      fixed: row != null && row !== wageWith(whole(base), off) ? row : null,
    });
  };
  raw.staff.filter((s) => s.pay_rate != null && ['monthly', 'weekly', 'daily'].includes(str(s.pay_basis))).forEach((s) => {
    const mine = dues.filter((d) => str(d.ref_id) === str(s.id));
    mine.filter((d) => str(d.period) !== month && str(d.period) >= addDays(month + '-01', -62).slice(0, 7)).forEach((d) => add(s, str(d.period), d));
    add(s, month, mine.find((d) => str(d.period) === month) || null);
  });
  return out;
}

function rentsOf(raw: Raw, month: string): Rent[] {
  return raw.rents.flatMap((r) => {
    const mine = raw.dues.filter((d) => d.kind === 'rent' && str(d.ref_id) === str(r.id));
    const one = (m: string, d: Row | null): Rent => ({
      id: `${r.id}:${m}`, landlord: str(r.landlord) || 'Landlord', place: str(r.premises), month: m, due: d && d.due_date ? day(d.due_date) : `${m}-${String(Math.min(28, Math.max(1, num(r.due_day) || 1))).padStart(2, '0')}`,
      amount: whole(d && d.amount != null ? d.amount : r.amount), paid: whole(d && d.paid),
    });
    const now = str(r.start_month) <= month && (!r.end_month || str(r.end_month) >= month);
    return [...mine.filter((d) => str(d.period) < month && num(d.paid) < num(d.amount)).map((d) => one(str(d.period), d)), ...(now ? [one(month, mine.find((d) => str(d.period) === month) || null)] : [])];
  });
}

function loanOf(l: Row): Loan {
  const months = num(l.term_months) || 12, ratePct = num(l.rate_pct), startedOn = day(l.started_on);
  const { next, left } = loanNext({
    principal: num(l.principal), ratePct, method: str(l.method) || 'reducing_balance', months, startedOn, roundTo: num(l.round_to), frequency: str(l.frequency) || 'monthly', fee: num(l.fee_per_instalment),
    repayments: list(l.payload && l.payload.repayments).map((x) => ({ date: x.date ? day(x.date) : null, amount: num(x.amount) })),
  });
  return { id: str(l.id), lender: str(l.lender) || 'Loan', months, ratePct, startedOn, left, next };
}

/** Who a line of the book paid or was paid by, where the words on it can't say it. */
export interface Whose { who: string; kind?: LineKind }

/** By receipt, from the rows each payment was written on: a month's wage or rent, a loan, a bonus, an asset, goods left with us. */
export function whoOf(raw: Raw): Map<number, Whose> {
  const out = new Map<number, Whose>(), put = (id: unknown, who: unknown, kind?: LineKind) => { if (id != null && str(who)) out.set(num(id), { who: str(who), ...(kind ? { kind } : {}) }); };
  const name = (rows: Row[], id: unknown, key = 'name') => { const r = rows.find((x) => str(x.id) === str(id)); return r && r[key]; };
  raw.dues.forEach((d) => list(d.payload && d.payload.payments).forEach((p) => put(p.cashTxnId, d.kind === 'rent' ? name(raw.rents, d.ref_id, 'landlord') : name(raw.staff, d.ref_id))));
  raw.loans.forEach((l) => { put(l.cash_txn_id, l.lender); list(l.payload && l.payload.repayments).forEach((p) => put(p.cashTxnId, l.lender)); });
  raw.claims.forEach((c) => put(c.cash_txn_id, name(raw.agents, c.agent_id)));
  raw.assets.forEach((a) => { put(a.cash_txn_id, a.name); put(a.disposal_cash_txn_id, a.name); });
  raw.bills.filter((b) => b.payload && b.payload.consignSettlement).forEach((b) => list(b.payload.payments).forEach((p) => put(p.cashTxnId, name(raw.suppliers, b.payload.supplierId) || b.payload.supplierName, 'consignor')));
  return out;
}

type Paying = Pick<AccountsBooks, 'suppliers' | 'bills' | 'consigned' | 'wages' | 'rents' | 'loans' | 'assets' | 'agents' | 'bonuses'>;

export function payingOf(raw: Raw, today: Day): Paying {
  const names = new Map(raw.suppliers.map((s) => [str(s.id), str(s.name)])), month = monthOf(today);
  return {
    suppliers: raw.suppliers.map((s) => { const name = str(s.name); return { id: str(s.id), name, initials: initials(name), phone: phoneText(s.phone || ''), termsDays: s.terms_days == null ? null : num(s.terms_days), sells: str(s.sells || s.category) }; }),
    bills: raw.bills.filter((b) => b.payload && !b.payload.voided && !b.payload.consignSettlement).map((b) => billOf(b, names)),
    consigned: consignedOf(raw, names), wages: wagesOf(raw, month), rents: rentsOf(raw, month),
    loans: raw.loans.filter((l) => !l.closed_on).map(loanOf),
    assets: raw.assets.map((a) => ({ id: str(a.id), name: str(a.name), cost: whole(a.cost), boughtOn: day(a.acquired_on), years: a.life_months ? Math.round((num(a.life_months) / 12) * 10) / 10 : 0, soldOn: a.disposed_on ? day(a.disposed_on) : null })),
    agents: raw.agents.map((a) => { const name = str(a.name) || 'Agent'; return { id: str(a.id), name, initials: initials(name), tint: tintFor(name), phone: phoneText(a.phone || '') }; }),
    bonuses: raw.claims.map((c) => ({ id: str(c.id), agentId: str(c.agent_id), month: str(c.month), amount: whole(c.bonus_amount), askedAt: ms(c.requested_at) || 0, paidAt: c.status === 'paid' ? ms(c.paid_at) || 1 : null })),
  };
}
