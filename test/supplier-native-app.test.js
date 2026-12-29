#!/usr/bin/env node
'use strict';
/*
 * The Supplier's phone app (apps/supplier) and its notifications: this test reads the built supplier.html.
 *   1. The shell: Firebase file with its own package, the push plugin, the permission, build 3 or later.
 *   2. In a stand-in phone: a supplier signed in is signed up, says no build (so push-send sends the plain push this
 *      shell can show), a tapped notification opens the ask, and a "no" from the phone is left alone.
 *
 * Part 2 needs Playwright with Chromium (skipped without it).
 * Run: node test/supplier-native-app.test.js   (or: npm test)
 */
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('supplier native app');

/* ---------- 1. the shell ---------- */
{
  const appId = JSON.parse(read('apps/supplier/capacitor.config.json')).appId, gs = JSON.parse(read('apps/supplier/android/app/google-services.json'));
  const mine = gs.client.find((c) => c.client_info.android_client_info.package_name === appId);
  t.check(!!mine, `google-services.json names ${appId}`);
  t.check(gs.project_info.project_id === JSON.parse(read('apps/owner/android/app/google-services.json')).project_info.project_id, 'in the Firebase project the other phone apps use: push-send has one key');
  t.check(/@capacitor\/push-notifications/.test(read('apps/supplier/package.json')) && /capacitor-push-notifications/.test(read('apps/supplier/android/app/capacitor.build.gradle')), 'the push plugin is in the app and in its build');
  const gradle = read('apps/supplier/android/app/build.gradle'), man = read('apps/supplier/android/app/src/main/AndroidManifest.xml');
  t.check(Number((/versionCode (\d+)/.exec(gradle) || [])[1]) >= 3, 'the build with Firebase is 3 or later: it installs over the one without');
  t.check(/apply plugin: 'com\.google\.gms\.google-services'/.test(gradle), 'the build applies the Firebase file');
  t.check(/android\.permission\.POST_NOTIFICATIONS/.test(man) && /default_notification_icon/.test(man), 'Android 13 and later can ask, and the app\'s own mark is drawn');
}

/* ---------- 2. the page in a phone ---------- */
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_e) { console.log('  (skipped: playwright is not installed, so the page is not opened)'); }

(async () => {
  if (chromium) {
    const { supplierDemo } = require(path.join(ROOT, 'src/core/supplier/demo/index.ts'));
    const day = await supplierDemo('?demo&state=ask', { instant: true }).day();
    const b = await chromium.launch();
    const open = async (allowed) => {
      const ctx = await b.newContext({ viewport: { width: 360, height: 780 } }), calls = [];
      await ctx.route(/^https?:/, async (r) => {
        if (!/supabase\.co\/supplier-portal/.test(r.request().url())) return r.abort();
        const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
        if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
        const body = r.request().postDataJSON();
        calls.push(body);
        return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(body.action === 'day' ? day : { ok: true }) });
      });
      await ctx.addInitScript((receive) => {
        localStorage.setItem('ow_sup_token', 'T'); localStorage.setItem('ow_sup_shop', 'H'); localStorage.setItem('ow_sup_name', 'Test Supplier');
        const on = {}; window.phone = { on, registered: 0 };
        window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', isPluginAvailable: () => false, Plugins: {
          App: { getInfo: async () => ({ build: '3' }), addListener: () => ({ remove() {} }) },
          PushNotifications: {
            checkPermissions: async () => ({ receive: 'prompt' }), requestPermissions: async () => ({ receive }),
            addListener: (n, f) => { on[n] = f; return { remove() {} }; },
            register: async () => { window.phone.registered += 1; on.registration({ value: 'PHONE-TOKEN' }); },
          } } };
      }, allowed ? 'granted' : 'denied');
      const p = await ctx.newPage();
      await p.goto('file://' + path.join(ROOT, 'supplier.html'));
      await p.waitForFunction(() => document.querySelector('nav'), null, { timeout: 15000 });
      return { ctx, p, calls };
    };
    try {
      const a = await open(true);
      for (let i = 0; i < 100 && !a.calls.some((c) => c.action === 'subscribe'); i += 1) await a.p.waitForTimeout(50);
      const sub = a.calls.find((c) => c.action === 'subscribe') || {};
      t.check(sub.platform === 'android' && sub.pushToken === 'PHONE-TOKEN' && sub.token === 'T', `signed in, the phone is signed up with its token and its login (${JSON.stringify(sub)})`);
      t.check(!('appBuild' in sub), 'and says no build: a push it cannot draw is never sent to it');
      await a.p.locator('nav button').nth(1).click();
      const words = () => a.p.evaluate(() => document.body.innerText);
      const before = await words();
      await a.p.evaluate((ref) => window.phone.on.pushNotificationActionPerformed({ actionId: 'tap', notification: { data: { kind: 'supplier.ask', ref } } }), day.ask.ref);
      await a.p.getByText('Iron sheet G28').first().waitFor({ timeout: 15000 });
      const after = await words();
      t.check(before !== after && /Denis/.test(after), 'a tapped notification opens the ask on Today, from another tab');
      t.check(!a.calls.some((c) => c.action === 'say'), 'and answers nothing by itself');
      await a.ctx.close();
      const no = await open(false);
      await no.p.waitForTimeout(600);
      t.check(await no.p.evaluate(() => window.phone.registered) === 0 && !no.calls.some((c) => c.action === 'subscribe'), 'a phone that says no is not signed up');
      await no.ctx.close();
    } finally { await b.close(); }
  }
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
