#!/usr/bin/env node
'use strict';
/*
 * The Manager app for Android (apps/manager): the new Manager app (this test reads the built manager.html,
 * src/apps/manager, switched 2026-12-28) inside its native shell.
 *
 *   1. The page the app ships: the phone's swaps (apps/manager/src/transform.js) take the CDN links out,
 *      and apps/manager/scripts/build-www.js packages the built page, never the old one.
 *   2. The native layer: the shared one (src/native/start.ts), wired to the Manager's own page, key and
 *      build id (src/apps/manager/shell/native.ts), with the old app's key so a phone it updated settles.
 *   3. The pushes: the phone is signed up on sign-in, and a tapped push opens the decision it is about.
 *      Answering from the push itself (DecideBridge and the Java) is test/manager-native-actions.test.js.
 *   4. The shell: its own app id, version over the old app's, the workflow builds on src/.
 *
 * Run: node test/manager-native-app.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('manager native app');
const transform = require(path.join(ROOT, 'apps', 'manager', 'src', 'transform.js'));
const src = read('manager.html');
const U = require(path.join(ROOT, 'src/native/update.ts')).updater({ role: 'manager', source: 'https://omni-ware.vercel.app/manager.html', key: 'ow-manager-bundle', build: 'owManagerBuild' });

/* ---------- 1. the page the app ships ---------- */
{
  t.check(src.slice(0, 300).includes('GENERATED from src/apps/manager'), 'manager.html is the page built from src/apps/manager');
  const html = transform(src);
  t.check(html.includes('<link rel="stylesheet" href="fonts/fonts.css">') && !/fonts\.googleapis\.com/.test(html), 'the fonts come from inside the app, not Google');
  t.check(html.includes('<script src="vendor/supabase.js"></script>') && !/cdn\.jsdelivr\.net/.test(html), 'and so does the Supabase client');
  t.check(/<head>\n<script src="transform\.js"><\/script>\n<meta/.test(html), 'the live-update swaps load first');
  t.check(!/rel="manifest"/.test(html), 'the browser install manifest is left out');
  t.check(transform(html) === html, 'a page that has been through it once is unchanged by a second pass');
  const build = read('apps/manager/scripts/build-www.js');
  t.check(/const PAGES = ROOT;/.test(build) && /'manager\.html'/.test(build) && /GENERATED from src\//.test(build) && /data-ow-native/.test(build)
    && /owManagerBuild/.test(build) && /'manager-demo\.js'/.test(build),
    'the build packages the built manager.html (and its demo) and fails without its build id or native layer');
  t.check(!!U.builtPage(src), 'the built page passes the live update\'s safety rule (its build id and file list)');
  t.check(U.builtPage(read('old/manager.html')) === null, 'and the old page does not: an installed new app never turns back into the old one');
}

/* ---------- 2. the native layer ---------- */
{
  const w = read('src/apps/manager/shell/native.ts'), n = read('src/native/start.ts');
  t.check(/from '\.\.\/\.\.\/\.\.\/native\/start\.ts'/.test(w), 'the Manager uses the shared layer, not a copy');
  t.check(/source: 'https:\/\/omni-ware\.vercel\.app\/manager\.html'/.test(w) && /key: 'ow-manager-bundle'/.test(w) && /build: 'owManagerBuild'/.test(w),
    'on its own page, the old app\'s key and its own build id (as this test does)');
  t.check(/sheet\.isOpen/.test(w) && /nav\.back\(\)/.test(w) && /nav\.home\(\)/.test(w), 'Back reads the Manager\'s own sheet and stack');
  t.check(/if \(!C \|\| h\.isDemo\) return;/.test(n), 'the layer does nothing in a browser or in the demo');
  t.check(src.includes('window.owManagerBuild="') && src.includes('data-ow-native'), 'the built page carries its build id and the layer');
  t.check(/startNative\(\);/.test(read('src/apps/manager/main.tsx')), 'main.tsx starts it');
}

/* ---------- 3. the pushes ---------- */
{
  const w = read('src/apps/manager/shell/native.ts');
  t.check(/pushNotificationActionPerformed/.test(w) && /registerPush\(\)/.test(w), 'a tapped push opens its decision; signed in, the phone is signed up');
  t.check(/pushRoute\(/.test(w) && /Someone else just did this/.test(w), 'the tap is routed by shell/pushes.ts, and one already answered says so');
  t.check(/pushOnShared\(sb\(\), me\(\)\)/.test(read('src/core/manager/supabase/index.ts')), 'the sign-up is the shared one (src/core/supabase/push.ts)');
}

/* ---------- 4. the shell ---------- */
{
  const cfg = JSON.parse(read('apps/manager/capacitor.config.json'));
  t.check(cfg.appId === 'com.omniware.manager' && cfg.appName === 'Omni-Ware Manager' && cfg.webDir === 'www', 'its own app id and name, separate from the sales app');
  t.check(cfg.plugins && cfg.plugins.SystemBars && cfg.plugins.SystemBars.insetsHandling === 'css', 'Android measures the bars into --safe-area-inset-*');
  const gradle = read('apps/manager/android/app/build.gradle');
  t.check(/applicationId "com\.omniware\.manager"/.test(gradle) && Number((/versionCode (\d+)/.exec(gradle) || [])[1]) >= 3, 'it installs over the old Manager app (versionCode 2 on main; 3 draws the push buttons)');
  t.check(/package com\.omniware\.manager;/.test(read('apps/manager/android/app/src/main/java/com/omniware/manager/MainActivity.java')), 'its activity lives in its own package');
  const wf = read('.github/workflows/build-manager-app.yml');
  t.check(/'src\/\*\*'/.test(wf) && /'manager\.html'/.test(wf) && /'apps\/manager\/\*\*'/.test(wf) && /npm run build/.test(wf) && /assembleDebug/.test(wf),
    'the workflow builds an APK whenever the page, src/ or the shell changes');
  t.check(/name: omniware-manager-debug-apk/.test(wf) && /apps\/manager\/android\/app\/build\/outputs\/apk\/debug\/app-debug\.apk/.test(wf), 'and hands back the APK under the run\'s Artifacts');
}

process.exit(t.done() ? 1 : 0);
