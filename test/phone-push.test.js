#!/usr/bin/env node
'use strict';
/*
 * Every phone app takes pushes (docs/decision-rights.md, "Push
 * notifications are part of the system"; the sending side is 0120 and
 * push-send).
 *
 *   1. Each app's Android shell carries the shop's Firebase file
 *      (google-services.json) with its own package name in it, and the
 *      build applies it -- without it the app cannot get a token at all.
 *   2. Each app signs its phone up under its own login, once, as it
 *      starts, inside the installed app only.
 *
 * Run: node test/phone-push.test.js   (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { read, extractFunction, createReporter } = require('./_extract');

const t = createReporter('phone push');
const APPS = ['sales', 'manager', 'buyer', 'store', 'accounts', 'sourcing', 'owner'];
// The Buyer and the Store ship the new apps (their old pages went on 2026-12-24): only their shells are checked here;
// their sign-up and tapped pushes are in test/buyer-native-app.test.js, test/buyer-pushes.test.js and
// test/store-native-app.test.js (the shared src/core/supabase/push.ts). Every app is the new one now.

for (const a of APPS) {
  const appId = JSON.parse(read(`apps/${a}/capacitor.config.json`)).appId;
  const gsPath = path.join(__dirname, '..', 'apps', a, 'android', 'app', 'google-services.json');
  let gs = null;
  try { gs = JSON.parse(fs.readFileSync(gsPath, 'utf8')); } catch (_e) {}
  const pkgs = gs ? gs.client.map((c) => c.client_info.android_client_info.package_name) : [];
  t.check(pkgs.includes(appId), `${a}: google-services.json names ${appId}`);
  t.check(/apply plugin: 'com\.google\.gms\.google-services'/.test(read(`apps/${a}/android/app/build.gradle`)), `${a}: the build applies it`);
  t.check(/@capacitor\/push-notifications/.test(read(`apps/${a}/package.json`)), `${a}: the push plugin is in the app`);
  const vc = Number((/versionCode (\d+)/.exec(read(`apps/${a}/android/app/build.gradle`)) || [])[1]);
  t.check(vc >= 2, `${a}: the build that carries Firebase is versionCode 2 or later (${vc}), so the page can tell it from an older install`);
}

// (The old pages' own sign-up, tapped pushes, Notifications row and hand-off reads went with old/ on 2026-12-29;
// every app is the new one: src/core/supabase/push.ts and each app's own *-native-app and *-pushes tests.)

{
  // N-1: push-send gives a push its answer button only on a phone that draws it (app_build >= 3, the Manager's
  // build 3); every other row and every older phone gets the plain push it always did.
  const ps = read('supabase/functions/push-send/index.ts');
  const esbuild = require('esbuild');
  const at = ps.indexOf('export function messageFor(');
  const fnTs = ps.slice(at, ps.indexOf('\n}\n', at) + 2).replace(/^export /, '');
  const js = esbuild.transformSync('const ACTIONS_BUILD = ' + /export const ACTIONS_BUILD = (\d+);/.exec(ps)[1] + ';\n' + fnTs + '\nmodule.exports = messageFor;', { loader: 'ts', format: 'cjs' }).code;
  const mod = { exports: null };
  new Function('module', js)(mod);
  const messageFor = mod.exports;
  const row = { id: 77, kind: 'price.waits', title: 'Grace · Under the shop\'s price · #0555', body: 'Iron sheet', actions: [{ id: 'approve', label: 'Approve 46,000', v: 'x', line: 0 }] };
  const data = { kind: 'price.waits', table: 'saved_quotes', id: '555', orderId: '555' };
  const neu = messageFor(row, { fcm_token: 'T', app_build: 3 }, data);
  t.check(!neu.notification && neu.data.title === row.title && neu.data.body === row.body && neu.data.outboxId === '77' && neu.android.priority === 'high',
    'push-send: a push with an answer goes to a build-3 phone as data only, with its title, body and outbox id');
  t.check(JSON.stringify(JSON.parse(neu.data.actions)) === JSON.stringify([{ id: 'approve', label: 'Approve 46,000' }]) && neu.data.orderId === '555',
    'push-send: and carries only the answer\'s id and words (never the ask\'s state), beside what it is about');
  const old = messageFor(row, { fcm_token: 'T', app_build: 2 }, data);
  const none = messageFor(row, { fcm_token: 'T' }, data);
  const plain = messageFor({ ...row, actions: null }, { fcm_token: 'T', app_build: 3 }, data);
  t.check([old, none, plain].every((m) => m.notification && m.notification.title === row.title && !m.data.actions && !m.data.outboxId),
    'push-send: an older phone, a phone that never said its build, and a push with no answer all get the plain push');
  t.check(/select\("id, fcm_token, app_build"\)/.test(ps.replace(/phones\(/g, 'select(')) && /app_build/.test(ps) && /phones\("id, fcm_token"\)/.test(ps),
    'push-send: reads each phone\'s build, and before 0184 (no app_build) still sends the plain push');
  // The phone says its build with its token (src/core/supabase/push.ts, shared by every new app).
  const push = read('src/core/supabase/push.ts');
  t.check(/app_build: draws \? b : null/.test(push) && /isPluginAvailable\('DecideBridge'\)/.test(push) && /if \(b < 2\) return \{ on: false, why: 'old-app' \}/.test(push) && /noColumn \? up\(row\)/.test(push),
    'the new apps write app_build with the token only from a shell that draws the button (DecideBridge), never ask an install before build 2, and still sign up before 0184');
  // A data-only push to a shell that cannot draw it is a push lost: only an app with DecideBridge and its service may say its build.
  for (const a of APPS) {
    const java = path.join(__dirname, '..', 'apps', a, 'android', 'app', 'src', 'main', 'java', 'com', 'omniware', a);
    const has = (f) => fs.existsSync(path.join(java, f));
    t.check(a === 'manager' ? has('DecideBridge.java') && has('DecideMessagingService.java') : !has('DecideBridge.java'),
      `${a}: ${a === 'manager' ? 'draws a push\'s answer (DecideBridge, DecideMessagingService)' : 'has no DecideBridge, so it never says its build and keeps plain pushes'}`);
  }
}

process.exit(t.done() ? 1 : 0);
