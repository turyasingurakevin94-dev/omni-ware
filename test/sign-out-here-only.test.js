#!/usr/bin/env node
'use strict';
/*
 * Signing one app out never signs another out (ACC-001, 28 Dec 2026). A login carried from the old shared key is the
 * same server session under two keys: ending it for one ended it for both. Held here: a session another app on this
 * browser still holds is only forgotten; one nobody else holds is ended for this session alone; and an app that has
 * signed out, or was refused, is never given the shared login again.
 */
const fs = require('fs');
const path = require('path');
const { ROOT, createReporter } = require('./_extract');
const { carryLogin, heldElsewhere, signOutHere } = require(path.join(ROOT, 'src/core/supabase/client.ts'));
const t = createReporter('sign out here only');

const store = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
};
const login = (session) => JSON.stringify({ access_token: `h.${Buffer.from(JSON.stringify({ session_id: session, sub: 'é' })).toString('base64url')}.s` });
const env = { url: 'https://abc.supabase.co' }, SHARED = 'sb-abc-auth-token';
const fake = () => { const calls = []; return { calls, auth: { signOut: async (o) => { calls.push(o); } } }; };

(async () => {
  {
    const ls = globalThis.localStorage = store(), sb = fake();
    ls.setItem(SHARED, login('one'));
    carryLogin(env, 'ow-accounts-auth');
    carryLogin(env, 'ow-buyer-auth');
    t.check(ls.getItem('ow-accounts-auth') === login('one') && ls.getItem('ow-buyer-auth') === login('one'), 'the shared login is carried to each app once');
    t.check(heldElsewhere('ow-buyer-auth'), 'and is seen to be the same session');
    await signOutHere(sb, 'ow-buyer-auth');
    t.check(sb.calls.length === 0 && ls.getItem('ow-buyer-auth') === null, 'the Buyer app signs out without ending the session Accounts is on');
    t.check(ls.getItem('ow-accounts-auth') === login('one'), 'Accounts keeps its login');
    carryLogin(env, 'ow-buyer-auth');
    t.check(ls.getItem('ow-buyer-auth') === null, 'the Buyer app is not given it again on the next open');
  }
  {
    const ls = globalThis.localStorage = store(), sb = fake();
    ls.setItem('ow-accounts-auth', login('two')); ls.setItem('ow-buyer-auth', login('three')); ls.setItem(SHARED, 'not json');
    await signOutHere(sb, 'ow-accounts-auth');
    t.check(sb.calls.length === 1 && sb.calls[0].scope === 'local', 'a session of its own is ended, for this session only');
    carryLogin(env, 'ow-accounts-auth');
    t.check(ls.getItem('ow-accounts-auth') === login('two'), 'nothing is carried over it');
  }
  {
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]));
    const bad = walk(path.join(ROOT, 'src')).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('core/supabase/client.ts') && /auth\.signOut\(/.test(fs.readFileSync(f, 'utf8')));
    t.check(bad.length === 0, `every new app signs out through signOutHere${bad.length ? ': ' + bad.join(', ') : ''}`);
  }
  process.exit(t.done() ? 1 : 0);
})();
