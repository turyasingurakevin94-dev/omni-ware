#!/usr/bin/env node
'use strict';
/*
 * Deleting a staff member ends their sign-in to this shop (Kevin, 30 Dec 2026;
 * docs/spec/08-what-we-leave-behind.md, the console). The delete used to take the person off the staff list
 * and leave their membership, so they could still open their app.
 *
 * Run: node test/staff-delete-ends-login.test.js   (or: npm test)
 */
const { read, extractFunction, extractDeclaration, compileScope, createReporter } = require('./_extract');
const t = createReporter('staff delete ends login');
const src = read('index.html');

const del = extractFunction(src, 'deleteStaff', 'index.html');
t.check(/const leaving = \(data\.staff\|\|\[\]\)\.find\(s=> s\.id===id\)/.test(del), 'deleteStaff reads who is going before the list loses them');
t.check(/Their sign-in to this shop ends too\./.test(del), 'the warning says their sign-in ends too');
t.check(del.indexOf('if(!confirm(msg)) return;') < del.indexOf('endStaffLogin(leaving)'), 'nothing ends before the owner says yes');
t.check(del.indexOf('data.staff = data.staff.filter') < del.indexOf('endStaffLogin(leaving)'), 'and the sign-in ends after the record is gone');

function scope(staff, me, answer) {
  const calls = [], toasts = [];
  const q = { delete() { calls.push(['delete']); return q; }, eq(k, v) { calls.push(['eq', k, v]); return q; }, in(k, v) { calls.push(['in', k, v]); return q; },
    select() { return answer.throws ? Promise.reject(new Error('no signal')) : Promise.resolve(answer); } };
  const s = compileScope([extractDeclaration(src, 'STAFF_LOGIN_ROLES', 'index.html'), extractFunction(src, 'endStaffLogin', 'index.html'),
    `var data = { staff: ${JSON.stringify(staff)} }, currentShopId = 'shop-1', currentUser = ${JSON.stringify(me)};`],
  { sb: { from(tbl) { calls.push(['from', tbl]); return q; } }, toast: (m) => toasts.push(m) }, ['endStaffLogin']);
  return { s, calls, toasts };
}
(async () => {
  const ME = { id: 'u-owner' }, GONE = { id: 'ST9', name: 'Sample Finder', role: 'sourcing', userId: 'u-finder' };
  {
    const { s, calls, toasts } = scope([], ME, { data: [{ role: 'sourcing' }], error: null });
    t.check(await s.endStaffLogin(GONE) === 'ended', 'a deleted staff member with a login: their membership is removed');
    const has = (a) => calls.some((c) => JSON.stringify(c) === JSON.stringify(a));
    t.check(has(['from', 'shop_members']) && has(['eq', 'shop_id', 'shop-1']) && has(['eq', 'user_id', 'u-finder']), 'this shop\'s, this person\'s, and nothing else');
    const roles = (calls.find((c) => c[0] === 'in') || [])[2] || [];
    t.check(roles.length === 7 && !roles.includes('owner') && !roles.includes('admin'), 'never an owner\'s or an admin\'s membership');
    t.check(toasts.join() === 'Their sign-in is ended', 'and it says so');
  }
  { const { s, calls } = scope([], ME, { data: [], error: null }); t.check(await s.endStaffLogin({ id: 'ST1', userId: null }) === 'none' && calls.length === 0, 'no login: nothing is touched'); }
  { const { s, calls } = scope([], ME, { data: [], error: null }); t.check(await s.endStaffLogin({ id: 'ST1', userId: 'u-owner' }) === 'self' && calls.length === 0, 'never your own sign-in'); }
  { const { s, calls } = scope([{ id: 'ST2', userId: 'u-finder' }], ME, { data: [], error: null }); t.check(await s.endStaffLogin(GONE) === 'shared' && calls.length === 0, 'a login another staff record still uses stays'); }
  { const { s, toasts } = scope([], ME, { data: null, error: { message: 'refused' } }); t.check(await s.endStaffLogin(GONE) === 'failed' && /still on/.test(toasts.join()), 'refused: it says the sign-in is still on'); }
  { const { s, toasts } = scope([], ME, { throws: true }); t.check(await s.endStaffLogin(GONE) === 'failed' && /still on/.test(toasts.join()), 'no signal: the same'); }
  process.exit(t.done() ? 1 : 0);
})();
