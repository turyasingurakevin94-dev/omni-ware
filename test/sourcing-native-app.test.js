#!/usr/bin/env node
'use strict';
/*
 * The Sourcing app for Android (apps/sourcing): the new Sourcing app (this test reads the built sourcing.html,
 * src/apps/sourcing, switched 2026-12-28) inside its native shell.
 *
 *   1. The page the app ships: the phone's swaps (apps/sourcing/src/transform.js) take the CDN links out,
 *      and apps/sourcing/scripts/build-www.js packages the built page, never the old one.
 *   2. The native layer: the shared one (src/native/start.ts), wired to the Sourcing's own page, key and
 *      build id (src/apps/sourcing/shell/native.ts), with the old app's key so a phone it updated settles.
 *   3. The pushes: the phone is signed up on sign-in, and a tapped push opens the screen it is about.
 *   4. The shell: its own app id, version over the old app's, the workflow builds on src/.
 *
 * Run: node test/sourcing-native-app.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('sourcing native app');
const transform = require(path.join(ROOT, 'apps', 'sourcing', 'src', 'transform.js'));
const src = read('sourcing.html');
const U = require(path.join(ROOT, 'src/native/update.ts')).updater({ role: 'sourcing', source: 'https://omni-ware.vercel.app/sourcing.html', key: 'ow-sourcing-bundle', build: 'owSourcingBuild' });

/* ---------- 1. the page the app ships ---------- */
{
  t.check(src.slice(0, 300).includes('GENERATED from src/apps/sourcing'), 'sourcing.html is the page built from src/apps/sourcing');
  const html = transform(src);
  t.check(html.includes('<link rel="stylesheet" href="fonts/fonts.css">') && !/fonts\.googleapis\.com/.test(html), 'the fonts come from inside the app, not Google');
  t.check(html.includes('<script src="vendor/supabase.js"></script>') && !/cdn\.jsdelivr\.net/.test(html), 'and so does the Supabase client');
  t.check(/<head>\n<script src="transform\.js"><\/script>\n<meta/.test(html), 'the live-update swaps load first');
  t.check(!/rel="manifest"/.test(html), 'the browser install manifest is left out');
  t.check(transform(html) === html, 'a page that has been through it once is unchanged by a second pass');
  const build = read('apps/sourcing/scripts/build-www.js');
  t.check(/const PAGES = ROOT;/.test(build) && /'sourcing\.html'/.test(build) && /GENERATED from src\//.test(build) && /data-ow-native/.test(build)
    && /owSourcingBuild/.test(build) && /'sourcing-demo\.js'/.test(build),
    'the build packages the built sourcing.html (and its demo) and fails without its build id or native layer');
  t.check(!!U.builtPage(src), 'the built page passes the live update\'s safety rule (its build id and file list)');
  t.check(U.builtPage(read('old/sourcing.html')) === null, 'and the old page does not: an installed new app never turns back into the old one');
}

/* ---------- 2. the native layer ---------- */
{
  const w = read('src/apps/sourcing/shell/native.ts'), n = read('src/native/start.ts');
  t.check(/from '\.\.\/\.\.\/\.\.\/native\/start\.ts'/.test(w), 'the Sourcing uses the shared layer, not a copy');
  t.check(/source: 'https:\/\/omni-ware\.vercel\.app\/sourcing\.html'/.test(w) && /key: 'ow-sourcing-bundle'/.test(w) && /build: 'owSourcingBuild'/.test(w),
    'on its own page, the old app\'s key and its own build id (as this test does)');
  t.check(/sheet\.isOpen/.test(w) && /nav\.back\(\)/.test(w) && /nav\.home\(\)/.test(w), 'Back reads the Sourcing\'s own sheet and stack');
  t.check(/if \(!C \|\| h\.isDemo\) return;/.test(n), 'the layer does nothing in a browser or in the demo');
  t.check(src.includes('window.owSourcingBuild="') && src.includes('data-ow-native'), 'the built page carries its build id and the layer');
  t.check(/startNative\(\);/.test(read('src/apps/sourcing/main.tsx')), 'main.tsx starts it');
}

/* ---------- 3. the pushes ---------- */
{
  const w = read('src/apps/sourcing/shell/native.ts');
  t.check(/pushNotificationActionPerformed/.test(w) && /registerPush\(\)/.test(w), 'a tapped push opens its screen; signed in, the phone is signed up');
  t.check(/pushRoute\(/.test(w), 'the tap is routed by shell/pushes.ts');
  t.check(/pushOnShared\(sb\(\), me\(\)\)/.test(read('src/core/sourcing/supabase/index.ts')), 'the sign-up is the shared one (src/core/supabase/push.ts)');
}

/* ---------- 4. the shell ---------- */
{
  const cfg = JSON.parse(read('apps/sourcing/capacitor.config.json'));
  t.check(cfg.appId === 'com.omniware.sourcing' && cfg.appName === 'Omni-Ware Sourcing' && cfg.webDir === 'www', 'its own app id and name, separate from the sales app');
  t.check(cfg.plugins && cfg.plugins.SystemBars && cfg.plugins.SystemBars.insetsHandling === 'css', 'Android measures the bars into --safe-area-inset-*');
  const gradle = read('apps/sourcing/android/app/build.gradle');
  t.check(/applicationId "com\.omniware\.sourcing"/.test(gradle) && Number((/versionCode (\d+)/.exec(gradle) || [])[1]) >= 3, 'it installs over the old Sourcing app (versionCode 2)');
  t.check(/package com\.omniware\.sourcing;/.test(read('apps/sourcing/android/app/src/main/java/com/omniware/sourcing/MainActivity.java')), 'its activity lives in its own package');
  const wf = read('.github/workflows/build-sourcing-app.yml');
  t.check(/'src\/\*\*'/.test(wf) && /'sourcing\.html'/.test(wf) && /'apps\/sourcing\/\*\*'/.test(wf) && /npm run build/.test(wf) && /assembleDebug/.test(wf),
    'the workflow builds an APK whenever the page, src/ or the shell changes');
  t.check(/name: omniware-sourcing-debug-apk/.test(wf) && /apps\/sourcing\/android\/app\/build\/outputs\/apk\/debug\/app-debug\.apk/.test(wf), 'and hands back the APK under the run\'s Artifacts');
}

process.exit(t.done() ? 1 : 0);
