#!/usr/bin/env node
'use strict';
/*
 * Choose a password, once (docs/spec/04-screens-owner-data.md §2 "Choose a password"; 30 Dec 2026).
 *
 * An email invite's link opened the phone app signed in with no password ever chosen, so signing out locked
 * the person out. Every phone app with an email sign-in now asks once, over the app. This holds the rule
 * (src/core/first-password.ts), that the note is taken before the sign-in library spends the '#', that the
 * screen has no way round it, and that all seven apps mount it.
 *
 * It reads the app sources by name on purpose: the seven are the apps with an email sign-in.
 *
 * Run: node test/first-password.test.js
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const t = createReporter('first password');
t.eq = (got, want, m) => t.check(JSON.stringify(got) === JSON.stringify(want), m + (JSON.stringify(got) === JSON.stringify(want) ? '' : ` (got ${JSON.stringify(got)})`));
t.ok = (cond, m) => t.check(!!cond, m);
const F = require(path.join(ROOT, 'src/core/first-password.ts'));

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }; };
const KEY = 'ow-sample-auth', GRACE = { id: 'u-grace', email: 'grace@example.test' }, BRIAN = { id: 'u-brian', email: 'brian@example.test' };
const LINKED = { id: 'u-joy', email: 'abc123' + F.NO_MAIL };

t.eq(F.linkKind('#access_token=a&refresh_token=b&type=invite'), 'invite', 'an invite link is known by its type');
t.eq(F.linkKind('#access_token=a&type=recovery'), 'recovery', 'a new-password link too');
t.eq(F.linkKind('#access_token=a&type=magiclink'), null, 'a plain sign-in link owes nothing');
t.eq(F.linkKind('#error=access_denied&error_code=otp_expired'), null, 'an old link owes nothing');
t.eq(F.linkKind(''), null, 'an ordinary open owes nothing');

{ const s = mem(); F.noteLink(KEY, '', s); t.eq(s.getItem(F.noteKey(KEY)), null, 'no note on an ordinary open'); }
{
  const s = mem(); F.noteLink(KEY, '#type=invite&access_token=a', s);
  t.eq(s.getItem(F.noteKey(KEY)), '1', 'the link leaves a note');
  t.eq(F.owedNow(KEY, null, s), false, 'nobody signed in yet: wait');
  t.eq(s.getItem(F.noteKey(KEY)), '1', '…and the note is kept');
  t.eq(F.owedNow(KEY, GRACE, s), true, 'the invited person is asked');
  t.eq(s.getItem(F.noteKey(KEY)), GRACE.id, 'the note is now theirs');
  t.eq(F.owedNow(KEY, GRACE, s), true, 'closed before saving: asked again next time');
  t.eq(F.owedNow(KEY, BRIAN, s), false, 'someone else on the same phone is not asked');
  t.eq(s.getItem(F.noteKey(KEY)), null, '…and the note is gone');
}
{
  const s = mem(); F.noteLink(KEY, '#type=invite', s);
  t.eq(F.owedNow(KEY, LINKED, s), false, 'a login the shop\'s own link made has no address to sign in with: never asked');
  t.eq(s.getItem(F.noteKey(KEY)), null, '…and the note is gone');
}
{ const s = mem(); F.noteLink(KEY, '#type=invite', s); F.owedNow(KEY, GRACE, s); F.passwordSaved(KEY, s); t.eq(F.owedNow(KEY, GRACE, s), false, 'saved: never asked again'); }

t.eq(F.meter(''), { filled: 0, enough: false, word: '6 or more' }, 'empty: 6 or more');
t.eq(F.meter('man'), { filled: 3, enough: false, word: '3 more' }, 'three typed: 3 more');
t.eq(F.meter('mango2'), { filled: 6, enough: true, word: 'Good' }, 'six: Good');
t.eq(F.meter('mango24').filled, 6, 'never more than six dots');

const clientSrc = read('src/core/supabase/client.ts');
const note = clientSrc.indexOf('noteLink(storageKey, location.hash)'), made = clientSrc.indexOf('createClient(env.url');
t.ok(note > 0 && made > note, 'the note is taken before the sign-in library is made');

const ui = read('src/ui/FirstPassword.tsx');
t.ok(!/skip|later|not now/i.test(ui.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), 'the screen has no way round it');
t.ok(/auth\.updateUser\(\{ password \}\)/.test(ui), 'it saves through the sign-in library');
t.ok(/passwordSaved\(p\.storageKey\)/.test(ui), 'the note goes only once it is saved');

for (const [app, role] of [['sales', 'Sales'], ['buyer', 'Buyer'], ['store', 'Store'], ['manager', 'Manager'], ['accounts', 'Accounts'], ['sourcing', 'Sourcing'], ['owner', 'Owner']]) {
  const main = read(`src/apps/${app}/main.tsx`);
  t.ok(new RegExp(`mountFirstPassword\\(\\w*AUTH_KEY, '${role}'\\)`).test(main), `${role} mounts it`);
  t.ok(read(`${app}.html`).includes('You sign in with it next time'), `${role}: the built page has it`);
}

t.done();
