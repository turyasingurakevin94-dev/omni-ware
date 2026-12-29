#!/usr/bin/env node
'use strict';
/*
 * 0204, the Owner's round 1 (docs/audit/owner/ROUND-1.md), on a database holding every migration: a login with no staff
 * record is changed like anybody (OWN-001), a login handle is never anybody's name (OWN-002), and a decision a newer one
 * took the place of is not put back over it, the owner's own included (OWN-004).
 *
 * Run: OW_PG="host=/var/tmp/owpg port=5499 user=postgres" node test/owner-round-one-db.test.js
 */
const fs = require('fs');
const path = require('path');
const { createReporter } = require('./_extract');
const t = createReporter('The Owner’s round 1 on a real database (0204)');
const conn = process.env.OW_PG;
if (!conn) { console.log('skip   - OW_PG is not set'); process.exit(t.done() ? 1 : 0); }
const D = require('./_accounts-day-db');
const DB = `ow_owner_r1_${process.pid}`, S = '11111111-1111-1111-1111-111111111111', id = (k) => `00000000-0000-0000-0000-0000000000${k}`;
const JOSEPH = id('0a'), RUTH = id('0b'), NEW = id('71'), YARD = id('72');
const same = (got, want, msg) => { const a = JSON.stringify(got), b = JSON.stringify(want); t.check(a === b, a === b ? msg : `${msg}: got ${a}, wanted ${b}`); };
let clock = Date.parse('2026-10-16T09:00:00+03:00');
Date.now = () => clock;

(async () => {
  same(D.build(conn, DB), [], 'every migration is in');
  const db = D.session(conn, DB), root = (q) => db.ask(q);
  const j = async (q, as) => { clock += 60e3; const x = await db.ask(`select to_json((${q}))`, as); return x === '' ? null : JSON.parse(x); };
  const no = async (q, as, words, msg) => { try { await j(q, as); t.check(false, `${msg}: it went through`); } catch (e) { same(e.message, words, msg); } };
  await root(fs.readFileSync(path.join(__dirname, 'fixtures', 'owner-day-shop.sql'), 'utf8'));
  await root(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0204_owner_round_one.sql'), 'utf8'));
  t.check(true, '0204 runs a second time, on a shop with books');
  await root(`insert into auth.users (id, email) values ('${NEW}', 'new@sample.test'), ('${YARD}', 'yard@sample.test')`);
  await root(`insert into shop_members (shop_id, user_id, role, display_name) values ('${S}', '${NEW}', 'sales', 'Amina Sample'), ('${S}', '${YARD}', 'staff', 'yard94')`);
  const save = (p, key) => `owner_save_login('${S}', '${JSON.stringify(p)}'::jsonb, '${key}')`, who = (u) => `select json_build_object('n', count(*), 'name', min(name), 'role', min(role), 'off', bool_or(unavailable), 'phone', min(phone), 'pay', min(pay_rate)) from staff where user_id = '${u}'`;

  /* OWN-001 */
  const users = await j(`select count(*) from staff`);
  await no(save({ id: `user:${NEW}`, phone: '12' }, 'login-0001'), JOSEPH, 'That phone number does not look right.', 'a wrong phone is refused');
  same(await j(`select count(*) from staff`), users, 'and leaves no record behind');
  const r = await j(save({ id: `user:${NEW}`, off: true }, 'login-0002'), JOSEPH);
  same([r.ok, r.changed, await j(who(NEW))], [true, ['off'], { n: 1, name: 'Amina Sample', role: 'sales', off: true, phone: '', pay: null }], 'the first change makes the record, with their own name and job');
  same(await j(`${save({ id: `user:${NEW}`, off: true }, 'login-0002')} - 'again'`, JOSEPH), r, 'the same tap again changes nothing');
  await j(save({ id: `user:${NEW}`, pay: 400000 }, 'login-0003'), JOSEPH);
  same(await j(who(NEW)), { n: 1, name: 'Amina Sample', role: 'sales', off: true, phone: '', pay: 400000 }, 'a second one kept under the old id lands on the same record');
  await j(save({ id: `user:${YARD}`, role: 'delivery' }, 'login-0004'), JOSEPH);
  same([await j(who(YARD)), await j(`select role from shop_members where user_id = '${YARD}'`)], [{ n: 1, name: 'Yard worker', role: 'delivery', off: false, phone: '', pay: null }, 'staff'], 'a login with only a handle is named by its job');
  await no(save({ id: `user:${JOSEPH}`, off: true }, 'login-0005'), JOSEPH, 'An owner is not changed here.', 'never an owner');
  await no(save({ id: `user:${NEW}`, off: false }, 'login-0006'), RUTH, 'Only the owner hires, or changes someone.', 'only the owner');
  await no(save({ id: `user:${id('99')}`, off: true }, 'login-0007'), JOSEPH, 'That person is no longer on the team.', 'nobody outside the shop');

  /* OWN-004 */
  const markup = (n) => j(`set_product_markup('${S}', 'P1', '{"wholesaleMarkupType": "percent", "wholesaleMarkupValue": ${n}}')`, RUTH), last = () => j(`select id from decision_log where task = 'markup.set' order by at desc limit 1`);
  await markup(20); const one = await last(); await markup(30); const two = await last();
  await j(`owner_step_in('${two}', null, 'step-r1-01')`, JOSEPH);
  await j(`owner_step_in('${one}', null, 'step-r1-02')`, JOSEPH);
  t.check(true, 'what stands (20 again) can still be put back');
  await markup(26); const three = await last(); await markup(28); const four = await last();
  await j(`owner_step_in('${four}', '24', 'step-r1-03')`, JOSEPH);
  const acts = await j(`owner_log_days('${S}', '2026-10-16', '2026-10-16') -> 'acts'`, JOSEPH), a = acts.find((x) => x.id === three);
  same([a.step, a.instead], ['call', 'Changed since: now 24%'], 'an older line says the owner changed it since');
  await no(`owner_step_in('${three}', null, 'step-r1-04')`, JOSEPH, 'Joseph has changed it since: now 24%.', 'and it is not put back over that');

  /* OWN-002 */
  await root(`update staff set name = 'joseph94' where user_id = '${JOSEPH}'; update shop_members set display_name = 'joseph94' where user_id = '${JOSEPH}'`);
  await markup(31); await root('delete from push_outbox'); await j(`owner_step_in('${await last()}', null, 'step-r1-05')`, JOSEPH);
  same([await j(`select title from push_outbox where kind = 'owner.changed' limit 1`), await j(`select by_name from decision_log where steps_in is not null order by at desc limit 1`)], ['The owner put it back', 'The owner'], 'a handle is in neither the push nor the log');
  await j(`set_my_name('${S}', 'Joseph Sample')`, JOSEPH);
  same(await j(`ow_who('${S}', '${JOSEPH}')`), 'Joseph', 'a name typed in You is the one they are called by');
  db.end(); D.drop(conn, DB);
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); D.drop(conn, DB); process.exit(1); });
