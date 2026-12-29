/*
 * The owner's writes (spec §2), each with the key of its tap. Before 0203 the old functions, which take no key, do what
 * they can: every one of them sets a value, so the same one sent twice leaves the same shop. The rest says it is coming.
 */
import { dataError, isDataError } from '../../datasource.ts';
import { notThere } from '../../accounts/supabase/write.ts';
import { isNetwork, type Row, type Sb } from '../../supabase/client.ts';
import { ok } from '../../supabase/write.ts';
import type { Session } from '../../types.ts';
import type { DeleteCheck, DeleteKind, Said } from '../types.ts';
import { NEXT } from './log.ts';

export interface Ctx { sb: Sb; s: Session }
export const NEEDS = 'needs-0203';
export const next = () => dataError('refused', NEXT, NEEDS);

/** The new function, else `old`: the 0127 one, or null for what has to wait. */
async function call(c: Ctx, fn: string, args: Row, old: (() => Promise<unknown>) | null): Promise<Row> {
  let r: { data: Row; error: unknown };
  try { r = await c.sb.rpc(fn, args); } catch (e) { r = { data: {}, error: e }; }
  if (r.error && !isNetwork(r.error) && notThere(r.error)) {
    if (!old) throw next();
    return ((await old()) || {}) as Row;
  }
  return (await ok(Promise.resolve(r))) || {};
}
const rpc = (c: Ctx, fn: string, args: Row) => ok<Row>(c.sb.rpc(fn, args));

export async function say(c: Ctx, s: Said): Promise<void> {
  const shop = { p_shop_id: c.s.shopId };
  switch (s.do) {
    case 'stepIn':
      await call(c, 'owner_step_in', { p_log_id: s.actId, p_value: s.value, p_key: s.key }, async () => {
        try { return await rpc(c, 'owner_step_in', { p_log_id: s.actId, p_value: s.value }); } catch (e) { throw isDataError(e) && e.code === '0A000' ? next() : e; }
      });
      return;
    case 'setTask': { const a = { ...shop, p_role: s.role, p_task: s.task, p_on: s.on }; await call(c, 'owner_set_task', { ...a, p_key: s.key }, () => rpc(c, 'owner_set_task', a)); return; }
    case 'setNumber': { const a = { ...shop, p_key: s.set, p_value: s.value }; await call(c, 'owner_set_preset', { ...a, p_key_once: s.key }, () => rpc(c, 'owner_set_preset', a)); return; }
    // set_shop_preset takes no key (0122): the same value again changes nothing.
    case 'setMarkup': await rpc(c, 'set_shop_preset', { ...shop, p_key: 'defaultMarkup', p_value: s.value }); return;
    case 'setHold': await rpc(c, 'set_shop_preset', { ...shop, p_key: 'creditHold', p_value: s.value }); return;
    case 'setGoal': await call(c, 'owner_set_goal', { ...shop, p_month: s.month, p_amount: s.amount, p_key: s.key }, null); return;
    case 'setPayments': await payments(c, s.on); return;
    case 'setMyName': await rpc(c, 'set_my_name', { p_shop: c.s.shopId, p_name: s.name }); return;
    case 'savePerson':
      // A login with no staff record gets one with its first change (0204).
      await call(c, s.person.id && s.person.id.startsWith('user:') ? 'owner_save_login' : 'owner_save_person', { ...shop, p_person: s.person, p_key: s.key }, null); return;
  }
}

/**
 * Mobile payments on or off, for a shop whose keys are there (owner and admin write the table by policy, 0022). On: the
 * live keys only, so nobody pays into a test. One already so is left, and not logged again.
 */
async function payments(c: Ctx, on: boolean): Promise<void> {
  const table = () => c.sb.from('shop_payment_providers');
  const all = (await ok<Row[]>(table().select('provider, environment, enabled').eq('shop_id', c.s.shopId).neq('credentials', '{}'))) || [];
  if (!all.length) throw dataError('refused', 'Add the keys on the desk');
  const live = all.filter((x) => x.environment === 'production');
  if (on && !live.length) throw dataError('refused', 'Test keys only');
  const turn = (on ? live : all).filter((x) => !!x.enabled !== on);
  for (const x of turn) {
    const done = (await ok<Row[]>(table().update({ enabled: on, updated_at: new Date().toISOString() }).eq('shop_id', c.s.shopId).eq('provider', x.provider).select('provider'))) || [];
    if (!done.length) throw dataError('refused', 'Only the owner switches mobile payments');
    // As owner.html logs its set-up. The switch has moved: a line that fails does not undo it.
    try {
      await c.sb.from('decision_log').insert({ shop_id: c.s.shopId, by: c.s.userId, by_name: c.s.name, role: c.s.role, task: 'setup.set', what: `${x.provider === 'mtn' ? 'MTN MoMo' : 'Airtel Money'}: ${on ? 'on' : 'off'}`, amount: null, ref: { table: 'shop_payment_providers', id: x.provider }, before: { enabled: !on }, after: { enabled: on } });
    } catch (_e) { /* the log's line only */ }
  }
}

const lines = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
const list = (v: unknown): Row[] => (Array.isArray(v) ? v : []);
export async function deleteCheck(c: Ctx, kind: DeleteKind, id: string): Promise<DeleteCheck> {
  const r = await call(c, 'delete_check', { p_shop_id: c.s.shopId, p_kind: kind, p_id: id }, null);
  return { name: String(r.name || ''), ok: !!r.ok, why: r.why ? String(r.why) : null, owes: r.owes == null ? null : Number(r.owes), goes: lines(r.goes), stays: lines(r.stays),
    checks: list(r.checks).map((x) => ({ words: String(x.words || ''), sub: x.sub ? String(x.sub) : null, ok: x.ok !== false })), sees: list(r.sees).map((x) => ({ id: x.id == null ? null : String(x.id), name: String(x.name || '') })) };
}
export async function deleteForGood(c: Ctx, kind: DeleteKind, id: string, name: string, key: string): Promise<void> {
  await call(c, 'delete_for_good', { p_shop_id: c.s.shopId, p_kind: kind, p_id: id, p_name: name, p_key: key }, null);
}

/** The one-time link (§2 "Signing in"). The invite-worker of before knows no `link` and answers without one. */
export async function link(c: Ctx, personId: string): Promise<string> {
  const wait = dataError('refused', 'Send link comes with the next update', NEEDS);
  let r: Row;
  try { r = await c.sb.functions.invoke('invite-worker', { body: { shopId: c.s.shopId, staffId: personId, link: true } }); } catch (e) { r = { error: e }; }
  if (r.error) {
    if (isNetwork(r.error)) throw dataError('offline', 'No signal');
    let why = '';
    try { why = String((await r.error.context.json()).error || ''); } catch (_e) { /* no words came with it */ }
    // Before the update it asks for an email address.
    throw !why || /email/i.test(why) ? wait : dataError('refused', why);
  }
  const url = r.data && (r.data.link || r.data.url);
  if (typeof url !== 'string' || !/^https:\/\//.test(url)) throw wait;
  return url;
}
