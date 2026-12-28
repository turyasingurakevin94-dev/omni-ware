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
 *      starts, inside the installed app only. Store keeps its own alerts
 *      switch (old/store.html enablePush).
 *
 * Run: node test/phone-push.test.js   (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { read, extractFunction, createReporter } = require('./_extract');

const t = createReporter('phone push');
const APPS = ['sales', 'manager', 'buyer', 'store', 'accounts', 'sourcing', 'owner'];
// The Buyer, the Store and the Manager are switched: these read the old pages (old/buyer.html, old/store.html,
// old/manager.html); the new apps' pushes are in test/buyer-native-app.test.js, test/store-native-app.test.js and
// test/manager-native-app.test.js (the shared src/core/supabase/push.ts).
const pageOf = (a) => (a === 'buyer' || a === 'store' || a === 'manager' ? `old/${a}.html` : `${a}.html`);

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
  const page = read(pageOf(a));
  const inst = extractFunction(page, 'pushInstalled', `${a}.html`);
  t.check(/getInfo\(\)/.test(inst) && /Number\(i\.build\) >= 2/.test(inst), `${a}: the page asks the install before it asks for a token`);
}

for (const a of APPS.filter((x) => x !== 'store')) {
  const src = read(pageOf(a));
  const fn = extractFunction(src, 'phonePush', `${a}.html`);
  t.check(/isNativePlatform\(\)/.test(fn) && /phonePush\.on/.test(fn), `${a}: signs up inside the installed app, once`);
  t.check(/from\('push_subscriptions'\)\.upsert\(\{ shop_id: S\.shopId, staff_id: st \? st\.id : null, user_id: S\.user\.id, fcm_token: t\.value \}, \{ onConflict: 'fcm_token' \}\)/.test(fn),
    `${a}: the phone is this login's, with its staff row when it has one`);
  t.check(/perm\.receive !== 'denied'/.test(fn), `${a}: never asks again once the person said no`);
  t.check(fn.indexOf('pushInstalled()') > -1 && fn.indexOf('pushInstalled()') < fn.indexOf('P.checkPermissions()'),
    `${a}: an older install, with no Firebase, never asks for a token (it would close the app)`);
  t.check(/if \(error\) \{ window\.owPushError = [^;]+; [^}]+\} else \{ window\.owPushReady = true;/.test(fn),
    `${a}: says the phone is signed up only once the save landed (owPushReady), and keeps why not (owPushError)`);
  t.check(/addListener\('registrationError'/.test(fn), `${a}: a phone that gets no token says so`);
  t.check(/function start\(\)\{\n  S\.started = true;\n  phonePush\(\);/.test(src), `${a}: asked as the app starts`);
}
t.check(/function enablePush\(\)/.test(read('old/store.html')) && /push_subscriptions/.test(read('old/store.html')), 'store keeps its own alerts switch');
{
  const ep = extractFunction(read('old/store.html'), 'enablePush', 'old/store.html');
  t.check(ep.indexOf('pushInstalled()') > -1 && ep.indexOf('pushInstalled()') < ep.indexOf('P.register()'), 'and its switch asks the install first, so an older Store app is told to update rather than closing');
}

{
  // The Manager's "Push to your phone" says why, when the phone is not signed up.
  const m = read('old/manager.html');
  const why = extractFunction(m, 'pushWhy', 'old/manager.html');
  t.check(/owPushError/.test(why) && /Google Play services/.test(why) && /phone’s settings/.test(why), 'the Manager card reads why push is not on');
  t.check(/\$\{pushOn\(\) \? 'On' : pushWhy\(\) \? 'Not on' : 'Coming with push'\}/.test(m), 'and says Not on, with the reason, instead of Coming with push');
  t.check(/registrationError', e => \{ window\.owPushError = [^;]+; render\(\); \}/.test(m), 'an error redraws the screen it shows on');
}

{
  // A tap opens what the push is about: push-send puts { kind, ...ref } in
  // the data, and each app's pushOpen sends that to its own screen.
  const KINDS = {
    sales: ['price.decided', 'price.changed', 'credit.decided', 'invoice.ask.decided', 'payment.ask.decided', 'request.listed', 'item.switch'],
    // order.delivered no longer reaches the Manager (0184 retired it: the 24-hour run bills it).
    manager: ['price.waits', 'credit.hold', 'pick.short', 'agent.change', 'trip.difference', 'trip.yard_note', 'stock.report', 'invoice.ask', 'invoice.held'],
    buyer: ['order.buying', 'trip.cash.ready', 'restock.held', 'trip.sent', 'trip.taken', 'trip.cancelled', 'store.restock', 'carton.refused'],
    accounts: ['trip.cash', 'trip.cash.ask', 'bill.due', 'payment.ask', 'bill.paper'],
    sourcing: ['sourcing.request', 'sourcing.dropped', 'prices.confirm', 'sourcing.fix'],
    store: ['trip.back', 'stock.report.decided', 'stock_count', 'trip.sent', 'trip.taken', 'trip.cancelled', 'store.handover', 'store.ask.decided', 'job.given'],
  };
  for (const [a, kinds] of Object.entries(KINDS)) {
    const src = read(pageOf(a));
    const open = extractFunction(src, 'pushOpen', `${a}.html`);
    t.check(/try \{/.test(open) && /catch \(/.test(open), `${a}: pushOpen never throws`);
    const missing = kinds.filter((k) => !open.includes(`'${k}'`));
    t.check(!missing.length, `${a}: a tap on each of its pushes opens its screen (${missing.join(', ') || 'all routed'})`);
    t.check(/pushNotificationActionPerformed', a => \{ const d = \(a && a\.notification && a\.notification\.data\) \|\| \{\};/.test(src) && /pushOpen\(d\);/.test(src),
      `${a}: the tap listener hands the push's data to pushOpen`);
  }
  // The kinds the database sends since the Manager's hand-offs (docs/audit/manager/handover.md §4, 0183 and 0184),
  // by the app that takes them. Each app's own build routes them (handover §5: S-6, B-1, ST-1, A-1, the new Manager
  // app); until it does, a tap opens the app. Here: the database writes every one.
  const SENT = {
    manager: ['order.cancel.ask', 'credit.ask', 'carton.ask', 'store.extra', 'stock.count.sent', 'markup.wanted', 'promise.made', 'payment.ask.decided'],
    sales: ['pick.settled', 'invoice.voided', 'credit_note.raised', 'team.nudge', 'goal.set', 'price.decided'],
    buyer: ['trip.difference.decided', 'agent.change.decided', 'order.cancelled', 'restock.released', 'carton.refused'],
    store: ['stock.count.decided', 'stock.recount', 'trip.difference.decided', 'invoice.ask.decided', 'pick.settled'],
    accounts: ['invoice.voided', 'credit_note.raised', 'invoice.ask.decided'],
  };
  const migDir = path.join(__dirname, '..', 'supabase', 'migrations');
  const allSql = fs.readdirSync(migDir).filter((f) => f.endsWith('.sql')).map((f) => fs.readFileSync(path.join(migDir, f), 'utf8').replace(/--[^\n]*/g, '')).join('\n');
  for (const [a, kinds] of Object.entries(SENT)) {
    const none = kinds.filter((k) => !allSql.includes(`'${k}'`));
    t.check(!none.length, `${a}: the database sends each push its hand-offs promise (${none.join(', ') || 'all'})`);
  }
  // N-9: a push carries only a safe answer, never a write-off, credit note, void, refund, count taken, merge,
  // opening balance, cancel, limit or bill (0184 ow_push_actions, the one place they are listed).
  const m184 = read('supabase/migrations/0184_manager_pushes.sql').replace(/--[^\n]*/g, '');
  const at = m184.indexOf('create or replace function ow_push_actions(');
  const acts = m184.slice(at, m184.indexOf('$$;', at));
  const pairs = acts.split(/\n  (?:els)?if p_kind = /).slice(1)
    .flatMap((chunk) => [...chunk.matchAll(/'id', '([a-z]+)'/g)].map((x) => `${(/^'([a-z._]+)'/.exec(chunk) || [])[1]}:${x[1]}`));
  const SAFE = ['price.waits:approve', 'price.waits:shop', 'credit.hold:credit', 'pick.short:went', 'trip.difference:take',
    'stock.report:keep', 'invoice.ask:keep', 'carton.ask:ok', 'store.extra:keep', 'stock.count.sent:again', 'order.cancel.ask:kept'];
  t.check(pairs.length >= 11 && pairs.every((p) => SAFE.includes(p)), `the Manager's push actions are the safe answers only (${pairs.join(', ')})`);
  t.check(!/'id', '(writeoff|write_off|credit_note|void|refund|accept|taken|merge|opening|cancel|limit|bill|agree|markup)'/.test(acts), 'and none is a money or books move');

  t.check(/A tap never takes an order/.test(extractFunction(read('old/store.html'), 'pushOpen', 'old/store.html')) && /orderIsMine\(q\)/.test(extractFunction(read('old/store.html'), 'pushOpen', 'old/store.html')),
    'store: a tap opens an order to pack only when it is already this person\'s');
}

{
  // Notifications on this phone: one row on You, beside Sounds & buzz.
  for (const [a, word] of [['sales', 'Sales'], ['buyer', 'Buyer'], ['accounts', 'Accounts'], ['sourcing', 'Sourcing']]) {
    const src = read(pageOf(a));
    const st = extractFunction(src, 'pushState', `${a}.html`);
    t.check(["'On'", "'Not on'", "'Checking'", 'pushWhy()', 'pushNative()'].every((b) => st.includes(b)), `${a}: the row says On, Checking, or Not on with why`);
    t.check(extractFunction(src, 'pushWhy', `${a}.html`).includes(`install the new ${word} app`), `${a}: an older install is told to install the new ${word} app`);
    const at = src.search(/>Notifications</);
    t.check(at > 0 && /pushState\(\)|pushSub\(\)/.test(src.slice(at - 6000, at + 6000)), `${a}: the Notifications row is drawn from pushState`);
  }
}

{
  // What the Buyer passes on is read by the app it is for (0125, pushed by 0131 and 0134).
  for (const [a, kind] of [['accounts', 'trip_cash'], ['accounts', 'paper_bill'], ['sourcing', 'sourcing_fix'], ['sales', 'item_switch'], ['manager', 'yard_note']]) {
    const src = read(pageOf(a));
    t.check(/from\('buyer_handoffs'\)\.select|selectAll\('buyer_handoffs'/.test(src) && src.includes(`'${kind}'`), `${a}: loads the Buyer's ${kind} hand-offs`);
    t.check(/from\('buyer_handoffs'\)\.update\(\{ status: 'done' \}\)\.eq\('shop_id', S\.shopId\)\.eq\('id', [\w.]+\)\.select\('id'\)/.test(src) && /!(r\.)?data\.length\) throw/.test(src),
      `${a}: and closes them (status done), counting it closed only when the row came back -- a switched-off task is no error, just no row`);
  }
  const sales = read('sales.html');
  // The refresh reads the orders that can still change (liveQuoteFilter) and merges them; the switches come with it.
  t.check(/async function refreshQuotes\(\)\{\n  try \{ const \[rows, sw\] = await Promise\.all\(\[selectAll\('saved_quotes', 'id', liveQuoteFilter\), switchesQuery\(\)\]\); mergeQuotes\(rows\);/.test(sales), 'sales: a switch made while the app is open shows on the next live refresh');
  {
    const acc = read('accounts.html');
    t.check(/tripId: h\.p\.tripId \|\| null/.test(acc) && /latestTripLines\(s\.id, a\.tripId\)/.test(acc) && /tripId == null \|\| String\(x\.id\) === String\(tripId\)/.test(acc),
      'accounts: a paper bill fills from its own trip, never a newer one to the same supplier');
  }
  // The switch hand-off (rowToSwitch) carries the Buyer's priceWas/priceNow: Sales never reads them.
  // (An order line's own priceWas, the cost a supplier's price up replaced, is the line's, not the switch's.)
  const toSwitch = (sales.match(/function rowToSwitch\(h\)\{[^\n]*/) || [''])[0];
  t.check(!!toSwitch && !/priceWas|priceNow|costWas/.test(toSwitch) && !/\.p(ayload)?\.(priceWas|priceNow|costWas)/.test(sales), 'sales: a switch\'s buying costs are never read into the Sales app');
}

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
